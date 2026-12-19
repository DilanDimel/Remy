// What each field expects from a student resume (Dec 6 research: 465 Resume Genius examples checked against 248 career-
// center, recruiter and employer sources, 1,906 career-center student samples from 177 schools and 850 template files).
// Keyed by the field choices in fields.ts. Only rules the sources agree on; everything else stays general advice.
import { fieldFor, splitFieldList } from "./fields";

export type FieldNorms = {
  /** Education goes first while in school ("always": even after graduating, as in banking and law). */
  eduFirst: "always" | "student";
  /** A summary at the top: "no" for students, "optional", or "yes" (nursing new grads, military-to-civilian). */
  summary: "no" | "optional" | "yes";
  /** GPA is screened in this field: list it, exact (3.47, not 3.5), even below 3.5. */
  gpaAlways: boolean;
  /** Columns, colour and a designed page are part of the work (design and architecture portfolios). */
  designOk: boolean;
  /** A headshot belongs with this résumé (acting, where it's attached to the headshot). */
  photoOk: boolean;
  /** What recruiters in this field look for that a resume may be missing: [what's checked, its name, why]. */
  must: [RegExp, string, string][];
};

const base: FieldNorms = { eduFirst: "student", summary: "no", gpaAlways: false, designOk: false, photoOk: false, must: [] };
const PORTFOLIO: [RegExp, string, string] = [/portfolio|behance|dribbble|\.com\b|\.design\b|\.io\b|website/i, "a portfolio link", "Design recruiters open the portfolio before the resume; put the link in your header. No portfolio yet? Three class projects on a free Behance page count."];
const PROJECTS: [RegExp, string, string] = [/project/i, "a Projects section", "Recruiters in this field look for what you built; class, team and personal projects all count, even a class assignment you built."];
const NORMS: Record<string, Partial<FieldNorms>> = {
  "Finance": { eduFirst: "always", gpaAlways: true },
  "Investment banking": { eduFirst: "always", gpaAlways: true },
  "Accounting": { eduFirst: "always", gpaAlways: true, must: [[/\bcpa\b|150 (credit )?hours/i, "your CPA eligibility", "Firms plan around it: add a line under Education like \"On track for CPA eligibility (150 hours) by May 2029\". Not aiming for a CPA? Skip this."]] },
  "Consulting": { eduFirst: "always", gpaAlways: true },
  "Real estate": { eduFirst: "always", gpaAlways: true },
  "Software & computer science": { must: [PROJECTS, [/skills/i, "a Technical Skills section", "List languages, frameworks and tools in groups so a recruiter finds them in seconds."]] },
  "Data & analytics": { summary: "optional", must: [PROJECTS] },
  "Information systems & IT": { must: [[/skills/i, "a Technical Skills section", "List systems, languages and tools in groups."]] },
  "Cybersecurity": { must: [[/skills|certif/i, "your tools and certifications", "Security recruiters scan for tools and certifications (Security+, CCNA) first. No certification yet? Name the tools you've used in classes or labs."]] },
  "Engineering": { eduFirst: "always", must: [PROJECTS, [/skills/i, "a Technical Skills section", "List CAD, analysis and lab tools by name (SolidWorks, MATLAB)."]] },
  "Architecture & construction": { designOk: true, must: [PORTFOLIO] },
  "Healthcare & medicine": { eduFirst: "always", must: [[/clinic|shadow|patient|hospital|scribe|\bems\b|\bcna\b/i, "clinical experience", "Health programs look for patient contact: shadowing, scribing, EMT or clinic volunteering, with hours. No clinical hours yet? Skip this for now and add them when you start."]] },
  "Nursing": { summary: "optional", must: [[/licen|\bbls\b|\bcpr\b|\brn\b|nclex|certif/i, "licensure and certifications (BLS)", "Nurse recruiters check these first: list BLS/CPR, your RN or expected NCLEX date near the top. Still in school? List BLS and write your expected NCLEX date."], [/clinical|rotation|practicum/i, "your clinical rotations", "List each rotation with the hospital, unit and hours."]] },
  "Science & research": { eduFirst: "always", must: [[/research|lab/i, "research experience", "Name the lab, the PI and the methods you used. No lab yet? A class research project counts."]] },
  "Education & teaching": { eduFirst: "always", summary: "optional", must: [[/certif|licen/i, "your teaching certification", "Districts filter by it: add the subject, grade levels and expected date (\"Math, grades 4-8, expected May 2029\"). Not going into classroom teaching? Skip this."]] },
  "Law & government": { eduFirst: "always" },
  "Nonprofit & ministry": { eduFirst: "always" },
  "Public safety": { summary: "optional" },
  "Art & design": { designOk: true, summary: "optional", must: [PORTFOLIO] },
  "Film, theater & music": { photoOk: true, must: [[/reel|portfolio|youtube|vimeo|soundcloud|\.com\b|website/i, "a reel or portfolio link", "Put your reel, recordings or portfolio link in the header. Nothing recorded yet? Skip this until you have one."]] },
  "Journalism & communications": { must: [[/portfolio|clips|muck ?rack|\.com\b|website/i, "a link to your clips", "Editors want to read your work; link a portfolio or clips page in the header. Nothing published yet? Student media and class pieces count."]] },
  "Marketing": { summary: "optional" },
  "Sales": { summary: "optional" },
  "Hospitality & events": { summary: "optional" },
  "Human resources": { summary: "optional" },
};

/** Norms for one field choice (or the general student rules when it has none of its own). */
export const normsFor = (field: string): FieldNorms => ({ ...base, ...(NORMS[field] || {}) });

/** The student's field: their first chosen field, else the one their major points to. */
export const studentField = (p?: { targetRoles?: string; major?: string } | null) =>
  splitFieldList(p?.targetRoles || "").find((f) => f in NORMS || fieldFor(f) === f) || fieldFor(p?.major || "") || "";

/** True when columns, colour and a designed page are part of the work in this field (page check stays quiet). */
export const designOk = (field: string) => normsFor(field).designOk;
