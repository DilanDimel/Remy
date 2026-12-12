import test from "node:test";
import assert from "node:assert/strict";
import type { TrackItem, Workspace } from "@shared/types";
import { emptyWorkspace } from "./platform/db";
import { dueLabel, followMailto, followUpFor, followUpsDue, markFollowed, plusBusiness } from "@shared/followUp";

const at = (d: string) => new Date(d + "T15:00:00Z");
const row = (o: Partial<TrackItem> & { applied?: string }): TrackItem => ({
  id: o.id || "t1", company: o.company || "Mercy Health", role: o.role ?? "Student Nurse Extern", status: o.status || "Applied", notes: "",
  events: o.events || [{ id: "e1", at: (o.applied || "2026-12-01") + "T15:00:00Z", status: "Applied", source: "Manual" }], ...o,
});
const ws = (tracker: TrackItem[], more: Partial<Workspace> = {}): Workspace => {
  const w = emptyWorkspace();
  w.profile.name = "Amara Okafor";
  return Object.assign(w, { tracker }, more);
};

// Very different students and applications: nursing, welding, studio art, an international CS student, a veteran.
const CASES: [string, string, string][] = [
  ["Mercy Health", "Student Nurse Extern", "Amara Okafor"], ["Lincoln Electric", "Welding Apprentice", "Jake Miller"],
  ["The Whitney Museum", "Curatorial Intern", "Sofía Hernández"], ["Datadog", "Software Engineering Intern", "Wei Zhang"],
  ["Lockheed Martin", "Logistics Intern", "Marcus Johnson"], ["Teach For America", "", "Priya Patel"],
];

