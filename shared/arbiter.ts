// The Outreach Arbiter (proposal #1, owners-only key "arbiter") and the morning brief it feeds (key "brief"). One place
// decides what Remy brings up first, in what order, and why: a deadline today beats an interview tomorrow beats a
// follow-up beats a waiting draft beats a new opening. Every card carries one why-line built from the student's own data,
// and a budget caps how often Remy speaks first (Dec 12 research: LinkedIn saw 45% more unsubscribes from sending
// everything). Pure: the website, the app, the server and tests all call the same rules.
import type { Workspace } from "./types";
import { followUpsDue } from "./followUp";
import { quietOn } from "./remyOffers";

export type BriefKind = "deadline" | "interview" | "follow" | "draft" | "match";
export interface BriefCard {
  key: string; kind: BriefKind; label: string; title: string; body: string; why: string;
  action: { label: string; to: string };
  /** Gets through even when the week's budget is used (a deadline or interview today or tomorrow). */
  urgent: boolean;
}
export interface Budget { week: number; usedWeek: number; day: number; usedToday: number; quiet: boolean; quietFrom: number; quietTo: number }

/** At most 1 message a day and 4 a week, never 10 PM to 8 AM; urgent ones still go. */
export const BUDGET = { day: 1, week: 4, quietFrom: 22, quietTo: 8 };
export const BRIEF_MAX = 3;
const MIN_FIT = 60; // same bar as the opening email (server/coach/nudges.ts)
const ORDER: BriefKind[] = ["deadline", "interview", "follow", "draft", "match"];

const DAY = 864e5;
const noon = (d: string) => Date.parse(d.slice(0, 10) + "T12:00:00Z");
const daysTo = (today: string, d: string) => Math.round((noon(d) - noon(today)) / DAY);
const when = (n: number) => (n <= 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`);
const nice = (d: string) => new Date(noon(d)).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
/** Today and the hour in Remy's home time zone (the reminder sweep uses the same). */
export function localNow(now: Date, timeZone = "America/Chicago") {
  const fmt = (tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false }).formatToParts(now);
  let p: Intl.DateTimeFormatPart[];
  try { p = fmt(timeZone); } catch { p = fmt("America/Chicago"); } // an unknown zone from an old device: Central
  const g = (t: string) => p.find((x) => x.type === t)?.value || "";
  return { today: `${g("year")}-${g("month")}-${g("day")}`, hour: Number(g("hour")) % 24 };
}

/** Everything worth bringing up today, before the budget and Not now: best first. */
export function candidates(ws: Workspace, now = new Date()): BriefCard[] {
  const { today } = localNow(now, ws.settings?.timeZone);
  const out: BriefCard[] = [];
  for (const c of ws.calendar || []) {
    if (!c.date) continue;
    const n = daysTo(today, c.date);
    if (c.kind === "Deadline" && n >= 0 && n <= 3)
      out.push({ key: `deadline:${c.id}:${c.date}`, kind: "deadline", label: `Closes ${when(n)}`, title: `${c.title} closes ${when(n)}`,
        body: "Finish it now, or tell Remy it's done so it stops reminding you.", why: `it's on your calendar for ${nice(c.date)}.`, action: { label: "Open your calendar", to: "/calendar" }, urgent: n <= 1 });
    if (c.kind === "Interview" && n >= 0 && n <= 2)
      out.push({ key: `interview:${c.id}:${c.date}`, kind: "interview", label: n === 0 ? "Today" : when(n).replace(/^./, (x) => x.toUpperCase()), title: `${c.title} is ${when(n)}`,
        body: "Reread the posting and pick your three best stories for it.", why: `it's on your calendar for ${nice(c.date)}. Preparing the day before helps most.`, action: { label: "Open Tracker", to: "/progress?tab=tracker" }, urgent: n <= 1 });
  }
  for (const f of followUpsDue(ws, now, 0).slice(0, 2))
    out.push({ key: `follow:${f.trackId}:${f.kind}`, kind: "follow", label: f.in < 0 ? `${plural(-f.in, "day")} overdue` : "Due today", title: f.title,
      body: f.to ? `Remy drafted a short note to ${f.to.name}. You send it from your own email.` : "Remy drafted a short note. You send it from your own email.",
      why: f.why.replace(/^./, (x) => x.toLowerCase()), action: { label: "Read the follow-up", to: "/progress?tab=tracker" }, urgent: false });
  const job = (id: string) => (ws.jobs || []).find((j) => j.id === id);
  const waiting = (ws.applications || []).filter((a) => a.changes.length && a.changes.every((c) => c.status === "pending") && job(a.jobId))
    .sort((a, b) => (b.generatedAt || b.createdAt).localeCompare(a.generatedAt || a.createdAt))[0];
  if (waiting) {
    const j = job(waiting.jobId)!;
    out.push({ key: `draft:${waiting.id}`, kind: "draft", label: waiting.overnight ? "Drafted overnight" : "Waiting on you", title: `Your resume for ${j.company} is ready to look at`,
      body: `${plural(waiting.changes.length, "change")} to accept, edit or skip. Nothing is used until you say so.`,
      why: waiting.overnight ? `it's one of your best fits, so Remy tailored it while you were away.` : `you started tailoring it and haven't decided yet.`,
      action: { label: `Look at the ${plural(waiting.changes.length, "change")}`, to: `/resume?tab=tailor&app=${waiting.id}` }, urgent: false });
  }
  const started = new Set((ws.applications || []).map((a) => a.jobId));
  const skip = new Set([...(ws.savedJobIds || []), ...(ws.hiddenJobIds || []), ...started]);
  const fresh = (ws.jobs || []).filter((j) => j.kind !== "event" && !skip.has(j.id) && j.foundAt && (now.getTime() - Date.parse(j.foundAt)) / DAY <= 3)
    .filter((j) => { const f = ws.fits?.[j.id]; return !!f && !f.excluded && !f.closed && f.eligibility !== "unlikely" && f.regionMatch !== false && (f.score || 0) >= MIN_FIT; })
    .sort((a, b) => (ws.fits[b.id]?.score || 0) - (ws.fits[a.id]?.score || 0))[0];
  if (fresh) {
    const hours = Math.max(1, Math.round((now.getTime() - Date.parse(fresh.foundAt!)) / 36e5));
    out.push({ key: `match:${fresh.id}`, kind: "match", label: "New opening", title: `${fresh.company}: ${fresh.title}`,
      body: "It fits your year, field and where you want to work. Tailor your resume for it in one click.",
      why: `Remy found it ${hours < 24 ? `${plural(hours, "hour")} ago` : `${plural(Math.round(hours / 24), "day")} ago`}. Early applicants hear back more often.`,
      action: { label: "Tailor my resume", to: `/resume?tab=tailor&job=${encodeURIComponent(fresh.id)}&go=1` }, urgent: false });
  }
  return out.sort((a, b) => Number(b.urgent) - Number(a.urgent) || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
}

