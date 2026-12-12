// Community chat: requests first, the scam shield, Report, Block and the age gate.
import { test } from "node:test";
import assert from "node:assert/strict";
import { q } from "../platform/sql";
import { requestProblem, shieldOf } from "@shared/scamShield";
import { alumIdOf, confirmAlum, makeInvite, saveAlum } from "./alumni";
import { block, decline, helpersFor, inbox, messages, replyDays, report, reportsAdmin, send, setAge, sideOf, start, startHelper, transcript } from "./chat";

test("scam shield: stops codes, money, private details and fake checks; warns on other apps, phones and odd links", () => {
  for (const s of ["Send me the verification code you just got", "What's your SSN so HR can set you up?", "Buy two Apple gift cards and send photos",
    "Pay the $50 training fee first", "Deposit this check and send back the difference", "Send your bank account and routing number"])
    assert.equal(shieldOf(s).level, "stop", s);
  for (const s of ["Let's move to Telegram", "Text me at 817-555-0134", "Apply here bit.ly/3xYz", "Hired today, no interview needed"])
    assert.equal(shieldOf(s).level, "warn", s);
  for (const s of ["Happy to look at your resume before Friday.", "My first lab job came from their summer research program.",
    "I paid my way through school with a campus job.", "The code review process at my team is pretty relaxed.", "I check my email twice a day."])
    assert.equal(shieldOf(s).level, "ok", s);
  assert.ok(requestProblem("see https://x.com"));
  assert.ok(requestProblem("email me at a@b.com"));
  assert.ok(requestProblem("call 817 555 0134"));
  assert.equal(requestProblem("Hi Priya, could I ask how you got your first lab job?"), "");
});

async function alum(email: string) {
  const key = await confirmAlum(email, await makeInvite("Test club", "owner@remyai.org"));
  await saveAlum(key, { card: { name: "Priya Shah", school: "TCU", year: "2022", major: "Biology", title: "Research associate", company: "UTSW", city: "Dallas", helps: ["Answer questions by email"], note: "", reach: "email" }, cap: 3 });
  await q("UPDATE alumni SET status='live' WHERE email=$1", [email]);
  return { key, id: await alumIdOf(key) };
}

