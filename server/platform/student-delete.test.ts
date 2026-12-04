// Admin → Students "Delete account" (Dec 4): the person really goes, the team can't be deleted, students can't call it.
import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { createSession, emptyWorkspace, ensureUser, saveWorkspace, hasWorkspace } from "./db";
import { registerRoutes } from "../routes";
import { q } from "./sql";

process.env.OWNER_EMAILS = "founder@del.test";

test("owner deletes a student: account, workspace, application and list row all go", async (t) => {
  const app = express();
  app.use(express.json());
  const server = createServer(app);
  await registerRoutes(server, app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))));
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  const call = async (method: string, path: string, headers: Record<string, string> = {}) => {
    const r = await fetch(base + path, { method, headers: { "Content-Type": "application/json", ...headers } });
    return { status: r.status, data: (await r.json()) as any };
  };
  await ensureUser({ id: "sb:del-founder", kind: "supabase", email: "founder@del.test", name: "", picture: "" });
  await saveWorkspace("sb:del-founder", emptyWorkspace());
  const owner = { Cookie: "__Host-or_sid=" + (await createSession("sb:del-founder")).token };
  await ensureUser({ id: "sb:del-student", kind: "supabase", email: "gone@del.test", name: "", picture: "" });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
  await saveWorkspace("sb:del-student", { ...emptyWorkspace(), visits: [today] } as any);
  const student = { Cookie: "__Host-or_sid=" + (await createSession("sb:del-student")).token };
  await q("INSERT INTO beta_list (email, note, added_by) VALUES ('gone@del.test', '', 'x') ON CONFLICT DO NOTHING");
  await q("INSERT INTO beta_applications (email, name) VALUES ('applicant@del.test', 'Applicant') ON CONFLICT DO NOTHING");

  assert.equal((await call("DELETE", "/api/admin/students/gone%40del.test", student)).status, 403);
  const before = (await call("GET", "/api/admin/students", owner)).data.weeks.at(-1);
  assert.ok(before.active >= 1 && before.signups >= 1, "this week's sign-up and visit are counted");
  assert.equal((await call("DELETE", "/api/admin/students/founder%40del.test", owner)).status, 400);

  const r = await call("DELETE", "/api/admin/students/Gone%40del.test", owner);
  assert.equal(r.status, 200);
  assert.equal(r.data.deleted, 1);
  assert.equal(r.data.weeks.length, 8); // sign-ups and weekly users, last 8 weeks
  assert.ok(r.data.weeks.every((w: any) => w.total >= w.signups && w.active >= 0));
  assert.ok(!r.data.people.some((p: any) => p.email === "gone@del.test"));
  assert.equal(await hasWorkspace("sb:del-student"), false);
  assert.equal((await q("SELECT 1 FROM beta_list WHERE email = 'gone@del.test'")).length, 0);
  assert.equal((await call("GET", "/api/me", student)).data?.me?.id === "sb:del-student", false);

  // Someone who only applied (no account) goes too.
  const a = await call("DELETE", "/api/admin/students/applicant%40del.test", owner);
  assert.equal(a.data.deleted, 0);
  assert.ok(!a.data.people.some((p: any) => p.email === "applicant@del.test"));
});
