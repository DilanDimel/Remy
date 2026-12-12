// Community chat (Dec 12, combined proposal §4.3, owners-only feature "chat"): a student writes to an alum inside Remy
// instead of from their own mail app (the student still presses Send; Remy never writes or sends for them).
// Safety first (App Store rule 1.2 wants Report, Block and a contact before any chat):
//  - Requests: the first message is text only (no links, emails or phones) and there's no second until the alum replies.
//    Starting a chat uses one of the alum's asks this month, like an email ask.
//  - Scam shield (shared/scamShield.ts) on every message. "stop" messages are hidden behind a warning for the reader and
//    filed as a report for owners; "warn" messages show a warning line.
//  - Report and Block on both sides. Reports go to owners in Admin → Alumni.
//  - Age gate: a student says once whether they're 18 or older; under 18 can't chat until a lawyer has looked at it.
//  - No "Seen" (43% of senders get upset at an unanswered "Seen"); the student sees how fast this alum usually replies.
// Tables: migration 038.
import { q, q1, tx } from "../platform/sql";
import { CHAT, CHAT_TOPIC, REPORT_WHY, requestProblem, shieldOf } from "@shared/scamShield";
import type { ChatInbox, ChatMessage, ChatThread, ChatReportRow } from "@shared/types";
import { askAlum } from "./alumni";

type Side = "student" | "alum";
const fail = (message: string, status = 400): never => { throw Object.assign(new Error(message), { status }); };
const clip = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const cardOf = (s: string): Record<string, any> => { try { return JSON.parse(s); } catch { return {}; } };
const iso = (d: unknown) => new Date(String(d)).toISOString();
const other = (s: Side): Side => (s === "student" ? "alum" : "student");

// ---------- age gate ----------
export async function ageOf(studentId: string): Promise<boolean | null> {
  const r = await q1("SELECT adult FROM chat_age WHERE student_id=$1", [studentId]);
  return r ? !!r.adult : null;
}
export async function setAge(studentId: string, adult: boolean) {
  await q("INSERT INTO chat_age (student_id, adult) VALUES ($1,$2) ON CONFLICT (student_id) DO UPDATE SET adult=EXCLUDED.adult, at=now()", [studentId, adult]);
}
const needAdult = async (studentId: string) => {
  const a = await ageOf(studentId);
  if (a === null) fail("Tell Remy whether you're 18 or older first.", 403);
  if (!a) fail("Chat is for students 18 and older for now. You can still ask alumni a question by email.", 403);
};

/** How fast this alum answers a student's message, in days (median over their last 20 replies), or null with too few. */
export async function replyDays(alumId: string): Promise<number | null> {
  const rows = await q(
    `SELECT EXTRACT(EPOCH FROM (r.at - s.at)) / 86400 AS d FROM chat_messages s
     JOIN chat_threads t ON t.id = s.thread_id AND t.alum_id = $1
     JOIN LATERAL (SELECT at FROM chat_messages x WHERE x.thread_id = s.thread_id AND x.side='alum' AND x.at > s.at ORDER BY x.at LIMIT 1) r ON true
     WHERE s.side='student' AND NOT EXISTS (SELECT 1 FROM chat_messages p WHERE p.thread_id=s.thread_id AND p.side='student' AND p.at > s.at AND p.at < r.at)
     ORDER BY s.at DESC LIMIT 20`, [alumId]);
  if (rows.length < 2) return null;
  const d = rows.map((r) => Number(r.d)).sort((a, b) => a - b);
  return Math.max(1, Math.round(d[Math.floor(d.length / 2)]));
}

async function threadFor(side: Side, me: string, id: string) {
  const t = await q1(`SELECT * FROM chat_threads WHERE id=$1 AND ${side === "student" ? "student_id" : "alum_id"}=$2`, [Number(id) || 0, me]);
  if (!t) fail("That conversation isn't here anymore.", 404);
  return t!;
}

/** Can this side write now, and if not, why (shown under the box). */
function sendState(side: Side, t: Record<string, any>, msgs: Record<string, any>[]): string {
  if (t.blocked_by === side) return "You blocked this person. Unblock to write again.";
  if (t.blocked_by) return "You can't reply to this conversation.";
  if (t.state === "declined") return side === "alum" ? "You said no to this request." : "They can't chat right now. Try asking a question by email instead.";
  if (side === "student" && t.state === "request" && msgs.some((m) => m.side === "student")) return "Request sent. You can write again once they reply.";
  return "";
}

