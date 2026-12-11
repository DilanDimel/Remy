// Alumni routing (Dec 11, Dilan: "ok go ahead"). A student writes one question; Remy coaches it (shared/alumQuestion.ts),
// then sends it to the 3 best-matched alumni with asks left this month. While the alumni pool is small, student helpers
// (older students in the same field who said yes) fill the empty spots. Whoever answers writes back inside Remy. Anyone
// quiet for 3 days is passed over and the next best match gets it, up to 3 waves (research: 82-91% of questions get an
// answer when they're passed on instead of left with one person). Remy never emails for the student; alumni who opted in
// get Remy's own short heads-up with no links. Tables: migration 031. Owners-only with the "alumni" feature.
import { q, q1 } from "../platform/sql";
import { allow } from "../platform/limits";
import { emailReady, sendEmail } from "../notify/email";
import { YEARS } from "@shared/roads";
import { coachQuestion, fieldsOf, matchScore, QUESTION_TOPICS, ROUTE } from "@shared/alumQuestion";
import type { AlumQuestion, RoutedQuestion } from "@shared/types";
import { recent, USED } from "./alumni";

const fail = (message: string, status = 400): never => { throw Object.assign(new Error(message), { status }); };
const clip = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const cardOf = (s: string): Record<string, any> => { try { return JSON.parse(s); } catch { return {}; } };
const days = (at: unknown) => Math.floor((Date.now() - new Date(String(at)).getTime()) / 86_400_000);
const rank = (year: string) => Math.max(0, (YEARS as readonly string[]).indexOf(year));

export interface Asker { id: string; who: string; year: string; fields: string[] }

/** The student sends a coached question. Throws the coach's first blocking tip if it isn't ready. */
export async function askQuestion(s: Asker, topic: string, body: string): Promise<AlumQuestion[]> {
  const text = clip(body, 1200);
  const block = coachQuestion(text).tips.find((t) => t.block);
  if (block) fail(block.say);
  const t = (QUESTION_TOPICS as readonly string[]).includes(topic) ? topic : "Something else";
  const r = await q1("INSERT INTO alumni_questions (student_id, student, fields, topic, body) VALUES ($1,$2,$3,$4,$5) RETURNING id",
    [s.id, clip(s.who, 80), s.fields.join("|"), t, text]);
  await routeNext(Number(r!.id), s.year);
  return myQuestions(s.id);
}

/** Fills a question's empty spots: alumni first (best match, asks left this month), then student helpers. */
export async function routeNext(qid: number, askerYear = ""): Promise<number> {
  const qs = await q1("SELECT * FROM alumni_questions WHERE id=$1 AND state='open'", [qid]);
  if (!qs) return 0;
  const routes = await q("SELECT who, state FROM alumni_routes WHERE question_id=$1", [qid]);
  const open = ROUTE.fanout - routes.filter((r) => r.state === "waiting").length;
  if (open <= 0 || routes.length >= ROUTE.fanout * ROUTE.waves || routes.some((r) => r.state === "answered")) return 0;
  const seen = new Set(routes.map((r) => String(r.who)).concat(String(qs.student_id)));
  const need = { fields: String(qs.fields).split("|").filter(Boolean), topic: String(qs.topic), words: String(qs.body) };
  // An alum who let 2 questions pass quietly this month and answered none rests until they answer or the month turns
  // (Dec 8 research: re-asking quiet volunteers burns them out; the next person is a better bet).
  const alums = (await q(`SELECT a.id, a.email, a.card, a.cap, a.notify, ${USED("a.id")} AS used,
                            (SELECT count(*)::int FROM alumni_routes r WHERE r.who = a.id AND r.state='passed' AND r.at > now() - interval '30 days') AS quiet,
                            (SELECT count(*)::int FROM alumni_routes r WHERE r.who = a.id AND r.state='answered' AND r.at > now() - interval '30 days') AS answered
                          FROM alumni a WHERE a.status='live' AND a.via <> 'owner'`))
    .filter((a) => !seen.has(String(a.id)) && a.used < a.cap && !(a.quiet >= 2 && a.answered === 0))
    .map((a) => { const c = cardOf(a.card); return { a, c, s: matchScore(need, { fields: fieldsOf(c.major, c.title), helps: c.helps, company: c.company, recent: recent(c.year) }) }; })
    .sort((x, y) => y.s - x.s);
  const picks: { who: string; kind: "alum" | "student"; tell?: { email: string; name: string } }[] = alums.slice(0, open)
    .map(({ a, c }) => ({ who: String(a.id), kind: "alum", tell: a.notify !== false ? { email: String(a.email), name: String(c.name || "") } : undefined }));
  if (picks.length < open) {
    // Student helpers: further along than the asker (or any year if we don't know theirs), same field first.
    const helpers = (await q("SELECT * FROM alumni_helpers WHERE active"))
      .filter((h) => !seen.has(String(h.student_id)) && (!askerYear || rank(String(h.year)) > rank(askerYear)))
      .map((h) => ({ h, s: matchScore(need, { fields: String(h.fields).split("|") }) }))
      .filter((x) => x.s >= 4 || !need.fields.length)
      .sort((x, y) => y.s - x.s);
    picks.push(...helpers.slice(0, open - picks.length).map(({ h }) => ({ who: String(h.student_id), kind: "student" as const, tell: h.email ? { email: String(h.email), name: String(h.name || "") } : undefined })));
  }
  for (const p of picks) {
    await q("INSERT INTO alumni_routes (question_id, who, kind) VALUES ($1,$2,$3)", [qid, p.who, p.kind]);
    if (p.tell) headsUp(p.tell, String(qs.student), String(qs.topic), p.kind);
  }
  return picks.length;
}

