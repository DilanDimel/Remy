import { test } from "node:test";
import assert from "node:assert/strict";
process.env.OWNER_EMAILS = "owner@push.test";
import { emptyWorkspace, ensureUser, loadWorkspace, saveWorkspace } from "../platform/db";
import { isPushToken, sendPush, sendPushes, urgentPush } from "./push";

const T1 = "ExponentPushToken[abcdefghij123]", T2 = "ExpoPushToken[zyxwvutsrq987]";
function ws() {
  const w = emptyWorkspace();
  w.onboarding.done = true;
  w.push = { tokens: [T1] };
  w.calendar = [
    { id: "c1", title: "Chevron Finance Intern", date: "2026-11-23", time: "", kind: "Deadline", source: "test" },
    { id: "c2", title: "Far away", date: "2026-11-30", time: "", kind: "Deadline", source: "test" },
  ] as any;
  return w;
}

test("isPushToken takes Expo tokens only", () => {
  assert.ok(isPushToken(T1) && isPushToken(T2));
  assert.ok(!isPushToken("abc") && !isPushToken("ExpoPushToken[]") && !isPushToken(5));
});

test("urgentPush: a deadline today or tomorrow, once per deadline, once a day, honouring Not now and the reminders switch", () => {
  const w = ws();
  const p = urgentPush(w, "2026-11-22")!;
  assert.equal(p.msg.title, "Chevron Finance Intern closes tomorrow");
  assert.equal(p.msg.url, "/calendar");
  w.push!.sent = [{ key: p.key, day: "2026-11-22", at: "" }];
  assert.equal(urgentPush(w, "2026-11-22"), null, "one a day");
  assert.equal(urgentPush(w, "2026-11-23"), null, "not twice for the same deadline");
  w.push!.sent = [];
  w.reminded = ["c1:2026-11-23:skip"];
  assert.equal(urgentPush(w, "2026-11-22"), null, "Not now in a reminder email");
  w.reminded = [];
  w.settings.notify.deadlines = false;
  assert.equal(urgentPush(w, "2026-11-22"), null, "deadline reminders off");
  w.settings.notify.deadlines = true;
  w.push = { tokens: [] };
  assert.equal(urgentPush(w, "2026-11-22"), null, "no phone");
});

test("sendPush posts one message per token and reports tokens that are gone", async () => {
  let body: any[] = [];
  const post = (async (_u: string, init: any) => {
    body = JSON.parse(init.body);
    return { ok: true, json: async () => ({ data: [{ status: "ok" }, { status: "error", details: { error: "DeviceNotRegistered" } }] }) };
  }) as any;
  const r = await sendPush([T1, T2, "junk"], { title: "Hi", body: "There", url: "/tracker" }, post);
  assert.equal(body.length, 2, "junk tokens are never sent");
  assert.equal(body[0].data.url, "/tracker");
  assert.deepEqual(r, { ok: 1, gone: [T2] });
});

test("sendPushes: owners only while the switch is held, quiet at night, drops gone tokens, records the send", async () => {
  for (const [id, email] of [["pu-owner", "owner@push.test"], ["pu-student", "student@push.test"]] as const) {
    await ensureUser({ id, kind: "supabase", email, name: "", picture: "" });
    const w = ws(); w.visits = ["2026-11-21"]; w.push = { tokens: [T1, T2] };
    await saveWorkspace(id, w);
  }
  const calls: string[][] = [];
  const send = async (tokens: string[]) => { calls.push(tokens); return { ok: 1, gone: [T2] }; };
  assert.equal(await sendPushes("2026-11-08", "2026-11-22", 23, send), 0, "no pushes after 10pm");
  assert.equal(calls.length, 0);
  assert.equal(await sendPushes("2026-11-08", "2026-11-22", 9, send), 1);
  assert.equal(calls.length, 1, "the student gets nothing while push is owners-only");
  const o = (await loadWorkspace("pu-owner")).push!;
  assert.deepEqual(o.tokens, [T1]);
  assert.equal(o.sent![0].key, "c1:2026-11-23");
  assert.equal(await sendPushes("2026-11-08", "2026-11-22", 10, send), 0, "one a day");
});
