import test from "node:test";
import assert from "node:assert/strict";
import { heapReport, startHeapSampling, summarize } from "./heapProfile";

const f = (functionName: string, url: string, selfSize: number, children: any[] = []) => ({ callFrame: { functionName, url, lineNumber: 9, columnNumber: 4 }, selfSize, children });

test("adds up live samples by allocating stack, biggest first", () => {
  const root = f("(root)", "", 0, [f("keep", "file:///app/server/jobs/catalog.ts", 0, [f("parse", "file:///app/node_modules/pg/lib/x.js", 3 << 20), f("slice", "file:///app/dist/index.cjs", 1 << 20)])]);
  const r = summarize(root as any);
  assert.equal(r.sampledMb, 4);
  assert.deepEqual(r.stacks.map((s) => s.mb), [3, 1]);
  assert.equal(r.stacks[0].stack, "parse node_modules/pg/lib/x.js:10:5 < keep server/jobs/catalog.ts:10:5");
});

test("samples this process", async () => {
  await startHeapSampling();
  const keep = Array.from({ length: 50 }, () => new Array(100_000).fill(Math.random()));
  const r = await heapReport();
  assert.equal(r.running, true);
  assert.ok(r.running && r.sampledMb >= 1, JSON.stringify(r).slice(0, 300));
  assert.ok(keep.length);
});
