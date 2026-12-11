// Write your cover letter with Remy (Dec 11, Julio: "instead of Remy making the whole cover letter it will be more of a
// tool on how to write it"). The student writes each paragraph; Remy gives the questions to answer, a template for the
// paragraph's shape in their field, instant checks, feedback and a check against the posting. Remy never writes it.
// Research (Dec 11): BC, Texas A&M and Hamilton career centers (opening / 1-2 proof paragraphs / why them / close, one
// page, tailor to the posting, no "To whom it may concern"), a 7,287-application field test (tailored letter 16.4%
// callbacks vs 12.5% generic vs 10.7% none) and per-field lengths and emphasis (onetworesume, HRLens 2026).
import type { Requirement } from "./types";

export type LetterStyle = "general" | "tech" | "engineering" | "business" | "health" | "education" | "science" | "creative" | "public";
export type LetterPart = "opening" | "match" | "more" | "why" | "close";
export const LETTER_PARTS: LetterPart[] = ["opening", "match", "more", "why", "close"];

export const STYLES: { key: LetterStyle; label: string; words: [number, number]; lead: string }[] = [
  { key: "general", label: "Any field", words: [250, 400], lead: "One page, three to five short paragraphs, every one about what this employer needs." },
  { key: "tech", label: "Software, data and IT", words: [150, 300], lead: "Short. Lead with something you built: what it does, the tools, and a link if it's public." },
  { key: "engineering", label: "Engineering", words: [250, 350], lead: "A design, lab or team project with your part in it, the constraint you worked under, and the result." },
  { key: "business", label: "Business, finance, consulting, marketing and sales", words: [250, 400], lead: "Formal and specific: numbers where you have them, and why this firm, not the whole industry." },
  { key: "health", label: "Nursing and health care", words: [250, 350], lead: "License, certifications and rotations first, then one real moment with a patient or client." },
  { key: "education", label: "Teaching and education", words: [300, 400], lead: "Certification, subject and grade level first, then how you teach, shown through one classroom moment." },
  { key: "science", label: "Science and research", words: [300, 400], lead: "Your research: the question, your methods, what you found, and why this lab or team's work." },
  { key: "creative", label: "Design, media and the arts", words: [200, 300], lead: "Portfolio link in the first paragraph. A distinct voice is welcome; the work does the talking." },
  { key: "public", label: "Government, nonprofit, law and policy", words: [300, 450], lead: "The mission first. For government, name the posting's number and answer each listed qualification in order." },
];
export const styleOf = (k: string | undefined) => STYLES.find((s) => s.key === k) ?? STYLES[0];

/** A best guess from the opening's title and text; the student can change it. */
export function guessStyle(text: string): LetterStyle {
  const t = ` ${text.toLowerCase()} `;
  const rules: [LetterStyle, RegExp][] = [
    ["health", /\b(nurs(e|ing)|rn\b|patient|clinical|hospital|medical assistant|pharmac|therap(y|ist)|dental|emt\b|health ?care|caregiver)/],
    ["education", /\b(teach(er|ing)|tutor|classroom|school district|student teaching|paraprofessional|curriculum|educator)\b/],
    ["tech", /\b(software|developer|programmer|data (scien|analy|engineer)|machine learning|front[- ]?end|back[- ]?end|full[- ]?stack|it support|cyber|devops|web develop)/],
    ["engineering", /\b(mechanical|civil|electrical|chemical|industrial|aerospace|structural|manufacturing|process) engineer|\bengineering (intern|co-?op)\b/],
    ["science", /\b(research (assistant|intern|associate)|laboratory|lab (assistant|tech)|biolog|chemist|physic|ecolog|neuroscien|wet lab|postbac)/],
    ["creative", /\b(graphic|designer|ux\b|ui\b|illustrat|photograph|video|film|journalis|writer|editor|animat|art director|music|theat(er|re)|content creat)/],
    ["public", /\b(usajobs|federal|government|public (policy|service)|nonprofit|non-profit|legislat|policy|law (clerk|firm)|paralegal|legal|city of|county|state of|ngo\b|advocacy|americorps)/],
    ["business", /\b(financ|accounting|audit|tax\b|investment|banking|analyst|consult|marketing|sales|business|operations|supply chain|human resources|recruit)/],
  ];
  return rules.find(([, r]) => r.test(t))?.[0] ?? "general";
}
/** The job title decides first; the posting's other words only when the title says nothing ("Research Assistant Intern"
 *  at a hospital is a science letter even if the summary mentions patients). */
