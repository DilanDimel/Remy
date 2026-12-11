import type { PlanItem } from "./datedPlan";
import { PROGRAMS, type Program } from "./programsData";
import { authKind } from "./workAuth";

// Owners (Dec 11, competitor gap 3): which early programs fit a student's field, class year and visa status.
// Each program's field (from the research) → what in the student's major, road or target roles points to it.
const FIELDS: Record<string, RegExp> = {
  "Finance": /financ|bank|invest|econom|wealth|trading|business admin|\bbba\b/i,
  "Accounting": /account|audit|\btax\b|\bcpa\b/i,
  "Consulting": /consult|strateg|business admin|\bbba\b|general business/i,
  "Tech": /software|computer (science|engineer|info)|computing|cyber|programming|developer|information tech/i,
  "Data": /data|analytic|statist|information system|\bbis\b|\bmis\b|math/i,
  "Engineering": /engineer|manufactur|mechan|electric|weld|machin/i,
  "Energy": /energy|petrol|oil|geolog|environment.*engineer|chemical engineer/i,
  "Government & policy": /government|policy|politic|public admin|international|criminal|history/i,
  "Law": /\blaw\b|legal|pre-?law|paralegal|criminal justice/i,
  "Journalism": /journal|news|writing|english/i,
  "Arts & media": /\bart\b|arts|design|film|media|music|theat|photograph|museum|art history/i,
  "Marketing": /market|advertis|public relations|\bpr\b|communicat|brand/i,
  "Healthcare": /health|medic|pre-?med|kinesi|biolog|pre-?health|public health|pharm/i,
  "Nursing": /nurs/i,
  "Science research": /biolog|chemist|physic|biochem|neuro|natural science|environmental science|ecolog|math|research/i,
  "Agriculture & environment": /agri|environment|ecolog|conserv|forestry|wildlife|natural resource|animal|food/i,
  "Education & nonprofit": /educat|teach|nonprofit|non-profit|social work|psycholog|sociolog|human dev/i,
  "Sports & hospitality": /sport|athlet|hospitality|hotel|tourism|recreation|event/i,
  "Real estate": /real estate|property|construct|urban|architect/i,
  "Supply chain & operations": /supply|logistic|operations|retail|merchandis|purchas/i,
  "Any field": /./,
};
export const PROGRAM_FIELDS = Object.keys(FIELDS);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** Programs that fit: field, class year (1 first-year … 4 senior) and, for students who'll need sponsorship, not US-only. */
export function programsFor(o: { about: string; year: number; workAuth?: string; now?: Date }): Program[] {
  const now = o.now || new Date();
  const visa = authKind(o.workAuth) === "sponsor";
  return PROGRAMS.filter((p) => p.years.includes(Math.min(4, Math.max(1, o.year))) && !(visa && p.usOnly) && (FIELDS[p.field] || /$^/).test(o.about))
    // Ones in the student's own field first, then the ones open to any field; dated before undated.
    .sort((a, b) => +closedNow(a, now) - +closedNow(b, now) || +(a.field === "Any field") - +(b.field === "Any field") || +!a.closes - +!b.closes);
}

/** The next time applications usually close: the first of that month, so a student is never late. */
export function closesBy(p: Program, now = new Date()) {
  if (!p.closes) return "";
  const y = now.getFullYear(), m = now.getMonth() + 1;
  return iso(p.closes >= m ? y : y + 1, p.closes, 1);
}
export const monthName = (m?: number) => (m ? MONTHS[m - 1] : "");

/** Its usual deadline already passed in this school year's cycle (August to July), so the next one is a year out. */
export const closedNow = (p: Program, now = new Date()) => !!p.closes && (p.closes + 4) % 12 < (now.getMonth() + 1 + 4) % 12;

/** Dated programs still open this cycle, for My Path's dates. */
export function programPlan(list: Program[], now = new Date()): PlanItem[] {
  return list.filter((p) => p.closes && !closedNow(p, now)).map((p) => ({
    id: `prog:${p.org}:${p.name}`, by: closesBy(p, now), title: `Apply to ${p.org}: ${p.name}`,
    why: `Usually closes in ${monthName(p.closes)}${p.opens ? ` (opens in ${monthName(p.opens)})` : ""}.${p.paid ? " Paid." : ""}${p.who ? ` Who: ${p.who}.` : ""}`,
    kind: "program" as const, source: p.url, sure: !!p.sure,
  }));
}