test("chat: age gate, request, reply, shield, report, block, delete", async () => {
  const a = await alum("priya-chat@example.com");
  const s = { id: "sb:chat-1", who: "Maya, sophomore, Biology" };
  await assert.rejects(start(s, a.id, "Hi Priya, could I ask how you got your first lab job?"), /18 or older first/);
  await setAge(s.id, false);
  await assert.rejects(start(s, a.id, "Hi Priya, could I ask how you got your first lab job?"), /18 and older/);
  await setAge(s.id, true);
  await assert.rejects(start(s, a.id, "Hi, see https://my-site.com"), /text only/);
  const t = await start(s, a.id, "Hi Priya, could I ask how you got your first lab job?");
  await assert.rejects(start(s, a.id, "Again?"), /already have a conversation/);
  // One message until they reply.
  await assert.rejects(send("student", s.id, t.id, "Hello?"), /once they reply/);
  let si = await inbox("student", s.id);
  assert.equal(si.threads[0].request, true);
  assert.equal(si.threads[0].name, "Priya Shah");
  let ai = await inbox("alum", a.id);
  assert.equal(ai.threads[0].unread, 1);
  assert.equal(ai.threads[0].name, "Maya");
  // The alum replies: the request opens; the student sees it unread, with no "Seen" anywhere.
  await send("alum", a.id, t.id, "Of course! Mine came from their summer research program.");
  si = await inbox("student", s.id);
  assert.equal(si.threads[0].state, "open");
  assert.equal(si.threads[0].unread, 1);
  await send("student", s.id, t.id, "Thanks! Here's the posting: https://utsw.edu/jobs/123");
  // A scam message is hidden for the reader and filed for owners.
  await send("alum", a.id, t.id, "Before we talk, send me the verification code you just got.");
  const m = await messages("student", s.id, t.id);
  const last = m.messages[m.messages.length - 1];
  assert.equal(last.shield, "stop");
  assert.ok(last.warn[0].includes("code"));
  assert.equal(m.thread.unread, 0);
  assert.equal((await messages("alum", a.id, t.id)).messages.at(-1)!.shield, "ok", "the sender sees their own message plainly");
  let r = await reportsAdmin();
  assert.equal(r.open, 1);
  assert.equal(r.reports[0].by, "shield");
  // Report blocks by default; the alum can't write, the student can unblock.
  await report("student", s.id, t.id, "Asked for money, a code or private details", "Asked for my code", last.id);
  r = await reportsAdmin();
  assert.equal(r.open, 2);
  assert.ok(r.reports.find((x) => x.by === "student")!.messages.some((x) => x.reported));
  await assert.rejects(send("alum", a.id, t.id, "Hello?"), /can't reply/);
  assert.equal((await messages("student", s.id, t.id)).thread.blocked, "me");
  await block("student", s.id, t.id, false);
  await send("alum", a.id, t.id, "Sorry about that.");
  // Someone else's thread is out of reach.
  await assert.rejects(messages("student", "sb:other", t.id), /isn't here/);
  // The alum can decline a new request.
  const s2 = { id: "sb:chat-2", who: "Jordan, junior, Nursing" };
  await setAge(s2.id, true);
  const t2 = await start(s2, a.id, "Hi! What's the first year like?");
  await decline(a.id, t2.id);
  assert.match((await inbox("student", s2.id)).threads[0].why, /can't chat right now/);
  assert.equal(await replyDays(a.id), 1);
});

test("chat with a student a step ahead: helpers only, requests first, the helper's side, under-18 helpers closed", async () => {
  await q("INSERT INTO alumni_helpers (student_id, name, year, fields, line, active) VALUES ('sb:hj', 'Jordan Lee', 'Junior', 'health', 'Junior · Nursing', true), ('sb:hf', 'Fresh', 'Freshman', 'health', 'Freshman', true), ('sb:hk', 'Kid', 'Senior', 'health', 'Senior', true)");
  const me = { id: "sb:asker", who: "Maya, sophomore, nursing", year: "Sophomore" };
  await setAge(me.id, true);
  await setAge("sb:hk", false); // a helper who said they're under 18 isn't offered
  const list = await helpersFor({ id: me.id, year: me.year, fields: ["health"] });
  assert.deepEqual(list.map((h) => h.name), ["Jordan Lee"], "only helpers further along, never under 18");
  assert.ok(!list[0].key.includes("sb:"), "younger students never see the helper's account id");
  await assert.rejects(startHelper(me, list[0].key, "Hi Jordan, add me at maya@x.com"), /email/i);
  const r = await startHelper(me, list[0].key, "Hi Jordan, I'm a sophomore in nursing. How did you pick your clinical placement?");
  await assert.rejects(startHelper(me, list[0].key, "Hi again"), /already/);
  assert.equal((await helpersFor({ id: me.id, year: me.year, fields: ["health"] }))[0].had, r.id);
  // The helper sees it in their own inbox only after their 18+ answer, on the receiving side.
  assert.equal((await inbox("student", "sb:hj")).threads.length, 0);
  await setAge("sb:hj", true);
  const hb = await inbox("student", "sb:hj");
  assert.equal(hb.threads.length, 1);
  assert.equal(hb.threads[0].role, "helper");
  assert.equal(hb.threads[0].request, true);
  assert.equal(await sideOf("sb:hj", r.id), "alum");
  assert.equal(await sideOf(me.id, r.id), "student");
  await assert.rejects(sideOf("sb:other", r.id), /isn't here/);
  await send("alum", "sb:hj", r.id, "I asked my advisor early and listed three units I liked.");
  const mine = await inbox("student", me.id);
  assert.equal(mine.threads[0].peer, "student");
  assert.equal(mine.threads[0].name, "Jordan Lee");
  assert.equal(mine.threads[0].state, "open");
  const tr = await transcript("student", me.id, r.id);
  assert.deepEqual(tr.lines.map((l) => l.me), [true, false]);
  // A helper can say no to a new request; a helper who says they're under 18 closes requests waiting for them.
  await q("INSERT INTO alumni_helpers (student_id, name, year, fields, line, active) VALUES ('sb:hs', 'Sam', 'Senior', 'health', 'Senior', true)");
  const s2 = await startHelper(me, (await helpersFor({ id: me.id, year: me.year, fields: ["health"] })).find((h) => h.name === "Sam")!.key, "Hi Sam, what did your first year of nursing school feel like?");
  await setAge("sb:hs", false);
  assert.equal((await messages("student", me.id, s2.id)).thread.state, "declined");
  await assert.rejects(decline("sb:hj", r.id), /already replied/);
  assert.ok((await reportsAdmin()).reports.every((x) => typeof x.alum === "string"));
});
