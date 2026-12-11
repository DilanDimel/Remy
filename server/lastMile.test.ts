import { test } from "node:test";
import assert from "node:assert/strict";
import { lastMile, mileCount } from "@shared/lastMile";

const STUDENTS = [
  { company: "Mercy Health", role: "Student Nurse Extern", name: "Amara Okafor", workAuth: "U.S. citizen" },
  { company: "Lincoln Electric", role: "Welding Technician Intern", name: "Jake Miller", workAuth: "" },
  { company: "Google", role: "Software Engineering Intern", name: "Wei Zhang", workAuth: "Will need visa sponsorship" },
  { company: "", role: "", name: "", workAuth: "F-1 / OPT now" },
];

test("every step is sourced and every script names the student's own offer", () => {
  for (const s of STUDENTS) {
    const g = lastMile(s);
    const steps = g.flatMap((x) => x.steps);
    assert.ok(steps.length >= 11);
    assert.equal(new Set(steps.map((x) => x.id)).size, steps.length);
    for (const x of steps) {
      assert.match(x.source, /^https:\/\//, x.id);
      assert.ok(!/\bfree\b/i.test(x.body + (x.script || "")), x.id);
      if (x.script) {
        assert.match(x.script, new RegExp(s.company || "the company"));
        assert.match(x.script, new RegExp(s.name ? s.name.split(" ")[0] : "\\[Your name\\]"));
      }
    }
  }
});

test("international students get the Form 8843 step; others don't", () => {
  const has = (a: string) => lastMile({ company: "X", role: "Y", workAuth: a }).some((g) => g.steps.some((s) => s.id === "8843"));
  assert.equal(has("Will need visa sponsorship"), true);
  assert.equal(has("F-1 / OPT now"), true);
  assert.equal(has("U.S. citizen"), false);
  assert.equal(has("Green card holder"), false);
});

test("the count ignores ticks for steps that no longer exist", () => {
  const g = lastMile({ company: "X", role: "Y" });
  assert.deepEqual(mileCount({ lastMile: ["deadline", "relo", "gone"] }, g), { done: 2, total: g.flatMap((x) => x.steps).length });
  assert.equal(mileCount({}, g).done, 0);
});
