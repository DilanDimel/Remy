// Follow-ups (owners first, Dec 11; competitor research "beat the black hole": silence after applying is the top student
// complaint). After an application is sent, Remy keeps one dated follow-up on its Tracker row, drafts the note from what
// the student already has (never a made-up fact), and opens it in their own mail app. Nothing is sent for them.
// Timing from career centers: about 7–10 days after applying (UNLV), a thank-you within 24 hours of an interview, and a
// check-in 5 business days after the date they were given (Dartmouth). FOLLOW_SOURCES lists the pages.
import type { TrackItem, Workspace } from "./types";
import { firstName } from "./names";

export const FOLLOW_SOURCES = [
  "https://www.unlv.edu/career-services-workforce-dev/student-alumni-resources/following-up",
  "https://careerdesign.dartmouth.edu/resources/interview-and-networking-follow-up/",
];

export type FollowKind = "applied1" | "applied2" | "close" | "reply" | "thanks" | "afterInterview";
export type FollowUp = {
  trackId: string; company: string; role: string; kind: FollowKind;
  /** YYYY-MM-DD the follow-up is due. */ due: string;
  /** Days from today to the due date: 0 today, negative = overdue. */ in: number;
  title: string; why: string;
  /** Who to write to, when the student has someone at the company. */ to?: { name: string; email: string };
  subject: string; body: string;
};

