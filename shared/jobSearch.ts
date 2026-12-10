import type { Job } from "./types";

// Dec 10 walkthrough: "investment banking" found nothing while "2028 IB Summer Analyst" was on the list, because search
// only matched title, company and location word for word. Now: every word must appear in the title, company, location,
// pay, summary or posting, and common short forms count as their long forms.
const SAME: [RegExp, string][] = [
  [/\binvestment banking\b/g, "ib"], [/\bprivate equity\b/g, "pe"], [/\bfinancial planning (and|&) analysis\b/g, "fp&a"],
  [/\bsoftware engineer(ing)?\b/g, "swe"], [/\bproduct manage(r|ment)\b/g, "pm"], [/\bmergers (and|&) acquisitions\b/g, "m&a"],
  [/\bhuman resources\b/g, "hr"], [/\bwork from home\b|\bwfh\b/g, "remote"], [/\bsummer analyst\b/g, "summer analyst intern"],
];
const norm = (t: string) => SAME.reduce((s, [re, to]) => s.replace(re, ` ${to} `), ` ${(t || "").toLowerCase()} `).replace(/\s+/g, " ");

/** True when every word of the search shows up somewhere in the opening. */
export function matchesSearch(j: Pick<Job, "title" | "company" | "location"> & Partial<Pick<Job, "summary" | "postingText" | "pay" | "kind">>, q: string): boolean {
  const words = norm(q).trim().split(" ").filter(Boolean);
  if (!words.length) return true;
  const hay = norm([j.title, j.company, j.location, j.pay, j.kind, j.summary, (j.postingText || "").slice(0, 6000)].filter(Boolean).join(" "));
  return words.every((w) => hay.includes(w.length <= 3 ? ` ${w} ` : w));
}

/** "Found today", "Found 3 days ago": when Remy first saw the opening, so students can tell fresh from stale. */
export function foundWhen(foundAt: string | undefined, now = Date.now()): string {
  const t = foundAt ? Date.parse(foundAt) : NaN;
  if (!Number.isFinite(t)) return "";
  const d = Math.floor((now - t) / 86_400_000);
  return d <= 0 ? "Found today" : d === 1 ? "Found yesterday" : d < 30 ? `Found ${d} days ago` : "Found over a month ago";
}
