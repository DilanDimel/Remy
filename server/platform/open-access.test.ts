// Instant access (Nov 24): one owner switch lets anyone sign in during the beta, with a daily cap on tailoring, Beta
// Insider invites and the open terms; switching it off goes back to apply-first. Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { aiAllowed, createSession, emptyWorkspace, ensureUser, loadWorkspace, newSigninCode, saveWorkspace } from "./db";
import { registerRoutes } from "../routes";
import { heavyKind, TAILOR_PER_DAY, saveInsider } from "./beta";
import { BETA_TERMS_VERSION, OPEN_TERMS_VERSION, insiderSurveyDue, termsFor } from "../../shared/beta";
import { pinsOf } from "../../shared/pins";

process.env.OWNER_EMAILS = "boss@open.test";

test("open access: owners flip it, anyone signs in, terms and insider follow, and it switches back", async (t) => {
  const flag = process.env.OR_BETA_ONLY;
  process.env.OR_BETA_ONLY = "true";
  t.after(() => { if (flag === undefined) delete process.env.OR_BETA_ONLY; else process.env.OR_BETA_ONLY = flag; });
  const app = express();
  app.use(express.json());
  const server = createServer(app);
  await registerRoutes(server, app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))));
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  async function call(cookie: string, method: string, path: string, body?: unknown) {
    const r = await fetch(base + path, { method, headers: { Cookie: cookie, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, data: (await r.json()) as any };
  }
  async function account(id: string, email: string, visits: string[] = []) {
    await ensureUser({ id, kind: "supabase", email, name: "", picture: "" });
    const ws = emptyWorkspace();
    ws.profile.major = "Finance";
    ws.openingsCheckedAt = new Date().toISOString(); // no outbound searches in this test
    ws.visits = visits;
    await saveWorkspace(id, ws);
    return "__Host-or_sid=" + (await createSession(id)).token;
  }
  const boss = await account("sb:open-boss", "boss@open.test");
  const signIn = async (email: string) => call("", "POST", "/api/auth/email/verify", { email, code: await newSigninCode(email) });

  // Closed (today): strangers are turned away, students can't flip the switch or join Insider.
  let cfg = (await call("", "GET", "/api/config")).data.beta;
  assert.deepEqual([cfg.on, cfg.open], [true, false]);
  assert.equal((await signIn("new.student@open.test")).data.code, "beta");
  assert.equal((await call(boss, "POST", "/api/beta/agree", { version: OPEN_TERMS_VERSION })).status, 409);
  assert.equal((await call(boss, "POST", "/api/beta/agree", { version: BETA_TERMS_VERSION })).status, 200);
  assert.equal((await call(boss, "POST", "/api/admin/beta/open", { open: "yes" })).status, 400);

  // Open: config says so, a brand-new email signs straight in, and the open terms are the ones to agree to.
  const opened = await call(boss, "POST", "/api/admin/beta/open", { open: true });
  assert.equal(opened.status, 200);
  assert.deepEqual([opened.data.on, opened.data.open], [false, true]);
  cfg = (await call("", "GET", "/api/config")).data.beta;
  assert.deepEqual([cfg.on, cfg.open], [false, true]);
  const fresh = await signIn("new.student@open.test");
  assert.equal(fresh.status, 200);
  assert.equal(fresh.data.me.email, "new.student@open.test");
  const student = await account("sb:open-student", "kid@open.test", ["2026-11-20", "2026-11-21", "2026-11-22"]);
  assert.equal((await call(student, "POST", "/api/admin/beta/open", { open: false })).status, 403);
  assert.equal((await call(student, "POST", "/api/beta/agree", { version: BETA_TERMS_VERSION })).status, 409);
  assert.equal((await call(student, "POST", "/api/beta/agree", { version: OPEN_TERMS_VERSION })).data.betaAgreed.version, OPEN_TERMS_VERSION);

  // Beta Insider is off (Dec 4): a list tester doesn't auto-join, a regular can't join, no survey is ever due.
  assert.equal((await call(boss, "POST", "/api/admin/beta", { emails: "tester@open.test", note: "Cohort 1" })).status, 200);
  const tester = await account("sb:open-tester", "tester@open.test");
  assert.equal((await call(tester, "GET", "/api/me")).data.workspace.insider, undefined);
  assert.equal((await call(student, "POST", "/api/insider", { answers: { goal: "A finance internship" } })).status, 400);
  assert.equal(insiderSurveyDue({ insider: { joinedAt: "2026-01-01" } }, "2026-12-04"), false);
  // Saved insider status stays readable for owners on the Students tab, one row per email.
  await saveInsider("kid@open.test", { name: "Kid", school: "TCU", major: "", classYear: "" }, { goal: "A finance internship" });
  assert.equal((await call(student, "GET", "/api/admin/students")).status, 403);
  const kid = (await call(boss, "GET", "/api/admin/students")).data.people.filter((r: any) => r.email === "kid@open.test");
  assert.deepEqual([kid.length, kid[0].goal, kid[0].school], [1, "A finance internship", "TCU"]);

  // Back to invite-only: the stranger's new account is stopped again.
  const closed = await call(boss, "POST", "/api/admin/beta/open", { open: false });
  assert.deepEqual([closed.data.on, closed.data.open], [true, false]);
  assert.equal((await call("", "POST", "/api/auth/email/verify", { email: "x@open.test", code: await newSigninCode("x@open.test") })).data.code, "beta");
});

test("tailoring has its own daily cap; other AI calls don't count toward it", async () => {
  assert.equal(heavyKind("Tailor for Deloitte"), "tailor");
  assert.equal(heavyKind("Fix rewrites for Deloitte"), "");
  const cap = { kind: "tailor", max: TAILOR_PER_DAY, message: "cap" };
  await ensureUser({ id: "sb:cap", kind: "supabase", email: "cap@open.test", name: "", picture: "" });
  await aiAllowed("sb:cap"); // an ordinary call
  // Space the calls past the per-minute burst limit by backdating them.
  const { q } = await import("./sql");
  for (let i = 0; i < TAILOR_PER_DAY; i++) {
    assert.equal((await aiAllowed("sb:cap", false, cap)).ok, true);
    await q("UPDATE ai_usage SET at = now() - interval '2 minutes' WHERE user_id = 'sb:cap'");
  }
  const blocked = await aiAllowed("sb:cap", false, cap);
  assert.deepEqual(blocked, { ok: false, message: "cap" });
  assert.equal((await aiAllowed("sb:cap")).ok, true); // other AI still works
});

test("open terms and the insider survey schedule", () => {
  assert.notEqual(termsFor(true).version, termsFor(false).version);
  assert.equal(termsFor(true).terms.length, termsFor(false).terms.length);
  assert.match(termsFor(true).terms[1], /free during the beta/);
  assert.doesNotMatch(termsFor(true).terms.join(" "), /invite-only/);
  // Beta Insider is off (Dec 4): nothing is ever due, however long ago they joined.
  assert.equal(insiderSurveyDue({ insider: { joinedAt: "2026-11-01", surveyAt: "2026-11-20" } }, "2026-12-04"), false);
  assert.equal(insiderSurveyDue({}, "2026-12-04"), false);
});