export const styleForJob = (title: string, rest: string): LetterStyle => { const t = guessStyle(title); return t !== "general" ? t : guessStyle(`${title} ${rest}`); };

export type PartGuide = { title: string; job: string; ask: string[]; shape: string };
const BASE: Record<LetterPart, PartGuide> = {
  opening: {
    title: "Opening",
    job: "Say who you are, the exact role, and one specific reason you want it at this place.",
    ask: ["What year and major are you, and where?", "What's one specific thing about this role or team that made you apply (something you read, someone you talked to, work they do)?", "No specific reason yet? Read the posting's first lines and name the part of the work you'd most like to do."],
    shape: "I'm a {year} {major} at {school}, and I'm applying for the {role} role at {company} because [one specific thing about the work or team].",
  },
  match: {
    title: "Your best match",
    job: "Take the posting's most important requirement and show it with one real example: what you did and what came of it.",
    ask: ["Which requirement in the posting matters most (it's usually listed first or repeated)?", "When did you do something like it: a job, class project, club, team or volunteering?", "What changed because of you? A number, a result or what someone said. No number? Say who it helped and how."],
    shape: "In [job, class or club], I [what you did], which [what came of it]. That's the kind of [requirement from the posting] your team needs for [part of the role].",
  },
  more: {
    title: "Another reason you fit",
    job: "A second requirement, a different example. Don't repeat your resume line; tell what it took.",
    ask: ["Which other requirement can you show, with a different experience from the first paragraph?", "What did it take that a resume line can't show (a problem you solved, how you learned it)?", "Missing a requirement? Name the closest thing you've done and how you're learning the rest. Don't claim it."],
    shape: "I also [second example], where I learned to [skill the posting asks for]. [What it shows about how you'd do this job.]",
  },
  why: {
    title: "Why this place",
    job: "Show you know this employer: something specific they do, and how you'd add to it. Not praise for the whole industry.",
    ask: ["What does this employer do that others in the field don't (a product, a program, a client, a value they act on)?", "Have you talked with anyone there, used what they make or been to one of their events?", "Not sure? Their website's About or News page usually has one thing worth naming."],
    shape: "What draws me to {company} is [something specific they do]. I'd like to bring [what you'd add] to [team, program or goal].",
  },
  close: {
    title: "Closing",
    job: "Thank them, say once more what you'd bring, and ask for the next step. Two or three sentences.",
    ask: ["What's the one thing you most want them to remember about you?", "When can you start, or are you near their location? Say so if it helps."],
    shape: "Thank you for considering my application. I'd welcome the chance to talk about how my [strength] could help {company} [goal from the posting].",
  },
};
/** What each field adds to a paragraph (career-center and recruiter guidance, Dec 11 research). */
const TIPS: Partial<Record<LetterStyle, Partial<Record<LetterPart, string>>>> = {
  tech: { opening: "Name the team or product if the posting does.", match: "Lead with a project: what it does, your part, the stack, and a GitHub or live link.", more: "Show how you debug or learn a new tool fast.", close: "Keep it to two sentences; tech letters are skimmed." },
  engineering: { match: "A design, lab or capstone project: the constraint, your calculation or decision, the result.", more: "Safety, standards or tools they list (CAD, MATLAB, codes). FE exam plans count." },
  business: { match: "Quantify: dollars, percent, people, time saved.", why: "Finance and consulting readers check that you know the firm: a deal, client, practice area or someone you spoke with there.", close: "Stay formal." },
  health: { opening: "Lead with your license or program, certifications (BLS, CNA) and unit or specialty.", match: "One patient or client moment: what you noticed, what you did, the outcome.", more: "Rotations and the settings you've worked in." },
  education: { opening: "Certification (or when you'll have it), subject and grade level first.", match: "A classroom moment: what you taught, how you reached a student who was struggling, what changed.", more: "One line on how you teach, shown, not stated." },
  science: { match: "Your research: the question, your methods and instruments, what you found.", why: "Name the lab's or team's work you read and why it connects to yours." },
  creative: { opening: "Put your portfolio link here.", match: "One piece of work: the brief, your choices, the result." },
  public: { opening: "For government jobs, name the announcement number. Say your citizenship or clearance if the posting asks.", match: "Answer the listed qualifications in the order the posting gives them.", why: "Lead with the mission and how your experience serves it." },
};
export function guideFor(part: LetterPart, style: LetterStyle): PartGuide & { tip?: string } {
  return { ...BASE[part], tip: TIPS[style]?.[part] };
}

