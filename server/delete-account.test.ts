// "Delete everything" must leave nothing that identifies the student (privacy policy). Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { accountsWithEmail, deleteAccount, emptyWorkspace, ensureUser, saveWorkspace } from "./platform/db";
import { add, parseAnswers, saveApplication } from "./platform/beta";
import { recordError } from "./platform/admin";
import { q } from "./platform/sql";

test("delete account: feedback, error reports, beta application and beta-list entry go too; others stay", async () => {
  for (const [id, email] of [["sb:del-me", "Del.Me@tcu.edu"], ["sb:del-other", "other@tcu.edu"]]) {
    await ensureUser({ id, kind: "supabase", email, name: "", picture: "" });
    await saveWorkspace(id, emptyWorkspace());
    await recordError("feedback", "/home", "Love it", email, id);
    await saveApplication(parseAnswers({ "First & Last Name": "X", "School Email Address": email })!);
    await add("founder@tcu.edu", email);
  }
  await deleteAccount("sb:del-me");
  assert.equal((await q("SELECT 1 FROM error_reports WHERE user_id = 'sb:del-me'")).length, 0);
  assert.equal((await q("SELECT 1 FROM beta_applications WHERE email = 'del.me@tcu.edu'")).length, 0);
  assert.equal((await q("SELECT 1 FROM beta_list WHERE email = 'del.me@tcu.edu'")).length, 0);
  assert.equal((await q("SELECT 1 FROM users WHERE id = 'sb:del-me'")).length, 0);
  assert.equal((await q("SELECT 1 FROM error_reports WHERE user_id = 'sb:del-other'")).length, 1);
  assert.equal((await q("SELECT 1 FROM beta_list WHERE email = 'other@tcu.edu'")).length, 1);
});

test("delete account: the student's alumni asks, questions, answers to them, referrals and helper card go too", async () => {
  await ensureUser({ id: "sb:al-me", kind: "supabase", email: "al.me@tcu.edu", name: "", picture: "" });
  await q("INSERT INTO alumni (id, email) VALUES ('al_x', 'alum@x.com')");
  await q("INSERT INTO alumni_asks (alum_id, student_id, student) VALUES ('al_x', 'sb:al-me', 'Al, sophomore'), ('al_x', 'sb:keep', 'K')");
  const [qq] = await q("INSERT INTO alumni_questions (student_id, student, body) VALUES ('sb:al-me', 'Al', 'How do I start?') RETURNING id");
  await q("INSERT INTO alumni_routes (question_id, who, answer) VALUES ($1, 'al_x', 'Start here')", [qq.id]);
  const [other] = await q("INSERT INTO alumni_questions (student_id, student, body) VALUES ('sb:keep', 'K', 'Q?') RETURNING id");
  await q("INSERT INTO alumni_routes (question_id, who, kind, answer) VALUES ($1, 'sb:al-me', 'student', 'My answer')", [other.id]);
  await q("INSERT INTO alumni_helpers (student_id, name) VALUES ('sb:al-me', 'Al')");
  const [job] = await q("INSERT INTO alumni_jobs (alum_id, role) VALUES ('al_x', 'Analyst') RETURNING id");
  await q("INSERT INTO alumni_referrals (job_id, alum_id, student_id, student) VALUES ($1, 'al_x', 'sb:al-me', 'Al')", [job.id]);
  await q("INSERT INTO alumni_invites (token, label, made_by) VALUES ('tok-al', 'From Al (student)', 'sb:al-me')");
  const [ct] = await q("INSERT INTO chat_threads (student_id, alum_id) VALUES ('sb:al-me', 'al_x') RETURNING id");
  await q("INSERT INTO chat_messages (thread_id, side, body) VALUES ($1, 'student', 'Hi')", [ct.id]);
  await q("INSERT INTO chat_threads (student_id, alum_id) VALUES ('sb:keep', 'al_x')");
  await q("INSERT INTO chat_threads (student_id, helper_id) VALUES ('sb:keep', 'sb:al-me')"); // they helped a younger student
  await q("INSERT INTO chat_age (student_id, adult) VALUES ('sb:al-me', true)");
  await deleteAccount("sb:al-me");
  for (const sql of ["SELECT 1 FROM chat_threads WHERE student_id = 'sb:al-me' OR helper_id = 'sb:al-me'", "SELECT 1 FROM chat_messages WHERE thread_id = " + ct.id,
    "SELECT 1 FROM chat_age WHERE student_id = 'sb:al-me'","SELECT 1 FROM alumni_asks WHERE student_id = 'sb:al-me'", "SELECT 1 FROM alumni_questions WHERE student_id = 'sb:al-me'",
    "SELECT 1 FROM alumni_routes WHERE who = 'sb:al-me' OR question_id = " + qq.id, "SELECT 1 FROM alumni_helpers WHERE student_id = 'sb:al-me'",
    "SELECT 1 FROM alumni_referrals WHERE student_id = 'sb:al-me'", "SELECT 1 FROM alumni_invites WHERE made_by = 'sb:al-me' OR label LIKE '%Al%'"]) assert.equal((await q(sql)).length, 0, sql);
  assert.equal((await q("SELECT 1 FROM alumni_invites WHERE token = 'tok-al'")).length, 1);
  assert.equal((await q("SELECT 1 FROM alumni_asks WHERE student_id = 'sb:keep'")).length, 1);
  assert.equal((await q("SELECT 1 FROM chat_threads WHERE student_id = 'sb:keep'")).length, 1);
  assert.equal((await q("SELECT 1 FROM alumni_questions WHERE student_id = 'sb:keep'")).length, 1);
});

test("delete account: every sign-in account with the same email is found, so none survives to catch the next sign-in", async () => {
  await ensureUser({ id: "g:dee", kind: "google", email: "Dee@tcu.edu", name: "", picture: "" });
  await ensureUser({ id: "sb:em-dee", kind: "supabase", email: "dee@tcu.edu", name: "", picture: "" });
  await ensureUser({ id: "sb:not-dee", kind: "supabase", email: "notdee@tcu.edu", name: "", picture: "" });
  assert.deepEqual((await accountsWithEmail("g:dee")).sort(), ["g:dee", "sb:em-dee"]);
  assert.deepEqual(await accountsWithEmail("guest:nobody"), ["guest:nobody"]);
});
