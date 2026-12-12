// Outcome graph and ghost predictor (shared/outcomes.ts). Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildGraph, companyLine, outcomeRow, percentile, postingLine, publicOutcomes, waitLine, type OutcomeRow } from "@shared/outcomes";
import type { TrackItem, TrackStatus } from "@shared/types";

const NOW = new Date("2026-12-12T12:00:00Z");
const ago = (d: number) => new Date(NOW.getTime() - d * 864e5).toISOString();
let n = 0;
/** An application: [status, days ago] steps, oldest first. */
const item = (company: string, steps: [TrackStatus, number][], extra: Partial<TrackItem> = {}): TrackItem => ({
  id: "t" + ++n, company, role: "Intern", notes: "", status: steps[steps.length - 1][0],
  events: steps.map(([status, d], i) => ({ id: `e${n}-${i}`, at: ago(d), status, source: "Manual" })), ...extra,
});
const row = (t: TrackItem) => outcomeRow(t, NOW)!;

test("outcome row: reply days, ghosting after 30 days or No reply, saved never counts", () => {
  assert.equal(outcomeRow(item("Acme", [["Saved", 3]]), NOW), null);
  const r = row(item("Acme", [["Applied", 20], ["Received", 19], ["Interview", 12]]));
  assert.deepEqual([r.state, r.replyDays, r.interview, r.offer], ["replied", 8, true, false]);
  assert.equal(row(item("Acme", [["Applied", 31]])).state, "ghosted");
  assert.equal(row(item("Acme", [["Applied", 10], ["No reply", 1]])).state, "ghosted");
  assert.equal(row(item("Acme", [["Applied", 10]])).state, "waiting");
  assert.equal(row(item("Acme", [["Applied", 10], ["Withdrawn", 2]])).state, "withdrawn");
  // A rejection is an answer from a person.
  assert.equal(row(item("Acme", [["Applied", 10], ["Rejected", 4]])).replyDays, 6);
});

test("outcome row: tailored applications carry their resume version; others are the base resume", () => {
  const t = outcomeRow(item("Acme", [["Applied", 5]], { applicationId: "a1" }), NOW, (id) => (id === "a1" ? "abc123" : "?"))!;
  assert.deepEqual([t.tailored, t.version], [true, "abc123"]);
  assert.equal(row(item("Acme", [["Applied", 5]])).version, "base");
});

test("percentile: nearest rank", () => {
  assert.equal(percentile([], 0.7), null);
  assert.equal(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.7), 7);
  assert.equal(percentile([4], 0.7), 4);
});

test("graph: per company tallies, usual wait needs 3 replies, students see a company only at 3+ students", () => {
  const students: OutcomeRow[][] = [
    [row(item("Acme Corp", [["Applied", 40], ["Heard back", 35]])), row(item("Solo LLC", [["Applied", 40], ["Heard back", 38]]))],
    [row(item("ACME", [["Applied", 30], ["Interview", 21]], { applicationId: "x" }))],
    [row(item("Acme Corp", [["Applied", 45]])), row(item("Acme Corp", [["Applied", 20], ["Rejected", 10]]))],
  ];
  const g = buildGraph(students, NOW);
  assert.equal(g.students, 3);
  assert.equal(g.total.applied, 5);
  assert.equal(g.total.replied, 4);
  assert.equal(g.total.ghosted, 1);
  assert.deepEqual([g.tailored.applied, g.tailored.replied, g.base.applied], [1, 1, 4]);
  const acme = g.companies.find((c) => c.companyKey === g.companies[0].companyKey)!;
  assert.equal(acme.company, "Acme Corp"); // most-used spelling wins
  assert.deepEqual([acme.students, acme.applied, acme.replied, acme.ghosted, acme.replyP70], [3, 4, 3, 1, 10]);
  assert.equal(g.replyP70, null); // fewer than 10 replies overall
  const pub = publicOutcomes(g);
  assert.ok(pub.companies[acme.companyKey]);
  assert.equal(Object.keys(pub.companies).length, 1); // Solo LLC had one student
  assert.match(companyLine("ACME corp", pub)!, /^3 students on Remy applied to Acme Corp: 3 of 4 heard back, usually within \d+ days, and 1 of 4 heard nothing\.$/);
  assert.equal(companyLine("Solo LLC", pub), null);
});

