// Meeting notes into Tracker (Dec 10, Dilan: "as soon as the meeting is done, AI is like: I looked through your notes and
// found this"), plus each person's history in Community ("when was the last time you reached out... it knows everything").
// The server's AI reads notes from a connected notes app, an uploaded voice memo or pasted text (server/meetings/), and this
// file cleans what it found and turns the lines the student approves into contacts, to-dos, a Log entry and history.
import type { Contact, OutreachDraft, Task } from "./types";
import { norm, readLog, type LogEntry } from "./experienceLog";

/** Where notes come from. "connect" tools sign in with OAuth (MCP); Fathom sends each call to a private webhook link. */
export type NotesTool = "granola" | "otter" | "readai" | "fireflies" | "fathom";
export const NOTE_TOOLS: { key: NotesTool; label: string; what: string; how: "mcp" | "hook"; url?: string; site: string }[] = [
  { key: "granola", label: "Granola", what: "Reads each meeting's summary. Free Granola works (last 30 days).", how: "mcp", url: "https://mcp.granola.ai/mcp", site: "https://www.granola.ai" },
  { key: "otter", label: "Otter", what: "Reads your Otter conversations, including the free plan.", how: "mcp", url: "https://mcp.otter.ai/mcp", site: "https://otter.ai" },
  { key: "readai", label: "Read AI", what: "Reads summaries and transcripts. Every plan works.", how: "mcp", url: "https://api.read.ai/mcp", site: "https://www.read.ai" },
  { key: "fireflies", label: "Fireflies", what: "Reads transcripts and action items after each call.", how: "mcp", url: "https://api.fireflies.ai/mcp", site: "https://fireflies.ai" },
  { key: "fathom", label: "Fathom", what: "Sends Remy each call as soon as it's ready. The free plan works.", how: "hook", site: "https://fathom.video" },
];
export const isNotesTool = (s: string): s is NotesTool => NOTE_TOOLS.some((t) => t.key === s);

/** Something one side said they'd do. */
export interface Promised { who: "me" | "them"; text: string }
/** One moment with a person: a talk (with its length), an email, or a note. Saved on the contact (contact.history). */
export interface Touch { id: string; on: string; kind: "met" | "call" | "email" | "note"; minutes?: number; where?: string; topics: string[]; promises?: Promised[]; worth?: string[]; source: string }

export interface FoundPerson { name: string; title?: string; org?: string; email?: string; topics: string[]; promises: Promised[]; worth: string[]; quote?: string }
export interface FoundStep { title: string; due?: string; quote?: string }
/** What Remy found in one meeting's notes, before the student approves anything. */
export interface MeetingRead { title: string; on: string; minutes?: number; source: string; people: FoundPerson[]; steps: FoundStep[]; log: string; leftOut: number }
/** A meeting waiting in Remy's inbox: pulled from a notes app or sent by Fathom. Text is deleted once read. */
export interface InboxMeeting { id: string; source: string; title: string; on: string; minutes?: number }

// Personal things people say in passing never get saved about them (Remy keeps work facts only).
const PRIVATE = /\b(health|sick|illness|cancer|diagnos\w*|pregnan\w*|therap\w*|medicat\w*|disab\w*|religio\w*|church|mosque|temple|pray\w*|politic\w*|democrat\w*|republican\w*|vote[ds]?|divorc\w*|girlfriend|boyfriend|wife|husband|dating|sexual\w*|gay|lesbian|immigra\w*|visa status|salary history|age \d+|years old)\b/i;
export const isPrivate = (s: string) => PRIVATE.test(s);

const txt = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

