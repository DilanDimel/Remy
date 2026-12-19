// Remy's log (Dec 10, Julio's #user-testing idea, Dilan: "somewhere they can track everything they do"): the student
// says what they did in a sentence and Remy reads it here, with no AI call: what kind of thing it was, where, when, how
// long, who they met. Then it checks it against everything the account already knows (the resume, earlier log
// entries, contacts, the calendar, saved openings), decides whether it's ready for the resume yet, and picks the one
// or two questions that would make it better. Every resume line uses only the student's own words and numbers.
import type { CalItem, Contact, ResumeDoc, Task } from "./types";
import { addStoryEntry } from "./storyEntry";

export type LogKind = "service" | "event" | "person" | "project" | "role" | "award" | "class" | "work" | "other";
export interface LogPerson { name: string; title?: string; org?: string }
/** How sure the student is of an answer (both sides of every question): exact, roughly, doesn't know, doesn't apply. */
export type Sure = "exact" | "about" | "unknown" | "na";
export interface LogAnswer { v: string; sure: Sure }
export interface LogEntry {
  id: string;
  /** The day it happened, YYYY-MM-DD. */
  at: string;
  text: string;
  kind: LogKind;
  org?: string;
  hours?: number;
  people?: LogPerson[];
  /** A number from their words ("40 students"). */
  count?: string;
  answers?: Record<string, LogAnswer>;
  /** What the student did with Remy's resume suggestion. */
  resume?: "added" | "dismissed";
  /** Set when a person from this entry was saved to Community. */
  contactId?: string;
  createdAt: string;
}

export const KIND_LABEL: Record<LogKind, string> = {
  service: "Volunteering", event: "Event", person: "Someone you met", project: "Project", role: "Role", award: "Award", class: "Class", work: "Work", other: "Something you did",
};

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const shift = (day: string, n: number) => { const d = new Date(day + "T12:00"); d.setDate(d.getDate() + n); return iso(d); };
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
export const norm = (s = "") => s.toLowerCase().replace(/^the\s+/, "").replace(/[^a-z0-9]+/g, " ").trim();

/** The day it happened, from "today", "yesterday", "last night", "on Tuesday", "Dec 3" or "12/3" (never in the future). */
export function dayOf(text: string, today: string): string {
  const t = text.toLowerCase();
  if (/\byesterday\b|\blast night\b/.test(t)) return shift(today, -1);
  const wd = t.match(/\b(?:on |last )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
  if (wd) { const back = (new Date(today + "T12:00").getDay() - DAYS.indexOf(wd[1]) + 7) % 7 || 7; return shift(today, -back); }
  const md = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})\b/) || t.match(/\b(\d{1,2})\/(\d{1,2})\b/);
  if (md) {
    const m = isNaN(+md[1]) ? MONTHS.indexOf(md[1]) : +md[1] - 1, d = +md[2], y = +today.slice(0, 4);
    if (m >= 0 && m < 12 && d >= 1 && d <= 31) { const day = iso(new Date(y, m, d, 12)); return day > today ? iso(new Date(y - 1, m, d, 12)) : day; }
  }
  return today;
}

