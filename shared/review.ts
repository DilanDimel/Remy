// Remy's review of the base resume: each problem with the exact line or field it's about, so the Review tab can help
// fix it in place (ask → draft → approve) instead of listing generic advice. Same rules as server/resume/ats.ts.
import type { ResumeDoc } from "./types";
import { AWARD, QUANT, WEAK, isAction, isListSection } from "./bullets";

export type BulletRef = { id: string; text: string; where: string };
export type ReviewItem =
  | { kind: "contact"; title: string; fields: ("phone" | "email" | "location" | "links" | "name")[] }
  | { kind: "dates"; title: string; entries: { sectionId: string; entryId: string; label: string }[] }
  | { kind: "numbers" | "verbs"; title: string; why: string; bullets: BulletRef[] }
  | { kind: "tip"; title: string; why: string };

const clean = (t: string) => t.trim().replace(/^[•\-–*]\s*/, "");

/** `listLike` (owners first, Dilan Nov 22): certifications, licenses, awards and courses are listed like skills, so
 *  they aren't asked for dates. */
/** The page count Remy actually measured on the student's file (0 when unknown: no file, or a Word file that never
 *  stored one). A student who picked one of Remy's clean formats gets it drawn on one page. */
export const filePages = (r?: { layout?: { pages: number }; style?: { pages: number; look?: string } } | null) =>
  r?.style?.look ? 1 : r?.layout?.pages || r?.style?.pages || 0;

/** `pages`: the measured page count from `filePages`. When it's known, the length tip says what the file really does
 *  (Dilan, Dec 6: "you say my resume goes over one page, but the PDF is one page"). Word counts are only a guess. */
