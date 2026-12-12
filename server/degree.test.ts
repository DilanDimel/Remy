import { test } from "node:test";
import assert from "node:assert/strict";
import { degreeNeed } from "@shared/degree";

const job = (postingText: string, title = "Associate") => ({ title, eligibility: [], summary: "", postingText });

test("degree required is read only from a sentence that says it's a must", () => {
  assert.equal(degreeNeed(job("A bachelor's degree is required. Excel skills.")), "required");
  assert.equal(degreeNeed(job("Requires a bachelor's degree in accounting.")), "required");
  assert.equal(degreeNeed(job("Minimum of a college degree.")), "required");
  assert.equal(degreeNeed(job("Bachelor's degree preferred.")), "");
  assert.equal(degreeNeed(job("Bachelor's degree or equivalent experience required.")), "");
  assert.equal(degreeNeed(job("Currently pursuing a bachelor's degree.")), "");
});

test("no degree needed when the posting says so", () => {
  assert.equal(degreeNeed(job("No degree required. We'll train you.")), "not");
  assert.equal(degreeNeed(job("High school diploma or GED.")), "not");
  assert.equal(degreeNeed(job("Paid training.", "Electrician Apprentice")), "not");
  assert.equal(degreeNeed(job("Great team, good pay.")), "");
});

test("My Path plans someone not in school as after college, not a first-year", async () => {
  const { planYear } = await import("@shared/roads");
  assert.equal(planYear({ classYear: "", path: "some-college" }), 5);
  assert.equal(planYear({ classYear: "", path: "working" }), 5);
  assert.equal(planYear({ classYear: "", path: "four-year" }), 1);
  assert.equal(planYear({ classYear: "Junior", path: "four-year" }), 3);
});
