import type { Job, Workspace } from "@shared/types";
import { firstName } from "@shared/names";
import { quietOn } from "@shared/remyOffers";
import { loadWorkspace, recentStudents, saveSections, uid } from "../platform/db";
import { emailReady, inboxFull, logEmail, sendEmail } from "../notify/email";
import { stopHeaders } from "../notify/stop";
import { brandEmail, opening, para } from "../notify/layout";

// Stage 5 of the redesign: Remy reaches out first. One email about the best new opening, with Yes (opens tailoring
// for that opening) and Not now. How often is the student's choice (daily, weekly, off; weekly by default).
export type NudgeEvery = "daily" | "weekly" | "off";
export interface Nudge { id: string; jobId: string; at: string; answer?: "yes" | "later"; answeredAt?: string; /** A follow-through email about one of their applications, not a new opening. */ kind?: FollowKind; appId?: string }
export type FollowKind = "draft" | "sent";

const MIN_SCORE = 60; // fit score (server/jobs/fit.ts) for "this fits you": out of about 120
const FRESH_DAYS = 3; // only openings Remy found in the last few days, so a nudge never points to an old posting

const daysAgo = (iso: string, now: Date) => (now.getTime() - Date.parse(iso)) / 864e5;

/** Fresh openings that fit, best first: found in the last few days, not passed or hidden, eligible, in the student's area. */
function fitting(ws: Workspace, now: Date, skip: Set<string>): Job[] {
  const fit = (j: Job) => ws.fits[j.id];
  return ws.jobs
    .filter((j) => j.kind !== "event" && !skip.has(j.id) && !!j.foundAt && daysAgo(j.foundAt, now) <= FRESH_DAYS)
    .filter((j) => { const f = fit(j); return !!f && !f.excluded && !f.closed && f.eligibility !== "unlikely" && f.regionMatch !== false && (f.score || 0) >= MIN_SCORE; })
    .sort((a, b) => (fit(b)!.score || 0) - (fit(a)!.score || 0));
}

/** Applications Remy drafted overnight that the student hasn't opened or decided on yet. */
const waitingDraft = (ws: Workspace, jobId: string) => ws.applications.find((a) => a.jobId === jobId && a.overnight && !a.changes.some((c) => c.status !== "pending"));

/** The opening worth one email now, or null: none due yet, nothing fits, or the student turned nudges off.
 *  An opening Remy already drafted overnight still counts (the email then offers the draft). */
/** Whether a Remy email is due at all: the student's chosen pace, setup done, not a quiet day. */
function emailDue(ws: Workspace, now: Date) {
  const every: NudgeEvery = ws.settings.nudges || "weekly";
  if (every === "off" || !ws.onboarding.done || quietOn(ws.settings, now.toISOString().slice(0, 10))) return false;
  const last = (ws.nudges || []).at(-1);
  if (last && daysAgo(last.at, now) < (every === "daily" ? 0.9 : 6.9)) return false;
  return !inboxFull(ws.emails, now); // a reminder or digest already went out: this one waits
}

export function nudgeFor(ws: Workspace, now: Date): Job | null {
  if (!emailDue(ws, now)) return null;
  const sent = ws.nudges || [];
  const started = ws.applications.filter((a) => !waitingDraft(ws, a.jobId)).map((a) => a.jobId);
  const skip = new Set([...sent.map((n) => n.jobId), ...ws.savedJobIds, ...ws.hiddenJobIds, ...started]);
  return fitting(ws, now, skip)[0] || null;
}

/** Remy follows through before it suggests anything new (Dec 12, PostHog: 7 students drafted a tailored resume,
 *  2 approved it, 1 put it in Tracker, so no follow-up reminder ever started). A draft they made and left undecided for a
 *  day, or an approved one not marked sent after 2 days, is the email, once per application. Overnight drafts Remy made
 *  on its own are offered by the match email instead. Nothing changes until the student answers. */