// Kinds by the words students use. Order matters: an award or a new role outranks the event it happened at.
const KINDS: [LogKind, RegExp][] = [
  ["award", /\b(won|award(ed)?|scholarship|dean'?s list|honou?r(ed)?|placed (first|second|third|\d)|finalist|semi-?finalist|recogni[sz]ed)\b/i],
  ["role", /\b(elected|became|was named|got (picked|chosen|selected)|joined .{0,30}\bas\b|appointed|new role|president|vice president|vp|treasurer|secretary|officer|captain|chair|director of|lead(er)? of)\b/i],
  ["person", /\b(met|coffee chat|talked (to|with)|spoke (to|with)|connected with|chatted with|networked with|introduced to)\b/i],
  ["service", /\b(volunteer(ed|ing)?|community service|food bank|food pantry|habitat|shelter|served (meals|food)|soup kitchen|tutor(ed|ing)? (kids|students|children)|clean-?up|fundrais(er|ed|ing)|donat(ed|ion drive)|mentor(ed|ing) (kids|students))\b/i],
  ["project", /\b(built|made|created|designed|coded|launched|wrote|analy[sz]ed|project|app|website|model|case comp(etition)?|hackathon|research|presentation|pitch(ed)?)\b/i],
  ["event", /\b(info(rmation)? session|career fair|networking|speaker|conference|workshop|panel|meetup|meeting|seminar|webinar|attended|went to|event|night|summit|expo|competition)\b/i],
  ["work", /\b(shift|worked|work|job|intern(ship)?|clocked)\b/i],
  ["class", /\b(class|course|exam|midterm|final|homework|professor|lab|lecture|quiz)\b/i],
];
export function kindOf(text: string): LogKind {
  // "Met Sarah at the career fair" is about Sarah; "met with my team" is not a person.
  for (const [k, re] of KINDS) if (re.test(text) && (k !== "person" || NAME_AFTER.test(text))) return k;
  return "other";
}

const CAP = "(?:[A-Z][\\w'’&.-]*|of|the|and|for|&)";
const NAME_AFTER = /\b(?:[Mm]et|[Tt]alked (?:to|with)|[Ss]poke (?:to|with)|[Cc]onnected with|[Cc]hatted with|[Cc]offee chat with|[Nn]etworked with|[Ii]ntroduced to)\s+(?:a |an )?([A-Z][a-z]+(?: [A-Z][a-z]+)?)/;
const STOP = new Set(["I", "My", "We", "Today", "Yesterday", "Then", "Also", "And", "The", "A", "An"]);
const tidyOrg = (s: string) => s.replace(/\s+(of|the|and|for|&)$/i, "").replace(/[.,;:]+$/, "").trim();

/** People they met: "Met Sarah Kim, an audit senior at Deloitte" → { name, title, org }. */
export function peopleOf(text: string): LogPerson[] {
  const out: LogPerson[] = [];
  const re = new RegExp(NAME_AFTER.source, "g");
  for (const m of text.matchAll(re)) {
    if (STOP.has(m[1].split(" ")[0])) continue;
    const after = text.slice((m.index || 0) + m[0].length);
    const role = after.match(new RegExp(`^,?\\s*(?:a|an|the|who'?s an?|who is an?)\\s+([A-Za-z][\\w /-]{2,40}?)\\s+(?:at|from|with)\\s+(${CAP}(?:\\s+${CAP}){0,4})`));
    const from = role ? null : after.match(new RegExp(`^\\s+(?:from|at)\\s+(${CAP}(?:\\s+${CAP}){0,4})`));
    out.push({ name: m[1], ...(role ? { title: role[1].trim(), org: tidyOrg(role[2]) } : from ? { org: tidyOrg(from[1]) } : {}) });
  }
  return out;
}

/** Where it happened: the first capitalized place after "at", "with", "for" or "in" that isn't a person's company. */
export function orgOf(text: string, people: LogPerson[] = []): string {
  const re = new RegExp(`\\b(?:at|with|for|in|of|to|joined)\\s+((?:the\\s+)?(?:[A-Z][\\w'’&.-]*)(?:\\s+${CAP}){0,5})`, "g");
  for (const m of text.matchAll(re)) {
    const org = tidyOrg(m[1].replace(/^the\s+/i, ""));
    if (!org || STOP.has(org) || people.some((p) => p.name === org || p.org === org) || DAYS.includes(org.toLowerCase())) continue;
    if (MONTHS.includes(org.toLowerCase().slice(0, 3)) && org.length <= 9) continue;
    return org;
  }
  return "";
}

export const hoursOf = (text: string): number | undefined => {
  const m = text.match(/\b(\d+(?:\.\d+)?|an?|one|two|three|four|five|six)\s*(?:and a half\s*)?(?:hours?|hrs?|h)\b/i);
  if (!m) return undefined;
  const w: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
  const n = (w[m[1].toLowerCase()] ?? parseFloat(m[1])) + (/and a half/i.test(m[0]) ? 0.5 : 0);
  return n > 0 && n <= 24 ? n : undefined;
};
const COUNT = /\b(\d[\d,]*\+?)\s+(people|students|kids|children|guests|families|members|attendees|volunteers|meals|boxes|bags|pounds|lbs|teams|users|customers|donors|dollars)\b|\$\d[\d,]*/i;
export const countOf = (text: string) => (text.match(COUNT) || [""])[0];

/** Everything Remy can read from one sentence, with no AI. */
export function readLog(text: string, today: string, id = "", now = new Date().toISOString()): LogEntry {
  const people = peopleOf(text);
  const e: LogEntry = { id, at: dayOf(text, today), text: text.trim(), kind: kindOf(text), createdAt: now };
  const org = orgOf(text, people), hours = hoursOf(text), count = countOf(text);
  if (org) e.org = org;
  if (hours) e.hours = hours;
  if (people.length) e.people = people;
  if (count) e.count = count;
  return e;
}

// ---------------------------------------------------------------- what the account already knows

export interface LogContext { log: LogEntry[]; resume?: ResumeDoc | null; contacts?: Contact[]; calendar?: CalItem[]; savedCompanies?: string[]; targetRoles?: string }
export interface LogLinks {
  /** Earlier entries at the same place (the same thread), oldest first, including this one. */
  thread: LogEntry[];
  hours: number;
  since: string;
  /** The resume entry this belongs to, if the resume already has it. */
  onResume?: { section: string; org: string; role: string; entryId: string };
  /** Contacts already saved with this name. */
  knownPeople: string[];
  /** A calendar item that day that this sounds like. */
  calendar?: CalItem;
  /** A saved opening's company that came up. */
  company?: string;
  skills: string[];
}

const same = (a = "", b = "") => { const x = norm(a), y = norm(b); return !!x && !!y && (x === y || (x.length > 4 && y.includes(x)) || (y.length > 4 && x.includes(y))); };
const words = (s: string) => new Set(norm(s).split(" ").filter((w) => w.length > 3));

// The eight NACE career readiness competencies (naceweb.org), by the words a student would use for them.
const NACE: [string, RegExp][] = [
  ["Leadership", /\b(led|lead|organi[sz]ed|ran|president|captain|officer|chair|trained|taught|mentor|coordinat|in charge|elected|recruited)\w*/i],
  ["Teamwork", /\b(team|together|group|with (my|our|the) (club|chapter|team|class)|helped|volunteer|partner)\w*/i],
  ["Communication", /\b(present|pitch|spoke|talk|wrote|explain|tutor|taught|met|network|call|email|interview|speech|panel)\w*/i],
  ["Critical thinking", /\b(analy|model|solve|research|case|data|figured|plan|budget|forecast|valu)\w*/i],
  ["Technology", /\b(excel|python|sql|tableau|code|coded|app|website|software|spreadsheet|power ?bi|figma|quickbooks)\w*/i],
  ["Professionalism", /\b(shift|on time|responsib|customer|client|guest|reliab|every (week|saturday|sunday|monday|tuesday|wednesday|thursday|friday))\w*/i],
  ["Career & self-development", /\b(info(rmation)? session|career fair|workshop|learned|certif|course|coffee chat|conference|seminar|webinar|speaker)\w*/i],
  ["Equity & inclusion", /\b(divers|inclusi|equit|first-gen|underserved|bilingual|translat|refugee|access|community)\w*/i],
];
export const skillsOf = (text: string) => NACE.filter(([, re]) => re.test(text)).map(([s]) => s).slice(0, 3);

export function linkLog(e: LogEntry, ctx: LogContext): LogLinks {
  const thread = [...ctx.log.filter((x) => x.id !== e.id && e.org && same(x.org, e.org)), e].sort((a, b) => a.at.localeCompare(b.at));
  const hours = thread.reduce((n, x) => n + (x.hours || 0), 0);
  let onResume: LogLinks["onResume"];
  // An event or a person at your school isn't the degree on your resume (Dec 19: a Neeley career fair said "Already on your resume under EDUCATION").
  if (e.kind !== "event" && e.kind !== "person") for (const s of ctx.resume?.sections || []) if (!/educat/i.test(s.heading)) for (const r of s.entries) if (!onResume && e.org && same(r.org, e.org)) onResume = { section: s.heading, org: r.org, role: r.role, entryId: r.id };
  const names = new Set((ctx.contacts || []).map((c) => norm(c.name)));
  const knownPeople = (e.people || []).filter((p) => names.has(norm(p.name))).map((p) => p.name);
  const w = words(e.text);
  const calendar = (ctx.calendar || []).find((c) => c.date === e.at && [...words(c.title)].some((x) => w.has(x)));
  const mentions = [e.org, ...(e.people || []).map((p) => p.org), e.text].filter(Boolean).join(" ");
  const company = (ctx.savedCompanies || []).find((c) => c && new RegExp(`\\b${c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(mentions));
  const said = [e.text, ...Object.values(e.answers || {}).map((a) => a.v)].join(". ");
  return { thread, hours, since: thread[0]?.at || e.at, onResume, knownPeople, calendar, company, skills: skillsOf(said) };
}

// ---------------------------------------------------------------- is it ready for the resume?

export type Readiness = { state: "ready" | "growing" | "log"; why: string; /** What it still needs, for "growing". */ left?: string };
/** Recurring things (volunteering, shifts, a club) are resume-ready after 3 visits or 10 hours; a role, an award or a
 *  finished project is ready at once; an event or a person goes to stories and contacts, not the resume. */
export function readiness(e: LogEntry, l: LogLinks): Readiness {
  const n = l.thread.length;
  if (e.kind === "award") return { state: "ready", why: "Awards go on your resume as soon as you get them." };
  if (e.kind === "role") return { state: "ready", why: "A new role is worth a line while you're in it." };
  if (e.kind === "project") return { state: "ready", why: "A project with your part in it makes a strong line." };
  if (e.kind === "service" || e.kind === "work") {
    if (n >= 3 || l.hours >= 10) return { state: "ready", why: `${n} time${n === 1 ? "" : "s"}${l.hours ? `, ${fmtHours(l.hours)}` : ""} since ${monthDay(l.since)}. That's steady enough to list.` };
    const visits = 3 - n, hrs = Math.max(0, 10 - l.hours);
    return { state: "growing", why: "One visit is a start. Steady service is what reads well.", left: `${visits} more visit${visits === 1 ? "" : "s"}${l.hours ? ` or ${fmtHours(hrs)} more` : ""}` };
  }
  if (e.kind === "person") return { state: "log", why: "People you meet go to Community, with a reminder to follow up." };
  if (e.kind === "event") return { state: "log", why: "Events count when something came of them: someone you met, a role, or what you learned for interviews." };
  return { state: "log", why: "Kept in your log. If it turns into something bigger, I'll tell you." };
}

export const fmtHours = (h: number) => `${Math.round(h * 4) / 4} hour${h === 1 ? "" : "s"}`;
export const monthDay = (d: string) => new Date(d + "T12:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
const monthYear = (d: string) => new Date(d + "T12:00").toLocaleDateString("en-US", { month: "short", year: "numeric" });

// ---------------------------------------------------------------- the next question

/** Each chip says what kind of answer it is, so a "roughly" answer is written "about 40" and "not sure" leaves it out. */
export interface Chip { label: string; sure: Sure; v?: string; /** Opens a box to type the exact answer. */ type?: boolean }
export interface LogQuestion { id: string; q: string; chips: Chip[]; why: string }

const NUM_CHIPS = (unit: string, rough: string[]): Chip[] => [
  { label: "I know the number", sure: "exact", type: true }, ...rough.map((r) => ({ label: `About ${r}`, sure: "about" as Sure, v: `${r} ${unit}` })),
  { label: "Not sure", sure: "unknown" }, { label: "Doesn't fit", sure: "na" },
];
const BANK: Record<LogKind, LogQuestion[]> = {
  service: [
    { id: "did", q: "What did you do there?", why: "A line says what you did, not just where you were.", chips: [{ label: "Sorted and packed", sure: "exact", v: "sorted and packed donations" }, { label: "Served people directly", sure: "exact", v: "served people directly" }, { label: "Trained or led others", sure: "exact", v: "trained and led other volunteers" }, { label: "Something else", sure: "exact", type: true }] },
    { id: "hours", q: "About how long were you there?", why: "Hours add up to a number you can list.", chips: [{ label: "1 hour", sure: "exact", v: "1" }, { label: "2 hours", sure: "exact", v: "2" }, { label: "3 hours", sure: "exact", v: "3" }, { label: "4 or more", sure: "about", v: "4" }, { label: "Didn't keep track", sure: "unknown" }] },
    { id: "count", q: "How much did it add up to? People helped, meals, pounds, anything.", why: "One number makes a line real.", chips: NUM_CHIPS("people", ["20", "50", "100+"]) },
  ],
  event: [
    { id: "met", q: "Did you talk to anyone worth remembering?", why: "The people are usually the point of an event.", chips: [{ label: "Yes, add them", sure: "exact", type: true }, { label: "Only got a first name", sure: "about", type: true }, { label: "No one this time", sure: "na" }] },
    { id: "learned", q: "One thing you learned that you'd bring up in an interview?", why: "It becomes a \"why this company\" answer later.", chips: [{ label: "Type it", sure: "exact", type: true }, { label: "Nothing stood out", sure: "na" }] },
  ],
  person: [
    { id: "reach", q: "Can you reach them again?", why: "A follow-up within two days is what people remember.", chips: [{ label: "Got their email", sure: "exact", type: true }, { label: "Connected on LinkedIn", sure: "exact", v: "LinkedIn" }, { label: "Got a card", sure: "exact", v: "business card" }, { label: "No, didn't get it", sure: "unknown" }] },
    { id: "talked", q: "What did you talk about?", why: "So your follow-up can mention it.", chips: [{ label: "Type it", sure: "exact", type: true }, { label: "Just said hi", sure: "na" }] },
  ],
  project: [
    { id: "part", q: "What was your part?", why: "Resumes need what you did, not what the team did.", chips: [{ label: "I led it", sure: "exact", v: "led it" }, { label: "I built a piece of it", sure: "exact", type: true }, { label: "I helped with it", sure: "exact", v: "helped" }] },
    { id: "result", q: "What came out of it?", why: "A result is what makes a line stand out.", chips: NUM_CHIPS("", []).map((c) => (c.sure === "exact" ? { ...c, label: "Type the result" } : c)) },
  ],
  role: [
    { id: "size", q: "How many people are in the group?", why: "The size tells a recruiter what you're responsible for.", chips: NUM_CHIPS("members", ["15", "40", "100+"]) },
    { id: "own", q: "What's one thing you'll own this term?", why: "We'll come back to it at the end of the term for a result.", chips: [{ label: "Type it", sure: "exact", type: true }, { label: "Don't know yet", sure: "unknown" }] },
  ],
  award: [
    { id: "for", q: "What was it for?", why: "The reason is half of an award line.", chips: [{ label: "Type it", sure: "exact", type: true }, { label: "It's in the name", sure: "na" }] },
    { id: "out", q: "Out of how many?", why: "\"1 of 3 out of 120\" says more than the name.", chips: NUM_CHIPS("applicants", ["20", "100", "500+"]) },
  ],
  class: [{ id: "project", q: "Was there a project or result you'd show someone?", why: "Class projects count as experience.", chips: [{ label: "Yes, tell Remy", sure: "exact", type: true }, { label: "Not this time", sure: "na" }] }],
  work: [
    { id: "did", q: "What did you handle on this shift?", why: "Your best line comes from what you did beyond the basics.", chips: [{ label: "Trained someone", sure: "exact", v: "trained a new team member" }, { label: "Handled a rush", sure: "exact", v: "kept up during a rush" }, { label: "Something else", sure: "exact", type: true }] },
    { id: "hours", q: "How long was the shift?", why: "Hours add up for applications that ask.", chips: [{ label: "4 hours", sure: "exact", v: "4" }, { label: "6 hours", sure: "exact", v: "6" }, { label: "8 hours", sure: "exact", v: "8" }, { label: "Didn't keep track", sure: "unknown" }] },
  ],
  other: [{ id: "what", q: "Was this for a club, a job, volunteering or just you?", why: "So I know where it belongs.", chips: [{ label: "A club", sure: "exact", v: "club" }, { label: "Volunteering", sure: "exact", v: "volunteering" }, { label: "Just me", sure: "exact", v: "personal" }] }],
};

/** One or two questions, never one the sentence already answers, never one already answered or skipped. */
export function nextQuestions(e: LogEntry, max = 2): LogQuestion[] {
  const a = e.answers || {};
  return (BANK[e.kind] || []).filter((q) => !a[q.id]
    && !(q.id === "hours" && e.hours) && !((q.id === "count" || q.id === "size" || q.id === "out") && e.count)
    && !(q.id === "met" && e.people?.length)).slice(0, max);
}

/** Puts an answer on the entry: "hours" fills the hours; a rough number reads "about 40"; "not sure" is kept so the
 *  question isn't asked again, and the line simply leaves it out. */
export function answer(e: LogEntry, qid: string, chip: Chip, typed = ""): LogEntry {
  const v = (chip.type ? typed : chip.v || "").trim();
  const next: LogEntry = { ...e, answers: { ...(e.answers || {}), [qid]: { v, sure: chip.sure } } };
  if (qid === "hours" && v && !isNaN(+v)) next.hours = +v;
  return next;
}

// ---------------------------------------------------------------- the resume line

/** A resume suggestion from only the student's words: what they did (their answer or their sentence), the number
 *  they gave (rough numbers say "about"), and the hours and visits Remy counted. Shown as original vs. proposed. */
export function draftLine(e: LogEntry, l: LogLinks): { line: string; where: string; entry?: { org: string; role: string; dates: string } } {
  const a = e.answers || {};
  const did = a.did?.v || a.part?.v || a.what?.v || "";
  const num = (q?: LogAnswer) => (q && q.v && q.sure !== "unknown" && q.sure !== "na" ? (q.sure === "about" ? `about ${q.v}` : q.v) : "");
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const base = did ? cap(did) : cap(e.text.replace(/^(today|yesterday|this week|last night)[, ]+/i, "").replace(/^i\s+/i, "").replace(/\s+(today|yesterday|last night|this (morning|afternoon|evening))\b/gi, "").replace(/\s+for\s+\w+(\.\d+)?\s*(hours?|hrs?)\b/i, "").replace(/[.!]+$/, ""));
  const count = num(a.count) || num(a.size) || num(a.out) || e.count || "";
  // The entry already names the place, so the line doesn't repeat it ("Volunteered at the food bank" → "Volunteered").
  let line = base;
  if (e.org && !did) line = line.replace(new RegExp(`\\s+(?:at|with|for|in)\\s+(?:the\\s+)?${e.org.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i"), "");
  const base2 = line;
  if (e.kind === "service" || e.kind === "work") {
    const n = l.thread.length;
    const tail = [l.hours ? fmtHours(l.hours) : "", n > 1 ? `over ${n} visits since ${monthYear(l.since).split(" ")[0]}` : ""].filter(Boolean).join(" ");
    line = [base2, count && !base2.includes(count) ? `for ${count}` : "", tail ? `(${tail})` : ""].filter(Boolean).join(" ");
  } else if (count && !base2.includes(count)) line = `${base2}, ${e.kind === "role" ? "a group of " : ""}${count}`;
  if (a.result?.v && a.result.sure !== "na" && a.result.sure !== "unknown") line += `; ${a.result.sure === "about" ? "about " : ""}${a.result.v}`;
  const where = l.onResume ? `${l.onResume.org}${l.onResume.role ? `, ${l.onResume.role}` : ""}` : SECTION[e.kind] || "Experience";
  return { line, where, ...(l.onResume ? {} : { entry: { org: e.org || "", role: ROLE[e.kind] || "", dates: `${monthYear(l.since)} – Present` } }) };
}
const SECTION: Partial<Record<LogKind, string>> = { service: "Community Service", work: "Experience", project: "Projects", role: "Leadership & Activities", award: "Honors & Awards" };
const ROLE: Partial<Record<LogKind, string>> = { service: "Volunteer", role: "", project: "", work: "" };

// ---------------------------------------------------------------- the season in numbers

export function seasonNumbers(log: LogEntry[], from: string) {
  const s = log.filter((e) => e.at >= from);
  return {
    entries: s.length,
    hours: s.reduce((n, e) => n + (e.hours || 0), 0),
    people: s.reduce((n, e) => n + (e.people?.length || 0), 0),
    events: s.filter((e) => e.kind === "event" || e.kind === "person").length,
    places: new Set(s.map((e) => norm(e.org)).filter(Boolean)).size,
  };
}

const STORY_KIND: Partial<Record<LogKind, string>> = { service: "volunteer", work: "job", project: "project", role: "club", award: "award" };
/** Puts the approved line on the resume: under the entry it already matches, else as a new entry in its section
 *  (the same way story-to-bullets adds one). The caller saves it with PUT /api/resume/doc. */
export function addLogLine(doc: ResumeDoc, e: LogEntry, l: LogLinks, line: string): ResumeDoc {
  const text = line.trim();
  if (!text) return doc;
  if (l.onResume) {
    const sections = doc.sections.map((s) => ({ ...s, entries: s.entries.map((r) => (r.id === l.onResume!.entryId ? { ...r, bullets: [...r.bullets, { id: `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, text }] } : r)) }));
    return { ...doc, sections };
  }
  const d = draftLine(e, l).entry!;
  const [start, end] = d.dates.split(" – ");
  return addStoryEntry(doc, { kind: STORY_KIND[e.kind] || "job", org: d.org, role: d.role, start, end: end || "", city: "" }, [text]);
}

/** Someone the student met gets a thank-you to-do for the next day (research: within 24 hours). Its id ties it to the
 *  entry, so undoing the entry in chat takes the to-do away too. Nothing is ever sent for the student. */
export function thankYouTask(e: LogEntry): Task | null {
  const p = e.people?.[0];
  if (e.kind !== "person" || !p) return null;
  const d = new Date(e.at + "T12:00Z"); d.setUTCDate(d.getUTCDate() + 1);
  return { id: `t-${e.id}`, title: `Send ${p.name} a thank-you`, why: `You met ${p.name.split(" ")[0]}${p.org ? ` (${p.org})` : ""}. A short note within a day is remembered; it opens in your own mail.`, due: d.toISOString().slice(0, 10), category: "Connect", done: false, source: "log", link: `/progress?tab=log&open=${e.id}` };
}
