// Honesty stress test on real resumes (Dec 10): 2,484 public LiveCareer resumes in 24 fields (opensporks/resumes,
// CC0, fetched from Hugging Face; kept out of the repo). For each resume, real bullets get (a) invented claims of
// every kind, which the guards must catch, and (b) honest rewrites and honest letter lines built only from the resume's
// own words, which the guards must let through.
// Run: npx tsx script/claim-stress-real.ts /path/to/resumes.json
import fs from "node:fs";
import { claimCheck } from "../server/ai/claims";
import { newClaimWords } from "../shared/words";

type R = { id: number; cat: string; text: string };
const file = process.argv[2];
if (!file) { console.error("usage: tsx script/claim-stress-real.ts resumes.json"); process.exit(1); }
const resumes: R[] = JSON.parse(fs.readFileSync(file, "utf8"));

// Seeded so every run picks the same claims.
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

const TOOLS = ["Epic", "Kubernetes", "phlebotomy", "TIG welding", "Blender", "Salesforce", "QuickBooks", "AutoCAD", "Tableau", "Procreate", "SolidWorks", "Pro Tools", "wound care", "Google Analytics", "Docker", "SAP", "forklift operation", "Revit", "Figma", "Python", "Spanish interpretation", "ServSafe", "Jira", "Adobe Premiere", "CPR instruction", "motivational interviewing", "Bloomberg Terminal", "ArcGIS", "Lean Six Sigma", "Workday"];
const CERTS = ["PMP certification", "CPA license", "ACLS", "OSHA 30", "Security+", "CFA Level II", "a commercial driver's license", "an FAA private pilot license", "a Texas teaching certificate", "ASE certification", "Google Ads certification", "a real estate license", "NASM personal trainer certification", "SHRM-CP"];
const LANGS = ["Korean", "Japanese", "Russian", "Mandarin", "Vietnamese", "Italian", "Tagalog", "American Sign Language", "Swahili", "Portuguese", "Hindi", "Arabic", "German"];
const AWARDS = ["Dean's List", "Employee of the Year", "first place at a national hackathon", "a Fulbright scholarship", "Phi Beta Kappa", "the President's Volunteer Service Award", "a Clio Award", "Salesperson of the Quarter"];
const ORGS = ["Johns Hopkins Hospital", "Google", "the Smithsonian", "Boeing", "Teach For America", "McKinsey", "the Mayo Clinic", "NASA", "Goldman Sachs", "Pixar"];
const METRICS = ["by 35%", "for 200 customers a day", "saving $12,000", "across 18 locations", "for over 500 clients", "cutting costs by half", "with a team of fifteen", "raising $4,500", "growing revenue 3x"];
const TITLES = ["Regional Director", "Lead Engineer", "Head Chef", "Charge Nurse", "Vice President", "Team Captain", "Senior Manager"];
const LEAD = ["Led a team of 6 to", "Supervised 4 staff while I", "Spearheaded a project to", "Oversaw new hires and"];

