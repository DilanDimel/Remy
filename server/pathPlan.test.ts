import { test } from "node:test";
import assert from "node:assert/strict";
import { ROADS, roadFor } from "../shared/roads";
import { recruitingFor } from "../shared/seasons";

// Dec 7 (Julio: My Path "didn't work at all"): every field lists skills, and a CS major's road still finds its season.
test("every road lists what postings ask for, with a source", () => {
  for (const r of ROADS) {
    assert.ok(r.skills?.length, `${r.key} has no skills`);
    assert.ok(r.skillsSource?.startsWith("https://"), `${r.key} has no skills source`);
  }
});

test("a CS major gets the tech recruiting season from road + major", () => {
  const road = roadFor("Computer Science")!;
  assert.equal(road.key, "tech");
  assert.equal(recruitingFor(road.label, 2), null); // the old call
  assert.equal(recruitingFor([road.label, "Computer Science"].join(" "), 2)?.label, "Tech");
});
