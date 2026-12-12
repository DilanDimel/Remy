// Community chat: requests first, the scam shield, Report, Block and the age gate.
import { test } from "node:test";
import assert from "node:assert/strict";
import { q } from "../platform/sql";
import { requestProblem, shieldOf } from "@shared/scamShield";
import { alumIdOf, confirmAlum, makeInvite, saveAlum } from "./alumni";
import { block, decline, inbox, messages, replyDays, report, reportsAdmin, send, setAge, start } from "./chat";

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