async function threadView(side: Side, t: Record<string, any>, names: Map<string, Record<string, any>>): Promise<ChatThread> {
  const read = side === "student" ? t.student_read : t.alum_read;
  const [last] = await q("SELECT side, body, shield, at FROM chat_messages WHERE thread_id=$1 ORDER BY at DESC, id DESC LIMIT 1", [t.id]);
  const unread = await q1("SELECT count(*)::int AS n FROM chat_messages WHERE thread_id=$1 AND side<>$2 AND at > $3", [t.id, side, read]);
  const sides = await q("SELECT side FROM chat_messages WHERE thread_id=$1", [t.id]);
  const c = names.get(String(t.alum_id)) || {};
  const who = side === "student"
    ? { name: String(c.name || "An alum"), line: [c.title && c.company ? `${c.title} at ${c.company}` : c.title || c.company, c.year && `Class of '${String(c.year).slice(-2)}`].filter(Boolean).join(" · ") }
    : { name: String(t.student).split(",")[0] || "A student", line: String(t.student).split(",").slice(1).join(",").trim() };
  const hidden = last && last.side !== side && last.shield === "stop";
  return {
    id: String(t.id), alumId: side === "student" ? String(t.alum_id) : "", name: who.name, line: who.line, state: t.state, request: t.state === "request",
    blocked: t.blocked_by === side ? "me" : t.blocked_by ? "them" : "",
    last: last ? { body: hidden ? "Hidden by Remy's scam shield" : String(last.body).slice(0, 120), at: iso(last.at), mine: last.side === side } : null,
    unread: unread?.n ?? 0, replyDays: side === "student" ? await replyDays(String(t.alum_id)) : null, why: sendState(side, t, sides),
  };
}
const alumCards = async (ids: string[]) => new Map((ids.length ? await q("SELECT id, card FROM alumni WHERE id = ANY($1)", [ids]) : []).map((r) => [String(r.id), cardOf(r.card)]));

export async function inbox(side: Side, me: string): Promise<ChatInbox> {
  const rows = await q(`SELECT * FROM chat_threads WHERE ${side === "student" ? "student_id" : "alum_id"}=$1 ORDER BY last_at DESC LIMIT 50`, [me]);
  const names = await alumCards([...new Set(rows.map((r) => String(r.alum_id)))]);
  const threads = await Promise.all(rows.map((t) => threadView(side, t, names)));
  return { adult: side === "student" ? await ageOf(me) : true, threads };
}

/** One conversation, oldest first; opening it marks it read (for this side only: nobody is shown "Seen"). */
export async function messages(side: Side, me: string, id: string): Promise<{ thread: ChatThread; messages: ChatMessage[] }> {
  const t = await threadFor(side, me, id);
  const rows = await q("SELECT id, side, body, shield, at FROM chat_messages WHERE thread_id=$1 ORDER BY at, id LIMIT 300", [t.id]);
  await q(`UPDATE chat_threads SET ${side === "student" ? "student_read" : "alum_read"}=now() WHERE id=$1`, [t.id]);
  const names = await alumCards([String(t.alum_id)]);
  return {
    thread: { ...(await threadView(side, t, names)), unread: 0 },
    messages: rows.map((m) => {
      const s = shieldOf(String(m.body));
      return { id: String(m.id), mine: m.side === side, body: String(m.body), at: iso(m.at), shield: m.side === side ? "ok" : (m.shield as ChatMessage["shield"]), warn: m.side === side ? [] : s.flags.map((f) => f.say) };
    }),
  };
}

async function store(threadId: number, side: Side, body: string) {
  const s = shieldOf(body);
  const m = await q1("INSERT INTO chat_messages (thread_id, side, body, shield, flags) VALUES ($1,$2,$3,$4,$5) RETURNING id",
    [threadId, side, body, s.level, JSON.stringify(s.flags.map((f) => f.id))]);
  await q("UPDATE chat_threads SET last_at=now() WHERE id=$1", [threadId]);
  // The shield files its own report so owners see the account behind it even if nobody presses Report.
  if (s.level === "stop") await q("INSERT INTO chat_reports (thread_id, message_id, side, why) VALUES ($1,$2,'shield',$3)", [threadId, m!.id, s.flags[0].say.slice(0, 200)]);
}

const bodyOf = (text: unknown) => {
  const b = clip(text, CHAT.max + 1);
  if (!b) fail("Write something first.");
  if (b.length > CHAT.max) fail(`Keep it under ${CHAT.max} characters.`);
  return b;
};

