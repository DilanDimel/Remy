import test from "node:test";
import assert from "node:assert/strict";
import { SizedCache } from "./sizedCache";

test("drops the oldest entries past the byte budget, not only the count", () => {
  const c = new SizedCache<string>(10, 100);
  c.set("a", "x", 40); c.set("b", "x", 40); c.set("c", "x", 40);
  assert.equal(c.has("a"), false);
  assert.deepEqual([c.has("b"), c.has("c"), c.bytes], [true, true, 80]);
  c.set("b", "y", 10); // replacing frees the old size and makes b newest
  assert.equal(c.bytes, 50);
  c.set("d", "x", 60);
  assert.deepEqual([c.has("c"), c.has("b"), c.has("d"), c.bytes], [false, true, true, 70]);
});

test("caps the count, skips anything bigger than the budget, and measures JSON when no size is given", () => {
  const c = new SizedCache<object>(2, 1000);
  c.set("a", {}); c.set("b", {}); c.set("c", {});
  assert.deepEqual([c.size, c.has("a")], [2, false]);
  c.set("big", { s: "z".repeat(2000) });
  assert.equal(c.has("big"), false);
  assert.equal(c.bytes, 4); // two "{}"
  c.delete("b"); c.delete("nope");
  assert.deepEqual([c.size, c.bytes], [1, 2]);
});
