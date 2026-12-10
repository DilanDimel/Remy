import { test } from "node:test";
import assert from "node:assert/strict";

test("job search: every word, short forms, beyond the title", async () => {
  const { matchesSearch } = await import("../shared/jobSearch");
  const ib = { title: "2028 IB Summer Analyst (for class of 2029)", company: "Texas Capital", location: "Dallas, TX" };
  assert.ok(matchesSearch(ib, "investment banking"));
  assert.ok(matchesSearch(ib, "IB dallas"));
  assert.ok(!matchesSearch(ib, "investment banking houston"));
  assert.ok(matchesSearch({ title: "Finance Intern", company: "Amplify", location: "Remote", summary: "Support FP&A and budgeting" }, "financial planning and analysis"));
  assert.ok(!matchesSearch({ title: "Pharmacy Intern", company: "CVS", location: "Dallas" }, "ib"));
});

test("found when", async () => {
  const { foundWhen } = await import("../shared/jobSearch");
  const now = Date.parse("2026-12-10T20:00:00Z");
  assert.equal(foundWhen("2026-12-10T08:00:00Z", now), "Found today");
  assert.equal(foundWhen("2026-12-07T08:00:00Z", now), "Found 3 days ago");
  assert.equal(foundWhen(undefined, now), "");
});
