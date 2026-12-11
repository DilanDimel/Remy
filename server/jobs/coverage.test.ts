import test from "node:test";
import assert from "node:assert/strict";
import { coverage, regionOf, stateOf } from "./coverage";

test("coverage: state and region from any US location", () => {
  assert.equal(stateOf("Columbus, OH"), "OH");
  assert.equal(stateOf("Austin, Texas, United States"), "TX");
  assert.equal(stateOf("Washington, DC"), "DC");
  assert.equal(stateOf("Washington, District of Columbia"), "DC");
  assert.equal(stateOf("Seattle, WA 98101"), "WA");
  assert.equal(stateOf("Remote - US"), "Remote");
  assert.equal(stateOf("London, United Kingdom"), "");
  assert.equal(regionOf("Des Moines, IA"), "Midwest");
  assert.equal(regionOf("Toronto, ON"), "Unknown or outside US");
});

test("coverage: field x region counts, every field", () => {
  const c = coverage([
    { title: "Nursing Student Extern", location: "Omaha, NE" },
    { title: "Software Engineering Intern", location: "San Jose, CA" },
    { title: "Summer Intern", location: "Boston, MA" },
  ]);
  assert.equal(c.postings, 3);
  assert.equal(c.byRegion.Midwest, 1);
  assert.equal(c.byField.Other.Northeast, 1);
  assert.deepEqual(c.untagged.titles, ["Summer Intern"]);
  assert.ok(c.untagged.words.some(([w]) => w === "summer"));
  assert.equal(c.byField.nursing.Midwest, 1);
  assert.equal(c.byField.software.West, 1);
});
