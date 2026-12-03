import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyWorkspace } from "./platform/db";
import { trackerCsv, trackerRows } from "../shared/trackerTable";

test("tracker table: stage, applied date, next step, contact and CSV", () => {
  const ws = emptyWorkspace();
  const now = Date.parse("2026-12-03T12:00:00Z");
  const ev = (status: any, at: string) => ({ id: at, at, status, source: "Manual" });
  ws.tracker = [
    { id: "a", company: "Bell", role: "Flight Test Intern", status: "Applied", notes: "", events: [ev("Applied", "2026-11-20T10:00:00Z")] },
    { id: "b", company: "Lockheed", role: "Systems \"Intern\"", status: "Applied", notes: "", events: [ev("Applied", "2026-12-01T10:00:00Z")] },
    { id: "c", company: "Raytheon", role: "Engineer", status: "Interview", notes: "", events: [ev("Applied", "2026-11-01T10:00:00Z"), ev("Interview", "2026-11-25T10:00:00Z")] },
  ] as any;
  ws.contacts = [{ id: "p", name: "Ana Ruiz", title: "", org: "bell", email: "ana@bell.com", why: "", tags: [], label: "Cold" } as any];
  const rows = trackerRows(ws, now);
  assert.deepEqual(rows.map((r) => [r.applied, r.next, r.needsStep]), [["2026-11-20", "Follow up (13 days, no reply)", true], ["2026-12-01", "Wait for a reply", false], ["2026-11-01", "Add the interview date", true]]);
  assert.equal(rows[0].contact, "Ana Ruiz");
  const csv = trackerCsv(rows).split("\n");
  assert.equal(csv[0], '"Company","Role","Stage","Applied","Next step","Contact","Email"');
  assert.equal(csv[2], '"Lockheed","Systems ""Intern""","Applied","2026-12-01","Wait for a reply","",""');
});