export type LetterFacts = { company: string; role: string; school?: string; major?: string; year?: string; name?: string };
/** The paragraph's template with what Remy already knows filled in; the rest stays in [brackets] for the student. */
export function starterFor(part: LetterPart, f: LetterFacts): string {
  const fill: Record<string, string | undefined> = { company: f.company, role: f.role, school: f.school, major: f.major ? `${f.major} student` : undefined, year: f.year };
  return BASE[part].shape.replace(/\{(\w+)\}/g, (_, k) => fill[k]?.trim() || `[your ${k}]`).replace(/\ba ([aeiou])/gi, "an $1");
}

export type CoachNote = { level: "fix" | "tip" | "good"; text: string };
const words = (t: string) => (t.match(/[A-Za-z0-9'’-]+/g) || []).length;
const GENERIC: [RegExp, string][] = [
  [/\bto whom it may concern\b|\bdear sir or madam\b/i, "Skip \"To whom it may concern\". Use a name if you know it, or \"Dear {company} Recruiting Team\"."],
  [/\bi am writing to (apply|express)\b/i, "\"I am writing to apply\" is how most letters start. Open with who you are and your specific reason instead."],
  [/\b(hard[- ]?working|team player|detail[- ]oriented|self[- ]starter|go[- ]getter|results[- ]driven|dynamic|seamless(ly)?)\b/i, "Words like \"hardworking\" or \"team player\" don't prove anything. Show it with what you did."],
  [/\b(i am|i'm) (very |extremely |truly )?passionate\b/i, "\"Passionate\" reads as filler (and is a common AI tell). Show what you've done about the interest."],
  [/\bi (believe|think|feel) (that )?i (would|will) be (a )?(great|perfect|good|strong|ideal) (fit|candidate|addition)\b/i, "Let your example make the case instead of saying you'd be a great fit."],
  [/\bthis (company|organization|firm)\b/i, "Name the employer instead of \"this company\"."],
];
/** Instant checks on one paragraph, no AI. */
export function checkPart(part: LetterPart, text: string, f: Pick<LetterFacts, "company">): CoachNote[] {
  const t = text.trim();
  if (!t) return [];
  const out: CoachNote[] = [];
  const n = words(t);
  if (/\[[^\]]*\]/.test(t)) out.push({ level: "fix", text: "Fill in or delete the parts still in [brackets]." });
  for (const [re, msg] of GENERIC) if (re.test(t)) out.push({ level: "fix", text: msg.replace("{company}", f.company) });
  const sentences = t.split(/(?<=[.!?])\s+/).filter(Boolean);
  const iStarts = sentences.filter((s) => /^i\b/i.test(s)).length;
  if (sentences.length >= 3 && iStarts / sentences.length > 0.6) out.push({ level: "tip", text: `${iStarts} of ${sentences.length} sentences start with "I". Start one with what you did or what they need.` });
  const company = f.company.trim().toLowerCase();
  if ((part === "opening" || part === "why") && company && !t.toLowerCase().includes(company)) out.push({ level: "fix", text: `Say ${f.company}'s name in this paragraph.` });
  if ((part === "match" || part === "more") && !/\d|\b(project|class|course|team|club|job|internship|lab|shift|clinical|rotation|volunteer)/i.test(t.replace(/\bteam[- ]player\b/gi, ""))) out.push({ level: "fix", text: "Name a real example: where it happened, and a number or result if you have one." });
  if ((part === "match" || part === "more") && /\d/.test(t)) out.push({ level: "good", text: "Good: a number makes it concrete." });
  if (part === "close" && !/\b(talk|discuss|interview|speak|conversation|meet|call|hear from you|next step)/i.test(t)) out.push({ level: "tip", text: "Ask for the next step: a chance to talk or an interview." });
  const max = part === "close" ? 60 : part === "opening" ? 80 : 130;
  if (n > max) out.push({ level: "tip", text: `${n} words. Aim for under ${max} here so the letter fits on one page.` });
  if (n < 12 && part !== "close") out.push({ level: "tip", text: "This is very short. Answer one more of the questions above." });
  return out;
}

export type LetterParts = Partial<Record<LetterPart, string>>;
/** The whole letter from the student's paragraphs: greeting, paragraphs in order, sign-off. */
export function assembleLetter(parts: LetterParts, f: Pick<LetterFacts, "company" | "name">): string {
  const body = LETTER_PARTS.map((p) => (parts[p] || "").trim()).filter(Boolean);
  if (!body.length) return "";
  // "The Texas Tribune" → "Dear Texas Tribune Recruiting Team," (live AI test, Dec 11).
  return [`Dear ${f.company.trim().replace(/^the\s+/i, "") || "Hiring"} Recruiting Team,`, ...body, `Sincerely,\n${(f.name || "").trim()}`.trim()].join("\n\n");
}

const STOP = new Set("and or the a an of to in for with on at by from as is are be your you our we will ability experience skills skill strong excellent knowledge work working preferred required plus etc".split(" "));
const keyWords = (s: string) => s.toLowerCase().split(/[^a-z0-9+#.]+/).filter((w) => w.length > 2 && !STOP.has(w));
/** Which of the posting's requirements the letter speaks to (its keyword, or most of the quote's main words). */
export function postingCoverage(letter: string, reqs: Requirement[]): { covered: Requirement[]; missing: Requirement[] } {
  const l = ` ${letter.toLowerCase()} `;
  const covered: Requirement[] = [], missing: Requirement[] = [];
  for (const r of reqs.slice(0, 12)) {
    const kw = r.keyword.toLowerCase().trim();
    const qw = [...new Set(keyWords(r.quote))].slice(0, 8);
    const hit = (kw && l.includes(kw)) || (qw.length >= 2 && qw.filter((w) => l.includes(w)).length / qw.length >= 0.5);
    (hit ? covered : missing).push(r);
  }
  return { covered, missing };
}

/** Whole-letter checks: length for the field, paragraphs left, the posting's requirements it covers. */
export function checkLetter(parts: LetterParts, style: LetterStyle, reqs: Requirement[], f: Pick<LetterFacts, "company">) {
  const text = LETTER_PARTS.map((p) => parts[p] || "").join("\n\n");
  const n = words(text);
  const [lo, hi] = styleOf(style).words;
  const empty = LETTER_PARTS.filter((p) => !(parts[p] || "").trim() && p !== "more");
  const notes: CoachNote[] = [];
  if (empty.length) notes.push({ level: "fix", text: `Still to write: ${empty.map((p) => BASE[p].title.toLowerCase()).join(", ")}.` });
  if (n > hi) notes.push({ level: "fix", text: `${n} words. For ${styleOf(style).label.toLowerCase()}, aim for ${lo}-${hi} so it stays under one page.` });
  else if (n && n < lo && !empty.length) notes.push({ level: "tip", text: `${n} words. For ${styleOf(style).label.toLowerCase()}, ${lo}-${hi} is usual; add one more example if you have it.` });
  else if (n >= lo) notes.push({ level: "good", text: `${n} words: a good length for ${styleOf(style).label.toLowerCase()}.` });
  const all = LETTER_PARTS.flatMap((p) => checkPart(p, parts[p] || "", f).filter((x) => x.level === "fix").map((x) => x.text));
  for (const t of [...new Set(all)]) notes.push({ level: "fix", text: t });
  return { words: n, range: [lo, hi] as [number, number], notes, ...postingCoverage(text, reqs) };
}
