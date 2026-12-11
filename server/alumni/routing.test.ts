// Alumni routing: Remy coaches the question, sends it to the best 3, student helpers fill in, quiet people are passed over.
import { test } from "node:test";
import assert from "node:assert/strict";
import { q } from "../platform/sql";
import { coachQuestion, fieldsOf } from "@shared/alumQuestion";
import { alumIdOf as idOf, alumMe, confirmAlum, liveAlumni, makeInvite, saveAlum } from "./alumni";
import { askQuestion, closeQuestion, monthlyThanks, myQuestions, questionsAdmin, questionsFor, removeQuestion, report, restoreQuestion, reply, routeNext, setHelper } from "./routing";
import { claimCheck } from "../ai/claims";

const good = "I'm a sophomore in finance and I've applied to three summer programs in Dallas. Should I focus on banks or Big 4 for next summer?";

test("routing: Remy coaches the question", () => {
  assert.equal(coachQuestion("any advice?").ready, false);
  assert.ok(coachQuestion("any advice?").tips.some((t) => t.id === "short"));
  assert.equal(coachQuestion(good.replace("?", ".")).ready, false, "needs a question");
  assert.equal(coachQuestion(good + " Email me at sam@example.com").ready, false, "no contact details");
  const ok = coachQuestion(good);
  assert.equal(ok.ready, true);
  assert.ok(coachQuestion("I'm a junior in marketing studying brands. Could you refer me to a job at your company please?").tips.some((t) => t.id === "referral"));
  assert.deepEqual(fieldsOf("Finance", ""), ["Finance"]);
  assert.ok(fieldsOf("Nursing").includes("Nursing") && fieldsOf("Welding").length === 0);
});

const card = (name: string, major: string, year = "2023", company = "Acme") =>
  ({ card: { name, school: "TCU", year, major, title: "Analyst", company, city: "Dallas", helps: ["Answer questions by email"], note: "", reach: "email" }, cap: 2 });

async function alum(email: string, name: string, major: string, year?: string) {
  const t = await makeInvite("Test club", "owner@remyai.org");
  const key = await confirmAlum(email, t);
  await saveAlum(key, card(name, major, year));
  return key;
}
const asker = (id: string, year = "Sophomore", fields = ["Finance"]) => ({ id, who: `${id}, ${year.toLowerCase()}, finance`, year, fields });

