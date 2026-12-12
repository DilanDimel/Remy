import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import express from "express";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { blockOf, blocksOf, resendSigned } from "./bounces";
import { mailer } from "./email";
import { emptyWorkspace, ensureUser, loadWorkspace, saveWorkspace } from "../platform/db";
import { registerRoutes } from "../routes";

const secret = "whsec_" + Buffer.from("test-secret-0123456789").toString("base64");
const sign = (raw: string, id = "msg_1", ts = String(Math.floor(Date.now() / 1000))) => ({
  "svix-id": id, "svix-timestamp": ts,
  "svix-signature": "v1," + crypto.createHmac("sha256", Buffer.from("test-secret-0123456789")).update(`${id}.${ts}.${raw}`).digest("base64"),
});

test("only hard bounces and spam complaints block an address", () => {
  assert.deepEqual(blocksOf({ type: "email.complained", data: { to: ["A@X.edu"], subject: "Your week" } }), [{ email: "a@x.edu", kind: "complained", detail: "Your week" }]);
  assert.equal(blocksOf({ type: "email.bounced", data: { to: ["a@x.edu"], bounce: { type: "Permanent", message: "no such user" } } })[0].kind, "bounced");
  assert.deepEqual(blocksOf({ type: "email.bounced", data: { to: ["a@x.edu"], bounce: { type: "Transient" } } }), []);
  assert.deepEqual(blocksOf({ type: "email.delivered", data: { to: ["a@x.edu"] } }), []);
  assert.deepEqual(blocksOf(null), []);
});

test("the Resend signature must match the exact body", () => {
  const raw = JSON.stringify({ type: "email.complained" });
  assert.ok(resendSigned(secret, sign(raw), Buffer.from(raw)));
  assert.ok(!resendSigned(secret, sign(raw), Buffer.from(raw + " ")));
  assert.ok(!resendSigned(secret, sign(raw, "msg_1", "1000"), Buffer.from(raw)), "old timestamps are refused");
});

test("a refused address is sent through the fallback first", async () => {
  const seen: string[] = [];
  const s = (name: string) => ({ transport: { sendMail: async () => { seen.push(name); } } as any, from: name });
  await mailer(s("resend"), s("gmail")).send("a@x.edu", "Code", "t", undefined, undefined, true);
  await mailer(s("resend"), s("gmail")).send("a@x.edu", "Code", "t");
  assert.deepEqual(seen, ["gmail", "resend"]);
});

test("a spam complaint blocks the address and turns off that student's automatic emails", async (t) => {
  process.env.RESEND_WEBHOOK_SECRET = secret;
  t.after(() => { delete process.env.RESEND_WEBHOOK_SECRET; });
  const app = express();
  app.use(express.json({ verify: (req: any, _r, buf) => { req.rawBody = buf; } }));
  const server = createServer(app);
  await registerRoutes(server, app);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => new Promise<void>((r) => server.close(() => r())));
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  await ensureUser({ id: "spam-1", kind: "supabase", name: "", email: "spam@x.edu", picture: "" });
  await saveWorkspace("spam-1", emptyWorkspace());
  const raw = JSON.stringify({ type: "email.complained", data: { to: ["spam@x.edu"], subject: "Your week with Remy" } });
  const bad = await fetch(base + "/api/email/events", { method: "POST", headers: { "content-type": "application/json", ...sign(raw), "svix-signature": "v1,AAAA" }, body: raw });
  assert.equal(bad.status, 401);
  assert.equal(await blockOf("spam@x.edu"), null);
  const ok = await fetch(base + "/api/email/events", { method: "POST", headers: { "content-type": "application/json", ...sign(raw) }, body: raw });
  assert.equal(ok.status, 200);
  assert.equal(await blockOf("SPAM@x.edu"), "complained");
  const ws = await loadWorkspace("spam-1");
  assert.equal(ws.settings.notify?.weeklyPlan, false);
  assert.equal(ws.settings.notify?.deadlines, false);
  assert.equal(ws.settings.nudges, "off");
});
