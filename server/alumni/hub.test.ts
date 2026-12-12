// Alumni hub, part 1: hiring notes link a public posting, referral asks only after a real answer and a public application,
// the monthly referral number holds, and the alum's impact tab shows what students did next.
import { test } from "node:test";
import assert from "node:assert/strict";
import { askAlum, confirmAlum, liveAlumni, makeInvite, myAsks, saveAlum, studentCloseAsk } from "./alumni";
import { setRelease } from "../platform/features";
import { q } from "../platform/sql";
import { alumHub, askReferral, closeJob, decideReferral, hubOpenFor, postingLink, saveJob, setNext, studentJobs } from "./hub";

const card = { name: "Riley Hub", school: "TCU", year: "2022", major: "Nursing", title: "Nurse", company: "Brightline Health", city: "Fort Worth", helps: ["Answer questions by email"], note: "", reach: "email" };

test("hub: posting links must be public https pages", () => {
  assert.equal(postingLink("careers.example.com/jobs/1"), "https://careers.example.com/jobs/1");
  assert.equal(postingLink("http://example.com/job"), "");
  assert.equal(postingLink("not a link"), "");
  assert.equal(postingLink("linkedin.com/in/someone"), "");
});

test("hub: hiring note → referral only after an answer and an application → alum decides → impact", async () => {
  const key = await confirmAlum("riley.hub@example.com", await makeInvite("Test", "owner@remyai.org"));
  await saveAlum(key, { card, cap: 3 });
  const alum = (await liveAlumni()).find((a) => a.name === "Riley Hub")!;
  await setRelease("test", "alumnihub", "owners"); // released by default since Dec 12; the owners-only path still works
  assert.equal(await hubOpenFor("riley.hub@example.com"), false, "owners-only until released");
  assert.equal((await alumHub(alum.id, "riley.hub@example.com")).open, false);

  await assert.rejects(saveJob(alum.id, { role: "Nurse Residency" }), /public posting/);
  await assert.rejects(saveJob(alum.id, { link: "careers.example.com/1" }), /role/);
  await saveJob(alum.id, { role: "Nurse Residency", place: "Fort Worth", link: "careers.example.com/1", refer: 1 });
  const [job] = (await studentJobs("hs1")).filter((j) => j.name === "Riley Hub");
  assert.equal(job.daysLeft, 30);
  assert.equal(job.canRefer, false, "no answer yet");
  await assert.rejects(askReferral("hs1", "Sam", job.id, true), /question first/);

  // The student asks a question; the alum answers it.
  const ask = await askAlum(alum.id, "hs1", "Sam, junior, Nursing", "What's the unit like?");
  assert.ok(ask.email);
  const asks = await studentCloseAsk("hs1", (await myAsks("hs1"))[0].id, "replied", "Your tip helped.");
  await setNext("hs1", asks[0].id, "interview");
  await setNext("hs1", asks[0].id, "made up"); // ignored
  assert.equal((await studentJobs("hs1")).find((j) => j.id === job.id)!.canRefer, true);
  await assert.rejects(askReferral("hs1", "Sam", job.id, false), /Apply on the public posting/);
  const r = await askReferral("hs1", "Sam, junior, Nursing", job.id, true);
  assert.equal(r.email, "riley.hub@example.com");
  assert.equal(r.link, "https://careers.example.com/1");
  assert.equal((await studentJobs("hs1")).find((j) => j.id === job.id)!.asked, true);

  // One referral a month for this role: a second answered student is told it's full.
  await askAlum(alum.id, "hs2", "Ana", "Q");
  const a2 = await myAsks("hs2");
  await studentCloseAsk("hs2", a2[0].id, "replied");
  assert.equal((await studentJobs("hs2")).find((j) => j.id === job.id)!.canRefer, false);
  await assert.rejects(askReferral("hs2", "Ana", job.id, true), /all the referral asks/);

  // The alum's tab once released: the ask, their decision, and the impact line with what happened next.
  await setRelease("test", "alumnihub", "released");
  try {
    const refRow = (await q("SELECT id FROM alumni_referrals WHERE alum_id=$1", [alum.id]))[0];
    await decideReferral(alum.id, String(refRow.id), "referred");
    await assert.rejects(decideReferral(alum.id, String(refRow.id), "maybe"), /referred or not/);
    const h = await alumHub(alum.id, "riley.hub@example.com");
    assert.equal(h.open, true);
    assert.equal(h.referrals[0].state, "referred");
    assert.equal(h.referredThisMonth, 1);
    const item = h.impact.find((i) => i.kind === "ask")!;
    assert.equal(item.line, "Your tip helped.");
    assert.equal(item.next, "interview");
  } finally { await setRelease("test", "alumnihub", "owners"); }

  // Taking the note down hides it from students.
  await closeJob(alum.id, job.id);
  assert.equal((await studentJobs("hs1")).some((j) => j.id === job.id), false);
});
