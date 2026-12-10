import { test } from "node:test";
import assert from "node:assert/strict";
import { readLog, linkLog, readiness, nextQuestions, answer, draftLine, dayOf } from "@shared/experienceLog";

const today = "2026-12-10"; // a Thursday

test("reads kind, place, hours, day and people from one sentence", () => {
  const e = readLog("Volunteered at Tarrant Area Food Bank for 3 hours yesterday", today, "a");
  assert.equal(e.kind, "service"); assert.equal(e.org, "Tarrant Area Food Bank"); assert.equal(e.hours, 3); assert.equal(e.at, "2026-12-09");
  const p = readLog("Met Sarah Kim, an audit senior at Deloitte, at Neeley Accounting Night", today, "b");
  assert.equal(p.kind, "person"); assert.deepEqual(p.people, [{ name: "Sarah Kim", title: "audit senior", org: "Deloitte" }]); assert.equal(p.org, "Neeley Accounting Night");
  assert.equal(readLog("Got elected treasurer of the Neeley Finance Association", today).kind, "role");
  assert.equal(readLog("Won second place at the TCU case competition", today).kind, "award");
  assert.equal(readLog("met with my team about the project", today).kind, "project"); // "my team" isn't a person
  assert.equal(dayOf("on Tuesday", today), "2026-12-08"); assert.equal(dayOf("Dec 25", today), "2025-12-25");
});

test("a recurring thing becomes resume-ready after 3 visits, and only uses the student's words", () => {
  const log = [readLog("Volunteered at Tarrant Area Food Bank for 4 hours on Sep 13", today, "1"), readLog("Volunteered at Tarrant Area Food Bank for 3 hours on Oct 4", today, "2")];
  let e = readLog("Volunteered at Tarrant Area Food Bank for 3 hours", today, "3");
  const before = readiness(e, linkLog(e, { log: log.slice(0, 1) }));
  assert.equal(before.state, "growing");
  assert.deepEqual(nextQuestions(e).map((q) => q.id), ["did", "count"]); // hours already said
  e = answer(e, "did", { label: "", sure: "exact", v: "sorted and packed donations" });
  e = answer(e, "count", { label: "", sure: "unknown" });
  const l = linkLog(e, { log });
  assert.equal(readiness(e, l).state, "ready");
  assert.equal(l.hours, 10);
  const d = draftLine(e, l);
  assert.equal(d.line, "Sorted and packed donations (10 hours over 3 visits since Sep)");
  assert.equal(nextQuestions(e).length, 0);
});

test("a rough number says about; the resume entry it belongs to is found", () => {
  let e = readLog("Became president of the Neeley Finance Association", today, "r");
  e = answer(e, "size", { label: "", sure: "about", v: "40 members" });
  const resume = { sections: [{ id: "s", heading: "Leadership & Activities", entries: [{ id: "x", org: "Neeley Finance Association", role: "Member", location: "", dates: "", bullets: [] }] }] } as any;
  const l = linkLog(e, { log: [], resume });
  assert.equal(l.onResume?.entryId, "x");
  assert.match(draftLine(e, l).line, /about 40 members$/);
});
