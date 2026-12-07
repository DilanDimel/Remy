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
