// Outcome graph and ghost predictor (owners first, Dec 12 proposal #16, key "outcomes"). Every Tracker application
// becomes one outcome row (when it went out, whether a person answered and how many days that took, which resume version
// went with it). Rows from every student roll up per company: how often people hear back, how long it takes (the 70th
// percentile is the "usual wait"), and how often they hear nothing. Students only ever see a company once at least
// MIN_STUDENTS different students applied there, so no line can point at one person. Pure: runs on the server, the
// website and the app. Ghosting research behind it: proposal §3 #5 (53% of applicants ghosted in 2026).
import type { Job, TrackItem, TrackStatus, Workspace } from "./types";
import { orgKey } from "./org";

const DAY = 864e5;
const SENT: TrackStatus[] = ["Applied", "Received", "Heard back", "Interview", "Offer", "Rejected", "No reply"];
const REPLY: TrackStatus[] = ["Heard back", "Interview", "Offer", "Rejected"];
/** No answer this many days after applying counts as ghosted, even if the student never marked it "No reply". */
export const GHOST_DAYS = 30;
/** A company's numbers reach students only when this many different students applied there. */
export const MIN_STUDENTS = 3;
/** A posting Remy has seen up this long is flagged as possibly always-open or already filled. */
export const OLD_POSTING_DAYS = 45;

export type OutcomeState = "replied" | "ghosted" | "waiting" | "withdrawn";
export type OutcomeRow = {
  company: string; companyKey: string; appliedAt: string; state: OutcomeState;
  /** Days from applying to the first reply from a person, when there was one. */ replyDays: number | null;
  interview: boolean; offer: boolean; tailored: boolean;
  /** Which resume went out: "base", or a short hash of the approved tailored version (server/jobs/outcomeGraph.ts). */ version: string;
};

const days = (a: string, b: number) => Math.max(0, Math.floor((b - Date.parse(a)) / DAY));

/** One row per application that went out. `versionOf` names the resume version for a tailored application. */
export function outcomeRow(t: TrackItem, now = new Date(), versionOf: (applicationId: string) => string = () => "tailored"): OutcomeRow | null {
  const events = [...(t.events || [])].filter((e) => e && e.at && !isNaN(Date.parse(e.at))).sort((a, b) => a.at.localeCompare(b.at));
  const sent = events.find((e) => SENT.includes(e.status)) || (SENT.includes(t.status) ? events[0] : undefined);
  if (!sent || !t.company?.trim()) return null;
  const reply = events.find((e) => REPLY.includes(e.status) && e.at >= sent.at) || (REPLY.includes(t.status) ? events.at(-1) : undefined);
  const ever = (s: TrackStatus[]) => s.includes(t.status) || events.some((e) => s.includes(e.status));
  const state: OutcomeState = reply ? "replied"
    : t.status === "Withdrawn" ? "withdrawn"
    : t.status === "No reply" || days(sent.at, now.getTime()) >= GHOST_DAYS ? "ghosted" : "waiting";
  return {
    company: t.company.trim(), companyKey: orgKey(t.company), appliedAt: sent.at, state,
    replyDays: reply ? Math.max(0, Math.round((Date.parse(reply.at) - Date.parse(sent.at)) / DAY)) : null,
    interview: ever(["Interview", "Offer"]), offer: ever(["Offer"]), tailored: !!t.applicationId,
    version: t.applicationId ? versionOf(t.applicationId) : "base",
  };
}

/** The value below which `p` of the sorted numbers fall (nearest rank). */
export function percentile(sorted: number[], p: number): number | null {
  if (!sorted.length) return null;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))];
}

export type Tally = { applied: number; replied: number; ghosted: number; interviews: number; offers: number };
export type CompanyOutcome = Tally & { company: string; companyKey: string; students: number; replyP50: number | null; replyP70: number | null };
export type OutcomeGraph = {
  at: string; students: number; total: Tally; tailored: Tally; base: Tally;
  /** Different resume versions that went out (each approved tailored version counts once). */ versions: number;
  /** Days within which 70% of all replies came: the fallback "usual wait" when a company has too few replies. */ replyP70: number | null;
  replies: number; companies: CompanyOutcome[];
};

