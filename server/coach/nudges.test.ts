import { test } from "node:test";
import assert from "node:assert/strict";
process.env.OWNER_EMAILS = "owner@nudge.test";
import type { Job, JobFit } from "@shared/types";
import { emptyWorkspace, ensureUser, loadWorkspace, saveWorkspace } from "../platform/db";
import { answerNudge, followEmail, followThrough, markSent, nudgeEmail, nudgeFor, sendNudges } from "./nudges";

const now = new Date("2026-11-22T15:00:00Z");
const hoursAgo = (h: number) => new Date(now.getTime() - h * 36e5).toISOString();
const job = (id: string, foundAt = hoursAgo(5)): Job => ({
  id, kind: "internship", title: "Finance Intern", company: "Synthetic Bank " + id, location: "Dallas, TX", format: "On-site", dates: "", deadline: "",
  deadlineText: "", eligibility: [], requirements: [], summary: "", applyUrl: "https://example.com/" + id, sourceUrl: "https://example.com/" + id,
  sourceName: "test", label: "Live", checkedAt: foundAt, checks: [], origin: "manual", foundAt,
});
const fit = (score: number, extra: Partial<JobFit> = {}): JobFit => ({ at: "", by: "rules", eligibility: "likely", eligibilityNote: "", matched: [], gaps: [], why: "Your Excel work matches.", score, regionMatch: true, ...extra });
function ws() {
  const w = emptyWorkspace();
  w.onboarding.done = true;
  w.profile.preferredName = "Maya";
  w.jobs = [job("a"), job("b"), job("old", hoursAgo(24 * 5)), job("far"), job("weak")];
  w.fits = { a: fit(70), b: fit(90), old: fit(110), far: fit(100, { regionMatch: false }), weak: fit(40) };
  return w;
}

test("nudgeFor picks the best fresh fit and respects frequency, off, and what the student already did", () => {
  const w = ws();
  assert.equal(nudgeFor(w, now)?.id, "b");
  w.savedJobIds = ["b"];
  assert.equal(nudgeFor(w, now)?.id, "a", "saved openings aren't nudged");
  w.savedJobIds = [];
  w.nudges = [{ id: "n1", jobId: "b", at: hoursAgo(30) }];
  assert.equal(nudgeFor(w, now), null, "weekly by default: one a week");
  w.settings.nudges = "daily";
  assert.equal(nudgeFor(w, now)?.id, "a", "daily: next day, and never the same opening twice");
  w.nudges = [{ id: "n1", jobId: "b", at: hoursAgo(3) }];
  assert.equal(nudgeFor(w, now), null, "daily: not twice in a day");
  w.settings.nudges = "off";
  w.nudges = [];
  assert.equal(nudgeFor(w, now), null);
  w.settings.nudges = "weekly";
  w.onboarding.done = false;
  assert.equal(nudgeFor(w, now), null, "not before setup");
});

test("nudge email has Yes and Not now links to the exact step, escaped", () => {
  const w = ws();
  w.jobs[1].company = "A&B <Co>";
  const e = nudgeEmail(w, w.jobs[1], "n_x", "remyai.org");
  assert.match(e.subject, /A&B <Co>: Finance Intern fits you/);
  assert.match(e.text, /Hi Maya/);
  assert.match(e.text, /https:\/\/remyai\.org\/resume\?tab=tailor&job=b&go=1&nudge=n_x&a=yes/);
  assert.match(e.text, /https:\/\/remyai\.org\/opportunities\?nudge=n_x&a=later/);
  assert.ok(e.html.includes("A&amp;B &lt;Co&gt;") && !e.html.includes("<Co>"));
  assert.match(e.html, /Yes, tailor it/);
});

test("answerNudge records the first answer only", () => {
  const list = [{ id: "n1", jobId: "a", at: "x" }];
  const once = answerNudge(list, "n1", "yes", "t1")!;
  assert.equal(once[0].answer, "yes");
  assert.equal(answerNudge(once, "n1", "later", "t2")![0].answer, "yes");
  assert.equal(answerNudge(list, "nope", "yes", "t"), null);
});

test("sendNudges: every active student, active in the window, and remembered so it isn't sent twice", async () => {
  for (const [id, email, visit] of [["nd-owner", "owner@nudge.test", "2026-11-20"], ["nd-student", "student@nudge.test", "2026-11-20"], ["nd-idle-owner", "owner@nudge.test", "2026-10-01"]] as const) {
    await ensureUser({ id, kind: "supabase", email, name: "", picture: "" });
    const w = ws();
    w.visits = [visit];
    await saveWorkspace(id, w);
  }
  const to: string[] = [];
  const fake = async (addr: string) => { to.push(addr); };
  assert.equal(await sendNudges("2026-11-08", fake, now), 2);
  assert.deepEqual(to.sort(), ["owner@nudge.test", "student@nudge.test"], "students get them too; the idle one doesn't");
  const saved = await loadWorkspace("nd-owner");
  assert.equal(saved.nudges?.[0].jobId, "b");
  assert.match(saved.emails?.[0].subject || "", /Finance Intern fits you/, "Remy remembers the email he sent");
  assert.equal(await sendNudges("2026-11-08", fake, now), 0, "weekly: not again right away");
  assert.equal((await loadWorkspace("nd-student")).nudges?.length, 1);
});

