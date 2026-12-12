// "Download my data" includes everything Remy stores about the student (Privacy page: "download all your data"),
// and no sign-in secrets.
import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { createSession, deleteAccount, emptyWorkspace, ensureUser, saveFile, saveWorkspace } from "./platform/db";
import { registerRoutes } from "./routes";
import { q } from "./platform/sql";

test("data export: account, workspace, files, feedback, AI use, calendar link; no secrets", async (t) => {
  const app = express();
  app.use(express.json());
  const server = createServer(app);
  await registerRoutes(server, app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))));
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;

  const id = "sb:export-student";
  await ensureUser({ id, kind: "supabase", email: "export.student@export.test", name: "Ex Port", picture: "" });
  const ws = emptyWorkspace();
  ws.profile.major = "Finance";
  ws.openingsCheckedAt = new Date().toISOString();
  await saveWorkspace(id, ws);
  const { token } = await createSession(id);
  const cookie = "__Host-or_sid=" + token;
  await saveFile(id, "photo", "photo", "image/png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 9, 9]));
  await q("INSERT INTO error_reports (kind, place, message, detail, user_id) VALUES ('feedback', '/resume', 'Export test note', 'export.student@export.test', $1)", [id]);
  await q("INSERT INTO google_calendar (user_id, refresh, calendar_id) VALUES ($1, 'SECRET-REFRESH-TOKEN', 'cal-1') ON CONFLICT (user_id) DO NOTHING", [id]);

  // Applied to the beta with the verified school email, signs in with another address.
  await q("UPDATE users SET school_email = 'ex.port@school.test', school_email_at = now() WHERE id = $1", [id]);
  await q("INSERT INTO beta_applications (email, name, goal) VALUES ('ex.port@school.test', 'Ex Port', 'An internship') ON CONFLICT (email) DO NOTHING");

  // Alumni and meeting notes (Dec 12: the download left them out).
  await q("INSERT INTO alumni (id, email, card) VALUES ('al-exp', 'alum@export.test', '{\"name\":\"Al Um\"}') ON CONFLICT DO NOTHING");
  await q("INSERT INTO alumni_asks (alum_id, student_id, student, topic) VALUES ('al-exp', $1, 'Ex, sophomore, finance', 'Breaking into banking')", [id]);
  const qid = (await q("INSERT INTO alumni_questions (student_id, student, topic, body) VALUES ($1, 'Ex', 'recruiting', 'How early should I network?') RETURNING id", [id]))[0].id;
  await q("INSERT INTO alumni_routes (question_id, who, state, answer, answered_at) VALUES ($1, 'al-exp', 'answered', 'Start sophomore fall.', now())", [qid]);
  await q("INSERT INTO meeting_links (user_id, tool, data, connected) VALUES ($1, 'granola', 'SECRET-MEETING-TOKEN', true)", [id]);
  const r = await fetch(base + "/api/export/data", { headers: { Cookie: cookie } });
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-disposition") || "", /remy-my-data\.json/);
  const raw = await r.text();
  const d = JSON.parse(raw);
  assert.equal(d.account.email, "export.student@export.test");
  assert.equal(d.workspace.profile.major, "Finance");
  const photo = d.files.find((f: any) => f.kind === "photo");
  assert.deepEqual([...Buffer.from(photo.base64, "base64")], [0x89, 0x50, 0x4e, 0x47, 9, 9]);
  assert.ok(d.feedbackAndErrorReports.some((n: any) => n.message === "Export test note"));
  assert.equal(d.googleCalendar.connected, true);
  assert.equal(typeof d.aiUsage.calls, "number");
  assert.equal(d.betaApplications[0]?.goal, "An internship");
  assert.equal(d.alumni.asks[0]?.alum, "Al Um");
  assert.equal(d.alumni.questions[0]?.answers[0]?.answer, "Start sophomore fall.");
  assert.equal(d.meetingNotes.connectedApps[0]?.tool, "granola");
  assert.ok(!raw.includes("SECRET-MEETING-TOKEN"));
  // No sign-in secrets: not the calendar refresh token, not the session cookie or its hash.
  assert.ok(!raw.includes("SECRET-REFRESH-TOKEN"));
  assert.ok(!raw.includes(token));
  assert.ok(!raw.includes("token_hash"));

  // Another student's files and notes never appear.
  await ensureUser({ id: "sb:export-other", kind: "supabase", email: "other@export.test", name: "", picture: "" });
  await saveFile("sb:export-other", "photo", "photo", "image/png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 7, 7]));
  await q("INSERT INTO error_reports (kind, place, message, detail, user_id) VALUES ('feedback', '/', 'Someone else entirely', '', 'sb:export-other')");
  const again = await (await fetch(base + "/api/export/data", { headers: { Cookie: cookie } })).text();
  assert.ok(!again.includes("Someone else entirely") && !again.includes("other@export.test"));

  // "Delete everything" also removes the application under the school email.
  await deleteAccount(id);
  assert.equal((await q("SELECT 1 FROM beta_applications WHERE email = 'ex.port@school.test'")).length, 0);
});