export type FollowThrough = { kind: FollowKind; job: Job; appId: string; n: number };
export function followThrough(ws: Workspace, now: Date): FollowThrough | null {
  if (!emailDue(ws, now)) return null;
  const asked = new Set((ws.nudges || []).filter((x) => x.kind).map((x) => `${x.kind}:${x.appId}`));
  const open = (j: Job | undefined): j is Job => !!j && !ws.hiddenJobIds.includes(j.id) && !ws.fits[j.id]?.closed && !(j.deadline && j.deadline.slice(0, 10) < now.toISOString().slice(0, 10));
  for (const a of [...ws.applications].sort((x, y) => (y.generatedAt || y.createdAt).localeCompare(x.generatedAt || x.createdAt))) {
    const job = ws.jobs.find((j) => j.id === a.jobId);
    if (!open(job)) continue;
    const pending = a.changes.filter((c) => c.status === "pending").length;
    if (!a.versions.length && a.generatedAt && pending && !a.overnight && daysAgo(a.generatedAt, now) >= 1 && !asked.has(`draft:${a.id}`)) return { kind: "draft", job, appId: a.id, n: pending };
    const approved = a.versions.at(-1)?.at;
    const t = ws.tracker.find((x) => x.applicationId === a.id);
    if (approved && t?.status === "Saved" && daysAgo(approved, now) >= 2 && !asked.has(`sent:${a.id}`)) return { kind: "sent", job, appId: a.id, n: Math.floor(daysAgo(approved, now)) };
  }
  return null;
}

/** The follow-through email. Yes on "did you send it" marks it Applied once the student's signed-in page reports the
 *  answer (markSent), so a mail scanner opening the link changes nothing. */
export function followEmail(ws: Workspace, f: FollowThrough, nudgeId: string, host: string, account = "") {
  const name = firstName(ws) || account.trim().split(/\s+/)[0] || "";
  const where = f.job.company.trim() || "the employer";
  const draft = f.kind === "draft";
  const yes = draft ? `https://${host}/resume?tab=tailor&app=${f.appId}&nudge=${nudgeId}&a=yes` : `https://${host}/progress?tab=tracker&nudge=${nudgeId}&a=yes`;
  const later = `https://${host}/?nudge=${nudgeId}&a=later`;
  const subject = draft ? `Your ${where} draft is waiting` : `Did you send your ${where} application?`;
  const ask = draft
    ? `You started tailoring your resume for ${f.job.title} at ${where}. ${f.n === 1 ? "One suggested change is" : `${f.n} suggested changes are`} waiting for your yes, edit or no, about 5 minutes.`
    : `You approved your tailored resume for ${f.job.title} at ${where} ${f.n} days ago. If you sent it, tell me and I'll remind you when to follow up.`;
  const yesLabel = draft ? "Finish my review" : "Yes, I sent it";
  const laterLabel = draft ? "Not now" : "Not yet";
  const how = { daily: "at most once a day", weekly: "at most once a week" }[ws.settings.nudges === "daily" ? "daily" : "weekly"];
  const foot = `You get this ${how} because Remy's emails are on.`;
  const text = `Hi ${name || "there"},\n\n${ask}\n\n${yesLabel}: ${yes}\n${laterLabel}: ${later}\n\n${foot} Change how often in Account → Appearance & alerts.\n\nRemy`;
  const html = brandEmail({
    host, name, heading: draft ? "Your draft is waiting" : "Did you send it?", preheader: ask,
    blocks: [opening({ kicker: where, title: f.job.title, why: "" }), para(ask)],
    primary: { href: yes, label: yesLabel }, secondary: { href: later, label: laterLabel },
    why: foot, manage: { href: `https://${host}/accounts?tab=settings`, label: "Change how often" },
  });
  return { subject, text, html };
}

/** "Yes, I sent it" from a follow-through email: the application's Tracker card moves to Applied (the student's own answer). */
export function markSent(ws: Workspace, n: Nudge | undefined, at: string): boolean {
  if (n?.kind !== "sent" || !n.appId) return false;
  const t = ws.tracker.find((x) => x.applicationId === n.appId);
  if (!t || t.status !== "Saved") return false;
  t.status = "Applied";
  t.events = [...t.events, { id: uid("ev"), at, status: "Applied", source: "Told Remy (email)" }];
  return true;
}

/** Stage 5b: the openings worth a tailored draft overnight (top `max` fresh fits with no application yet). */
export function overnightPicks(ws: Workspace, now: Date, max = 2): Job[] {
  if (!ws.onboarding.done || !ws.resume?.confirmedAt) return [];
  const skip = new Set([...ws.hiddenJobIds, ...ws.applications.map((a) => a.jobId), ...(ws.nudges || []).filter((n) => n.answer === "later").map((n) => n.jobId)]);
  return fitting(ws, now, skip).slice(0, max);
}

