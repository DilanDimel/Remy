import { test } from "node:test";
import assert from "node:assert/strict";
import { datedPlan } from "@shared/datedPlan";
import { ROADS, roadFor } from "@shared/roads";

const NOW = new Date(2026, 11, 11); // Dec 11, 2026
const plan = (field: string, year: number, graduation = "", now = NOW) => datedPlan({ field, year, graduation, road: roadFor(field), now });

test("every item is dated, in order, today or later, with no repeats", () => {
  const majors = ["Finance", "Nursing", "Computer Science", "Welding Technology", "Studio Art", "Accounting", "Marketing", "Civil Engineering", "Biology", "Social Work", "Political Science", "Agricultural Business", "Music", "Kinesiology", "Undeclared"];
  for (const f of majors) for (const yr of [1, 2, 3, 4]) {
    const p = plan(f, yr);
    assert.ok(p.length > 0, `${f} year ${yr} has a plan`);
    assert.deepEqual(p.map((i) => i.by), [...p.map((i) => i.by)].sort(), `${f} ${yr} sorted`);
    assert.ok(p.every((i) => i.by >= "2026-12-11" && /^\d{4}-\d\d-\d\d$/.test(i.by)), `${f} ${yr} future dates`);
    assert.equal(new Set(p.map((i) => i.id)).size, p.length);
    assert.ok(p.every((i) => i.title && i.why), `${f} ${yr} has words`);
  }
});

test("open window: apply in two weeks, last call when it closes (finance, Dec)", () => {
  const p = plan("Finance", 2, "May 2029");
  assert.equal(p.find((i) => i.id === "season:apply")?.by, "2026-12-25");
  assert.equal(p.find((i) => i.id === "season:last")?.by, "2027-02-28");
  assert.ok(!p.some((i) => i.id === "season:ready"));
});

test("closed window: resume ready two weeks before it opens (accounting opens in August)", () => {
  const p = plan("Accounting", 2, "May 2029");
  assert.equal(p.find((i) => i.id === "season:ready")?.by, "2027-07-18");
  assert.equal(p.find((i) => i.id === "season:apply")?.by, "2027-08-15");
  assert.equal(p.find((i) => i.id === "season:last")?.by, "2027-11-30");
});

test("first-years get first-year programs, not junior internships", () => {
  assert.match(plan("Computer Science", 1).find((i) => i.id === "season:apply")!.title, /first-years/);
  assert.doesNotMatch(plan("Computer Science", 3).find((i) => i.id === "season:apply")!.title, /first-years/);
});

test("summers stop at graduation and full-time comes the fall before", () => {
  const senior = plan("Nursing", 4, "May 2027");
  assert.ok(!senior.some((i) => i.kind === "summer"));
  assert.equal(senior.find((i) => i.id === "fulltime")?.by, "2027-03-31"); // fall 2026 is past: spring hiring
  const soph = plan("Nursing", 2, "May 2029");
  assert.deepEqual(soph.filter((i) => i.kind === "summer").map((i) => i.by), ["2027-03-31", "2028-03-31"]);
  assert.equal(soph.find((i) => i.id === "fulltime")?.by, "2028-10-31");
});

test("road steps: this year's due when the term ends, later years when they end", () => {
  const road = ROADS.find((r) => r.steps.some((s) => s.year === 2) && r.steps.some((s) => s.year === 3))!;
  const p = datedPlan({ field: road.label, year: 2, graduation: "May 2029", road, now: NOW }).filter((i) => i.kind === "step");
  assert.ok(p.some((i) => i.by === "2026-12-15"));
  assert.ok(p.some((i) => i.by === "2028-04-30")); // end of junior year
  assert.ok(p.every((i) => i.by <= "2029-05-31"));
});

test("after college and spring dates", () => {
  assert.deepEqual(plan("Finance", 5), []);
  const spring = plan("Marketing", 3, "May 2028", new Date(2027, 3, 20)); // Apr 20
  assert.equal(spring.find((i) => i.id === "summer:2027")?.by, "2027-05-04"); // past March: two weeks from now
});

test("programs and visa dates from the caller are merged and dated", () => {
  const p = datedPlan({ field: "Biology", year: 2, now: NOW, extra: [{ id: "prog:x", by: "2027-01-06", title: "Apply to DOE SULI", why: "Paid summer research.", kind: "program" }, { id: "old", by: "2026-01-01", title: "Old", why: "past", kind: "program" }] });
  assert.ok(p.some((i) => i.id === "prog:x"));
  assert.ok(!p.some((i) => i.id === "old"));
});