/** The morning brief: up to three cards the student hasn't put off. */
export function briefCards(ws: Workspace, now = new Date()): BriefCard[] {
  const { today } = localNow(now, ws.settings?.timeZone);
  const later = ws.settings.briefLater || {};
  return candidates(ws, now).filter((c) => !(later[c.key] && later[c.key] > today)).slice(0, BRIEF_MAX);
}

/** How much of Remy's speaking-first budget the automatic emails used. */
export function budgetOf(ws: Pick<Workspace, "emails"> & { settings?: { timeZone?: string } }, now = new Date()): Budget {
  const { hour } = localNow(now, ws.settings?.timeZone); // the student's own night, not Fort Worth's
  const ago = (at: string) => (now.getTime() - Date.parse(at)) / 36e5;
  const sent = (ws.emails || []).filter((e) => ago(e.at) >= 0);
  return { week: BUDGET.week, usedWeek: sent.filter((e) => ago(e.at) < 24 * 7).length, day: BUDGET.day, usedToday: sent.filter((e) => ago(e.at) < 20).length,
    quiet: hour >= BUDGET.quietFrom || hour < BUDGET.quietTo, quietFrom: BUDGET.quietFrom, quietTo: BUDGET.quietTo };
}

/** What Remy would send first right now, and why it would or wouldn't. */
export function arbiterPick(ws: Workspace, now = new Date()): { card: BriefCard | null; send: boolean; reason: string } {
  const card = briefCards(ws, now)[0] || null;
  if (!card) return { card, send: false, reason: "Nothing worth a message today." };
  const b = budgetOf(ws, now), s = ws.settings;
  // The student's own choices come first: a quiet week, or every Remy email turned off in Settings.
  if (quietOn(s, localNow(now, s?.timeZone).today)) return { card, send: false, reason: "Quiet week: the student asked Remy to keep to himself." };
  if (s && !s.notify?.deadlines && !s.notify?.weeklyPlan && s.nudges === "off") return { card, send: false, reason: "The student turned off Remy's emails in Settings." };
  if (b.quiet) return { card, send: false, reason: `Quiet hours (${b.quietFrom}:00 to ${b.quietTo}:00). It waits for the morning.` };
  if (card.urgent) return { card, send: true, reason: "Urgent: due today or tomorrow, so it goes even past the budget." };
  if (b.usedToday >= b.day) return { card, send: false, reason: "Remy already sent one message today." };
  if (b.usedWeek >= b.week) return { card, send: false, reason: `This week's ${b.week} messages are used.` };
  return { card, send: true, reason: `Within the budget (${b.usedWeek} of ${b.week} this week).` };
}
