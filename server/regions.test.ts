// Setup's "Where should I look?" choices follow where the student lives (11,041-resume test, Nov 26, 2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { regionOptions, stateOf, TEXAS_REGION_OPTS } from "../shared/regions";
import { emptyWorkspace } from "./platform/db";
import { regionMatch } from "./jobs/fit";

test("region choices: a student outside Texas gets their own city and state, not Fort Worth", () => {
  assert.deepEqual(regionOptions("Columbus, OH"), ["Columbus", "Anywhere in Ohio", "Remote", "Anywhere in the US"]);
  assert.deepEqual(regionOptions("Fargo, North Dakota"), ["Fargo", "Anywhere in North Dakota", "Remote", "Anywhere in the US"]);
  assert.deepEqual(regionOptions("Fort Worth, TX"), [...TEXAS_REGION_OPTS, "Remote", "Anywhere in the US"]);
  assert.equal(regionOptions("Lubbock, TX")[0], "Lubbock");
  assert.deepEqual(regionOptions(""), ["Remote", "Anywhere in the US"]); // nothing known: not Texas (Dec 19)
  assert.deepEqual(regionOptions("", "Texas Christian University"), [...TEXAS_REGION_OPTS, "Remote", "Anywhere in the US"]);
  // Outside the US or at a school outside Texas: not Fort Worth (Dec 10).
  assert.deepEqual(regionOptions("Lagos, Nigeria"), ["Remote", "Anywhere in the US"]);
  assert.deepEqual(regionOptions("", "Ohio State University"), ["Remote", "Anywhere in the US"]);
});

test("stateOf: the student's state from where they live, or a Texas school", () => {
  assert.equal(stateOf("Columbus, OH"), "Ohio");
  assert.equal(stateOf("Fargo, North Dakota"), "North Dakota");
  assert.equal(stateOf("", "Texas Christian University"), "Texas");
  assert.equal(stateOf("", "Ohio State University"), "");
  assert.equal(stateOf(""), "");
  assert.equal(stateOf("Lagos, Nigeria"), "");
});

const at = (regions: string, location: string) => { const ws = emptyWorkspace(); ws.profile.regions = regions; return regionMatch(ws, { location, format: "" } as never); };
test("regions: any US metro means its whole area, with the state picking the right one", () => {
  assert.equal(at("Columbus, OH", "Dublin, OH"), true);
  assert.equal(at("Columbus, OH", "Columbus, GA"), false);
  assert.equal(at("Atlanta", "Marietta, GA"), true);
  assert.equal(at("Atlanta", "Marietta, OH"), false, "a suburb's name in another state isn't the metro");
  assert.equal(at("Chicago", "Naperville, IL, United States"), true);
  assert.equal(at("Seattle", "Redmond, WA"), true);
  assert.equal(at("Seattle", "Redmond, OR"), false);
  assert.equal(at("St. Louis", "Saint Louis, MO"), true);
  assert.equal(at("New York", "Jersey City, NJ"), true, "New York is the state and the city");
  assert.equal(at("New York", "Buffalo, NY"), true);
  assert.equal(at("Portland, ME", "Portland, OR"), false);
  assert.equal(at("Fargo", "Moorhead, MN"), true, "metros cross state lines");
  assert.equal(at("Dallas, Fort Worth", "Irving, TX"), true);
  assert.equal(at("Boston", "Remote"), true);
});

test("regionHint: Fort Worth or Dallas alone says how to get the whole area", async () => {
  const { regionHint } = await import("@shared/regions");
  assert.match(regionHint(["Fort Worth"]), /Only Fort Worth itself\. Pick DFW area/);
  assert.equal(regionHint(["Fort Worth", "DFW area"]), "");
  assert.equal(regionHint(["Fort Worth", "Dallas"]), "");
  assert.equal(regionHint(["Houston"]), "");
});

test("a student's road reads for their own state (Dec 19: nursing students anywhere were sent to the Texas exam)", async () => {
  const { roadForStudent, roadByKey, ROADS } = await import("../shared/roads");
  const p = (location: string, school: string, major: string) => ({ major, path: "", targetRoles: "", interests: "", location, school });
  const texas = roadForStudent(p("Fort Worth, TX", "TCU", "Nursing"))!;
  assert.equal(texas, ROADS.find((r) => r.key === "nursing")); // unchanged for a TCU student
  const ohio = roadForStudent(p("Columbus, OH", "Ohio State", "Nursing"))!;
  assert.ok(!ohio.steps.some((s) => /Texas/.test(s.what)));
  assert.ok(ohio.steps.some((s) => /your state's board of nursing, then register for the NCLEX-RN/.test(s.what) && /nclex\.com/.test(s.source)));
  // A Texas rule with no nationwide wording stays, marked as Texas's, for known and unknown states.
  assert.match(roadByKey("trades", { location: "Columbus, OH" })!.steps.at(-1)!.what, /8,000 supervised hours.*\(Texas's rule; Ohio's may differ\)/);
  assert.match(roadByKey("teaching", {})!.steps.at(-1)!.what, /\(Texas's rule; your state's may differ\)/);
  // TCU's own programs only for TCU students, in Texas too.
  for (const where of [p("Austin, TX", "UT Austin", ""), p("Columbus, OH", "Ohio State", "")])
    for (const r of ROADS) assert.ok(!JSON.stringify(roadByKey(r.key, where)).includes("TCU"), r.key);
  assert.ok(JSON.stringify(roadByKey("sales", p("", "TCU", ""))).includes("At TCU"));
});