export function reviewResume(doc: ResumeDoc, { listLike = false, pages = 0 } = {}): { todo: ReviewItem[]; good: string[] } {
  const todo: ReviewItem[] = [], good: string[] = [];
  const c = doc.contact;
  const missing = ([["name", !!c.name.trim()], ["email", /@/.test(c.email)], ["phone", /\d{3}.*\d{4}/.test(c.phone)], ["location", !!c.location.trim()], ["links", /linkedin|github|http/i.test(c.links)]] as const)
    .filter(([, ok]) => !ok).map(([k]) => k);
  if (missing.length) todo.push({ kind: "contact", title: `Add your ${missing.map((k) => (k === "links" ? "LinkedIn link" : k)).join(", ").replace(/, ([^,]*)$/, " and $1")}`, fields: [...missing] });
  else good.push("Contact details are complete.");

  const entries = doc.sections.filter((s) => !(listLike ? /skill|interest|language|certif|licen[cs]e|award|honou?r|course/i : /skill|interest|language/i).test(s.heading)).flatMap((s) => s.entries.map((e) => ({ s, e })));
  // Owners (Demetre, Nov 24): a section that's just a bullet list ("LEADERSHIP & ACTIVITIES" with years inside each
  // line) parses as one entry with no role or org. It's a section, not an entry, so it isn't asked for dates.
  const undated = entries.filter(({ e }) => !/\d{4}|present/i.test(e.dates) && !(listLike && !e.role.trim() && !e.org.trim()));
  if (undated.length) todo.push({ kind: "dates", title: `${undated.length} entr${undated.length === 1 ? "y has" : "ies have"} no dates`, entries: undated.map(({ s, e }) => ({ sectionId: s.id, entryId: e.id, label: [e.role, e.org].filter(Boolean).join(", ") || s.heading })) });
  else if (entries.length) good.push("Every entry has dates.");

  const kept = new Map(doc.sections.flatMap((s) => s.entries.flatMap((e) => e.bullets.map((b) => [b.id, b.kept ?? []] as const))));
  const bullets: BulletRef[] = doc.sections.filter((s) => !isListSection(s.heading, listLike)).flatMap((s) => s.entries.flatMap((e) => e.bullets.filter((b) => clean(b.text)).map((b) => ({ id: b.id, text: clean(b.text), where: [e.role, e.org].filter(Boolean).join(", ") || s.heading }))));
  const n = bullets.length || 1;
  // A line the student kept as it is (no number exists, or the start is theirs) isn't asked about again.
  const noNumber = bullets.filter((b) => !QUANT.test(b.text) && !kept.get(b.id)?.includes("numbers"));
  if (bullets.length && (bullets.length - noNumber.length) / n < 0.5) todo.push({ kind: "numbers", title: `${noNumber.length} of ${bullets.length} bullets have no number`, why: "A real number (people, events, dollars, hours) makes a line easy to believe. Only add one you actually know.", bullets: noNumber });
  else if (bullets.length) good.push("At least half your bullets have a number.");
  const noVerb = bullets.filter((b) => !kept.get(b.id)?.includes("verbs") && (WEAK.test(b.text) || (!isAction(b.text) && !AWARD.test(b.text))));
  if (bullets.length && (bullets.length - noVerb.length) / n < 0.7) todo.push({ kind: "verbs", title: `${noVerb.length} bullet${noVerb.length === 1 ? " doesn't" : "s don't"} start with what you did`, why: "Recruiters skim the first word. Starting with an action (Led, Built, Organized) shows your part.", bullets: noVerb });
  else if (bullets.length) good.push("Most bullets start with an action.");

  const badLen = bullets.filter((b) => { const k = b.text.split(/\s+/).length; return k < 8 || k > 32; });
  if (bullets.length && (bullets.length - badLen.length) / n < 0.8) todo.push({ kind: "tip", title: `${badLen.length} bullet${badLen.length === 1 ? " is" : "s are"} very short or very long`, why: "Aim for one line or two (about 8 to 32 words). Edit them in the Edit tab." });
  const headings = doc.sections.map((s) => s.heading.toLowerCase());
  if (!headings.some((h) => /experience|employment|work/.test(h))) todo.push({ kind: "tip", title: "No section called “Experience”", why: "Application systems look for that word. Rename your work or leadership section in the Edit tab." });
  if (!headings.some((h) => /education/.test(h))) todo.push({ kind: "tip", title: "No “Education” section", why: "Add your school, degree and expected graduation in the Edit tab." });
  if (!doc.skills.length && !headings.some((h) => /skill/.test(h))) todo.push({ kind: "tip", title: "No Skills section", why: "Add a plain Skills line (tools and skills, separated by commas) in the Edit tab; systems read it first." });
  const words = [doc.contact.name, ...doc.sections.flatMap((s) => [s.heading, ...s.entries.flatMap((e) => [e.org, e.role, e.dates, ...e.bullets.map((b) => b.text)])]), ...doc.skills.map((k) => k.label + " " + k.items)].join(" ").split(/\s+/).filter(Boolean).length;
  if (pages > 1) todo.push({ kind: "tip", title: `Your file is ${pages} pages`, why: "Recruiters expect one page from students. Trim older or weaker lines in the Edit tab until it fits." });
  else if (!pages && words > 800) todo.push({ kind: "tip", title: `${words} words may run past one page`, why: "Most one-page student resumes have 350 to 700 words. If your file runs onto a second page, trim older or weaker lines in the Edit tab." });
  else if (words < 250 && bullets.length) todo.push({ kind: "tip", title: `Only ${words} words`, why: "Add detail to your strongest roles in the Edit tab: what you did, for whom, and a real number if you know one." });
  if (bullets.length && bullets.length < 6) todo.push({ kind: "tip", title: `Only ${bullets.length} bullet${bullets.length === 1 ? "" : "s"}`, why: "Aim for 3 to 5 under each role or project. Add them in the Edit tab." });
  // Owners (Nov 23): a one-month entry written as a range ("Oct 2026 – Oct 2026") reads like a typo.
  const twice = listLike ? entries.filter(({ e }) => { const m = e.dates.match(/^\s*(.+?)\s*[–—-]\s*(.+?)\s*$/); return !!m && m[1].toLowerCase() === m[2].toLowerCase(); }) : [];
  if (twice.length) todo.push({ kind: "tip", title: `${twice.length === 1 ? "A date says" : `${twice.length} dates say`} the same month twice`, why: `Write “${twice[0].e.dates.split(/\s*[–—-]\s*/)[0]}” instead of “${twice[0].e.dates.trim()}” (${[twice[0].e.role, twice[0].e.org].filter(Boolean).join(", ")}).` });
  const formats = new Set(entries.filter(({ e }) => e.dates.trim()).map(({ e }) => (/[a-z]{3}\s+\d{4}/i.test(e.dates) ? "word" : /\d{1,2}\/\d{4}/.test(e.dates) ? "num" : "other")));
  if (formats.size > 1) todo.push({ kind: "tip", title: "Dates use different formats", why: "Use one format everywhere, like “Jun 2025 – Aug 2025”, in the Edit tab." });
  return { todo, good };
}