const tally = (rows: OutcomeRow[]): Tally => ({
  applied: rows.filter((r) => r.state !== "withdrawn").length,
  replied: rows.filter((r) => r.state === "replied").length,
  ghosted: rows.filter((r) => r.state === "ghosted").length,
  interviews: rows.filter((r) => r.interview).length,
  offers: rows.filter((r) => r.offer).length,
});
const waits = (rows: OutcomeRow[]) => rows.map((r) => r.replyDays).filter((d): d is number => d !== null).sort((a, b) => a - b);

/** Rolls every student's rows (one array per student) into the graph. Percentiles need 3+ replies to mean anything. */
export function buildGraph(perStudent: OutcomeRow[][], now = new Date()): OutcomeGraph {
  const all = perStudent.flat();
  const byCo = new Map<string, { rows: OutcomeRow[]; students: Set<number>; names: Map<string, number> }>();
  perStudent.forEach((rows, i) => rows.forEach((r) => {
    if (!r.companyKey) return;
    const c = byCo.get(r.companyKey) || { rows: [], students: new Set<number>(), names: new Map<string, number>() };
    c.rows.push(r); c.students.add(i); c.names.set(r.company, (c.names.get(r.company) || 0) + 1);
    byCo.set(r.companyKey, c);
  }));
  const companies = [...byCo.entries()].map(([companyKey, c]) => {
    const w = waits(c.rows);
    return {
      company: [...c.names.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0], companyKey,
      students: c.students.size, ...tally(c.rows),
      replyP50: w.length >= 3 ? percentile(w, 0.5) : null, replyP70: w.length >= 3 ? percentile(w, 0.7) : null,
    };
  }).sort((a, b) => b.applied - a.applied || a.company.localeCompare(b.company));
  const w = waits(all);
  return {
    at: now.toISOString(), students: perStudent.filter((r) => r.length).length, total: tally(all),
    tailored: tally(all.filter((r) => r.tailored)), base: tally(all.filter((r) => !r.tailored)),
    versions: new Set(all.filter((r) => r.tailored).map((r) => r.version)).size + (all.some((r) => !r.tailored) ? 1 : 0),
    replyP70: w.length >= 10 ? percentile(w, 0.7) : null, replies: w.length, companies,
  };
}

/** What students may see: companies with MIN_STUDENTS+ different students, and the overall usual wait. */
export type PublicOutcomes = { replyP70: number | null; companies: Record<string, CompanyOutcome> };
export const publicOutcomes = (g: OutcomeGraph): PublicOutcomes => ({
  replyP70: g.replyP70,
  companies: Object.fromEntries(g.companies.filter((c) => c.students >= MIN_STUDENTS).map((c) => [c.companyKey, c])),
});

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const rate = (a: number, b: number) => `${a} of ${b}`;

/** The ghost predictor on a Tracker row still waiting for an answer: the usual wait at this company (or overall),
 *  and once it has passed, the nudge to follow up once and keep applying. Null when Remy has nothing real to say. */
export function waitLine(t: TrackItem, o: PublicOutcomes | null | undefined, now = new Date()): { text: string; past: boolean; waited: number; usual: number } | null {
  if (!o || !["Applied", "Received"].includes(t.status)) return null;
  const row = outcomeRow(t, now);
  if (!row || row.state !== "waiting") return null;
  const co = o.companies[row.companyKey];
  const usual = co?.replyP70 ?? o.replyP70;
  if (usual === null || usual === undefined) return null;
  const waited = days(row.appliedAt, now.getTime());
  const who = co?.replyP70 != null ? `At ${co.company}, 7 in 10 replies to students on Remy came within ${plural(usual, "day")}` : `Across employers on Remy, 7 in 10 replies came within ${plural(usual, "day")}`;
  return waited > usual
    ? { past: true, waited, usual, text: `${who}, and it's been ${plural(waited, "day")}. One short follow-up now is worth it, and keep applying elsewhere.` }
    : { past: false, waited, usual, text: `${who}. It's been ${plural(waited, "day")}, so there's still time.` };
}

