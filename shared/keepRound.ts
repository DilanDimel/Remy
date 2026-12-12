// Keep or Pass round (Dec 12 proposal #15): which openings go in a round, and the facts on each card. Pure, so
// server/keepRound.test.ts can check it; the screen is client/src/components/KeepRound.tsx.
import type { Job, JobFit, Workspace } from "./types";

export const ROUND_SIZE = 10;


/** The round: ranked openings the student hasn't kept or passed yet, newest week first, at most ten. */
export function roundOf(w: Workspace, ranked: Job[], now = Date.now()) {
  const open = ranked.filter((j) => j.kind !== "event" && !w.jobFeedback?.[j.id] && !w.savedJobIds.includes(j.id) && !w.hiddenJobIds.includes(j.id));
  const week = new Date(now - 7 * 864e5).toISOString();
  const fresh = open.filter((j) => (j.foundAt || "") > week);
  return { jobs: (fresh.length ? fresh : open).slice(0, ROUND_SIZE), fresh: fresh.length };
}

/** The fit number on the card: the ranking score (shared with the list order), held to 1-99. */
export const fitPct = (f?: JobFit) => (f?.score === undefined ? null : Math.max(1, Math.min(99, f.score)));

/** How often the employer's page answered Remy's checks in the last 30 days. */
export function liveLine(j: Job, now = Date.now()) {
  const month = new Date(now - 30 * 864e5).toISOString();
  const recent = (j.checks || []).filter((c) => c.at > month);
  if (!recent.length) return null;
  const ok = recent.filter((c) => c.result === "reachable").length;
  const last = recent[0];
  return `${j.company} answered ${ok} of ${recent.length} check${recent.length === 1 ? "" : "s"} this month${last.result === "reachable" ? ", so this posting is live" : last.result === "closed-signal" ? ", but the last one suggests it closed" : ""}.`;
}

export function skillLine(f?: JobFit) {
  if (!f) return null;
  const total = f.matched.length + f.gaps.length;
  if (!total) return null;
  return `You have ${f.matched.length} of the ${total} skills it lists.${f.gaps.length ? ` Missing: ${f.gaps.slice(0, 2).join(", ")}.` : ""}`;
}

