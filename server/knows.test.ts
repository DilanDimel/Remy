import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyWorkspace } from "./platform/db";
import { knownFacts, timeline } from "@shared/knows";

test("what Remy knows: profile, memory, tracker and calendar facts, each with a source", () => {
  const ws = emptyWorkspace();
  Object.assign(ws.profile, { classYear: "Sophomore", major: "Biology", school: "TCU", goal: "A paid lab internship", regions: "Fort Worth, Remote" });
  ws.onboarding.done = true;
  ws.memory = [
    { id: "m1", text: "Ran 200+ PCR samples", category: "experience", source: "Resume upload", status: "approved", createdAt: "2026-12-03T10:00:00Z", updatedAt: "2026-12-03T10:00:00Z" },
    { id: "m2", text: "Maybe likes chemistry", category: "other", source: "Assistant chat", status: "suggested", createdAt: "2026-12-03T10:00:00Z", updatedAt: "2026-12-03T10:00:00Z" },
  ];
  ws.calendar = [{ id: "c1", title: "UT Southwestern lab interview", date: "2026-12-13", time: "10:00", kind: "Interview", source: "Google Calendar", notes: "" }];
  const f = knownFacts(ws, new Date("2026-12-12T12:00:00Z"));
  assert.equal(f[0].text, "You're a sophomore in Biology at TCU");
  assert.equal(f[0].source, "Your setup");
  assert.ok(f.some((x) => x.memoryId === "m1" && x.source === "Resume upload"), "approved memory can be forgotten here");
  assert.ok(!f.some((x) => x.memoryId === "m2"), "suggested memory isn't something Remy uses yet");
  assert.ok(f.some((x) => x.text.startsWith("Interview: UT Southwestern") && x.where === "/calendar"));
  assert.ok(f.length <= 30);
  // A person who isn't in school: "Where you are now" instead of a class year.
  const w2 = emptyWorkspace(); w2.profile.path = "working";
  assert.equal(knownFacts(w2)[0].text, "Where you are now: Working, not in school");
});

test("timeline: workspace records plus stored events, newest first, no duplicates", () => {
  const ws = emptyWorkspace();
  ws.steps = [{ at: "2026-12-10T09:00:00Z", kind: "save", ref: "x", xp: 1 }];
  (ws as any).emails = [{ at: "2026-12-11T13:00:00Z", kind: "digest", subject: "Your week" }];
  const stored = [{ at: "2026-12-12T08:00:00Z", kind: "signin", source: "Sign-in", text: "Signed in with google" }];
  const t = timeline(ws, [...stored, ...stored]);
  assert.deepEqual(t.map((x) => x.kind), ["signin", "email:digest", "step:save"]);
});

test("someone with no class year reads right, and calendar dates are spelled out", () => {
  const ws = emptyWorkspace();
  ws.profile = { ...ws.profile, path: "some-college", major: "Finance", school: "Texas Christian University" };
  ws.calendar = [{ id: "c1", title: "Goldman application", date: "2026-12-13", time: "", kind: "Deadline", source: "manual", notes: "" }];
  const f = knownFacts(ws, new Date("2026-12-12T12:00:00Z"));
  assert.equal(f.find((x) => x.id === "who")?.text, "Left college. Your field: Finance, Texas Christian University");
  const c = f.find((x) => x.id === "c:c1")!;
  assert.equal(c.text, "Deadline: Goldman application on Sun, Dec 13");
  assert.equal(c.source, "Calendar");
});

test("What Remy knows says how Remy may email, from Settings", () => {
  const w = emptyWorkspace();
  w.settings.notify = { deadlines: true, statusChanges: false, weeklyPlan: false };
  w.settings.nudges = "daily"; w.settings.timeZone = "America/New_York";
  assert.equal(knownFacts(w).find((f) => f.id === "reach")?.text, "Remy may email you deadline reminders and daily openings that fit, timed to your clock (New York)");
  w.settings.notify.deadlines = false; w.settings.nudges = "off";
  assert.equal(knownFacts(w).find((f) => f.id === "reach")?.text, "You turned off Remy's emails");
});

test("the timeline hears tailoring, interviews and people met", () => {
  const w = emptyWorkspace();
  w.jobs = [{ id: "j1", title: "Lab Intern", company: "UT Southwestern" } as any];
  w.applications = [{ id: "a1", jobId: "j1", createdAt: "2026-12-10T10:00:00Z" } as any];
  w.interviews = [{ id: "v1", title: "Lab Intern", company: "UT Southwestern", finishedAt: "2026-12-11T10:00:00Z" } as any];
  w.contacts = [{ id: "c1", name: "Ana Ruiz", org: "TCU", metOn: "2026-12-09" } as any];
  assert.deepEqual(timeline(w).map((t) => t.kind), ["interview", "tailor", "met"]);
});