/** Remy's own heads-up to an alum or helper who opted in: at most one a day, no links to press, never the student's words. */
function headsUp(to: { email: string; name: string }, who: string, topic: string, kind: "alum" | "student" = "alum") {
  void allow("alum-tell:" + to.email, 1, 86_400_000).then((ok) => {
    if (!ok) return;
    const host = process.env.PUBLIC_HOST || "remyai.org";
    const where = kind === "alum" ? `your alumni page` : `Community in Remy`;
    const text = `Hi ${to.name.split(" ")[0] || "there"},\n\n${kind === "alum" ? "A student from your school" : "A younger student in your field"} has a question for you on Remy: ${who || "a student"}, about ${topic.toLowerCase()}.\n\nAnswer it in ${where} when you have a minute. A few lines is plenty. If you can't this time, tap "Not this time" and Remy passes it to someone else.\n\n${kind === "alum" ? `Your alumni page: https://${host}/alumni\nTurn these emails off there any time.` : `Open Remy: https://${host}/community\nTurn off "Help students a step behind you" there to stop these.`}\n\nRemy`;
    if (!emailReady()) return void (process.env.NODE_ENV !== "production" && console.log(`[dev] alumni question heads-up to ${to.email}`));
    sendEmail(to.email, "A student's question is waiting for you", text).catch((e: any) => console.error("alumni question heads-up failed", e?.message));
  });
}

/** Once a month (first days of the month, from the hourly sweep): Remy's thank-you to each alum who opted into emails
 *  and helped last month, with how many students and the lines students wrote them. At most one per alum per month. */
export async function monthlyThanks(now = new Date()): Promise<number> {
  if (now.getUTCDate() > 3 || !emailReady()) return 0;
  const rows = await q(`SELECT a.id, a.email, a.card,
      (SELECT count(*)::int FROM alumni_routes r WHERE r.who=a.id AND r.state='answered' AND r.answered_at >= date_trunc('month', now()) - interval '1 month' AND r.answered_at < date_trunc('month', now())) AS answered,
      (SELECT count(*)::int FROM alumni_asks k WHERE k.alum_id=a.id AND k.state IN ('replied','answered') AND k.at >= date_trunc('month', now()) - interval '1 month' AND k.at < date_trunc('month', now())) AS replied,
      (SELECT string_agg(k.outcome, '||') FROM alumni_asks k WHERE k.alum_id=a.id AND k.outcome <> '' AND k.closed_at >= date_trunc('month', now()) - interval '1 month' AND k.closed_at < date_trunc('month', now())) AS lines
    FROM alumni a WHERE a.status='live' AND a.via <> 'owner' AND a.notify`);
  const host = process.env.PUBLIC_HOST || "remyai.org";
  let sent = 0;
  for (const r of rows) {
    const n = r.answered + r.replied;
    if (!n || !(await allow(`alum-thanks:${r.email}:${now.getUTCFullYear()}-${now.getUTCMonth()}`, 1, 40 * 86_400_000))) continue;
    const name = String(cardOf(r.card).name || "").split(" ")[0] || "there";
    const lines = String(r.lines || "").split("||").filter(Boolean).slice(0, 3).map((l) => `  "${l}"`).join("\n");
    const text = `Hi ${name},\n\nLast month you helped ${n} student${n === 1 ? "" : "s"} from your school on Remy. Thank you.${lines ? `\n\nWhat they said:\n${lines}` : ""}\n\nYour alumni page: https://${host}/alumni\nTurn these emails off there any time.\n\nRemy`;
    await sendEmail(String(r.email), `You helped ${n} student${n === 1 ? "" : "s"} last month`, text).then(() => sent++, (e: any) => console.error("alumni thanks failed", e?.message));
  }
  return sent;
}

