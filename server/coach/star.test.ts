import { test } from "node:test";
import assert from "node:assert/strict";
import { starTags } from "@shared/star";

test("a full story gets all four parts, each with the student's own sentence", () => {
  const t = starTags("Last summer I worked at a food bank in Dayton. Our volunteer sign-ups had dropped and I was asked to fix the schedule. I built a shared sheet and texted every volunteer myself. As a result, no-shows went from 12 a week to 3.")!;
  assert.deepEqual(t.missing, []);
  assert.match(t.parts.situation!, /food bank/);
  assert.match(t.parts.task!, /asked to fix/);
  assert.match(t.parts.action!, /built a shared sheet/);
  assert.match(t.parts.result!, /12 a week to 3/);
  assert.equal(t.nudge, null);
});

test("no result → the nudge asks for one; speech without full stops still splits", () => {
  const t = starTags("so during my sophomore year in the robotics club we needed to get the arm working before regionals and then I rewired the motor board and wrote a test for every joint and then we practiced every night with the whole team")!;
  assert.ok(t.missing.includes("result"));
  assert.match(t.nudge!, /result/);
  assert.ok(t.parts.action);
});

test("a nursing story and a trades story are read the same way (not only office jobs)", () => {
  const nurse = starTags("During my clinical rotation a patient kept pulling out his IV at night. My job was to keep him safe without restraints. I talked with his daughter and set up a video call before bed. He slept through the next three nights and the charge nurse now uses it for other patients.")!;
  assert.deepEqual(nurse.missing, []);
  const trade = starTags("When I was an electrician apprentice we had a panel that kept tripping. I had to find the fault before the inspector came. I traced each circuit and found a shared neutral. We passed the inspection the next morning.")!;
  assert.deepEqual(trade.missing, []);
});

test("short answers aren't stories", () => {
  assert.equal(starTags("I'm a junior studying biology and I like research."), null);
});
