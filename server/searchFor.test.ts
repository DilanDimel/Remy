import { test } from "node:test";
import assert from "node:assert/strict";
import { degreeLine, needsMajor, searchFor } from "../shared/searchFor";

const ws = (p: Record<string, string>) => ({ profile: { major: "", targetRoles: "", opportunityTypes: "", regions: "", path: "", ...p } } as any);

test("searchFor: the confirmed major first, a missing one asked for, places last", () => {
  assert.deepEqual(searchFor(ws({ major: "Mechanical Engineering", opportunityTypes: "Internships", regions: "Dallas–Fort Worth" })).map((c) => c.label), ["Mechanical Engineering", "Internships", "Dallas–Fort Worth"]);
  const none = searchFor(ws({}));
  assert.equal(none[0].missing, true);
  assert.equal(none.at(-1)!.label, "Anywhere");
  // A trade or certificate path isn't asked for a major.
  assert.ok(!searchFor(ws({ path: "trade" })).some((c) => c.missing));
  assert.equal(needsMajor(ws({ path: "trade" })), false);
  assert.equal(needsMajor(ws({})), true);
});

test("degreeLine: the line from the file that names the degree", () => {
  const doc = { sections: [{ heading: "Education", entries: [
    { org: "Plano Senior High School", role: "Diploma", bullets: [] },
    { org: "Texas Christian University", role: "B.S. Mechanical Engineering", bullets: [] },
  ] }] } as any;
  assert.equal(degreeLine(doc), "B.S. Mechanical Engineering, Texas Christian University");
  assert.equal(degreeLine(undefined), "");
});