/** Cleans the AI's answer: only quotes that are really in the notes, no private details, sane sizes. */
export function cleanRead(raw: any, notes: string, meta: { title: string; on: string; minutes?: number; source: string }): MeetingRead {
  const hay = flat(notes);
  let leftOut = Math.max(0, Math.round(Number(raw?.leftOut) || 0));
  // A quote counts only if its words appear in the notes as written (an invented quote is dropped, not shown).
  const quote = (q: unknown) => { const s = txt(q, 240).replace(/^["“]|["”]$/g, ""); return s && flat(s).length >= 8 && hay.includes(flat(s)) ? s : undefined; };
  const keep = (list: unknown, max: number, n = 160) => {
    const out: string[] = [];
    for (const v of Array.isArray(list) ? list : []) { const s = txt(v, n); if (!s) continue; if (isPrivate(s)) { leftOut++; continue; } if (out.length < max) out.push(s); }
    return out;
  };
  const promises = (list: unknown): Promised[] => (Array.isArray(list) ? list : []).map((p: any) => ({ who: p?.who === "them" ? "them" as const : "me" as const, text: txt(p?.text, 160) })).filter((p) => p.text && !isPrivate(p.text)).slice(0, 4);
  const seen = new Set<string>();
  const people: FoundPerson[] = [];
  for (const p of Array.isArray(raw?.people) ? raw.people : []) {
    const name = txt(p?.name, 80);
    if (!name || /^(speaker|unknown|me|i)\b/i.test(name) || seen.has(norm(name))) continue;
    seen.add(norm(name));
    const email = txt(p?.email, 120);
    people.push({ name, title: txt(p?.title, 120) || undefined, org: txt(p?.org, 120) || undefined, email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && hay.includes(flat(email)) ? email : undefined,
      topics: keep(p?.topics, 5), promises: promises(p?.promises), worth: keep(p?.worth, 3, 120), quote: quote(p?.quote) });
    if (people.length >= 12) break;
  }
  const steps: FoundStep[] = (Array.isArray(raw?.steps) ? raw.steps : []).map((s: any) => ({ title: txt(s?.title, 140), due: day(s?.due) || undefined, quote: quote(s?.quote) }))
    .filter((s: FoundStep) => s.title && !isPrivate(s.title)).slice(0, 10);
  const minutes = meta.minutes || (Number(raw?.minutes) > 0 && Number(raw.minutes) < 600 ? Math.round(Number(raw.minutes)) : undefined);
  return { title: txt(raw?.title, 120) || meta.title || "Your meeting", on: day(raw?.on) || meta.on, minutes, source: meta.source, people, steps, log: txt(raw?.log, 300), leftOut: Math.min(leftOut, 99) };
}

/** Which saved contact a found person is: same name, or same first name at the same company. */
export function matchContact(p: { name: string; org?: string }, contacts: Contact[]): Contact | undefined {
  const n = norm(p.name);
  const first = n.split(" ")[0];
  return contacts.find((c) => norm(c.name) === n) || (p.org ? contacts.find((c) => norm(c.name).split(" ")[0] === first && c.org && norm(c.org) === norm(p.org!)) : undefined);
}

/** Everything with one person, newest first: saved talks, Log entries about them, emails they were sent, when you met. */
export function historyOf(c: Contact, log: LogEntry[] = [], outreach: OutreachDraft[] = []): Touch[] {
  const out: Touch[] = [...(c.history || [])];
  const n = norm(c.name);
  for (const e of log) if (e.contactId === c.id || e.people?.some((p) => norm(p.name) === n))
    // A meeting read saves both a touch and a Log line for the same day: show the touch once.
    if (!out.some((t) => t.id === "log-" + e.id || (t.on === e.at && (t.kind === "met" || t.kind === "call")))) out.push({ id: "log-" + e.id, on: e.at, kind: e.kind === "person" || e.kind === "event" ? "met" : "note", topics: [e.text], source: "Your Log" });
  for (const o of outreach) if (o.contactId === c.id && o.status !== "draft")
    out.push({ id: "out-" + o.id, on: (o.approvedAt || o.createdAt).slice(0, 10), kind: "email", topics: o.subject ? [o.subject] : [], source: "Opened in your own mail" });
  if (c.metOn && !out.some((t) => t.on === c.metOn && (t.kind === "met" || t.kind === "call")))
    out.push({ id: "met-" + c.id, on: c.metOn, kind: "met", where: c.met, topics: [], source: "When you added them" });
  return out.sort((a, b) => b.on.localeCompare(a.on));
}

