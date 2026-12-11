// Alumni hub, part 1 (Dec 11, Dilan picked "Impact, Hiring, student strip"). Research (project files
// alumni-dec7/hub-proposal.md): feeds go empty, but seeing that their help worked roughly doubles helping again, and a
// referral is the strongest job lever (40% of referred applicants get an interview vs 3%). So:
// - Your impact: the thank-you lines students wrote and what they did next.
// - Hiring: "my team is hiring" notes that always link the public posting and end after 30 days (EEOC: a referral must
//   never be the only way in). An alum can offer referrals, but only students they already answered can ask.
// Owners-only feature "alumnihub": students see it once released; alumni see their tabs once released, or when the alum's
// email is an owner's (so the team can test the real thing). Remy never sends for the student. Tables: migration 035.
import { q, q1 } from "../platform/sql";
import { isOwner } from "../platform/admin";
import { releases } from "../platform/features";
import { ALUM_NEXT, type AlumHub, type AlumImpactItem, type AlumJob, type AlumNext, type AlumReferral, type StudentAlumJob } from "@shared/types";
import { USED } from "./alumni";

const fail = (message: string, status = 400): never => { throw Object.assign(new Error(message), { status }); };
const clip = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const cardOf = (s: string): Record<string, any> => { try { return JSON.parse(s); } catch { return {}; } };
const MONTH = "date_trunc('month', now())";
export const JOB_DAYS = 30;
export const MAX_OPEN_JOBS = 3;
const isNext = (v: unknown): v is AlumNext => typeof v === "string" && v in ALUM_NEXT;
export const nextOf = (v: unknown): AlumNext | "" => (isNext(v) ? v : "");

/** A public https posting link, or "" when it isn't one. */
export function postingLink(v: unknown): string {
  const s = clip(v, 400);
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return u.protocol === "https:" && u.hostname.includes(".") && !/linkedin\.com\/in\//i.test(u.href) ? u.href : "";
  } catch { return ""; }
}

/** Whether this alum sees the hub tabs: the feature is released, or they are on the team (testing). */
export async function hubOpenFor(email: string) {
  return (await releases()).alumnihub === "released" || (await isOwner({ kind: "google", email } as any));
}

const jobOf = (r: any): AlumJob => {
  const left = Math.ceil((new Date(r.ends_at).getTime() - Date.now()) / 86_400_000);
  return { id: String(r.id), role: String(r.role), place: String(r.place), link: String(r.link), note: String(r.note), refer: Number(r.refer) || 0,
    at: new Date(r.at).toISOString(), daysLeft: Math.max(0, left), open: !r.closed && left > 0 };
};

// ---------- the alum ----------
export async function alumHub(alumId: string, email: string): Promise<AlumHub> {
  const open = await hubOpenFor(email);
  if (!open) return { open, impact: [], jobs: [], referrals: [], referredThisMonth: 0 };
  const asks = await q(`SELECT student, coalesce(closed_at, at) AS at, outcome, next FROM alumni_asks
                        WHERE alum_id=$1 AND (outcome <> '' OR next <> '') ORDER BY coalesce(closed_at, at) DESC LIMIT 20`, [alumId]);
  const answered = await q(`SELECT qn.student, r.answered_at AS at FROM alumni_routes r JOIN alumni_questions qn ON qn.id = r.question_id
                            WHERE r.who=$1 AND r.state='answered' AND qn.state='answered' ORDER BY r.answered_at DESC LIMIT 20`, [alumId]);
  const impact: AlumImpactItem[] = [
    ...asks.map((a) => ({ who: String(a.student || "A student"), at: new Date(a.at).toISOString(), line: String(a.outcome || ""), next: nextOf(a.next), kind: "ask" as const })),
    ...answered.map((a) => ({ who: String(a.student || "A student"), at: new Date(a.at).toISOString(), line: "", next: "" as const, kind: "question" as const })),
  ].sort((x, y) => y.at.localeCompare(x.at)).slice(0, 20);
  const jobs = (await q("SELECT * FROM alumni_jobs WHERE alum_id=$1 AND at > now() - interval '120 days' ORDER BY at DESC LIMIT 10", [alumId])).map(jobOf);
  const referrals: AlumReferral[] = (await q(`SELECT f.id, f.job_id, f.student, f.at, f.state, j.role FROM alumni_referrals f JOIN alumni_jobs j ON j.id = f.job_id
                                              WHERE f.alum_id=$1 ORDER BY f.at DESC LIMIT 20`, [alumId]))
    .map((r) => ({ id: String(r.id), jobId: String(r.job_id), role: String(r.role), student: String(r.student), at: new Date(r.at).toISOString(), state: r.state }));
  const month = await q1(`SELECT count(*)::int AS n FROM alumni_referrals WHERE alum_id=$1 AND state='referred' AND at >= ${MONTH}`, [alumId]);
  return { open, impact, jobs, referrals, referredThisMonth: month?.n ?? 0 };
}

