import type { TrackItem } from "./types";
import { authKind } from "./workAuth";

// Owners (Dec 11, competitor gap 5): help between "Offer" and the first weeks. Facts from the Dec 11 research
// (/mnt/project-files/gaps-dec11/research/intl-lastmile.md), each with its source. Shown on Tracker rows marked Offer.
export type MileStep = { id: string; title: string; body: string; source: string; /** A message the student can copy. */ script?: string };
export type MileGroup = { id: string; title: string; steps: MileStep[] };

export function lastMile(o: { company: string; role: string; name?: string; workAuth?: string }): MileGroup[] {
  const at = o.company || "the company", me = o.name?.split(/\s+/)[0] || "[Your name]";
  const intl = ["sponsor", "opt"].includes(authKind(o.workAuth));
  return [
    { id: "decide", title: "Decide", steps: [
      { id: "deadline", title: "Find your deadline", body: "One to two weeks to decide is common. Many schools ask employers to give at least three weeks, so check your career center's offer policy before you answer.", source: "https://www.naceweb.org/career-development/organizational-structure/advisory-opinion-setting-reasonable-deadlines-for-job-offers" },
      { id: "extend", title: "Need more time? Ask early, with a reason and a date", body: "Ask as soon as you know, say why (for example, you're finishing another interview process), and name a specific date. Call if you can, then confirm by email.", source: "https://career.vt.edu/job-search/deciding/requesting_extension.html",
        script: `Hi [recruiter's name],\n\nThank you again for the ${o.role || "internship"} offer at ${at}. I'm excited about it. I'm finishing another interview process and want to give you a firm answer. Would it be possible to have until [date]?\n\nThank you,\n${me}` },
    ] },
    { id: "move", title: "Moving and housing", steps: [
      { id: "relo", title: "Ask about relocation help", body: "About half of employers help interns move, usually with a lump sum (typically $3,310 for housing and $1,417 for travel, NACE 2026). Price your move first so your ask has numbers. Relocation money is taxable income.", source: "https://naceweb.org/talent-acquisition/internships/relocation-assistance-for-interns-why-it-matters-and-how-employers-set-amounts",
        script: `Hi [recruiter's name],\n\nI'm looking forward to joining ${at}. I'll be moving to [city] for the summer and wanted to ask whether ${at} offers relocation or housing help for interns. Housing there runs about $[amount] for the summer. How have past interns found a place?\n\nThank you,\n${me}` },
      { id: "housing", title: "Find a place for the summer", body: "Ask how past interns found housing. Many universities rent summer rooms to interns (NYU and UC Berkeley do), and furnished monthly rentals work for short stays.", source: "https://studentsuccess.utk.edu/career/students/gain-experience/housing-relocation-resources/" },
      { id: "scam", title: "Watch for rental scams", body: "Walk away if the rent is far below others nearby, the owner can't show you the place, you're rushed, or they ask for a wire transfer, gift cards or crypto, or your Social Security number before you've seen a lease.", source: "https://consumer.ftc.gov/articles/rental-listing-scams" },
    ] },
    { id: "first", title: "Before day one", steps: [
      { id: "i9", title: "Bring your documents for Form I-9", body: "You fill in Section 1 by your first day, and the employer checks your documents within three business days. You choose them: one from List A (like a passport) or one each from Lists B and C (like a driver's license and a Social Security card).", source: "https://uscis.gov/i-9-central/completing-form-i-9/completing-section-2-employer-review-and-attestation" },
      { id: "pay", title: "Set up pay: Form W-4 and direct deposit", body: "The W-4 tells your employer how much federal tax to hold back. Ask how and when you'll be paid.", source: "https://www.irs.gov/forms-pubs/about-form-w-4" },
      { id: "start", title: "Confirm start time, dress and what to bring", body: "Then, in week one, set a weekly 1:1 with your manager and agree on goals for your first 30 and 60 days.", source: "https://careers.umd.edu/find-jobs-internships/internships/preparing-for-your-internship" },
    ] },
    { id: "return", title: "Turn it into a return offer", steps: [
      { id: "mid", title: "Ask for a midpoint check-in", body: "Halfway through, ask what's going well and what to focus on for the rest of the summer. 63.1% of interns got a full-time offer last year (NACE 2026).", source: "https://careerdesign.dartmouth.edu/resources/midpoint-reflection-feedback-guide/" },
      { id: "handoff", title: "Leave a handoff doc", body: "Write down what you built and how to keep it going, and share it with your manager. It's the record they use when deciding on offers.", source: "https://careercenter.bucknell.edu/blog/2026/07/31/15-tips-to-turn-use-the-remaining-weeks-in-your-internship-to-land-an-offer-for-full-time-permanent-employment/" },
    ] },
    { id: "tax", title: "Taxes next spring", steps: [
      { id: "state", title: "File in every state you earned money", body: "If you worked in another state, you may need a tax return there too, not only at home.", source: "https://iso.rochester.edu/taxes/file/state.html" },
      ...(intl ? [{ id: "8843", title: "International students: Form 8843 by April 15", body: "File Form 8843 even with no income (and Form 1040-NR if you earned money as a nonresident). F-1 nonresidents don't pay Social Security and Medicare tax on allowed work, so check your pay stub.", source: "https://www.irs.gov/individuals/international-taxpayers/foreign-student-liability-for-social-security-and-medicare-taxes" }] : []),
    ] },
  ];
}

/** How many of the steps the student has ticked on this row. */
export const mileCount = (t: Pick<TrackItem, "lastMile">, groups: MileGroup[]) => {
  const ids = groups.flatMap((g) => g.steps.map((s) => s.id));
  return { done: (t.lastMile || []).filter((d) => ids.includes(d)).length, total: ids.length };
};