test("routing: best 3 alumni get it, quiet ones pass on, an answer closes the rest, caps hold", async () => {
  const keys = [
    await alum("a@x.com", "Ana Finance", "Finance", "2023"),
    await alum("b@x.com", "Ben Finance", "Finance", "2010"),
    await alum("c@x.com", "Cal Nurse", "Nursing", "2023"),
    await alum("d@x.com", "Dee Finance", "Finance", "2024"),
    await alum("e@x.com", "Eve Art", "Art", "2022"),
  ];
  await assert.rejects(askQuestion(asker("s1"), "Recruiting timeline", "help?"), /Add a line/);
  const [qs] = await askQuestion(asker("s1"), "Recruiting timeline", good);
  assert.equal(qs.waiting, 3);
  const got = async (k: string) => (await questionsFor(await idOf(k))).filter((x) => x.state === "waiting").length;
  // The three finance alumni get it first; nursing and art wait.
  assert.deepEqual(await Promise.all(keys.map(got)), [1, 1, 0, 1, 0]);
  // It counts toward their monthly cap (2 each).
  assert.equal((await alumMe(keys[0])).thisMonth, 1);
  assert.equal((await liveAlumni()).find((a) => a.name === "Ana Finance")!.left, 1);

  // Ana says not this time: it passes on to the next best right away, and her slot is free again.
  const anaQ = (await questionsFor(await idOf(keys[0])))[0];
  await reply(await idOf(keys[0]), anaQ.id, null);
  assert.equal((await alumMe(keys[0])).thisMonth, 0);
  assert.equal((await myQuestions("s1"))[0].waiting, 3);
  assert.equal((await myQuestions("s1"))[0].tried, 4);

  // Three quiet days: everyone still waiting is passed over and the rest of the pool gets it.
  await q("UPDATE alumni_routes SET at = now() - interval '4 days' WHERE state='waiting'");
  const after = (await myQuestions("s1"))[0];
  assert.equal(after.tried, 5, "only 5 alumni exist, and Ana already said no");
  assert.equal(after.waiting, 1);

  // Whoever has it answers; the others are freed and the student sees the answer.
  const holder = keys[(await Promise.all(keys.map(got))).findIndex((n) => n === 1)];
  const r = (await questionsFor(await idOf(holder)))[0];
  await assert.rejects(reply(await idOf(holder), r.id, "ok"), /few lines/);
  await assert.rejects(reply("someone-else", r.id, "This is a real answer with words."), /isn't yours/);
  await reply(await idOf(holder), r.id, "Banks recruit earlier, so start there and keep Big 4 as your fall plan.");
  const done = (await myQuestions("s1"))[0];
  assert.equal(done.answers.length, 1);
  assert.equal(done.answers[0].kind, "alum");
  assert.equal(done.waiting, 0);
  await closeQuestion("s1", done.id, "answered");
  assert.equal((await myQuestions("s1"))[0].state, "answered");
  assert.equal((await questionsFor(await idOf(holder)))[0].helped, true);
  const adm = await questionsAdmin();
  assert.equal(adm.stats.answered, 1);
});

test("routing: student helpers fill in when there aren't enough alumni, only older students in the field", async () => {
  await q("UPDATE alumni SET status='paused'");
  await assert.rejects(setHelper({ ...asker("h0", "First-year"), name: "Fay", line: "" }, true), /sophomores and up/);
  await setHelper({ ...asker("h1", "Senior"), name: "Hal", line: "Senior · Finance" }, true);
  await setHelper({ ...asker("h2", "Junior", ["Nursing"]), name: "Ivy", line: "Junior · Nursing" }, true);
  await setHelper({ ...asker("h3", "Sophomore"), name: "Jo", line: "Sophomore · Finance" }, true);
  const [qs] = await askQuestion(asker("s2", "Sophomore"), "Getting the internship", good);
  assert.equal(qs.waiting, 1, "only Hal: Ivy is another field, Jo is the same year");
  const hal = (await questionsFor("h1"))[0];
  await reply("h1", hal.id, "I got mine through the fall career fair, so go to that one first.");
  const mine = (await myQuestions("s2"))[0];
  assert.deepEqual([mine.answers[0].kind, mine.answers[0].name], ["student", "Hal"]);
  // Owners can take a question down.
  await removeQuestion(mine.id);
  assert.equal((await myQuestions("s2")).length, 0);
  assert.equal((await questionsFor("h1")).length, 0);
});

test("routing: report stops it until an owner puts it back; quiet alumni rest; thanks need email set up", async () => {
  await q("UPDATE alumni SET status='paused'");
  await q("UPDATE alumni_helpers SET active=false");
  const keys = [await alum("r1@x.com", "Rae One", "Finance"), await alum("r2@x.com", "Rio Two", "Finance"), await alum("r3@x.com", "Ros Three", "Finance"), await alum("r4@x.com", "Rue Four", "Finance")];
  const ids = await Promise.all(keys.map((k) => idOf(k)));
  const [qs] = await askQuestion(asker("s3"), "Recruiting timeline", good);
  const mine = async (i: number) => (await questionsFor(ids[i]))[0];
  const first = (await Promise.all(ids.map((id) => questionsFor(id)))).findIndex((l) => l.length > 0);
  await assert.rejects(report(ids[first], (await mine(first)).id, "bad-reason"), /Pick why/);
  await report(ids[first], (await mine(first)).id, "spam");
  assert.equal((await myQuestions("s3"))[0].state, "reported");
  assert.deepEqual(await Promise.all(ids.map(async (id) => (await questionsFor(id)).length)), [0, 0, 0, 0], "hidden from everyone");
  const adm = await questionsAdmin();
  assert.equal(adm.stats.reported, 1);
  assert.equal(adm.questions[0].report, "Spam or selling");
  await restoreQuestion(qs.id);
  const back = (await myQuestions("s3"))[0];
  assert.equal(back.state, "open");
  assert.ok(back.waiting >= 1, "sent out again to people who hadn't reported it");

  // Two questions passed quietly with no answer: that alum rests and the next one gets new questions.
  await q("UPDATE alumni_routes SET state='passed' WHERE question_id=$1", [Number(qs.id)]);
  await q("INSERT INTO alumni_routes (question_id, who, state) VALUES ($1,$2,'passed'), ($1,$2,'passed')", [Number(qs.id), ids[3]]);
  await q("UPDATE alumni SET cap=5");
  const [q2] = await askQuestion(asker("s4"), "Recruiting timeline", good);
  assert.equal((await questionsFor(ids[3])).length, 0, "the quiet alum rests");
  assert.equal(q2.waiting, 3);
  assert.equal(await routeNext(Number(q2.id)), 0, "full: nothing more to send");

  assert.equal(await monthlyThanks(new Date("2027-01-02")), 0, "no email service in tests");
  // Polish with Remy: the claims check flags an employer the student never named.
  assert.ok(claimCheck("I'm a sophomore who interned at Goldman Sachs. Should I apply to banks?", "I'm a sophomore in finance. Should I apply to banks?").length > 0);
});
