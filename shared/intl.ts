import type { PlanItem } from "./datedPlan";
import { authKind } from "./workAuth";

// Owners (Dec 11, competitor gap 4): international student mode. Facts from the Dec 11 research
// (/mnt/project-files/gaps-dec11/research/intl-lastmile.md), each with its source. Rules change often, so every
// item tells the student to confirm with their school's international student office (the DSO).
export const INTL_SRC = {
  cpt: "https://studyinthestates.dhs.gov/sevis-help-hub/student-records/fm-student-employment/curricular-practical-training-cpt",
  cptCourt: "https://www.envoyglobal.com/news-alert/us-federal-court-blocks-sevp-restrictions-on-f1-student-cpt/",
  opt: "https://studyinthestates.dhs.gov/students/work/applying-for-practical-training",
  optTime: "https://ois.usc.edu/employment/post-completion-opt/",
  optFee: "https://www.umass.edu/global-affairs/international-students-scholars/i765",
  rules: "https://www.nafsa.org/regulatory-information/8cfr2142f",
  h1b: "https://ogletree.com/insights-resources/blog-posts/uscis-completes-fiscal-year-2027-h-1b-lottery/",
  weighted: "https://www.govinfo.gov/content/pkg/FR-2025-12-29/html/2025-23853.htm",
  capExempt: "https://www.ellis.com/resources/h1b-cap-exempt-employers",
  question: "https://masterscareers.brown.edu/blog/2026/04/15/answering-the-sponsorship-question/",
  questionCu: "https://www.colorado.edu/career/how-answer-work-authorization-questions",
};
const DSO = "Confirm the dates with your school's international student office (your DSO).";

/** Students on F-1 (now or needing sponsorship later) get the visa guide; citizens and green card holders don't. */
export const needsVisaHelp = (workAuth = "") => ["sponsor", "opt"].includes(authKind(workAuth));

export const INTL_GUIDE: { id: string; title: string; body: string; source: string }[] = [
  { id: "cpt", title: "Internships while you study: CPT", body: "Curricular Practical Training lets F-1 students take an internship that's part of their program. You usually need one full academic year of study first, the internship must count toward your degree, and your DSO must approve it on your I-20 before day one. Ask 3 to 4 weeks ahead: schools quote 7 to 10 business days. More than 20 hours a week counts as full-time, and 12 months of full-time CPT ends your OPT. A 2026 change that narrowed CPT was paused by a court on Nov 17, 2026, so ask your DSO what applies now.", source: INTL_SRC.cpt },
  { id: "opt", title: "After graduation: OPT", body: "Optional Practical Training gives 12 months of work in your field. File Form I-765 from 90 days before your program ends to 60 days after. The fee is $470 online. Regular processing takes about 3 to 4 months, so file early; premium processing ($1,780) decides in 30 business days. You can be unemployed for up to 90 days in total.", source: INTL_SRC.opt },
  { id: "stem", title: "STEM degrees: 24 more months", body: "With a STEM degree you can extend OPT by 24 months (36 in total, with 150 days of unemployment allowed). The employer must use E-Verify and sign a training plan with you (Form I-983).", source: INTL_SRC.rules },
  { id: "h1b", title: "Staying longer: the H-1B lottery", body: "Your employer registers you in March ($215) for a job starting October 1. Since Feb 27, 2026 the lottery is weighted by pay: a level IV wage gets four entries, a level I wage one. The cap is 85,000 a year. Universities, their affiliated nonprofits and research organizations are cap-exempt, so they can hire any time of year.", source: INTL_SRC.weighted },
  { id: "question", title: "\"Will you need sponsorship?\" Answer honestly", body: "Answer Yes if you'll need it now or later, even while you're on OPT. Saying No to get through a screen can cost you the offer later. Where there's a comment box, add that you have work authorization through OPT until a date. Check the employer's sponsorship history first: Remy shows it on each job.", source: INTL_SRC.question },
];

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** The visa dates for My Path's plan. year: 1 first-year … 4 senior. */
export function intlPlan(o: { workAuth?: string; year: number; graduation?: string; now?: Date }): PlanItem[] {
  const kind = authKind(o.workAuth);
  if (kind !== "sponsor" && kind !== "opt") return [];
  const now = o.now || new Date(), y = now.getFullYear(), m = now.getMonth() + 1;
  const year = Math.min(5, Math.max(1, o.year || 1));
  if (year >= 5) return [];
  const gm = /\b(20\d\d)\b/.exec(o.graduation || "");
  const gradYear = gm ? Number(gm[1]) : (m >= 8 ? y + 1 : y) + (4 - Math.min(4, year));
  const out: PlanItem[] = [];
  // CPT for each summer internship before graduation, once a full academic year is done.
  if (kind === "sponsor") for (let S = m <= 5 ? y : y + 1; S < gradYear; S++) {
    const yearThen = year + (S - (m <= 5 ? y : y + 1));
    out.push(yearThen <= 1
      ? { id: `intl:cpt:${S}`, by: iso(S, 3, 1), title: `Ask your DSO what work you can do in summer ${S}`, why: `CPT usually needs one full academic year of study first, so a first-year summer is often on-campus work, research or study. ${DSO}`, kind: "intl", source: INTL_SRC.cpt }
      : { id: `intl:cpt:${S}`, by: iso(S, 4, 15), title: `Get CPT approved for your summer ${S} internship`, why: `Your DSO must approve CPT on your I-20 before you start. Ask 3 to 4 weeks ahead with your offer letter. ${DSO}`, kind: "intl", source: INTL_SRC.cpt });
  }
  // OPT: the filing window opens 90 days before a May program end; file early, processing takes months.
  out.push({ id: "intl:opt", by: iso(gradYear, 2, 15), title: "File for OPT (Form I-765)", why: `You can file from 90 days before your program ends. Regular processing takes about 3 to 4 months, so filing at the start of the window means you can start work on time. ${DSO}`, kind: "intl", source: INTL_SRC.optTime });
  out.push({ id: "intl:h1b", by: iso(gradYear, 2, 1), title: "Ask your employer about H-1B registration", why: `Employers register in March for jobs starting October 1. If they'll sponsor you, ask now so you're in that year's lottery. ${DSO}`, kind: "intl", source: INTL_SRC.h1b });
  return out;
}
