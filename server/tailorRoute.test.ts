import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Job } from "@shared/types";
import { createSession, emptyWorkspace, ensureUser, saveWorkspace } from "./platform/db";
import { FIT_RULES_VERSION } from "./jobs/fit";
import { registerRoutes } from "./routes";

// The tailoring route after it was split into tailorApplication (stage 5b): the eligibility conflict still answers 409.
test("generate: an eligibility conflict answers 409 before any AI call; reminder Not now keeps only real keys", async (t) => {
  const app = express();
  app.use(express.json());
  const server = createServer(app);
  await registerRoutes(server, app);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => new Promise<void>((r) => server.close(() => r())));
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  const job: Job = {
    id: "j1", kind: "internship", title: "Finance Intern", company: "Synthetic Co", location: "Dallas, TX", format: "On-site", dates: "", deadline: "",
    deadlineText: "", eligibility: [], requirements: [], summary: "", applyUrl: "", sourceUrl: "", sourceName: "test", label: "Student provided",
    checkedAt: new Date().toISOString(), checks: [], origin: "manual",
  };
  await ensureUser({ id: "tr-1", kind: "guest", name: "", email: "", picture: "" });
  const ws = emptyWorkspace();
  ws.openingsCheckedAt = new Date().toISOString();
  ws.jobs = [job];
  ws.resume = { doc: { sections: [], skills: [] } } as any;
  ws.fits = { j1: { at: "", by: "rules", v: FIT_RULES_VERSION, eligibility: "unlikely", eligibilityNote: "Seniors only", matched: [], gaps: [], why: "" } };
  ws.applications = [{ id: "app1", jobId: "j1", createdAt: "", gaps: [], changes: [], letter: "", letterFlags: [], letterApproved: false, personalize: [], ats: [], versions: [] }];
  await saveWorkspace("tr-1", ws);
  const cookie = "__Host-or_sid=" + (await createSession("tr-1")).token;
  const r = await fetch(base + "/api/applications/app1/generate", { method: "POST", headers: { Cookie: cookie, "Content-Type": "application/json" }, body: "{}" });
  assert.equal(r.status, 409);
  const body = await r.json() as any;
  assert.equal(body.code, "eligibility-conflict");
  assert.match(body.message, /Seniors only/);
  // Not now from a reminder email (same harness): only well-formed deadline keys are kept.
  const skip = await fetch(base + "/api/reminders/skip", { method: "POST", headers: { Cookie: cookie, "Content-Type": "application/json" }, body: JSON.stringify({ keys: ["c1:2026-11-23", "bad key", "x:notadate"] }) });
  assert.equal(skip.status, 200);
  assert.equal((await skip.json() as any).skipped, 1);
  const { loadWorkspace } = await import("./platform/db");
  assert.deepEqual((await loadWorkspace("tr-1")).reminded, ["c1:2026-11-23:soon", "c1:2026-11-23:day", "c1:2026-11-23:skip"]);
  const none = await fetch(base + "/api/reminders/skip", { method: "POST", headers: { Cookie: cookie, "Content-Type": "application/json" }, body: JSON.stringify({ keys: ["nope"] }) });
  assert.equal(none.status, 400);
  // A match email's first answer counts as a streak day on My Path; a second click doesn't add another.
  await saveWorkspace("tr-1", { ...(await loadWorkspace("tr-1")), nudges: [{ id: "n1", jobId: "j1", at: new Date().toISOString() }] });
  for (const answer of ["later", "yes"]) assert.equal((await fetch(base + "/api/nudges/n1", { method: "POST", headers: { Cookie: cookie, "Content-Type": "application/json" }, body: JSON.stringify({ answer }) })).status, 200);
  const after = await loadWorkspace("tr-1");
  assert.equal(after.nudges![0].answer, "later");
  assert.deepEqual(Object.values(after.game?.days || {}).flat(), ["email"]);
  // Clear chat: ?since keeps older messages, no since clears everything, a bad date is refused.
  await saveWorkspace("tr-1", { ...after, chat: [{ id: "m1", role: "user", text: "old", at: "2026-11-20T10:00:00Z" }, { id: "m2", role: "user", text: "test", at: "2026-11-22T07:00:00Z" }] });
  const del = (q: string) => fetch(base + "/api/chat" + q, { method: "DELETE", headers: { Cookie: cookie } });
  assert.equal((await del("?since=nope")).status, 400);
  assert.deepEqual(((await (await del("?since=2026-11-22T06:00:00Z")).json()) as any).chat.map((m: any) => m.id), ["m1"]);
  assert.deepEqual(((await (await del("")).json()) as any).chat, []);
});