test("ghost predictor: says the usual wait, then nudges once it has passed; silent without real data", () => {
  const pub = { replyP70: 9, companies: {} };
  const early = waitLine(item("Anywhere", [["Applied", 4]]), pub, NOW)!;
  assert.equal(early.past, false);
  assert.match(early.text, /7 in 10 replies came within 9 days\. It's been 4 days/);
  const late = waitLine(item("Anywhere", [["Applied", 12]]), pub, NOW)!;
  assert.equal(late.past, true);
  assert.match(late.text, /follow-up now/);
  assert.equal(waitLine(item("Anywhere", [["Applied", 12]]), { replyP70: null, companies: {} }, NOW), null);
  assert.equal(waitLine(item("Anywhere", [["Applied", 12], ["Interview", 2]]), pub, NOW), null);
  assert.equal(waitLine(item("Anywhere", [["Applied", 40]]), pub, NOW), null); // already counted as ghosted
  assert.equal(waitLine(item("Anywhere", [["Applied", 4]]), null, NOW), null);
});

test("posting line only for postings up 45+ days", () => {
  assert.equal(postingLine(10), null);
  assert.equal(postingLine(null), null);
  assert.match(postingLine(60)!, /first saw this posting 60 days ago/);
});

test("usual wait: the company's own number, else across employers, else nothing", async () => {
  const { usualWait } = await import("@shared/outcomes");
  const o = { replyP70: 12, companies: { acme: { company: "Acme", replyP70: 6 } } } as any;
  assert.deepEqual(usualWait({ company: "ACME" }, o), { days: 6, company: "Acme" });
  assert.deepEqual(usualWait({ company: "Other" }, o), { days: 12, company: null });
  assert.equal(usualWait({ company: "Other" }, { replyP70: null, companies: {} }), null);
  assert.equal(usualWait({ company: "Acme" }, null), null);
});

test("similar openings: same kind of role at other companies, not hidden, tracked, closed or events", async () => {
  const { similarOpenings } = await import("@shared/outcomes");
  const job = (id: string, company: string, title: string, extra: object = {}) => ({ id, company, title, location: "Dallas, TX", kind: "internship", ...extra }) as any;
  const jobs = [
    job("j1", "Acme", "Financial Analyst Intern"),               // same company
    job("j2", "Beta", "Financial Analyst Intern"),
    job("j3", "Gamma", "Analyst Intern, Finance"),               // half the words
    job("j4", "Delta", "Software Engineer Intern"),              // different role
    job("j5", "Echo", "Financial Analyst Intern", { kind: "event" }),
    job("j6", "Fox", "Financial Analyst Intern", { deadline: "2026-12-01" }),
    job("j7", "Hidden Co", "Financial Analyst Intern"),
    job("j8", "Tracked Co", "Financial Analyst"),
    job("j9", "Iota", "Financial Analyst"),
    job("j10", "Kappa", "Summer Financial Analyst Intern"),
    job("j11", "Lambda", "Financial Analyst", { kind: "job" }),  // full-time, not an internship
  ];
  const t = item("Acme", [["Applied", 20]], { role: "Financial Analyst Intern", jobId: "j1" });
  const ws = { hiddenJobIds: ["j7"], tracker: [t, item("Tracked Co", [["Saved", 2]], { role: "Financial Analyst" })] };
  assert.deepEqual(similarOpenings(t, jobs, ws, 3, NOW).map((j) => j.id), ["j2", "j9", "j10"]);
  assert.deepEqual(similarOpenings({ ...t, role: "" }, jobs, ws, 3, NOW), []);
});