/** The email: plain text plus Remy's branded HTML with two buttons. Both links open Remy (signed in) on the exact step.
 *  `account` is the sign-in account's name, used when the workspace has no name yet (no more "Hi there"). */
export function nudgeEmail(ws: Workspace, job: Job, nudgeId: string, host: string, account = "") {
  const name = firstName(ws) || account.trim().split(/\s+/)[0] || "";
  const where = job.company.trim() || "an employer";
  const draft = waitingDraft(ws, job.id);
  // A draft Remy already made opens as it is (go=1 would redo it).
  const yes = draft ? `https://${host}/resume?tab=tailor&app=${draft.id}&nudge=${nudgeId}&a=yes` : `https://${host}/resume?tab=tailor&job=${encodeURIComponent(job.id)}&go=1&nudge=${nudgeId}&a=yes`;
  const later = `https://${host}/opportunities?nudge=${nudgeId}&a=later`;
  const why = ws.fits[job.id]?.why || "";
  const subject = `${where}: ${job.title} fits you`;
  const what = ({ job: "job", internship: "internship", program: "program", campus: "campus job", event: "event" } as const)[job.kind] || "opening";
  const ask = draft
    ? `I already drafted a tailored resume and cover letter for it. Want to look?`
    : `Want me to tailor your resume for it? You'll see every change before anything is saved.`;
  const yesLabel = draft ? "Yes, show me" : "Yes, tailor it";
  const how = { daily: "at most once a day", weekly: "at most once a week" }[ws.settings.nudges === "daily" ? "daily" : "weekly"];
  const foot = `You get this ${how} because Remy's match emails are on.`;
  const text = `Hi ${name || "there"},\n\nA new ${what} at ${where} fits you: ${job.title}. ${ask}${why ? `\n\n${why}` : ""}\n\n${yesLabel}: ${yes}\nNot now: ${later}\n\n${foot} Change how often in Account → Appearance & alerts.\n\nRemy`;
  const html = brandEmail({
    host, name, heading: `A new ${what} fits you`, preheader: `${job.title} at ${where}. ${ask}`,
    blocks: [opening({ kicker: where, title: job.title, why }), para(ask)],
    primary: { href: yes, label: yesLabel }, secondary: { href: later, label: "Not now" },
    why: foot, manage: { href: `https://${host}/accounts?tab=settings`, label: "Change how often" },
  });
  return { subject, text, html };
}

/** Records the student's answer from an email button, once. Returns the updated list, or null for an unknown id. */
export function answerNudge(list: Nudge[] | undefined, id: string, answer: "yes" | "later", at: string): Nudge[] | null {
  const n = (list || []).find((x) => x.id === id);
  if (!n) return null;
  if (n.answer) return list!;
  return list!.map((x) => (x.id === id ? { ...x, answer, answeredAt: at } : x));
}

/** The background run (after the openings search): one email per student who is due. Only students who opened Remy
 *  since `activeSince` (14 days, the proposal's rule) and finished setup. Released to students (Dilan, Nov 26). */
export async function sendNudges(activeSince: string, send: typeof sendEmail = sendEmail, now = new Date()) {
  if (send === sendEmail && !emailReady()) return 0;
  const host = process.env.PUBLIC_HOST || "remyai.org";
  let sent = 0;
  for (const u of await recentStudents(activeSince, true)) {
    const ws = await loadWorkspace(u.id);
    const follow = followThrough(ws, now);
    const job = follow ? follow.job : nudgeFor(ws, now);
    if (!job) continue;
    const id = uid("n");
    const { subject, text, html } = follow ? followEmail(ws, follow, id, host, u.name) : nudgeEmail(ws, job, id, host, u.name);
    try { await send(ws.profile.applicationEmail || u.email, subject, text, html, stopHeaders(host, u.id, "matches")); } catch (e: any) { console.error("match email failed", e?.message); continue; }
    await saveSections(u.id, { nudges: [...(ws.nudges || []), { id, jobId: job.id, at: now.toISOString(), ...(follow ? { kind: follow.kind, appId: follow.appId } : {}) }].slice(-100), emails: logEmail(ws, "match", subject, now.toISOString()) });
    sent++;
  }
  return sent;
}
