import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { readStopToken, stopHeaders, stopToken } from "./stop";
import { emptyWorkspace, ensureUser, loadWorkspace, saveWorkspace } from "../platform/db";
import { registerRoutes } from "../routes";
import { mailer } from "./email";

test("a stop link names one student and one kind, and can't be edited into another", () => {
  const t = stopToken("u-1", "digest");
  assert.deepEqual(readStopToken(t), { userId: "u-1", kind: "digest" });
  const [body, mac] = t.split(".");
  const other = Buffer.from("u-2|digest").toString("base64url");
  assert.equal(readStopToken(`${other}.${mac}`), null);
  assert.equal(readStopToken(`${body}.x${mac.slice(1)}`), null);
  assert.equal(readStopToken(""), null);
  const h = stopHeaders("remyai.org", "u-1", "matches")!;
  assert.match(h["List-Unsubscribe"], /^<https:\/\/remyai\.org\/api\/email\/stop\?t=[\w-]+\.[\w-]+>$/);
  assert.equal(h["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
});

test("the mailer passes the headers to both the main sender and the fallback", async () => {
  const seen: any[] = [];
  const bad = { transport: { sendMail: async () => { throw new Error("down"); } } as any, from: "a" };
  const ok = { transport: { sendMail: async (m: any) => { seen.push(m); } } as any, from: "b" };
  await mailer(bad, ok).send("s@x.edu", "Hi", "t", undefined, { "List-Unsubscribe": "<u>" });
  assert.equal(seen[0].headers["List-Unsubscribe"], "<u>");
});

test("opening the link changes nothing; the one-click POST turns that kind off", async (t) => {
  const app = express();
  app.use(express.json());
  const server = createServer(app);
  await registerRoutes(server, app);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => new Promise<void>((r) => server.close(() => r())));
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  await ensureUser({ id: "stop-1", kind: "supabase", name: "", email: "stop@x.edu", picture: "" });
  await saveWorkspace("stop-1", emptyWorkspace());
  const url = base + "/api/email/stop?t=" + stopToken("stop-1", "digest");
  const page = await fetch(url);
  assert.match(await page.text(), /Stop the weekly digest\?/);
  assert.equal((await loadWorkspace("stop-1")).settings.notify.weeklyPlan, emptyWorkspace().settings.notify.weeklyPlan);
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "List-Unsubscribe=One-Click" });
  assert.equal(r.status, 200);
  assert.equal((await loadWorkspace("stop-1")).settings.notify.weeklyPlan, false);
  assert.equal((await fetch(base + "/api/email/stop?t=nope", { method: "POST" })).status, 400);
});
