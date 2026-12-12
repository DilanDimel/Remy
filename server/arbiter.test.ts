import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyWorkspace } from "./platform/db";
import { arbiterPick, briefCards, budgetOf, candidates } from "@shared/arbiter";

const NOON = new Date("2026-12-12T18:00:00Z"); // noon in Fort Worth
const cal = (id: string, kind: any, date: string) => ({ id, title: `Item ${id}`, date, time: "", kind, source: "", notes: "" });

test("arbiter: urgent first, then by kind; at most three; Not now hides a card until its day", () => {
  const ws = emptyWorkspace();
  ws.calendar = [cal("d3", "Deadline", "2026-12-15"), cal("i1", "Interview", "2026-12-13"), cal("d0", "Deadline", "2026-12-12"), cal("old", "Deadline", "2026-12-01"), cal("far", "Deadline", "2027-01-30")];
  const c = candidates(ws, NOON);
  assert.deepEqual(c.map((x) => x.key.split(":")[1]), ["d0", "i1", "d3"]);
  assert.ok(c[0].urgent && c[1].urgent && !c[2].urgent);
  assert.match(c[0].title, /closes today/);
  ws.settings.briefLater = { [c[0].key]: "2026-12-15" };
  assert.equal(briefCards(ws, NOON)[0].key, c[1].key);
  ws.settings.briefLater = { [c[0].key]: "2026-12-12" }; // put off until today: back
  assert.equal(briefCards(ws, NOON)[0].key, c[0].key);
});

test("arbiter: the budget holds optional messages, urgent ones still go, quiet hours wait", () => {
  const ws = emptyWorkspace();
  ws.calendar = [cal("d3", "Deadline", "2026-12-15")];
  assert.equal(arbiterPick(ws, NOON).send, true);
  ws.emails = [{ at: "2026-12-12T15:00:00Z", kind: "reminder", subject: "x" }];
  assert.equal(budgetOf(ws, NOON).usedToday, 1);
  assert.equal(arbiterPick(ws, NOON).send, false, "one already went today");
  ws.calendar = [cal("d0", "Deadline", "2026-12-12")];
  assert.equal(arbiterPick(ws, NOON).send, true, "due today gets through");
  const night = new Date("2026-12-13T05:00:00Z"); // 11 PM in Fort Worth
  assert.equal(arbiterPick(ws, night).send, false);
  assert.match(arbiterPick(emptyWorkspace(), NOON).reason, /Nothing/);
});

test("arbiter: the student's own clock, quiet week and email settings come first", () => {
  const ws = emptyWorkspace();
  ws.calendar = [cal("d3", "Deadline", "2026-12-15")];
  ws.settings.timeZone = "Asia/Tokyo"; // noon in Fort Worth is 3 AM in Tokyo
  assert.match(arbiterPick(ws, NOON).reason, /Quiet hours/);
  ws.settings.timeZone = "Not/AZone"; // an unknown zone falls back to Central instead of throwing
  assert.equal(arbiterPick(ws, NOON).send, true);
  ws.settings.quietUntil = "2026-12-14";
  assert.match(arbiterPick(ws, NOON).reason, /Quiet week/);
  delete ws.settings.quietUntil;
  ws.settings.notify = { deadlines: false, statusChanges: false, weeklyPlan: false }; ws.settings.nudges = "off";
  assert.match(arbiterPick(ws, NOON).reason, /turned off/);
});
