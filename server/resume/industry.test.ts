import { test } from "node:test";
import assert from "node:assert/strict";
import { FIELD_GROUPS } from "@shared/fields";
import { designOk, normsFor, studentField } from "@shared/industry";

test("industry: every field has norms, and only design fields allow a designed page", () => {
  const all = FIELD_GROUPS.flatMap(([, o]) => o);
  for (const f of all) assert.ok(normsFor(f));
  assert.deepEqual(all.filter(designOk), ["Architecture & construction", "Art & design"]);
  assert.equal(studentField({ targetRoles: "Film, theater & music, Finance" }), "Film, theater & music");
  assert.equal(studentField({ targetRoles: "", major: "Nursing" }), "Nursing");
  assert.equal(studentField(null), "");
});
