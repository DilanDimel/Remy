import type { Road } from "./roads";
import { recruitingFor } from "./seasons";
import { SUMMER } from "./timeline";

// Owners (Dec 11, competitor gap 1): My Path as "do X by date Y" for the student's own field and class year. Built only
// from facts Remy already cites: the field's recruiting window (shared/seasons.ts), the road's year steps
// (shared/roads.ts) and the student's own summers up to graduation. Programs and visa dates are passed in by the caller.
export type PlanKind = "season" | "program" | "step" | "summer" | "intl" | "lastmile";
export type PlanItem = { id: string; by: string; title: string; why: string; kind: PlanKind; link?: string; source?: string; /** false: dates from last cycle, check them. */ sure?: boolean };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const lastDay = (y: number, m: number) => new Date(y, m, 0); // m is 1-12
/** The first date on or after `from` with this month and day (day 0 = the month's last day). */
function nextDate(month: number, day: number, from: Date) {
  for (let y = from.getFullYear(); ; y++) {
    const d = day ? new Date(y, month - 1, day) : lastDay(y, month);
    if (d >= new Date(from.getFullYear(), from.getMonth(), from.getDate())) return d;
  }
}
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export function datedPlan(o: { field: string; year: number; graduation?: string; road?: Pick<Road, "steps"> | null; extra?: PlanItem[]; now?: Date }): PlanItem[] {
  const now = o.now || new Date(), y = now.getFullYear(), m = now.getMonth() + 1;
  const year = Math.min(5, Math.max(1, o.year || 1));
  const out: PlanItem[] = [];
  const gm = /\b(20\d\d)\b/.exec(o.graduation || "");
  const academicEnd = m >= 8 ? y + 1 : y;
  const gradYear = gm ? Number(gm[1]) : academicEnd + (4 - Math.min(4, year));
  if (year <= 4) {
    // The recruiting window: be ready before it opens, apply early in it, and the usual last call.
    const r = recruitingFor(o.field, year, now);
    if (r && !r.later) {
      const what = year === 1 ? `${r.label.toLowerCase()} programs that take first-years` : `${r.label.toLowerCase()} internships`;
      const why = r.forYear || `They usually open ${r.window}, ${r.ahead}.`;
      const open = r.open ? now : nextDate(r.from, 1, now);
      const close = nextDate(r.to, 0, open);
      if (!r.open) {
        out.push({ id: "season:ready", by: iso(addDays(open, -14)), title: "Have your resume ready", why: `${r.label} applications usually open in ${r.opens}. A ready resume lets you apply in the first week.`, kind: "season", link: "/resume?tab=base", source: r.source });
        out.push({ id: "season:apply", by: iso(new Date(open.getFullYear(), open.getMonth(), 15)), title: `Apply to your first 3 ${what}`, why, kind: "season", link: "/opportunities?kind=jobs", source: r.source });
      } else out.push({ id: "season:apply", by: iso(addDays(now, 14)), title: `Apply to your first 3 ${what}`, why: `They're open now. ${why}`, kind: "season", link: "/opportunities?kind=jobs", source: r.source });
      out.push({ id: "season:last", by: iso(close), title: `Last call for most ${what}`, why: `Most close by the end of ${r.window.split(" to ")[1]}. Some take rolling applications after that, so check each posting.`, kind: "season", link: "/opportunities?kind=jobs", source: r.source });
    }
    // The road's milestones, one per school year, due when that year ends (this year's when the term ends).
    const term = m >= 8 ? new Date(y, 11, 15) : m <= 5 ? new Date(y, 4, 10) : new Date(y, 7, 15);
    for (const s of o.road?.steps || []) {
      if (s.year < year || s.year > 4) continue;
      const by = s.year === year ? term : new Date(academicEnd + (s.year - year), 3, 30);
      if (by.getFullYear() > gradYear) continue;
      out.push({ id: `step:${s.year}:${s.what.slice(0, 40)}`, by: iso(by), title: s.what.split(/[;(:]| — /)[0].trim().replace(/\.$/, ""), why: s.optional ? "Many people in the field skip this one, so it's your call." : `A ${["", "first-year", "sophomore", "junior", "senior"][s.year]} milestone in this field.`, kind: "step", source: s.source });
    }
    // Each summer before graduation: have it lined up by the end of March.
    const firstSummer = m <= 5 ? y : y + 1;
    for (let S = firstSummer, k = 0; S < gradYear && k < 3; S++, k++) {
      const by = new Date(S, 2, 31);
      out.push({ id: `summer:${S}`, by: iso(by < now ? addDays(now, 14) : by), title: `Line up your summer ${S}`, why: SUMMER[Math.min(4, year + (S - firstSummer))], kind: "summer" });
    }
    // Full-time: most employers hire the fall before graduation.
    const ft = new Date(gradYear - 1, 9, 31);
    const gradBy = new Date(gradYear, 2, 31);
    if (ft > now || gradBy > now) out.push({ id: "fulltime", by: iso(ft > now ? ft : gradBy), title: "Apply to full-time jobs", why: ft > now ? `Many employers hire for jobs after graduation (${gradYear}) in the fall before. Your summer internship may turn into an offer first.` : "Many employers still hire in the spring before graduation. Applying now gives you time for interviews and an offer.", kind: "season", link: "/opportunities?kind=jobs" });
  }
  const today = iso(now), seen = new Set<string>();
  return [...out, ...(o.extra || [])].filter((i) => i.by >= today && !seen.has(i.id) && !!seen.add(i.id)).sort((a, b) => a.by.localeCompare(b.by));
}

/** "2027-02-28" → "Feb 28". */
export const planDay = (by: string) => new Date(by + "T12:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
/** "2027-02-28" → "February 2027". */
export const planMonth = (by: string) => new Date(by + "T12:00").toLocaleDateString("en-US", { month: "long", year: "numeric" });