test("overnight drafts: top fresh fits without an application; the email then offers the draft instead of redoing it", async () => {
  const { overnightPicks } = await import("./nudges");
  const w = ws();
  assert.deepEqual(overnightPicks(w, now), [], "needs a confirmed resume");
  w.resume = { confirmedAt: "2026-11-20T00:00:00Z" } as any;
  assert.deepEqual(overnightPicks(w, now).map((j) => j.id), ["b", "a"]);
  w.applications = [{ id: "app1", jobId: "b", overnight: hoursAgo(5), changes: [{ status: "pending" }] } as any];
  assert.deepEqual(overnightPicks(w, now).map((j) => j.id), ["a"], "not drafted twice");
  assert.equal(nudgeFor(w, now)?.id, "b", "a waiting overnight draft can still be emailed");
  const e = nudgeEmail(w, w.jobs[1], "n_d", "remyai.org");
  assert.match(e.text, /already drafted/);
  assert.match(e.text, /resume\?tab=tailor&app=app1&nudge=n_d&a=yes/);
  assert.ok(!e.text.includes("go=1"));
  w.applications[0].changes = [{ status: "accepted" }] as any;
  assert.equal(nudgeFor(w, now)?.id, "a", "once the student works on it, it's theirs, not a nudge");
  w.nudges = [{ id: "n9", jobId: "a", at: hoursAgo(24 * 8), answer: "later" }];
  assert.deepEqual(overnightPicks({ ...w, applications: [] }, now).map((j) => j.id), ["b"], "Not now means no draft either");
});

test("a match email waits while another Remy email went out today, or four this week", () => {
  const w = ws();
  w.emails = [{ at: hoursAgo(5), kind: "reminder", subject: "Due tomorrow" }];
  assert.equal(nudgeFor(w, now), null, "a reminder went out 5 hours ago");
  w.emails = [{ at: hoursAgo(26), kind: "digest", subject: "Your week" }];
  assert.equal(nudgeFor(w, now)?.id, "b");
  w.emails = [30, 50, 80, 120].map((h) => ({ at: hoursAgo(h), kind: "reminder" as const, subject: "x" }));
  assert.equal(nudgeFor(w, now), null, "four this week already");
});

test("followThrough: a draft left a day, then an approved one not marked sent, each asked once, before new openings", () => {
  const w = ws();
  const app = (id: string, jobId: string, extra: any = {}) => ({ id, jobId, createdAt: hoursAgo(50), generatedAt: hoursAgo(30), gaps: [], letter: "", letterFlags: [], letterApproved: false, personalize: [], ats: [], versions: [],
    changes: [{ id: "c1", status: "pending" }, { id: "c2", status: "pending" }], ...extra }) as any;
  w.applications = [app("app1", "a")];
  assert.deepEqual(followThrough(w, now), { kind: "draft", job: w.jobs[0], appId: "app1", n: 2 });
  const e = followEmail(w, followThrough(w, now)!, "n_d", "remyai.org");
  assert.match(e.subject, /Your Synthetic Bank a draft is waiting/);
  assert.match(e.text, /2 suggested changes are waiting/);
  assert.match(e.text, /resume\?tab=tailor&app=app1&nudge=n_d&a=yes/);
  w.applications[0].generatedAt = hoursAgo(5);
  assert.equal(followThrough(w, now), null, "not the same day it was drafted");
  w.applications[0].generatedAt = hoursAgo(30);
  w.applications[0].overnight = hoursAgo(30);
  assert.equal(followThrough(w, now), null, "overnight drafts go in the match email");
  delete w.applications[0].overnight;
  w.nudges = [{ id: "n0", jobId: "a", at: hoursAgo(24 * 8), kind: "draft", appId: "app1" }];
  assert.equal(followThrough(w, now), null, "each draft is asked about once");
  w.applications[0].versions = [{ at: hoursAgo(72) }];
  w.applications[0].changes = [{ id: "c1", status: "accepted" }];
  w.tracker = [{ id: "t1", company: "Synthetic Bank a", role: "Finance Intern", jobId: "a", applicationId: "app1", status: "Saved", notes: "", events: [] }];
  const f = followThrough(w, now)!;
  assert.equal(f.kind, "sent");
  assert.match(followEmail(w, f, "n_s", "remyai.org").subject, /Did you send your Synthetic Bank a application\?/);
  w.fits.a = fit(70, { closed: true });
  assert.equal(followThrough(w, now), null, "a closed opening isn't followed up");
  w.fits.a = fit(70);
  w.nudges.push({ id: "n_s", jobId: "a", at: hoursAgo(24 * 8), kind: "sent", appId: "app1" });
  assert.equal(followThrough(w, now), null);
  assert.equal(markSent(w, w.nudges[1], now.toISOString()), true);
  assert.equal(w.tracker[0].status, "Applied");
  assert.equal(w.tracker[0].events[0].source, "Told Remy (email)");
  assert.equal(markSent(w, w.nudges[1], now.toISOString()), false, "only from Saved");
  assert.equal(markSent(w, w.nudges[0], now.toISOString()), false, "a draft email never changes Tracker");
  w.settings.nudges = "off";
  w.tracker[0].status = "Saved";
  w.nudges = [];
  assert.equal(followThrough(w, now), null, "emails off means none of these either");
});