// Cross-system (Dec 12): removing an opening that tailored materials use is refused; editing a base line drops the
// tailored change written for its old wording, so approval can't overwrite the student's newer words.
test("removing a started opening is refused; editing a tailored line drops its stale change", async (t) => {
  const app = express();
  app.use(express.json());
  const server = createServer(app);
  await registerRoutes(server, app);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => new Promise<void>((r) => server.close(() => r())));
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  const job = { id: "jx1", kind: "internship", title: "Analyst Intern", company: "Synthetic Co", location: "", format: "", dates: "", deadline: "", deadlineText: "", eligibility: [], requirements: [], summary: "", applyUrl: "https://example.com/a", sourceUrl: "", sourceName: "link", label: "Imported", checkedAt: new Date().toISOString(), checks: [], origin: "imported" } as unknown as Job;
  const free = { ...job, id: "jx2", applyUrl: "https://example.com/b" } as Job;
  await ensureUser({ id: "tr-2", kind: "guest", name: "", email: "", picture: "" });
  const ws = emptyWorkspace();
  ws.openingsCheckedAt = new Date().toISOString();
  ws.jobs = [job, free];
  ws.savedJobIds = ["jx2"];
  const doc = { contact: {}, sections: [{ id: "s1", heading: "Experience", entries: [{ id: "e1", role: "Intern", org: "A", dates: "", bullets: [{ id: "b1", text: "Built a model" }] }] }], skills: [] };
  ws.resume = { fileName: "r.pdf", uploadedAt: "2026-12-01T00:00:00Z", rawText: "", parsedBy: "rules", doc, skills: [] } as any;
  const change = { id: "c1", bulletId: "b1", entryLabel: "", original: "Built a model", revised: "Built a valuation model", requirementId: "r1", requirementQuote: "", reason: "", evidence: "", status: "accepted", flags: [] };
  ws.applications = [{ id: "app2", jobId: "jx1", createdAt: "", generatedAt: "2026-12-02T00:00:00Z", gaps: [], changes: [change as any], letter: "", letterFlags: [], letterApproved: false, personalize: [], ats: [], versions: [] }];
  await saveWorkspace("tr-2", ws);
  const cookie = "__Host-or_sid=" + (await createSession("tr-2")).token;
  const h = { Cookie: cookie, "Content-Type": "application/json" };
  assert.equal((await fetch(base + "/api/jobs/jx1", { method: "DELETE", headers: h })).status, 409);
  const ok = await fetch(base + "/api/jobs/jx2", { method: "DELETE", headers: h });
  assert.equal(ok.status, 200);
  assert.deepEqual(((await ok.json()) as any).savedJobIds, []);
  const edited = JSON.parse(JSON.stringify(doc));
  edited.sections[0].entries[0].bullets[0].text = "Built a three-statement model in Excel";
  const r = await fetch(base + "/api/resume/doc", { method: "PUT", headers: h, body: JSON.stringify({ doc: edited }) });
  assert.equal(r.status, 200);
  const a = ((await r.json()) as any).applications[0];
  assert.deepEqual(a.changes, []);
  assert.match(a.staleReason, /1 suggested change was/);
});