/** The student's first message to an alum: a request. Uses one of the alum's asks this month. Returns the thread id. */
export async function start(student: { id: string; who: string }, alumId: string, text: string): Promise<{ id: string; tell: string; name: string }> {
  await needAdult(student.id);
  const body = bodyOf(text);
  const why = requestProblem(body);
  if (why) fail(why);
  const had = await q1("SELECT id FROM chat_threads WHERE student_id=$1 AND alum_id=$2", [student.id, clip(alumId, 40)]);
  if (had) fail("You already have a conversation with them. Write there.", 409);
  const a = await askAlum(alumId, student.id, student.who, CHAT_TOPIC); // the cap, status and monthly checks
  const id = await tx(async (run) => {
    const [t] = await run("INSERT INTO chat_threads (student_id, student, alum_id) VALUES ($1,$2,$3) ON CONFLICT (student_id, alum_id) DO NOTHING RETURNING id", [student.id, clip(student.who, 80), clip(alumId, 40)]);
    if (!t) return fail("You already have a conversation with them. Write there.", 409);
    return Number(t.id);
  });
  await store(id, "student", body);
  return { id: String(id), tell: a.tell, name: a.name };
}

export async function send(side: Side, me: string, id: string, text: string): Promise<void> {
  const t = await threadFor(side, me, id);
  if (side === "student") await needAdult(me);
  const body = bodyOf(text);
  const sides = await q("SELECT side FROM chat_messages WHERE thread_id=$1", [t.id]);
  const why = sendState(side, t, sides);
  if (why) fail(why, 409);
  if (t.state === "request" && side === "student") { const r = requestProblem(body); if (r) fail(r); }
  if (t.state === "request" && side === "alum") await q("UPDATE chat_threads SET state='open' WHERE id=$1", [t.id]);
  await store(Number(t.id), side, body);
  await q(`UPDATE chat_threads SET ${side === "student" ? "student_read" : "alum_read"}=now() WHERE id=$1`, [t.id]);
}

/** The alum says no to a request (no reason needed; the student is told they can't chat right now). */
export async function decline(alumId: string, id: string) {
  const t = await threadFor("alum", alumId, id);
  if (t.state !== "request") fail("You've already replied to this one.");
  await q("UPDATE chat_threads SET state='declined' WHERE id=$1", [t.id]);
}

export async function block(side: Side, me: string, id: string, on: boolean) {
  const t = await threadFor(side, me, id);
  if (on && t.blocked_by && t.blocked_by !== side) return; // already closed by the other side
  if (!on && t.blocked_by !== side) return;
  await q("UPDATE chat_threads SET blocked_by=$2 WHERE id=$1", [t.id, on ? side : ""]);
}

/** Report a conversation (and optionally the message). The Remy team reads the conversation to check. Blocks by default. */
export async function report(side: Side, me: string, id: string, why: string, note: string, messageId = "", alsoBlock = true) {
  const t = await threadFor(side, me, id);
  const w = (REPORT_WHY as readonly string[]).includes(why) ? why : "Something else";
  const m = messageId ? await q1("SELECT id FROM chat_messages WHERE id=$1 AND thread_id=$2 AND side=$3", [Number(messageId) || 0, t.id, other(side)]) : undefined;
  await q("INSERT INTO chat_reports (thread_id, message_id, side, why, note) VALUES ($1,$2,$3,$4,$5)", [t.id, m?.id ?? null, side, w, clip(note, 500)]);
  if (alsoBlock) await block(side, me, id, true);
}

// ---------- owners (Admin → Alumni) ----------
export async function reportsAdmin(): Promise<{ open: number; reports: ChatReportRow[] }> {
  const rows = await q(
    `SELECT r.id, r.thread_id, r.message_id, r.side, r.why, r.note, r.state, r.at, t.student, t.alum_id, t.blocked_by, a.card, a.status
     FROM chat_reports r JOIN chat_threads t ON t.id = r.thread_id JOIN alumni a ON a.id = t.alum_id
     ORDER BY (r.state='open') DESC, r.at DESC LIMIT 60`);
  const out: ChatReportRow[] = [];
  for (const r of rows) {
    const msgs = await q("SELECT id, side, body, at FROM chat_messages WHERE thread_id=$1 ORDER BY at DESC, id DESC LIMIT 6", [r.thread_id]);
    out.push({
      id: String(r.id), by: r.side, why: String(r.why), note: String(r.note), state: r.state, at: iso(r.at),
      student: String(r.student), alum: String(cardOf(r.card).name || "An alum"), alumId: String(r.alum_id), alumStatus: String(r.status), blocked: String(r.blocked_by),
      messages: msgs.reverse().map((m) => ({ side: m.side, body: String(m.body), at: iso(m.at), reported: r.message_id != null && String(m.id) === String(r.message_id) })),
    });
  }
  return { open: out.filter((r) => r.state === "open").length, reports: out };
}
export async function closeReport(id: string) { await q("UPDATE chat_reports SET state='done' WHERE id=$1", [Number(id) || 0]); }