/** Passes over anyone quiet for 3 days and fills their spots. Runs when anyone opens a page that shows questions. */
export async function advance(): Promise<number> {
  const quiet = await q(`UPDATE alumni_routes SET state='passed' WHERE state='waiting' AND at < now() - interval '${ROUTE.days} days' RETURNING question_id`);
  let n = 0;
  for (const id of new Set(quiet.map((r) => Number(r.question_id)))) n += await routeNext(id);
  return n;
}

/** The student's questions with who has them and every answer. */
export async function myQuestions(studentId: string): Promise<AlumQuestion[]> {
  await advance();
  const qs = await q("SELECT * FROM alumni_questions WHERE student_id=$1 AND state <> 'removed' ORDER BY at DESC LIMIT 10", [studentId]);
  if (!qs.length) return [];
  const routes = await q(`SELECT r.*, a.card, h.name AS h_name, h.line AS h_line FROM alumni_routes r
                          LEFT JOIN alumni a ON r.kind='alum' AND a.id = r.who LEFT JOIN alumni_helpers h ON r.kind='student' AND h.student_id = r.who
                          WHERE r.question_id = ANY($1::bigint[]) ORDER BY r.id`, [qs.map((x) => Number(x.id))]);
  return qs.map((x) => {
    const mine = routes.filter((r) => Number(r.question_id) === Number(x.id));
    const waiting = mine.filter((r) => r.state === "waiting");
    const oldest = waiting.reduce((m, r) => Math.min(m, new Date(r.at).getTime()), Infinity);
    return {
      id: String(x.id), topic: String(x.topic), body: String(x.body), at: new Date(x.at).toISOString(), days: days(x.at), state: x.state,
      waiting: waiting.length, tried: mine.length, passesIn: waiting.length ? Math.max(0, ROUTE.days - Math.floor((Date.now() - oldest) / 86_400_000)) : 0,
      answers: mine.filter((r) => r.state === "answered").map((r) => {
        const c = cardOf(r.card || "{}");
        return r.kind === "alum"
          ? { name: String(c.name || "An alum"), line: [c.title, c.company, c.year && `Class of ${c.year}`].filter(Boolean).join(" · "), kind: "alum" as const, answer: String(r.answer), at: new Date(r.answered_at).toISOString() }
          : { name: String(r.h_name || "A student"), line: String(r.h_line || ""), kind: "student" as const, answer: String(r.answer), at: new Date(r.answered_at).toISOString() };
      }),
    };
  });
}

/** The student closes a question: it helped (answered) or they're done with it (closed). Stops any more passing on. */
export async function closeQuestion(studentId: string, id: string, state: string): Promise<AlumQuestion[]> {
  if (state !== "answered" && state !== "closed") fail("Say answered or closed.");
  const r = await q1("UPDATE alumni_questions SET state=$3 WHERE id=$1 AND student_id=$2 AND state='open' RETURNING id", [Number(id) || 0, studentId, state]);
  if (r) await q("UPDATE alumni_routes SET state='freed' WHERE question_id=$1 AND state='waiting'", [Number(id)]);
  return myQuestions(studentId);
}

/** Questions sent to one alum or helper: waiting ones first, then what they answered in the last 30 days. */
export async function questionsFor(who: string): Promise<RoutedQuestion[]> {
  await advance();
  const rows = await q(`SELECT r.id, r.state, r.answer, r.at, q.student, q.topic, q.body, q.state AS q_state FROM alumni_routes r JOIN alumni_questions q ON q.id = r.question_id
                        WHERE r.who=$1 AND q.state NOT IN ('removed','reported') AND (r.state='waiting' OR (r.state='answered' AND r.answered_at > now() - interval '30 days'))
                        ORDER BY (r.state='waiting') DESC, r.at DESC LIMIT 20`, [who]);
  return rows.map((r) => ({ id: String(r.id), student: String(r.student), topic: String(r.topic), body: String(r.body), at: new Date(r.at).toISOString(), days: days(r.at),
    state: r.state, answer: String(r.answer), helped: r.q_state === "answered", left: Math.max(0, ROUTE.days - days(r.at)) }));
}

/** An alum or helper answers (a few lines, inside Remy), or says not this time so it passes on now. */
export async function reply(who: string, routeId: string, answer: string | null): Promise<void> {
  const r = await q1("SELECT * FROM alumni_routes WHERE id=$1 AND who=$2", [Number(routeId) || 0, who]);
  if (!r) fail("That question isn't yours to answer.", 404);
  if (r!.state !== "waiting") fail("This question has moved on. Thanks for looking.", 409);
  if (answer === null) {
    await q("UPDATE alumni_routes SET state='cant' WHERE id=$1", [r!.id]);
    await routeNext(Number(r!.question_id));
    return;
  }
  const text = clip(answer, 1500);
  if (text.split(/\s+/).length < 5) fail("Write a few lines. One real sentence beats a long essay.");
  await q("UPDATE alumni_routes SET state='answered', answer=$2, answered_at=now() WHERE id=$1", [r!.id, text]);
  // One good answer is enough: free the others who still have it.
  await q("UPDATE alumni_routes SET state='freed' WHERE question_id=$1 AND state='waiting'", [r!.question_id]);
}