const DAY = 864e5;
const ymd = (t: number) => new Date(t).toISOString().slice(0, 10);
const at = (d: string) => Date.parse(d.slice(0, 10) + "T12:00:00Z");
const plus = (d: string, n: number) => ymd(at(d) + n * DAY);
/** n business days after d (Saturday and Sunday skipped). */
export function plusBusiness(d: string, n: number) {
  let t = at(d);
  while (n > 0) { t += DAY; const w = new Date(t).getUTCDay(); if (w !== 0 && w !== 6) n--; }
  return ymd(t);
}
const same = (a: string, b: string) => !!a.trim() && a.trim().toLowerCase() === b.trim().toLowerCase();
const nice = (d: string) => new Date(at(d)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** The person at the company the student already knows (Community), with an email when they have one. */
function personAt(t: TrackItem, ws: Pick<Workspace, "contacts">) {
  const c = ws.contacts.filter((x) => same(x.org, t.company)).sort((a, b) => Number(!!b.email) - Number(!!a.email))[0];
  return c ? { name: c.name, email: c.email || "" } : undefined;
}

function draft(kind: FollowKind, t: TrackItem, ws: Pick<Workspace, "profile" | "resume" | "tasks">, to?: { name: string }, interviewOn?: string) {
  const me = firstName(ws) ? ws.profile.name || firstName(ws) : "";
  const hi = to?.name ? `Hi ${to.name.split(/\s+/)[0]},` : "Hello,";
  const role = t.role ? `the ${t.role} role` : "the open role";
  const sign = `\n\nThank you,\n${me || "[Your name]"}`;
  switch (kind) {
    case "thanks": return { subject: `Thank you${t.role ? `: ${t.role}` : ""}`, body: `${hi}\n\nThank you for taking the time to talk with me${interviewOn ? ` on ${nice(interviewOn)}` : ""} about ${role} at ${t.company}. I enjoyed learning about [one thing you discussed], and I'm even more excited about the chance to join the team.\n\nPlease let me know if there's anything else I can send you.${sign}` };
    case "afterInterview": return { subject: `Following up${t.role ? `: ${t.role}` : ""}`, body: `${hi}\n\nI wanted to follow up on my interview for ${role} at ${t.company}. I'm still very interested, and I'd be glad to send anything that would help with your decision. Is there an update on the timeline?${sign}` };
    case "reply": return { subject: `Re: ${t.role || t.company}`, body: `${hi}\n\nThank you for getting back to me about ${role} at ${t.company}. [Answer what they asked, or suggest two or three times you're free.]${sign}` };
    case "applied2": return { subject: `Checking in on my application${t.role ? `: ${t.role}` : ""}`, body: `${hi}\n\nI'm checking in once more on my application for ${role} at ${t.company}. I'm still very interested, and I'd be happy to share anything else that would help.${sign}` };
    default: return { subject: `Following up on my application${t.role ? `: ${t.role}` : ""}`, body: `${hi}\n\nI recently applied for ${role} at ${t.company} and wanted to say how interested I am in it. [One sentence on why this role, in your own words.] I'd welcome the chance to talk, and I'm happy to send anything else you need.${sign}` };
  }
}

const COPY: Record<FollowKind, [string, string]> = {
  applied1: ["Follow up with {c}", "About a week after applying, a short note to a real person keeps your application from going quiet."],
  applied2: ["Check in once more with {c}", "One more short note is fine. After this, Remy suggests moving on."],
  close: ["Close out {c}?", "Two notes and no answer: mark it No reply and put the time into new applications. It doesn't count against you."],
  reply: ["Reply to {c}", "Someone wrote back. Answer within a day while it's fresh."],
  thanks: ["Thank {c} for the interview", "Send it within 24 hours: two or three sentences and one thing you talked about."],
  afterInterview: ["Check in with {c} about your interview", "Five business days after the interview (or after the date they gave you) with no news, a polite check-in is expected."],
};

/** The usual wait before a reply at this application's company (shared/outcomes.ts usualWait), when Remy knows one. */
export type UsualWait = (t: TrackItem) => { days: number; company: string | null } | null;

/** The one follow-up an application needs next, or null. `t.followOn` (a date the student picked) moves it. With
 *  `usual` (outcome graph, owners first), the first follow-up waits until the day after the usual reply time at that
 *  company (kept between 5 and 21 days) instead of the standard 8. */
export function followUpFor(t: TrackItem, ws: Pick<Workspace, "contacts" | "calendar" | "profile" | "resume" | "tasks">, now = new Date(), usual?: UsualWait): FollowUp | null {
  const today = now.toISOString().slice(0, 10);
  const sent = [...(t.followed || [])].sort();
  const lastSent = sent.at(-1) || "";
  const lastEvent = t.events[t.events.length - 1]?.at || "";
  let kind: FollowKind | null = null, due = "", interviewOn: string | undefined, why = "";
  if (t.status === "Applied" || t.status === "Received") {
    const applied = (t.events.find((e) => e.status === "Applied") || t.events[0])?.at || "";
    if (!applied) return null;
    const u = !sent.length ? usual?.(t) : null;
    if (u) {
      const n = Math.min(21, Math.max(5, u.days + 1));
      kind = "applied1"; due = plus(applied, n);
      why = `${u.company ? `At ${u.company}, 7 in 10 replies to students on Remy came within` : "Across employers on Remy, 7 in 10 replies came within"} ${u.days} day${u.days === 1 ? "" : "s"}. Past that, a short note to a real person keeps your application from going quiet.`;
    } else if (!sent.length) { kind = "applied1"; due = plus(applied, 8); }
    else if (sent.length === 1) { kind = "applied2"; due = plus(lastSent, 10); }
    else { kind = "close"; due = plus(lastSent, 14); }
  } else if (t.status === "Heard back") {
    if (lastSent && lastSent >= lastEvent.slice(0, 10)) return null; // they already answered
    kind = "reply"; due = plus(lastEvent || today, 1);
  } else if (t.status === "Interview") {
    const past = ws.calendar.filter((c) => c.linkedId === t.id && c.kind === "Interview" && c.date && c.date <= today).sort((a, b) => b.date.localeCompare(a.date))[0];
    if (!past) return null; // no date yet, or still ahead: the interview prep handles it
    interviewOn = past.date;
    const after = sent.filter((d) => d >= past.date);
    if (!after.length) { kind = "thanks"; due = plus(past.date, 1); }
    else if (after.length === 1) { kind = "afterInterview"; due = plusBusiness(after[0], 5); }
    else return null; // two notes after the interview: wait for them
  } else return null;
  if (t.followOn && /^\d{4}-\d{2}-\d{2}$/.test(t.followOn) && t.followOn > (lastSent || "")) due = t.followOn;
  const to = personAt(t, ws);
  const [title, standardWhy] = COPY[kind];
  const d = draft(kind, t, ws, to, interviewOn);
  return { trackId: t.id, company: t.company, role: t.role, kind, due, in: Math.round((at(due) - at(today)) / DAY), title: title.replace("{c}", t.company), why: why || standardWhy, ...(to ? { to } : {}), ...d };
}

/** Every follow-up due within `ahead` days (0 = today or overdue), most overdue first. */
export function followUpsDue(ws: Pick<Workspace, "tracker" | "contacts" | "calendar" | "profile" | "resume" | "tasks">, now = new Date(), ahead = 0, usual?: UsualWait): FollowUp[] {
  return ws.tracker.map((t) => followUpFor(t, ws, now, usual)).filter((f): f is FollowUp => !!f && f.in <= ahead).sort((a, b) => a.in - b.in);
}

/** The student sent it: remember the day (the next follow-up is worked out from it) and clear a picked date. */
export const markFollowed = (t: TrackItem, now = new Date()): TrackItem => ({ ...t, followed: [...(t.followed || []), now.toISOString().slice(0, 10)].slice(-10), followOn: undefined });

/** A mailto: link the student opens in their own mail app. */
export const followMailto = (f: FollowUp) => `mailto:${f.to?.email ? encodeURIComponent(f.to.email) : ""}?subject=${encodeURIComponent(f.subject)}&body=${encodeURIComponent(f.body)}`;

/** "Follow up today", "Follow up by Dec 18", "Follow up (3 days late)". */
export const dueLabel = (f: FollowUp) => {
  const verb = f.kind === "close" ? "Decide" : f.kind === "thanks" ? "Thank them" : f.kind === "reply" ? "Reply" : "Follow up";
  return f.in < 0 ? `${verb} (${-f.in} day${f.in === -1 ? "" : "s"} late)` : f.in === 0 ? `${verb} today` : `${verb} by ${nice(f.due)}`;
};