/** On a job: how students on Remy fared at this company (only with MIN_STUDENTS+ students). */
export function companyLine(company: string, o: PublicOutcomes | null | undefined): string | null {
  const c = o?.companies[orgKey(company)];
  if (!c) return null;
  const settled = c.replied + c.ghosted;
  return `${plural(c.students, "student")} on Remy applied to ${c.company}: ${rate(c.replied, c.applied)} heard back${c.replyP50 != null ? `, usually within ${plural(c.replyP50, "day")}` : ""}${settled && c.ghosted ? `, and ${rate(c.ghosted, c.applied)} heard nothing` : ""}.`;
}

/** On a job: Remy first saw this posting long ago and it's still up (a possible ghost posting). */
export function postingLine(daysUp: number | null | undefined): string | null {
  if (daysUp == null || daysUp < OLD_POSTING_DAYS) return null;
  return `Remy first saw this posting ${daysUp} days ago and it's still up. Long-open postings are sometimes always open or already filled, so apply, but don't wait on it.`;
}

/** The usual wait before a reply (days within which 7 in 10 replies came) for this application's company, else across
 *  employers on Remy; `company` is the name when the number is that company's own. Null when Remy has too few replies. */
export function usualWait(t: Pick<TrackItem, "company">, o: PublicOutcomes | null | undefined): { days: number; company: string | null } | null {
  if (!o) return null;
  const co = o.companies[orgKey(t.company)];
  if (co?.replyP70 != null) return { days: co.replyP70, company: co.company };
  return o.replyP70 != null ? { days: o.replyP70, company: null } : null;
}

const STOP = new Set(["and", "or", "of", "the", "a", "an", "in", "for", "to", "at", "with", "intern", "internship", "summer", "fall", "spring", "winter", "2025", "2026", "2027", "2028", "co", "op", "program", "student", "i", "ii", "iii"]);
const words = (s: string) => new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w)));

/** Once the usual wait has passed: up to `n` other open roles like this one (shared role words, other companies, not
 *  hidden, not already on the Tracker), best match first, so the student keeps applying instead of waiting. */
export function similarOpenings(t: Pick<TrackItem, "company" | "role" | "jobId">, jobs: Job[], ws: Pick<Workspace, "tracker" | "hiddenJobIds">, n = 3, now = new Date()): Job[] {
  const today = now.toISOString().slice(0, 10);
  const want = words(t.role || "");
  if (!want.size) return [];
  const own = orgKey(t.company);
  // Same kind of opening: an internship applicant gets internships, not full-time jobs.
  const kind = jobs.find((j) => j.id === t.jobId)?.kind ?? (/\b(intern|internship|co-?op)\b/i.test(t.role || "") ? "internship" : undefined);
  const tracked = new Set(ws.tracker.flatMap((x) => [x.jobId || "", `${orgKey(x.company)}|${x.role.trim().toLowerCase()}`]));
  return jobs
    .filter((j) => j.id !== t.jobId && j.kind !== "event" && (!kind || j.kind === kind) && (!j.deadline || j.deadline.slice(0, 10) >= today) && orgKey(j.company) !== own && !ws.hiddenJobIds.includes(j.id) && !tracked.has(j.id) && !tracked.has(`${orgKey(j.company)}|${j.title.trim().toLowerCase()}`))
    .map((j) => { const have = words(j.title); let hit = 0; want.forEach((w) => { if (have.has(w)) hit++; }); return { j, score: hit / want.size }; })
    .filter((x) => x.score >= 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, n).map((x) => x.j);
}