export const REPORTS = { unsafe: "Rude or unsafe", spam: "Spam or selling", personal: "Asks for personal details" } as const;
/** An alum or helper reports a question: it stops going out and waits for an owner (Admin → Alumni). */
export async function report(who: string, routeId: string, why: string): Promise<void> {
  if (!(why in REPORTS)) fail("Pick why you're reporting it.");
  const r = await q1("SELECT * FROM alumni_routes WHERE id=$1 AND who=$2", [Number(routeId) || 0, who]);
  if (!r) fail("That question isn't yours to report.", 404);
  await q("UPDATE alumni_routes SET state='cant' WHERE id=$1 AND state='waiting'", [r!.id]);
  await q("UPDATE alumni_questions SET state='reported', report=$2 WHERE id=$1 AND state='open'", [r!.question_id, why]);
  await q("UPDATE alumni_routes SET state='freed' WHERE question_id=$1 AND state='waiting'", [r!.question_id]);
}

// ---------- student helpers ----------
export async function helperOf(studentId: string): Promise<boolean> {
  return !!(await q1("SELECT 1 FROM alumni_helpers WHERE student_id=$1 AND active", [studentId]));
}
export async function setHelper(s: Asker & { name: string; line: string; email?: string }, on: boolean): Promise<boolean> {
  if (on && rank(s.year) < 2) fail("Helpers are sophomores and up, so they can answer students a step behind them.");
  await q(`INSERT INTO alumni_helpers (student_id, name, year, fields, line, active, email) VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (student_id) DO UPDATE SET name=EXCLUDED.name, year=EXCLUDED.year, fields=EXCLUDED.fields, line=EXCLUDED.line, active=EXCLUDED.active, email=EXCLUDED.email, updated_at=now()`,
    [s.id, clip(s.name, 40), s.year, s.fields.join("|"), clip(s.line, 100), on, clip(s.email, 200).toLowerCase()]);
  return on;
}

// ---------- owners ----------
export async function questionsAdmin() {
  await advance();
  const qs = await q(`SELECT q.id, q.student, q.topic, q.body, q.state, q.report, q.at,
                        (SELECT count(*)::int FROM alumni_routes r WHERE r.question_id=q.id) AS tried,
                        (SELECT count(*)::int FROM alumni_routes r WHERE r.question_id=q.id AND r.state='answered') AS answers,
                        (SELECT count(*)::int FROM alumni_routes r WHERE r.question_id=q.id AND r.state='answered' AND r.kind='student') AS by_students,
                        (SELECT min(r.answered_at) FROM alumni_routes r WHERE r.question_id=q.id AND r.state='answered') AS first_answer
                      FROM alumni_questions q WHERE q.state <> 'removed' ORDER BY (q.state='reported') DESC, q.at DESC LIMIT 200`);
  const helpers = await q1("SELECT count(*)::int AS n FROM alumni_helpers WHERE active");
  const answered = qs.filter((x) => x.answers > 0);
  const hours = answered.map((x) => (new Date(x.first_answer).getTime() - new Date(x.at).getTime()) / 3_600_000).sort((a, b) => a - b);
  return {
    stats: { asked: qs.length, answered: answered.length, byStudents: qs.filter((x) => x.by_students > 0).length, helpers: helpers?.n ?? 0,
      medianHours: hours.length ? Math.round(hours[Math.floor(hours.length / 2)]) : null, passedOn: qs.filter((x) => x.tried > ROUTE.fanout).length, reported: qs.filter((x) => x.state === "reported").length },
    questions: qs.slice(0, 30).map((x) => ({ id: String(x.id), student: String(x.student), topic: String(x.topic), body: String(x.body), state: String(x.state), report: REPORTS[x.report as keyof typeof REPORTS] || "", at: new Date(x.at).toISOString(), tried: x.tried, answers: x.answers })),
  };
}
/** Owners put a reported question back: it goes out again to whoever hasn't seen it. */
export async function restoreQuestion(id: string) {
  await q("UPDATE alumni_questions SET state='open', report='' WHERE id=$1 AND state='reported'", [Number(id) || 0]);
  await routeNext(Number(id) || 0);
}
/** Owners take a question down (abuse, contact details that slipped through). */
export async function removeQuestion(id: string) {
  await q("UPDATE alumni_questions SET state='removed' WHERE id=$1", [Number(id) || 0]);
  await q("UPDATE alumni_routes SET state='freed' WHERE question_id=$1 AND state='waiting'", [Number(id) || 0]);
}
