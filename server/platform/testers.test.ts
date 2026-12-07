// My Path testers (Dec 7): beta-form applicants are testers, others aren't until an owner or the invite link adds them,
// first versions alternate, answers are saved once, and only owners see the list. Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { createSession, emptyWorkspace, ensureUser, saveWorkspace } from "./db";
import { registerRoutes } from "../routes";
import { q } from "./sql";

process.env.OWNER_EMAILS = (process.env.OWNER_EMAILS ? process.env.OWNER_EMAILS + "," : "") + "boss@testers.test";

test("My Path testers: who's in, invite link, alternating start, one answer, owners-only list", async (t) => {
  const app = express();
  app.use(express.json());
  const server = createServer(app);
  await registerRoutes(server, app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))));
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  const call = async (cookie: string, method: string, path: string, body?: unknown) => {
    const r = await fetch(base + path, { method, headers: { Cookie: cookie, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, data: (await r.json()) as any };
  };
  const account = async (id: string, email: string) => {
    await ensureUser({ id, kind: "supabase", email, name: "", picture: "" });
    const ws = emptyWorkspace();
    ws.openingsCheckedAt = new Date().toISOString();
    await saveWorkspace(id, ws);
    return "__Host-or_sid=" + (await createSession(id)).token;
  };
  await q("INSERT INTO beta_applications (email, name, status) VALUES ('applied@testers.test', 'A', 'accepted') ON CONFLICT (email) DO NOTHING");
  const boss = await account("sb:t-boss", "boss@testers.test");
  const applied = await account("sb:t-applied", "applied@testers.test");
  const other = await account("sb:t-other", "other@testers.test");
  const third = await account("sb:t-third", "third@testers.test");

  assert.equal((await call(applied, "GET", "/api/me")).data.me.tester, true);
  assert.equal((await call(other, "GET", "/api/me")).data.me.tester, undefined);
  assert.equal((await call(other, "POST", "/api/testers/start")).status, 403);
  assert.equal((await call(other, "GET", "/api/admin/testers")).status, 403);

  // The invite link: a wrong code fails, the right one makes them a tester.
  const link = (await call(boss, "GET", "/api/admin/testers")).data.link as string;
  const code = new URL(link).searchParams.get("tester")!;
  assert.equal((await call(other, "POST", "/api/testers/join", { code: "nope-nope" })).status, 400);
  assert.equal((await call(other, "POST", "/api/testers/join", { code })).status, 200);
  assert.equal((await call(other, "GET", "/api/me")).data.me.tester, true);

  // Half start on each version; starting twice keeps the first pick.
  const a = (await call(applied, "POST", "/api/testers/start")).data.pathTest.first;
  const b = (await call(other, "POST", "/api/testers/start")).data.pathTest.first;
  assert.notEqual(a, b);
  assert.equal((await call(applied, "POST", "/api/testers/start")).data.pathTest.first, a);

  // One answer, checked.
  assert.equal((await call(applied, "POST", "/api/testers/answer", { pick: "new", sure: 9 })).status, 400);
  const ans = await call(applied, "POST", "/api/testers/answer", { pick: "before", sure: 4, why: "Tabs were easier" });
  assert.equal(ans.data.pathTest.answer.pick, "before");

  // Owners: a switched-off tester stays off even with the old link; a renewed link stops the old one.
  await call(boss, "POST", "/api/admin/testers", { email: "applied@testers.test", on: false });
  assert.equal((await call(applied, "GET", "/api/me")).data.me.tester, undefined);
  await call(boss, "POST", "/api/admin/testers", { renew: true });
  assert.equal((await call(third, "POST", "/api/testers/join", { code })).status, 400);
  const o = (await call(boss, "GET", "/api/admin/testers")).data;
  assert.equal(o.picks.before >= 1, true);
  assert.equal(o.people.some((p: any) => p.email === "applied@testers.test" && !p.tester), true);
});
