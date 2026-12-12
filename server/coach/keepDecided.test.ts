import { test } from "node:test";
import assert from "node:assert/strict";
import { keepDecided, reconcileWithBase } from "./keepDecided";

const ch = (id: string, bulletId: string, status: any = "pending", revised = id) => ({ id, bulletId, entryLabel: "", original: "o", revised, requirementId: "r", requirementQuote: "", reason: "", evidence: "", status, flags: [] });

test("redoing a draft keeps the student's decisions and replaces only undecided suggestions", () => {
  const before = [ch("a", "b1", "accepted"), ch("b", "b2", "rejected"), ch("c", "b3"), { ...ch("d", "b4"), edited: "mine" }];
  const after = [ch("n1", "b1"), ch("n3", "b3"), ch("n5", "b5")];
  assert.deepEqual(keepDecided(before as any, after as any).map((c) => c.id), ["a", "n3", "n5", "b", "d"]);
  assert.deepEqual(keepDecided(undefined, after as any).map((c) => c.id), ["n1", "n3", "n5"]);
});

test("a new or edited base resume drops tailored changes for lines that changed or are gone", () => {
  const doc = { sections: [{ entries: [{ bullets: [{ id: "b1", text: "o" }, { id: "b2", text: "newer words" }] }] }] } as any;
  const a = { changes: [ch("a", "b1", "accepted"), ch("b", "b2", "accepted"), ch("c", "gone")], versions: [], generatedAt: "x" } as any;
  const kept = { changes: [ch("d", "b1")], versions: [{}], generatedAt: "x" } as any;
  assert.equal(reconcileWithBase([a, kept], doc, "You edited your base resume.", false), 2);
  assert.deepEqual(a.changes.map((c: any) => c.id), ["a"]);
  assert.match(a.staleReason, /2 suggested changes were/);
  assert.equal(kept.staleReason, undefined); // an edit that didn't touch its lines leaves an approved version alone
  reconcileWithBase([kept], doc, "You uploaded a new base resume.", true);
  assert.match(kept.staleReason, /Approved versions were kept/);
});