test("first follow-up is due 8 days after applying, for every kind of student", () => {
  for (const [company, role, name] of CASES) {
    const w = ws([row({ company, role, applied: "2026-12-01" })]);
    w.profile.name = name;
    const f = followUpFor(w.tracker[0], w, at("2026-12-05"))!;
    assert.equal(f.kind, "applied1");
    assert.equal(f.due, "2026-12-09");
    assert.equal(f.in, 4);
    assert.match(f.body, new RegExp(company.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.ok(f.body.includes(name), "signed with their own name");
    // Nothing invented: no numbers, schools or skills, only their company, role, name and bracketed blanks to fill in.
    assert.doesNotMatch(f.body.replace(company, "").replace(name, ""), /\d/);
  }
});

test("a contact at the company with an email is who it goes to", () => {
  const w = ws([row({})], { contacts: [{ id: "c1", name: "Dana Ruiz", title: "Nurse Recruiter", org: "mercy health", email: "dana@mercy.org", why: "", tags: [], label: "user" as any }] });
  const f = followUpFor(w.tracker[0], w, at("2026-12-10"))!;
  assert.deepEqual(f.to, { name: "Dana Ruiz", email: "dana@mercy.org" });
  assert.match(f.body, /^Hi Dana,/);
  assert.match(followMailto(f), /^mailto:dana%40mercy\.org\?subject=/);
  assert.equal(dueLabel(f), "Follow up (1 day late)");
});

test("no one saved: the draft says Hello and the link has no address", () => {
  const w = ws([row({})]);
  const f = followUpFor(w.tracker[0], w, at("2026-12-09"))!;
  assert.equal(f.to, undefined);
  assert.match(f.body, /^Hello,/);
  assert.match(followMailto(f), /^mailto:\?subject=/);
  assert.equal(dueLabel(f), "Follow up today");
});

test("after two notes with no answer, Remy suggests closing it out", () => {
  let t = row({});
  t = markFollowed(t, at("2026-12-09"));
  const w = ws([t]);
  const second = followUpFor(t, w, at("2026-12-10"))!;
  assert.equal(second.kind, "applied2");
  assert.equal(second.due, "2026-12-19");
  t = markFollowed(t, at("2026-12-19"));
  const close = followUpFor(t, ws([t]), at("2026-12-20"))!;
  assert.equal(close.kind, "close");
  assert.equal(close.due, "2027-01-02");
  assert.match(dueLabel(close), /^Decide by/);
});

test("a date the student picked moves the follow-up, and sending clears it", () => {
  const t = row({ followOn: "2026-12-20" });
  assert.equal(followUpFor(t, ws([t]), at("2026-12-05"))!.due, "2026-12-20");
  const sent = markFollowed(t, at("2026-12-21"));
  assert.equal(sent.followOn, undefined);
  assert.deepEqual(sent.followed, ["2026-12-21"]);
});

test("an interview: thank-you the next day, then a check-in 5 business days after it", () => {
  const t = row({ status: "Interview", company: "Datadog", role: "Software Engineering Intern" });
  const cal = [{ id: "cal1", title: "Interview: Datadog", date: "2026-12-11", time: "", kind: "Interview" as const, source: "", linkedId: "t1", notes: "" }];
  assert.equal(followUpFor(t, ws([t], { calendar: cal }), at("2026-12-10")), null, "nothing before the interview");
  const thanks = followUpFor(t, ws([t], { calendar: cal }), at("2026-12-11"))!;
  assert.equal(thanks.kind, "thanks");
  assert.equal(thanks.due, "2026-12-12");
  assert.match(thanks.body, /Dec 11/);
  const after = markFollowed(t, at("2026-12-11")); // Friday
  const check = followUpFor(after, ws([after], { calendar: cal }), at("2026-12-14"))!;
  assert.equal(check.kind, "afterInterview");
  assert.equal(check.due, "2026-12-18", "skips the weekend");
});

test("business days skip weekends", () => {
  assert.equal(plusBusiness("2026-12-11", 1), "2026-12-14");
  assert.equal(plusBusiness("2026-12-14", 5), "2026-12-21");
});

test("heard back: reply within a day; offers, rejections and saved rows need no follow-up", () => {
  const hb = row({ status: "Heard back", events: [{ id: "e", at: "2026-12-08T15:00:00Z", status: "Heard back", source: "Email" }] });
  assert.equal(followUpFor(hb, ws([hb]), at("2026-12-08"))!.due, "2026-12-09");
  assert.equal(followUpFor(markFollowed(hb, at("2026-12-08")), ws([hb]), at("2026-12-09")), null);
  for (const status of ["Offer", "Rejected", "Saved", "No reply", "Withdrawn"] as const) assert.equal(followUpFor(row({ status }), ws([]), at("2026-12-20")), null, status);
});

test("the due list is most overdue first and only due ones by default", () => {
  const w = ws([row({ id: "a", company: "A", applied: "2026-12-01" }), row({ id: "b", company: "B", applied: "2026-11-20" }), row({ id: "c", company: "C", applied: "2026-12-08" })]);
  assert.deepEqual(followUpsDue(w, at("2026-12-10")).map((f) => f.company), ["B", "A"]);
  assert.deepEqual(followUpsDue(w, at("2026-12-10"), 7).map((f) => f.company), ["B", "A", "C"]);
});

test("Home's next step is a due follow-up, only when the release is open", async () => {
  const { nextAction } = await import("@shared/nextAction");
  const w = ws([row({ applied: "2026-11-20" })]);
  assert.equal(nextAction(w, [], {}, { ownerView: true, now: at("2026-12-10"), followUps: true }).title, "Follow up with Mercy Health");
  assert.notEqual(nextAction(w, [], {}, { ownerView: true, now: at("2026-12-10") }).title, "Follow up with Mercy Health");
});

test("follow-ups: the company's usual wait times the first one (kept to 5..21 days), 8 days without it", async () => {
  const { followUpFor: fu } = await import("@shared/followUp");
  const ws = { contacts: [], calendar: [], profile: { name: "Sam" }, resume: null, tasks: [] } as any;
  const t = { id: "u1", company: "Acme", role: "Analyst", notes: "", status: "Applied", events: [{ id: "e", at: "2026-12-01T15:00:00Z", status: "Applied", source: "Manual" }] } as any;
  const now = new Date("2026-12-02T12:00:00Z");
  assert.equal(fu(t, ws, now)!.due, "2026-12-09");
  const at = fu(t, ws, now, () => ({ days: 12, company: "Acme" }))!;
  assert.equal(at.due, "2026-12-14");
  assert.match(at.why, /At Acme, 7 in 10 replies to students on Remy came within 12 days/);
  assert.equal(fu(t, ws, now, () => ({ days: 1, company: null }))!.due, "2026-12-06");
  assert.equal(fu(t, ws, now, () => ({ days: 60, company: null }))!.due, "2026-12-22");
  assert.equal(fu(t, ws, now, () => null)!.due, "2026-12-09");
  // The second note keeps its own timing.
  assert.equal(fu({ ...t, followed: ["2026-12-10"] }, ws, now, () => ({ days: 12, company: "Acme" }))!.kind, "applied2");
});