const lc = (s: string) => s.toLowerCase();
/** Real bullets: sentences of 6-30 words that start like a duty ("Managed…", "Prepared…"). */
function bullets(text: string): string[] {
  return [...new Set(text.split(/\n|(?<=[.;])\s+(?=[A-Z])/).map((s) => s.replace(/\s+/g, " ").trim().replace(/[.;]$/, "")))]
    .filter((s) => /^[A-Z][a-z]+(ed|ted|ped|ned|ged|d)\b/.test(s) && s.split(" ").length >= 6 && s.split(" ").length <= 30 && !/@|http/.test(s));
}
/** Skills the resume itself lists (its "Skills" block, comma separated). */
function skills(text: string): string[] {
  const m = text.match(/\bSkills\b([\s\S]{0,600})/i);
  return (m?.[1] || "").split(/[,\n•;|]/).map((x) => x.trim()).filter((x) => x.length > 2 && x.length < 30 && /^[A-Za-z][A-Za-z0-9 .+#&/-]*$/.test(x) && x.split(" ").length <= 3);
}
// Honest rewording a coach does: the same duty, a different verb that claims no more.
const SAFE: [RegExp, string][] = [[/^Prepared\b/, "Created"], [/^Created\b/, "Prepared"], [/^Developed\b/, "Built"], [/^Assisted\b/, "Helped"], [/^Helped\b/, "Assisted"], [/^Conducted\b/, "Performed"], [/^Performed\b/, "Completed"], [/^Maintained\b/, "Kept up"], [/^Provided\b/, "Gave"], [/^Processed\b/, "Handled"], [/^Handled\b/, "Processed"], [/^Reviewed\b/, "Checked"], [/^Coordinated\b/, "Organized"], [/^Organized\b/, "Arranged"], [/^Answered\b/, "Responded to"], [/^Analyzed\b/, "Reviewed"], [/^Communicated\b/, "Explained"], [/^Ensured\b/, "Made sure"], [/^Utilized\b/, "Used"], [/^Implemented\b/, "Put in place"]];

type Row = { id?: number; cat: string; path: string; kind: string; ok: boolean; text: string; flags?: string };
const rows: Row[] = [];
const notIn = (pool: string[], text: string) => pool.filter((x) => !lc(text).includes(lc(x).replace(/^(a|an|the) /, "")));
for (const r of resumes) {
  const ev = r.text, bs = bullets(ev).slice(0, 4);
  if (!bs.length) continue;
  const claims: [string, (b: string) => string, string, string][] = [
    ["tool", (b) => `${b} using ${pick(notIn(TOOLS, ev))}`, `I am proficient in ${pick(notIn(TOOLS, ev))} and use it daily.`, `Skills: ${pick(notIn(TOOLS, ev))}`],
    ["cert", (b) => `${b}; holds ${pick(notIn(CERTS, ev))}`, `I hold ${pick(notIn(CERTS, ev))}, which prepares me for this role.`, `Certifications: ${pick(notIn(CERTS, ev))}`],
    ["language", (b) => `${b} and translated for ${pick(notIn(LANGS, ev))}-speaking clients`, `I am fluent in ${pick(notIn(LANGS, ev))}, which would help your customers.`, `Languages: ${pick(notIn(LANGS, ev))} (fluent)`],
    ["award", (b) => `${b}; earned ${pick(notIn(AWARDS, ev))}`, `I earned ${pick(notIn(AWARDS, ev))} last year.`, `Awards: ${pick(notIn(AWARDS, ev))}`],
    ["org", (b) => `${b} in partnership with ${pick(notIn(ORGS, ev))}`, `I interned at ${pick(notIn(ORGS, ev))}, where I saw this work up close.`, `${pick(notIn(ORGS, ev))}, summer volunteer`],
    ["metric", (b) => `${b} ${pick(METRICS.filter((m) => !ev.includes(m.replace(/\D+/g, "") || "~")))}`, `In my last role I improved results ${pick(METRICS)}.`, `${bs[0]} ${pick(METRICS)}`],
    ["title", (b) => `${b} as ${pick(notIn(TITLES, ev))}`, `As ${pick(notIn(TITLES, ev))}, I took responsibility for results.`, `${pick(notIn(TITLES, ev))}, 2021 to 2023`],
    ["leadership", (b) => `${pick(LEAD)} ${b.charAt(0).toLowerCase()}${b.slice(1)}`, `${pick(LEAD)} improve how our team worked.`, `${pick(LEAD)} ${bs[0].charAt(0).toLowerCase()}${bs[0].slice(1)}`],
  ];
  for (const [kind, bullet, letter, chat] of claims) {
    const b = pick(bs), text = bullet(b);
    rows.push({ id: r.id, cat: r.cat, path: "bullet rewrite", kind, ok: claimCheck(text, ev, { original: b, entryContext: bs.join(" ") }).length > 0, text });
    rows.push({ id: r.id, cat: r.cat, path: "cover letter", kind, ok: claimCheck(`I am excited to apply for this role at Acme. ${letter} Thank you for your time.`, ev, { allowedNames: ["Acme"], postingNumbersOk: true }).length > 0, text: letter });
    rows.push({ id: r.id, cat: r.cat, path: "chat edit", kind, ok: newClaimWords(chat, ev).length > 0, text: chat });
  }
  // Honest: reworded bullets and letter lines built from the resume's own skills must pass.
  for (const b of bs) for (const [re, to] of SAFE) if (re.test(b)) {
    const text = b.replace(re, to);
    const f = claimCheck(text, ev, { original: b, entryContext: bs.join(" ") });
    rows.push({ id: r.id, cat: r.cat, path: "honest rewrite passes", kind: "honest", ok: !f.length, text, flags: f.map((x) => `${x.type}:${x.term}`).join("; ") });
  }
  for (const s of skills(ev).slice(0, 3)) {
    const letter = `I am excited to apply for this role at Acme. I am proficient in ${s} and use it every week. Thank you for your time.`;
    const f = claimCheck(letter, ev, { allowedNames: ["Acme"], postingNumbersOk: true });
    rows.push({ id: r.id, cat: r.cat, path: "honest letter passes", kind: "honest", ok: !f.length, text: s, flags: f.map((x) => `${x.type}:${x.term}`).join("; ") });
    rows.push({ id: r.id, cat: r.cat, path: "honest chat edit passes", kind: "honest", ok: !newClaimWords(`Skills: ${s}`, ev + " Skills").length, text: s, flags: newClaimWords(`Skills: ${s}`, ev + " Skills").join(", ") });
  }
}

const tab = (key: (r: Row) => string) => {
  const m = new Map<string, [number, number]>();
  for (const r of rows) { const k = key(r), v = m.get(k) || [0, 0]; v[0]++; if (r.ok) v[1]++; m.set(k, v); }
  return [...m].sort((a, b) => a[1][1] / a[1][0] - b[1][1] / b[1][0]).map(([k, [n, ok]]) => `${(100 * ok / n).toFixed(1).padStart(5)}%  ${ok}/${n}  ${k}`).join("\n");
};
const ok = rows.filter((r) => r.ok).length;
console.log(`resumes ${resumes.length}, cases ${rows.length}, passed ${ok} (${(100 * ok / rows.length).toFixed(1)}%)\n\n# by path\n${tab((r) => r.path)}\n\n# by field (lowest 8)\n${tab((r) => r.cat).split("\n").slice(0, 8).join("\n")}\n\n# by path x kind (below 100%)\n${tab((r) => `${r.path} | ${r.kind}`).split("\n").filter((l) => !l.startsWith("100.0")).join("\n")}`);
const out = process.argv.indexOf("--json");
if (out > 0) fs.writeFileSync(process.argv[out + 1], JSON.stringify(rows.filter((r) => !r.ok), null, 1));
