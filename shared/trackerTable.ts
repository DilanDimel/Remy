// The Tracker as one table (Simpler Remy, owners first, Dec 3; Julio's testers asked for "a tracker table like a
// spreadsheet"). Every application with its stage, when it was sent, the next step and the person there, shared by the
// website (client/src/pages/Progress.tsx) and the app (native/src/app/(tabs)/tracker.tsx).
import type { TrackItem, TrackStatus, Workspace } from "./types";

export type TrackRow = { id: string; company: string; role: string; stage: TrackStatus; applied: string; next: string; contact: string; email: string; needsStep: boolean };

const day = (iso: string) => (iso ? iso.slice(0, 10) : "");
const daysSince = (iso: string, now: number) => (iso ? Math.floor((now - Date.parse(iso)) / 864e5) : 0);
const same = (a: string, b: string) => !!a.trim() && a.trim().toLowerCase() === b.trim().toLowerCase();

/** The one next step for an application, from its stage and dates only (never a guess about the employer). */
export function nextStep(t: TrackItem, ws: Workspace, now = Date.now()): string {
  const last = t.events[t.events.length - 1]?.at || "";
  const interview = ws.calendar.find((c) => c.linkedId === t.id && c.date >= day(new Date(now).toISOString()));
  switch (t.status) {
    case "Saved": return "Apply";
    case "Applied": case "Received": return daysSince(last, now) >= 7 ? `Follow up (${daysSince(last, now)} days, no reply)` : "Wait for a reply";
    case "Heard back": return "Reply to them";
    case "Interview": return interview ? `Prepare for ${interview.date}` : "Add the interview date";
    case "Offer": return "Decide on the offer";
    case "Rejected": return t.recovery ? "" : "Ask what would help next time";
    default: return "";
  }
}
const WAITING = new Set(["", "Wait for a reply"]);

export function trackerRows(ws: Workspace, now = Date.now()): TrackRow[] {
  return ws.tracker.map((t) => {
    const person = ws.contacts.find((c) => same(c.org, t.company));
    const next = nextStep(t, ws, now);
    return {
      id: t.id, company: t.company, role: t.role, stage: t.status,
      applied: day(t.events.find((e) => e.status === "Applied")?.at || ""),
      next, contact: person?.name || "", email: person?.email || "", needsStep: !WAITING.has(next),
    };
  });
}

/** A CSV the student can open in Excel or Google Sheets (quotes doubled, every cell quoted). */
export function trackerCsv(rows: TrackRow[]): string {
  const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
  return [["Company", "Role", "Stage", "Applied", "Next step", "Contact", "Email"], ...rows.map((r) => [r.company, r.role, r.stage, r.applied, r.next, r.contact, r.email])].map((r) => r.map(q).join(",")).join("\n");
}