/** Posts a hiring note (or renews/edits one by id). Needs a role and the public posting link. */
export async function saveJob(alumId: string, body: any): Promise<void> {
  const role = clip(body?.role, 100), place = clip(body?.place, 80), note = clip(body?.note, 240), link = postingLink(body?.link);
  const refer = Math.min(3, Math.max(0, Math.floor(Number(body?.refer) || 0)));
  if (!role) fail("Add the role's name.");
  if (!link) fail("Add the link to the public posting, so every student can apply.");
  const id = Number(body?.id) || 0;
  if (id) {
    const r = await q(`UPDATE alumni_jobs SET role=$3, place=$4, link=$5, note=$6, refer=$7, closed=false, ends_at=now() + interval '${JOB_DAYS} days'
                       WHERE id=$1 AND alum_id=$2 RETURNING id`, [id, alumId, role, place, link, note, refer]);
    if (!r.length) fail("That note is gone.", 404);
    return;
  }
  const open = await q1("SELECT count(*)::int AS n FROM alumni_jobs WHERE alum_id=$1 AND NOT closed AND ends_at > now()", [alumId]);
  if ((open?.n ?? 0) >= MAX_OPEN_JOBS) fail(`You have ${MAX_OPEN_JOBS} notes up. Take one down first.`);
  await q("INSERT INTO alumni_jobs (alum_id, role, place, link, note, refer) VALUES ($1,$2,$3,$4,$5,$6)", [alumId, role, place, link, note, refer]);
}
export const closeJob = (alumId: string, id: string) => q("UPDATE alumni_jobs SET closed=true WHERE id=$1 AND alum_id=$2", [Number(id) || 0, alumId]);
/** The alum's call on one referral ask: referred, or not this time (the student isn't told why). */
export async function decideReferral(alumId: string, id: string, state: string) {
  if (state !== "referred" && state !== "no") fail("Say referred or not this time.");
  await q("UPDATE alumni_referrals SET state=$3 WHERE id=$1 AND alum_id=$2", [Number(id) || 0, alumId, state]);
}

// ---------- students ----------
/** Alumni who already answered this student: one of their asks the student or alum closed as answered, or a routed answer. */
const ANSWERED = (alum: string, student: string) => `(EXISTS (SELECT 1 FROM alumni_asks k WHERE k.alum_id=${alum} AND k.student_id=${student} AND k.state IN ('replied','answered'))
  OR EXISTS (SELECT 1 FROM alumni_routes r JOIN alumni_questions qn ON qn.id = r.question_id WHERE r.who=${alum} AND qn.student_id=${student} AND r.state='answered'))`;

/** Open hiring notes from live alumni, with whether this student can ask that alum for a referral. */
export async function studentJobs(studentId: string): Promise<StudentAlumJob[]> {
  const rows = await q(`SELECT j.*, a.card, a.cap, ${USED("a.id")} AS used, ${ANSWERED("a.id", "$1")} AS answered,
      EXISTS (SELECT 1 FROM alumni_referrals f WHERE f.job_id=j.id AND f.student_id=$1) AS asked,
      (SELECT count(*)::int FROM alumni_referrals f WHERE f.job_id=j.id AND f.at >= ${MONTH}) AS refs
    FROM alumni_jobs j JOIN alumni a ON a.id = j.alum_id
    WHERE a.status='live' AND a.via <> 'owner' AND NOT j.closed AND j.ends_at > now() ORDER BY answered DESC, j.at DESC LIMIT 12`, [studentId]);
  return rows.map((r) => {
    const c = cardOf(r.card);
    return { ...jobOf(r), alumId: String(r.alum_id), name: String(c.name || "An alum"), line: [c.year && `Class of ${c.year}`, c.major].filter(Boolean).join(" · "),
      canRefer: Number(r.refer) > 0 && !!r.answered && Number(r.refs) < Number(r.refer), asked: !!r.asked, left: Math.max(0, r.cap - r.used) };
  });
}

/** The student asks for a referral: only after this alum answered them, after they applied publicly, under the monthly
 *  number the alum set. Records it and hands back where to write, so the note opens in the student's own mail app. */
export async function askReferral(studentId: string, student: string, jobId: string, applied: boolean): Promise<{ email: string; linkedin: string; name: string; role: string; link: string }> {
  if (!applied) fail("Apply on the public posting first, then ask.");
  const r = await q1(`SELECT j.*, a.email, a.card, a.status, ${ANSWERED("a.id", "$2")} AS answered,
      (SELECT count(*)::int FROM alumni_referrals f WHERE f.job_id=j.id AND f.at >= ${MONTH}) AS refs
    FROM alumni_jobs j JOIN alumni a ON a.id = j.alum_id WHERE j.id=$1`, [Number(jobId) || 0, studentId]);
  if (!r || r.closed || new Date(r.ends_at) < new Date() || r.status !== "live" || !r.refer) return fail("This role isn't taking referral asks now.", 404);
  if (!r.answered) fail("Ask this alum a question first. Referral asks open once they've answered you.", 403);
  const again = await q1("SELECT 1 FROM alumni_referrals WHERE job_id=$1 AND student_id=$2", [r.id, studentId]);
  if (!again && r.refs >= r.refer) fail("They've had all the referral asks they can take this month for this role.", 409);
  if (!again) await q("INSERT INTO alumni_referrals (job_id, alum_id, student_id, student) VALUES ($1,$2,$3,$4)", [r.id, r.alum_id, studentId, clip(student, 80)]);
  const c = cardOf(r.card);
  return { email: c.reach === "linkedin" ? "" : String(r.email), linkedin: c.reach === "linkedin" ? String(c.linkedin || "") : "", name: String(c.name || ""), role: String(r.role), link: String(r.link) };
}

/** What the student did next, saved with their thank-you (shows on the alum's impact tab). */
export const setNext = (studentId: string, askId: string, next: unknown) =>
  isNext(next) ? q("UPDATE alumni_asks SET next=$3 WHERE id=$1 AND student_id=$2", [Number(askId) || 0, studentId, next]) : Promise.resolve([]);
