// Certifications a student already holds, from their LinkedIn PDF, approved facts and resume, so My Path never suggests
// a course for something they've done and instead says "add it to your resume" (Dilan, Dec 6: Remy suggested the Google
// Project Management Certificate while his LinkedIn lists "Fundamentals of Agile Project Management").
import type { Workspace } from "./types";

// Left-column headings in LinkedIn's PDF; the Certifications list runs until the next one or the student's name.
const STOP = /^(contact|top skills|languages|certifications|honors-awards|publications|patents|courses|summary|experience|education)$/i;
// A wrapped LinkedIn line goes on when the line before ends mid-phrase or an open bracket, or the next line is a lone
// word or a typical tail ("Job Simulation", "Associate (Microsoft 365 Apps)").
const OPEN_END = /(:|-|–|&|,|\b(of|and|for|in|the|to|with|on|a|an))$/i;
const TAIL = /^(job simulation|simulation|associate|specialist|certificate|certification|professional|program|course|level \w+|apps\)|\(.*\))\b/i;
const unbalanced = (s: string) => (s.match(/\(/g) || []).length > (s.match(/\)/g) || []).length;

/** The Certifications list of a LinkedIn PDF's text, one name per item, with wrapped lines joined. */
export function linkedinCerts(text: string, name = ""): string[] {
  const lines = (text || "").replace(/&amp;/g, "&").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^page \d+ of \d+$/i.test(l));
  const start = lines.findIndex((l) => /^certifications$/i.test(l));
  if (start < 0) return [];
  const first = name.trim().toLowerCase().split(/\s+/)[0];
  const out: string[] = [];
  for (let i = start + 1; i < lines.length && out.length < 20; i++) {
    const l = lines[i];
    if (STOP.test(l) || (first && l.toLowerCase().startsWith(first + " ") && l.split(/\s+/).length <= 4)) break;
    const prev = out[out.length - 1];
    if (prev && (OPEN_END.test(prev) || unbalanced(prev) || TAIL.test(l) || /^[a-z(]/.test(l) || !/\s/.test(l))) out[out.length - 1] = `${prev} ${l}`;
    else out.push(l);
  }
  return out.map((c) => c.replace(/\s+/g, " ").replace(/:$/, "").trim()).filter((c) => c.length > 2);
}

const FILLER = new Set(["the", "and", "for", "with", "certificate", "certification", "certified", "associate", "microsoft", "apps", "365", "program", "course", "user"]);
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9+]+/g, " ").split(" ").filter((w) => w.length > 2 && !FILLER.has(w));

/** True when most of the certification's own words are on the resume ("MOS: Excel Associate" ≈ "MOS: Excel & PowerPoint"). */
export function certOnResume(cert: string, resumeText: string) {
  const ws = words(cert), text = ` ${resumeText.toLowerCase().replace(/[^a-z0-9+]+/g, " ")} `;
  return !!ws.length && ws.filter((w) => text.includes(` ${w} `)).length / ws.length >= 0.75;
}

/** Everything the student has said they hold: LinkedIn certifications, approved facts and the resume's certification
 *  lines, as one text. A skill like "Project Management" in the Skills list is not a certificate, so it doesn't count. */
export function heldText(w: Pick<Workspace, "linkedin" | "memory" | "resume">) {
  const sections = w.resume?.doc?.sections || [];
  return [
    ...linkedinCerts(w.linkedin?.text || ""),
    ...(w.memory || []).filter((f) => f.status === "approved" && /certif|licen[cs]e/i.test(f.text)).map((f) => f.text),
    ...sections.flatMap((s) => s.entries.flatMap((e) => [e.org, e.role, ...e.bullets.map((b) => b.text)].filter((t) => t && (/certif|licen[cs]e|course/i.test(s.heading) || /certif|certificate|licen[cs]e/i.test(t))))),
  ].join("\n");
}

/** Certifications on the student's LinkedIn that their resume doesn't list yet. */
export function certsToAdd(w: Pick<Workspace, "linkedin" | "resume" | "profile">) {
  if (!w.resume) return [];
  const resume = JSON.stringify(w.resume.doc || "");
  return linkedinCerts(w.linkedin?.text || "", w.profile?.name).filter((c) => !certOnResume(c, resume));
}

// What each starter certificate teaches, so one the student already has in another form counts (an Agile project
// management course covers the Google Project Management Certificate's ground; MOS Excel covers "Excel").
const COVERS: [RegExp, RegExp][] = [
  [/office specialist: excel/i, /\b(mos|microsoft office specialist)\b.*\bexcel\b|\bexcel\b.*\b(certif|specialist|expert)/i],
  [/project management/i, /project management|\b(pmp|capm)\b|\bscrum\b|\bagile\b/i],
  [/data analytics/i, /data analytic/i],
  [/bloomberg/i, /bloomberg|\bbmc\b/i],
  [/power bi/i, /power ?bi|pl-300/i],
  [/tableau/i, /tableau/i],
  [/quickbooks/i, /quickbooks/i],
  [/it support|cybersecurity/i, /it support|cyber ?security|security\+|comptia/i],
  [/aws/i, /\baws\b|cloud practitioner/i],
  [/digital marketing/i, /digital marketing/i],
  [/hubspot/i, /hubspot|inbound marketing/i],
  [/ux design/i, /\bux\b|user experience/i],
];

/** True when the student already holds this certification, or one that teaches the same thing. */
export function holdsCert(name: string, held: string) {
  const cover = COVERS.find(([n]) => n.test(name))?.[1];
  return cover ? cover.test(held) : held.toLowerCase().includes(name.toLowerCase());
}
