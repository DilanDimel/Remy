// "Degree required?" read from the posting (Dec 12 proposal §4.4, Remy for everyone): so someone who left college or
// never went sees which jobs they can get. Owners first (feature key `everyone`).
import type { Job } from "./types";

const SENTENCES = /(?<=[.;!?])\s+|\n+/;
const DEGREE = String.raw`(?:bachelor'?s|associate'?s|college|university|undergraduate|4-year|four-year|b\.?a\.?|b\.?s\.?)(?: degree)?|degree`;
const REQUIRED = new RegExp(String.raw`\b(?:${DEGREE})\b[^.]{0,60}\b(?:required|must|is needed|needed)\b|\b(?:requires?|required:?|must have|must hold|minimum(?: of)?|completed?)\b[^.]{0,30}\b(?:${DEGREE})\b`, "i");
// "preferred", "or equivalent experience", "in progress" and student wording don't make a degree a must.
const SOFT = /\b(preferred|equivalent|a plus|in progress|pursuing|expected|candidate|currently enrolled|working toward|or relevant experience|or experience|not required|no degree|students?)\b/i;
const NONE = /\bno (?:college )?degree (?:is )?(?:required|needed|necessary)\b|\bdegree (?:is )?not required\b|\bhigh[- ]school diploma(?: or (?:a )?(?:GED|equivalent))?\b|\bGED\b|\bno experience (?:required|needed|necessary)\b|\bwe(?:'ll| will) train\b|\bapprentice(?:ship)?\b/i;

/** "required" when a sentence says a college degree is a must, "not" when the posting says none is needed (or asks only
 *  for a high school diploma, or is an apprenticeship), "" when the posting doesn't say. */
export function degreeNeed(job: Pick<Job, "title" | "eligibility" | "summary" | "postingText">): "required" | "not" | "" {
  const text = [job.title, ...(job.eligibility || []), job.summary, job.postingText || ""].join("\n");
  if (text.split(SENTENCES).some((x) => REQUIRED.test(x) && !SOFT.test(x))) return "required";
  return NONE.test(text) ? "not" : "";
}

/** Where someone is right now, for the six "Where are you right now?" cards: the paths that hold no finished degree. */
export const NO_DEGREE_PATHS = ["some-college", "working", "trade", "apprenticeship", "military", "high-school"];
