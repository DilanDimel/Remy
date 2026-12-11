import { test } from "node:test";
import assert from "node:assert/strict";
import { closedNow, closesBy, programPlan, programsFor, PROGRAM_FIELDS } from "@shared/programs";
import { PROGRAMS } from "@shared/programsData";

const MAJORS = ["Finance", "Nursing", "Computer Science", "Welding Technology", "Studio Art", "Accounting", "Marketing", "Civil Engineering", "Biology", "Social Work", "Political Science", "Agricultural Business", "Music", "Kinesiology", "Journalism", "Supply Chain Management", "Hospitality Management", "Psychology", "Real Estate", "Undeclared"];

test("every program has a known field, years, a link, and no ended programs", () => {
  for (const p of PROGRAMS) {
    assert.ok(PROGRAM_FIELDS.includes(p.field), p.field);
    assert.ok(p.years.length && p.years.every((y) => y >= 1 && y <= 5), p.name);
    assert.match(p.url, /^https?:\/\//, p.name);
    assert.ok(!p.closes || (p.closes >= 1 && p.closes <= 12));
  }
  assert.ok(!PROGRAMS.some((p) => /SHPEP|Summer Health Professions|Doris Duke|Chips Quinn/i.test(p.name)));
});

test("every major and year finds programs, its own field first", () => {
  for (const m of MAJORS) for (const y of [1, 2, 3, 4]) {
    const all = programsFor({ about: m, year: y }), list = all.filter((p) => !closedNow(p));
    assert.ok(all.length > 0, `${m} year ${y}`);
    assert.ok(all.every((p) => p.years.includes(y)));
    const firstAny = list.findIndex((p) => p.field === "Any field");
    if (firstAny > 0) assert.ok(list.slice(firstAny).every((p) => p.field === "Any field"));
  }
  assert.ok(programsFor({ about: "Nursing", year: 3 }).some((p) => p.field === "Nursing"));
  assert.ok(!programsFor({ about: "Nursing", year: 3 }).some((p) => p.field === "Finance"));
});

test("students who'll need sponsorship don't see US-only programs; OPT and citizens do", () => {
  const all = programsFor({ about: "Political Science", year: 3, workAuth: "U.S. citizen" });
  const visa = programsFor({ about: "Political Science", year: 3, workAuth: "Will need visa sponsorship" });
  assert.ok(all.some((p) => p.usOnly));
  assert.ok(!visa.some((p) => p.usOnly) && visa.length < all.length);
});

test("deadlines: the first of the usual closing month, never in the past", () => {
  const now = new Date(2026, 11, 11);
  assert.equal(closesBy({ closes: 1 } as never, now), "2027-01-01");
  assert.equal(closesBy({ closes: 12 } as never, now), "2026-12-01"); // this month: still shown as this month
  const plan = programPlan(programsFor({ about: "Biology", year: 2 }), now);
  assert.ok(plan.length > 0 && plan.every((i) => i.kind === "program" && i.source && /Usually closes in/.test(i.why)));
});

test("a deadline that passed this school year is closed until next year, and leaves the dates", () => {
  const dec = new Date(2026, 11, 11);
  assert.equal(closedNow({ closes: 11 } as never, dec), true);
  assert.equal(closedNow({ closes: 1 } as never, dec), false);
  assert.equal(closedNow({ closes: 8 } as never, dec), true); // August came before December
  assert.equal(closedNow({ closes: 7 } as never, dec), false); // July ends the cycle
  const list = programsFor({ about: "Nursing", year: 3, now: dec });
  assert.ok(!programPlan(list, dec).some((i) => /November/.test(i.why)));
  const firstShut = list.findIndex((p) => closedNow(p, dec));
  if (firstShut >= 0) assert.ok(list.slice(firstShut).every((p) => closedNow(p, dec)));
});
