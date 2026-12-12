// My Path circle (Dec 12, Julio's idea: "a circle and it's just you … around it all the jobs you might get with your
// major … click one and it goes into the middle and shows everything connected to that job: certification, skills, and
// how to get it"). This builds what sits around a job once it's in the middle, for the website (PathCircle.tsx) and the
// app alike: what you'd do (O*NET duties), certificates that fit that job's kind of work, skills, and the degree.
import { roadFor, starterCertsFor, workFamily, STARTER_CERTS, type Road } from "./roads";

export type CircleKind = "duty" | "cert" | "skill" | "degree";
export type CircleTile = {
  id: string; kind: CircleKind;
  /** On the tile: a few words. */
  label: string;
  /** Under the label: "What you'd do", "About $100", "On your resume"… */
  sub: string;
  /** The whole thing, for the panel. */
  title: string;
  /** How to get it, in plain words (one or two sentences). */
  how: string;
  /** Where the facts come from. */
  source?: string;
  /** The student already has it (a skill on the resume, the degree they're earning). */
  have?: boolean;
  /** The plan step it adds ("Learn: Excel", "Earn: Google Data Analytics Certificate"). */
  step?: string;
};
export type CircleJob = { soc: string; title: string; education: string };

/** What lab and research postings ask for across biology, chemistry and environmental jobs (O*NET's top skills and
 *  tools for 19-xxxx occupations: lab technique, data analysis, science writing). */
export const LAB_SKILLS = ["Lab techniques and safety", "Data analysis (Excel or R)", "Scientific writing"];

const KIND_ORDER: CircleKind[] = ["duty", "cert", "skill", "degree"];

/** "Conduct research on X, including Y." → "Conduct research on X" (at most `max` characters, cut at a word). */
export function shortDuty(s: string, max = 46) {
  let first = s.replace(/\.$/, "").split(/[;:]| such as | including | in order to /)[0].trim();
  // A comma ends the clause only after 3+ words: "Prepare, examine, or analyze records" is a list, not "Prepare".
  const comma = first.indexOf(",");
  if (comma > 0 && first.slice(0, comma).trim().split(/\s+/).length >= 3) first = first.slice(0, comma);
  if (first.length <= max) return first;
  return first.slice(0, max).replace(/\s+\S*$/, "") + "…";
}

/** The degree a job usually starts with, in a few words ("Bachelor's", "Doctoral or professional"). */
export const degreeShort = (ed: string) => ed.replace(/ degree$/i, "").replace(/ diploma or equivalent$/i, "").replace(/, no degree$/i, "").replace(/^Postsecondary nondegree award$/i, "Certificate") || "Varies";

/**
 * At most six tiles around one job: two duties, up to two certificates, skills to fill, and the degree (always last).
 * `has(name)` says whether the student already holds a certificate or lists a skill (resume, LinkedIn, approved facts).
 */
export function circleTiles(job: CircleJob, o: {
  road?: Pick<Road, "key" | "label" | "skills">; about?: string; duties?: string[]; has?: (name: string) => boolean; inCollege?: boolean;
}): CircleTile[] {
  const has = o.has || (() => false);
  const duties: CircleTile[] = (o.duties || []).filter(Boolean).slice(0, 2).map((d, i) => ({
    id: `d${i}:${job.soc}`, kind: "duty", label: shortDuty(d), sub: "What you'd do", title: d,
    how: "A normal part of the job. Ask someone who does it what this looks like day to day, or try a free job simulation to see if you like it.",
    source: "O*NET, U.S. Department of Labor",
  }));
  // The job's own kind of work decides (a nurse or a site supervisor never gets an Excel certificate, even for a
  // business-side major), with its title added to what the student wrote so a field-specific certificate still matches.
  // Social scientists (19-3: economists, psychologists, survey researchers) work at desks, though BLS files them with science.
  const fam = /^19-3/.test(job.soc) ? "desk" : workFamily([job.soc]);
  const certs: CircleTile[] = starterCertsFor(o.road, [o.about, job.title].filter(Boolean).join(" "), [job.soc])
    .filter((c) => !has(c.name) && (fam === "desk" || !(c as (typeof STARTER_CERTS)[number]).families?.every((f) => f === "desk"))).slice(0, 2).map((c) => ({
      id: `c:${c.name}:${job.soc}`, kind: "cert", label: c.name.replace(/\s*\(.*?\)/g, "").replace(/^Microsoft Office Specialist: /, "MOS ").replace(/ (Professional )?Certificate$/i, ""),
      sub: "Certificate", title: c.name, how: [c.learn, c.when].filter(Boolean).join(" "), source: c.source, step: `Earn: ${c.name}`,
    }));
  const ed = job.education || "", more = /master|doctor|professional/i.test(ed);
  const degree: CircleTile = {
    // Still in school isn't done yet: "On your way" until they graduate.
    id: `e:${job.soc}`, kind: "degree", label: degreeShort(ed), sub: !more && o.inCollege && ed ? "On your way" : "Degree to start", title: ed || "No set degree",
    how: more ? "Most people start with a degree beyond a bachelor's, so it's a step after college. Ask someone in the job how they paid for theirs and when they applied."
      : o.inCollege ? "You're on your way: the degree you're earning is what most people start this job with."
      : "This is the usual way in.",
    source: "U.S. Bureau of Labor Statistics",
  };
  const room = 6 - duties.length - certs.length - 1;
  // Lab and research jobs share one set (no road is a lab science, and "Medical scientists" matched public health's
  // program-planning skills); otherwise the job's own road ("Software developers" → tech), then the student's.
  const jr = roadFor(job.title)?.skills?.length ? roadFor(job.title)!.skills! : undefined;
  const own = fam === "science" ? LAB_SKILLS : jr || o.road?.skills || [];
  const skills: CircleTile[] = own.slice(0, Math.max(0, room)).map((k) => {
    const got = has(k);
    return { id: `k:${k}:${job.soc}`, kind: "skill", label: k.replace(/^Microsoft /, ""), sub: got ? "On your resume" : "Skill", title: k, have: got, step: `Learn: ${k}`,
      how: got ? "Already on your resume. Keep a line that shows you using it." : "Postings for this job ask for it. Take a free course, then use it in a class project or club so it's a real line on your resume." };
  });
  return [...duties, ...certs, ...skills, degree].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
}
