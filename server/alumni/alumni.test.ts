// Alumni: invite link, confirm, card goes live, students ask under the monthly cap, owners see the funnel, delete.
import { test } from "node:test";
import assert from "node:assert/strict";
import { alumMe, alumniAdmin, askAlum, cleanCard, confirmAlum, deleteAlum, liveAlumni, makeInvite, openInvite, pauseAlum, saveAlum, setAlumStatus } from "./alumni";

const card = { name: "Jordan Ellis", school: "TCU", year: "2023", major: "Finance", title: "Analyst", company: "Goldman Sachs", city: "Dallas", helps: ["Answer questions by email", "made up"], note: "Ask me about recruiting.", reach: "email" };

test("alumni: card checks", () => {
  assert.deepEqual(cleanCard(card).helps, ["Answer questions by email"]);
  assert.throws(() => cleanCard({ ...card, name: "" }), /name and school/);
  assert.throws(() => cleanCard({ ...card, helps: [] }), /at least one/);
  assert.throws(() => cleanCard({ ...card, reach: "linkedin", linkedin: "example.com" }), /LinkedIn profile link/);
  assert.equal(cleanCard({ ...card, reach: "linkedin", linkedin: "linkedin.com/in/jordan-e" }).reach, "linkedin");
});

test("alumni: invite → live → asks capped per month → pause → delete", async () => {
  const t = await makeInvite("Delta Sigma Pi", "owner@remyai.org");
  assert.deepEqual(await openInvite(t), { label: "Delta Sigma Pi" });
  assert.equal(await openInvite("nope"), null);

  const key = await confirmAlum("Jordan@Example.com", t);
  await assert.rejects(alumMe("wrong-key-wrong-key-wrong"), /expired/);
  assert.equal((await alumMe(key)).status, "new");
  assert.equal((await liveAlumni()).some((a) => a.name === "Jordan Ellis"), false); // no card yet, not listed

  const me = await saveAlum(key, { card, cap: 2 });
  assert.equal(me.status, "live");
  assert.ok(me.invite, "their own link to pass on");
  const listed = (await liveAlumni()).find((a) => a.name === "Jordan Ellis")!;
  assert.equal(listed.left, 2);
  assert.equal("email" in listed || "linkedin" in listed, false); // never in the list

  assert.equal((await askAlum(listed.id, "s1", "Dilan, sophomore", "Internships")).email, "jordan@example.com");
  await askAlum(listed.id, "s1", "Dilan, sophomore", "Again"); // same student again: no second count
  await askAlum(listed.id, "s2", "Maya, junior", "Resume");
  await assert.rejects(askAlum(listed.id, "s3", "Sam", "x"), /all the students/);
  assert.deepEqual([(await alumMe(key)).thisMonth, (await alumMe(key)).helped], [2, 2]);

  const adm = await alumniAdmin();
  assert.equal(adm.invites.find((i) => i.token === t)?.joined, 1);
  assert.ok(adm.funnel.asked >= 1 && adm.funnel.live >= 1);

  await pauseAlum(key, true);
  await assert.rejects(askAlum(listed.id, "s4", "Lee", "x"), /isn't taking/);
  await deleteAlum(key);
  await assert.rejects(alumMe(key), /expired/);
});

test("alumni: no invite link means an owner checks first; a new code replaces the old key", async () => {
  const k1 = await confirmAlum("alex@example.com", "");
  const k2 = await confirmAlum("alex@example.com", "");
  await assert.rejects(alumMe(k1), /expired/);
  const me = await saveAlum(k2, { card: { ...card, name: "Alex Moreno" }, cap: 9 });
  assert.deepEqual([me.status, me.cap], ["pending", 3]);
  const id = (await alumniAdmin()).alumni.find((a) => a.name === "Alex Moreno")!.id;
  await setAlumStatus(id, "live");
  assert.equal((await alumMe(k2)).status, "live");
  await setAlumStatus(id, "remove");
  await assert.rejects(alumMe(k2), /expired/);
});

test("alumni: every ask gets an ending; can't-help frees the slot; young alumni first", async () => {
  const { alumCloseAsk, myAsks, studentCloseAsk, recent } = await import("./alumni");
  assert.deepEqual([recent("2022", 2026), recent("2026", 2026), recent("2001", 2026), recent("", 2026)], [0, 1, 2, 3]);
  const t = await makeInvite("Finance Association", "owner@remyai.org");
  const key = await confirmAlum("casey@example.com", t);
  const me = await saveAlum(key, { card: { ...card, name: "Casey Park" }, cap: 1, notify: false });
  assert.equal(me.notify, false);
  const id = (await liveAlumni()).find((a) => a.name === "Casey Park")!.id;

  const r = await askAlum(id, "s10", "Ana, junior", "Timeline");
  assert.equal(r.tell, ""); // they turned the heads-up off
  await assert.rejects(askAlum(id, "s11", "Ben", "x"), /all the students/);
  const ask = (await myAsks("s10"))[0];
  assert.deepEqual([ask.name, ask.state, ask.days, ask.email], ["Casey Park", "open", 0, "casey@example.com"]);

  // The alum can't help this one: the slot opens again for someone else.
  const after = await alumCloseAsk(key, ask.id, "cant");
  assert.equal(after.asks[0].state, "cant");
  assert.equal(after.thisMonth, 0);
  assert.equal((await liveAlumni()).find((a) => a.id === id)!.left, 1);
  const r2 = await askAlum(id, "s11", "Ben, sophomore", "Resume");
  assert.equal(r2.tell, "");

  // Ben says they replied and shares a line the alum sees; another student can't close Ben's ask.
  const benAsk = (await myAsks("s11"))[0];
  assert.deepEqual((await studentCloseAsk("s99", benAsk.id, "quiet")), []);
  const mine = await studentCloseAsk("s11", benAsk.id, "replied", "Got the interview, thank you!");
  assert.equal(mine[0].state, "replied");
  assert.equal((await alumMe(key)).asks.find((a) => a.id === benAsk.id)?.outcome, "Got the interview, thank you!");
  await assert.rejects(studentCloseAsk("s11", benAsk.id, "answered"), /replied or no reply/);
  const row = (await alumniAdmin()).alumni.find((a) => a.id === id)!;
  assert.deepEqual([row.replied, row.quiet], [1, 0]);
  await deleteAlum(key);
});

test("alumni: an owner's preview page goes live but never shows to students", async () => {
  const { ownerAlum } = await import("./alumni");
  const k = await ownerAlum("Owner@remyai.org");
  const me = await saveAlum(k, { card: { ...card, name: "Owner Preview" }, cap: 2 });
  assert.equal(me.status, "live");
  const id = (await alumniAdmin()).alumni.find((a) => a.name === "Owner Preview")!;
  assert.equal(id.via, "Owner preview");
  assert.equal((await liveAlumni()).some((a) => a.name === "Owner Preview"), false);
  await assert.rejects(askAlum(id.id, "s20", "Sam", "x"), /isn't taking/);
  assert.equal((await alumMe(await ownerAlum("owner@remyai.org"))).card.name, "Owner Preview"); // same page again, new key
  await assert.rejects(alumMe(k), /expired/);
});

test("alumni: joining with LinkedIn starts the card with their name, and never overwrites one", async () => {
  const k = await confirmAlum("li@example.com", "", "Robin Lee");
  assert.equal((await alumMe(k)).card.name, "Robin Lee");
  await saveAlum(k, { card: { ...card, name: "Robin L." }, cap: 1 });
  const k2 = await confirmAlum("li@example.com", "", "Robin Lee");
  assert.equal((await alumMe(k2)).card.name, "Robin L.");
  await deleteAlum(k2);
});