const daysBetween = (a: string, b: string) => Math.max(0, Math.round((Date.parse(b + "T12:00") - Date.parse(a + "T12:00")) / 864e5));
/** The numbers on a person: times you talked, minutes, last talk, last email and days since. */
export function personStats(h: Touch[], today: string) {
  const talks = h.filter((t) => t.kind === "met" || t.kind === "call");
  const wrote = h.filter((t) => t.kind === "email").map((t) => t.on).sort().pop();
  const lastTalk = talks.map((t) => t.on).sort().pop();
  return { times: talks.length + h.filter((t) => t.kind === "email").length, minutes: talks.reduce((s, t) => s + (t.minutes || 0), 0), lastTalk, wrote, sinceWrote: wrote ? daysBetween(wrote, today) : undefined, sinceTalk: lastTalk ? daysBetween(lastTalk, today) : undefined };
}
/** Promises still open: the newest talk's promises, unless an email went out after it. */
export function openPromises(h: Touch[]): (Promised & { on: string })[] {
  const lastEmail = h.filter((t) => t.kind === "email").map((t) => t.on).sort().pop() || "";
  return h.filter((t) => t.promises?.length && t.on >= lastEmail).flatMap((t) => t.promises!.map((p) => ({ ...p, on: t.on }))).slice(0, 5);
}

/** What the student kept on the Review screen: which people (new, an existing contact id, or skip), steps and the Log line. */
export interface Picks { people: ("new" | "skip" | string)[]; steps: boolean[]; log: boolean; logText?: string }
type Parts = { contacts: Contact[]; tasks: Task[]; log: LogEntry[] };
/** Turns approved lines into contacts with history, to-dos and one Log entry. Pure: returns the new lists. */
export function applyRead(ws: Parts, r: MeetingRead, picks: Picks, newId: (p: string) => string, now = new Date().toISOString()): Parts & { saved: number } {
  const contacts: Contact[] = ws.contacts.map((c) => ({ ...c }));
  let saved = 0;
  const people: { name: string; org?: string }[] = [];
  r.people.forEach((p, i) => {
    const pick = picks.people[i] || "skip";
    if (pick === "skip") return;
    const touch: Touch = { id: newId("h"), on: r.on, kind: "met", minutes: r.people.length === 1 ? r.minutes : undefined, where: r.title, topics: p.topics, promises: p.promises.length ? p.promises : undefined, worth: p.worth.length ? p.worth : undefined, source: r.source };
    let c = pick === "new" ? undefined : contacts.find((x) => x.id === pick);
    if (!c) {
      c = { id: newId("c"), name: p.name, title: p.title || "", org: p.org || "", email: p.email || "", why: p.topics[0] || `Met at ${r.title}`, tags: [], label: "Student provided", met: r.title, metOn: r.on, history: [] };
      contacts.push(c);
    } else { c.title ||= p.title || ""; c.org ||= p.org || ""; c.email ||= p.email || ""; }
    c.history = [touch, ...(c.history || []).filter((t) => !(t.on === r.on && t.where === r.title))].slice(0, 200);
    people.push({ name: p.name, org: p.org });
    saved++;
  });
  const tasks = [...ws.tasks];
  r.steps.forEach((s, i) => {
    if (!picks.steps[i]) return;
    tasks.unshift({ id: newId("t"), title: s.title, why: s.quote ? `From your notes from ${r.title}: "${s.quote}"` : `From your notes from ${r.title}.`, due: s.due || "", category: "Connect", done: false, source: "Meeting notes", link: "/progress?tab=log" });
    saved++;
  });
  let log = ws.log;
  const text = (picks.logText ?? r.log).trim();
  if (picks.log && text) {
    const e = readLog(text, r.on, newId("lg"), now);
    e.at = r.on;
    if (people.length) e.people = people;
    if (r.minutes && !e.hours && r.minutes >= 30) e.hours = Math.round((r.minutes / 60) * 4) / 4;
    log = [e, ...log];
    saved++;
  }
  return { contacts, tasks, log, saved };
}
