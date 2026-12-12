// Keep or Pass round (Dec 12 proposal #15): who goes in a round and what each card says. Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Job, Workspace } from "@shared/types";
import { fitPct, liveLine, roundOf, skillLine, ROUND_SIZE } from "@shared/keepRound";

const now = Date.parse("2026-12-12T12:00:00Z");
const day = (d: number) => new Date(now - d * 864e5).toISOString();
const job = (id: string, over: Partial<Job> = {}) => ({ id, kind: "internship", title: "Intern", company: "Acme", checks: [], foundAt: day(1), ...over }) as Job;
const ws = (over: Partial<Workspace> = {}) => ({ jobFeedback: {}, savedJobIds: [], hiddenJobIds: [], ...over }) as unknown as Workspace;

test("a round is the ranked openings not yet kept, passed or rated, this week's first, ten at most", () => {
  const ranked = [job("a"), job("kept"), job("passed"), job("rated"), job("old", { foundAt: day(20) }), job("ev", { kind: "event" }), ...Array.from({ length: 12 }, (_, i) => job("n" + i))];
  const r = roundOf(ws({ savedJobIds: ["kept"], hiddenJobIds: ["passed"], jobFeedback: { rated: { rating: 3 } as never } }), ranked, now);
  assert.equal(r.jobs.length, ROUND_SIZE);
  assert.equal(r.jobs[0].id, "a");
  assert.ok(!r.jobs.some((j) => ["kept", "passed", "rated", "old", "ev"].includes(j.id)));
  assert.equal(r.fresh, 13);
  // Nothing new this week: older unrated ones still make a round.
  assert.deepEqual(roundOf(ws(), [job("old", { foundAt: day(20) })], now).jobs.map((j) => j.id), ["old"]);
});

test("card facts: fit held to 1-99, skills with what's missing, and the employer's checks this month", () => {
  assert.equal(fitPct({ score: 140 } as never), 99);
  assert.equal(fitPct({ score: -5 } as never), 1);
  assert.equal(fitPct({} as never), null);
  assert.equal(skillLine({ matched: ["a", "b"], gaps: ["cell culture"] } as never), "You have 2 of the 3 skills it lists. Missing: cell culture.");
  assert.equal(skillLine({ matched: [], gaps: [] } as never), null);
  const checks = [{ at: day(1), result: "reachable" }, { at: day(10), result: "unreachable" }, { at: day(40), result: "reachable" }] as Job["checks"];
  assert.equal(liveLine(job("x", { company: "Baylor", checks }), now), "Baylor answered 1 of 2 checks this month, so this posting is live.");
  assert.equal(liveLine(job("y"), now), null);
});
