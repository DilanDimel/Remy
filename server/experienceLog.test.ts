import { test } from "node:test";
import assert from "node:assert/strict";
import { readLog, linkLog, readiness, nextQuestions, answer, draftLine, dayOf, addLogLine, thankYouTask } from "@shared/experienceLog";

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

test("Add to my resume puts the approved line under the matching entry, or makes a new one in the right section", () => {
  const resume = { sections: [{ id: "ed", heading: "Education", entries: [] }, { id: "s", heading: "Leadership & Activities", entries: [{ id: "x", org: "Neeley Finance Association", role: "Member", location: "", dates: "", bullets: [] }] }] } as any;
  const role = readLog("Became president of the Neeley Finance Association", today, "r");
  const a = addLogLine(resume, role, linkLog(role, { log: [], resume }), "Led about 40 members");
  assert.deepEqual(a.sections[1].entries[0].bullets.map((b: any) => b.text), ["Led about 40 members"]);
  assert.equal(resume.sections[1].entries[0].bullets.length, 0); // the original isn't changed
  const svc = readLog("Volunteered at Tarrant Area Food Bank for 3 hours", today, "v");
  const b = addLogLine(resume, svc, linkLog(svc, { log: [], resume }), "Sorted donations");
  assert.equal(b.sections[1].heading, "Community Service"); // right after Education
  assert.equal(b.sections[1].entries[0].org, "Tarrant Area Food Bank");
  assert.equal(b.sections[1].entries[0].role, "Volunteer");
  assert.equal(addLogLine(resume, svc, linkLog(svc, { log: [], resume }), "  "), resume); // an empty line adds nothing
});

test("someone met gets a thank-you to-do for the next day; other entries get none", () => {
  const t = thankYouTask(readLog("Met Sarah Kim, an audit senior at Deloitte, at Neeley Accounting Night", today, "p"))!;
  assert.equal(t.id, "t-p"); assert.equal(t.title, "Send Sarah Kim a thank-you"); assert.equal(t.due, "2026-12-11"); assert.equal(t.category, "Connect");
  assert.equal(thankYouTask(readLog("Volunteered at the food bank for 2 hours", today, "v")), null);
});

test("a career fair at your school is not the degree on your resume", () => {
  const e = readLog("Went to the Neeley finance career fair and talked to two recruiters from Fidelity", today, "f");
  const resume = { sections: [{ id: "s", heading: "EDUCATION", entries: [{ id: "x", org: "Texas Christian University, Neeley School of Business", role: "BBA in Finance", location: "", dates: "", bullets: [] }] }] } as any;
  assert.equal(linkLog(e, { log: [], resume }).onResume, undefined);
});
