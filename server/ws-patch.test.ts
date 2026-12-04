// The website's saves get back only the sections that changed; the app (no ?only=changed) still gets the whole workspace.
import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { createSession, emptyWorkspace, ensureUser, loadWorkspace, saveWorkspace } from "./platform/db";
import { registerRoutes } from "./routes";

test("PUT /api/ws/:section?only=changed: the saved section plus what the save changed elsewhere, and it is stored", async (t) => {
  const app = express();
  app.use(express.json({ limit: "5mb" }));
  const server = createServer(app);
  await registerRoutes(server, app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise<void>((resolve, reject) => server.close((e) => e ? reject(e) : resolve())));
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  await ensureUser({ id: "ws-patch", kind: "guest", name: "", email: "", picture: "" });
  const ws = emptyWorkspace();
  ws.started = true;
  ws.jobs = [{ id: "j1", kind: "internship", title: "Finance Intern", company: "Acme", location: "Dallas, TX", format: "", dates: "", deadline: "2099-01-31", deadlineText: "Closes Jan 31", eligibility: [], requirements: [], summary: "", applyUrl: "https://x.test/1", sourceUrl: "https://x.test/1", sourceName: "Acme", label: "Live", checkedAt: "2026-12-01T00:00:00Z", checks: [], origin: "imported" } as any];
  ws.memory = [{ id: "m1", text: "Led the finance club", category: "experience", source: "Resume upload", status: "approved", createdAt: "2026-12-01T00:00:00Z" } as any];
  await saveWorkspace("ws-patch", ws);
  const cookie = "__Host-or_sid=" + (await createSession("ws-patch")).token;
  const put = (section: string, value: unknown, q = "") => fetch(`${base}/api/ws/${section}${q}`, { method: "PUT", headers: { Cookie: cookie, "Content-Type": "application/json" }, body: JSON.stringify({ value }) });

  // Saving an opening also puts its deadline on the calendar: both come back, the untouched sections don't.
  const r = await put("savedJobIds", ["j1"], "?only=changed");
  assert.equal(r.status, 200);
  const { patch } = await r.json() as { patch: Record<string, any> };
  assert.deepEqual(patch.savedJobIds, ["j1"]);
  assert.equal(patch.calendar.length, 1);
  assert.equal(patch.calendar[0].linkedId, "j1");
  assert.ok(patch.updatedAt);
  const stored = await loadWorkspace("ws-patch");
  assert.deepEqual(stored.savedJobIds, ["j1"]);
  assert.equal(stored.memory[0].text, "Led the finance club");

  // The next save sends back only what it changed, not the openings or the rest of the account.
  const next = await (await put("settings", { theme: "dark" }, "?only=changed")).json() as { patch: Record<string, any> };
  assert.equal(next.patch.settings.theme, "dark");
  for (const k of ["jobs", "memory", "profile", "calendar"]) assert.ok(!(k in next.patch), k);
  // Nothing changed: the section still comes back, so the page shows what's stored.
  const same = await (await put("savedJobIds", ["j1"], "?only=changed")).json() as { patch: Record<string, any> };
  assert.deepEqual(Object.keys(same.patch), ["savedJobIds"]);

  // Without the flag (the app, older pages), the whole workspace as before.
  const full = await (await put("settings", { nudges: "daily" })).json() as any;
  assert.equal(full.settings.nudges, "daily");
  assert.equal(full.jobs.length, 1);
});
