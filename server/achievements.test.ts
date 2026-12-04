// Achievements (Dec 4): real milestones only, earned once, a few unlock a thank-you outfit, and the pop-up only shows new ones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ACHIEVEMENTS, FREE_OUTFITS, achievementsOf, achievementsSeen, newAchievements, outfitsOf } from "../shared/achievements";
import { emptyWorkspace } from "./platform/db";

test("achievements: nothing earned on an empty workspace, unique ids, every one has a way to earn it", () => {
  const w = emptyWorkspace();
  assert.equal(achievementsOf(w).filter((a) => a.earned).length, 0);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length);
  for (const a of ACHIEVEMENTS) { assert.ok(a.name && a.how && a.did && a.link.startsWith("/"), a.id); if (a.outfit) assert.ok(["camel", "oxblood", "gown"].includes(a.outfit), a.outfit); }
  assert.deepEqual(outfitsOf(w), FREE_OUTFITS);
});

test("achievements: an offer earns First offer and the gown; the pop-up shows it once", () => {
  const w = emptyWorkspace();
  w.tracker = [{ id: "t1", company: "Acme", status: "Offer", events: [] } as any];
  const got = achievementsOf(w).filter((a) => a.earned).map((a) => a.id);
  assert.ok(got.includes("offer") && got.includes("interview"));
  assert.ok(outfitsOf(w).includes("gown"));
  assert.ok(newAchievements(w).some((a) => a.id === "offer"));
  w.game = { ...(w.game || {}), pins: achievementsSeen(w) } as any;
  assert.equal(newAchievements(w).length, 0);
});
