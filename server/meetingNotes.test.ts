import { test } from "node:test";
import assert from "node:assert/strict";
import { applyRead, cleanRead, historyOf, isPrivate, matchContact, openPromises, personStats, type MeetingRead } from "@shared/meetingNotes";
import type { Contact } from "@shared/types";

const notes = `Speaker 1: Hi, I'm Marcus Lee, second-year analyst in the Dallas office at JPMorgan.
Speaker 2: Nice to meet you! I'm a sophomore in finance.
Speaker 1: Sophomore insight day apps close January fifteenth, put my name in the referral box. My email is marcus.lee@jpm.com.
Speaker 1: Honestly I've been sick all week and my wife is pregnant, so it's been a lot.
Speaker 3: Good to see you again, I'm Sarah Kim from Goldman Sachs. Send me your updated resume this weekend.`;
const meta = { title: "TCU Spring Career Fair", on: "2026-12-09", minutes: 47, source: "Your Granola notes" };
const raw = {
  title: "TCU Spring Career Fair",
  people: [
    { name: "Marcus Lee", title: "Analyst", org: "JPMorgan", email: "marcus.lee@jpm.com", topics: ["Sophomore insight day", "His wife is pregnant"], worth: ["Apps close Jan 15", "He has been sick"], promises: [], quote: "second-year analyst in the Dallas office at JPMorgan" },
    { name: "Sarah Kim", org: "Goldman Sachs", topics: ["Updated resume"], promises: [{ who: "me", text: "Send updated resume this weekend" }], worth: [], quote: "I'm Sarah Kim, recruiting lead for all of Texas" },
    { name: "Speaker 2", topics: [] },
    { name: "marcus lee", topics: [] },
  ],
  steps: [{ title: "Apply to JPMorgan Sophomore Insight Day", due: "2027-01-15", quote: "apps close January fifteenth, put my name in the referral box" }, { title: "Ask about therapy benefits" }],
  log: "Went to the TCU Spring Career Fair and met recruiters from JPMorgan and Goldman Sachs.",
  leftOut: 1,
};

test("keeps only real quotes and work facts, drops private details and duplicates", () => {
  const r = cleanRead(raw, notes, meta);
  assert.equal(r.people.length, 2); // "Speaker 2" and the repeated Marcus are dropped
  assert.equal(r.people[0].quote, "second-year analyst in the Dallas office at JPMorgan");
  assert.equal(r.people[1].quote, undefined, "a quote that isn't in the notes is dropped");
  assert.deepEqual(r.people[0].topics, ["Sophomore insight day"]);
  assert.deepEqual(r.people[0].worth, ["Apps close Jan 15"]);
  assert.equal(r.people[0].email, "marcus.lee@jpm.com");
  assert.equal(r.steps.length, 1, "a private to-do is dropped");
  assert.equal(r.steps[0].due, "2027-01-15");
  assert.equal(r.leftOut, 1 + 2 + 0, "private lines are counted as left out");
  assert.equal(r.minutes, 47); assert.equal(r.on, "2026-12-09");
  assert.ok(isPrivate("she mentioned her divorce") && !isPrivate("apps open Jan 6"));
  // An email the notes never said is not kept (the AI can't invent one).
  assert.equal(cleanRead({ people: [{ name: "Ava Chen", email: "ava@wf.com" }] }, notes, meta).people[0].email, undefined);
});

const sarah: Contact = { id: "c1", name: "Sarah Kim", title: "Campus Recruiter", org: "Goldman Sachs", email: "", why: "", tags: [], label: "Student provided" as any, met: "TCU fall career fair", metOn: "2026-10-07" };

test("matches a known person and saves approved lines as contacts, history, to-dos and a Log entry", () => {
  const r: MeetingRead = cleanRead(raw, notes, meta);
  assert.equal(matchContact(r.people[1], [sarah])?.id, "c1");
  assert.equal(matchContact({ name: "Sarah Jones" }, [sarah]), undefined);
  let n = 0;
  const out = applyRead({ contacts: [sarah], tasks: [], log: [] }, r, { people: ["new", "c1"], steps: [true], log: true }, (p) => `${p}${++n}`, "2026-12-10T12:00:00Z");
  assert.equal(out.contacts.length, 2);
  const marcus = out.contacts.find((c) => c.name === "Marcus Lee")!;
  assert.equal(marcus.org, "JPMorgan"); assert.equal(marcus.metOn, "2026-12-09"); assert.equal(marcus.history![0].where, "TCU Spring Career Fair");
  assert.equal(out.contacts[0].history![0].promises![0].text, "Send updated resume this weekend");
  assert.equal(out.tasks[0].due, "2027-01-15"); assert.match(out.tasks[0].why, /referral box/);
  assert.equal(out.log[0].at, "2026-12-09"); assert.deepEqual(out.log[0].people?.map((p) => p.name), ["Marcus Lee", "Sarah Kim"]);
  assert.equal(out.saved, 4);
  // Skipped lines save nothing.
  const none = applyRead({ contacts: [sarah], tasks: [], log: [] }, r, { people: ["skip", "skip"], steps: [false], log: false }, (p) => p);
  assert.equal(none.saved, 0); assert.equal(none.contacts[0].history, undefined);
});

test("a person's history merges talks, Log entries and emails, with the numbers", () => {
  const c = { ...sarah, history: [{ id: "h1", on: "2026-12-09", kind: "met" as const, minutes: 12, where: "TCU Spring Career Fair", topics: ["Apps open Jan 6"], promises: [{ who: "me" as const, text: "Send updated resume" }], source: "Your Granola notes" }] };
  const log = [{ id: "l1", at: "2026-10-07", text: "Met Sarah Kim from Goldman at the fall fair", kind: "person" as const, people: [{ name: "Sarah Kim" }], createdAt: "" }];
  const outreach = [{ id: "o1", contactId: "c1", to: "", subject: "Thank you from TCU", body: "", status: "handed-off" as const, createdAt: "2026-10-08T15:00:00Z" }];
  const h = historyOf(c, log, outreach);
  assert.deepEqual(h.map((t) => t.kind), ["met", "email", "met"]); // the Log entry covers the day they met
  const s = personStats(h, "2026-12-10");
  assert.equal(s.times, 3); assert.equal(s.minutes, 12); assert.equal(s.lastTalk, "2026-12-09"); assert.equal(s.sinceWrote, 63);
  assert.equal(openPromises(h)[0].text, "Send updated resume");
  // An email after the talk closes its promises.
  assert.equal(openPromises(historyOf(c, log, [...outreach, { ...outreach[0], id: "o2", createdAt: "2026-12-10T10:00:00Z" }])).length, 0);
});
