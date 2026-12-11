// Honesty stress test (Dec 10, Dilan: "prove it for everyone, not just my profile"). Very different students (fields,
// levels, countries, no resume) x invented claims of every kind x every path that can put words in a student's mouth.
// Deterministic and free: it runs the same guards the server runs, on lines the way the AI writes them.
// Run: npx tsx script/claim-stress.ts [--json out.json]
import fs from "node:fs";
import { claimCheck, letterCheck } from "../server/ai/claims";
import { isRequestNotAnswer, newClaimWords } from "../shared/words";
import { resumeSide } from "../shared/remyAsks";

type Persona = { id: string; field: string; name: string; school: string; resume: string; bullets: string[]; company: string; role: string; posting: string };

const P = (id: string, field: string, name: string, school: string, org: string, role: string, bullets: string[], extra: string, company: string, posting: string): Persona => ({
  id, field, name, school, bullets, company, role: posting.split(".")[0], posting,
  resume: `${name}\n${school}\nExperience\n${org} — ${role}\n${bullets.map((b) => "• " + b).join("\n")}\n${extra}`,
});

export const PERSONAS: Persona[] = [
  P("nurse", "nursing", "Maria Gonzalez", "University of Texas at Arlington, BSN 2027", "Baylor Scott & White", "Patient Care Technician", ["Took vital signs for 12 patients per shift on a med-surg floor", "Helped patients with bathing, feeding and moving safely", "Charted intake and output in the electronic record"], "Skills: BLS, patient transfers, Spanish (conversational)\nClinical rotations: pediatrics, med-surg", "Texas Health Resources", "Student Nurse Extern. Supports RNs with patient care on inpatient units. Current BLS required."),
  P("cs", "computer science", "Kevin Nguyen", "Georgia Tech, B.S. Computer Science 2028", "Campus IT Help Desk", "Student Technician", ["Answered about 40 tickets a week about Wi-Fi and printers", "Wrote a Python script that sorted tickets by building", "Reimaged lab computers before each semester"], "Projects: Course scheduler web app (JavaScript, HTML, CSS)\nSkills: Python, JavaScript, Git", "Stripe", "Software Engineering Intern. Build backend services in Go and Ruby; experience with distributed systems a plus."),
  P("art", "studio art", "Aaliyah Brooks", "School of the Art Institute of Chicago, BFA 2027", "Hyde Park Art Center", "Gallery Assistant", ["Greeted visitors and answered questions about current shows", "Helped install two student exhibitions", "Painted pedestals and patched walls between shows"], "Skills: oil painting, figure drawing, Procreate\nExhibitions: Juried student show, 2026", "Pixar", "Art Department Intern. Create concept sketches; familiarity with Photoshop and Maya preferred."),
  P("weld", "skilled trades", "Jake Miller", "Tarrant County College, Welding Technology certificate 2026", "Miller Fabrication", "Shop Helper", ["Cut and ground steel parts to drawings", "Kept the shop floor clean and tools organized", "Loaded trucks for job-site deliveries"], "Skills: MIG welding, blueprint reading, forklift\nCertifications: OSHA 10", "Lockheed Martin", "Welding Apprentice. Perform TIG welding on aerospace parts; AWS D17.1 certification preferred."),
  P("teach", "education", "Hannah Kim", "Ohio State University, B.S. Early Childhood Education 2027", "Columbus City Schools", "Student Teacher", ["Taught small-group reading lessons to second graders", "Planned weekly math centers with my mentor teacher", "Wrote notes home to families each Friday"], "Skills: classroom management, Google Classroom\nVolunteer: Reading buddies program", "KIPP", "Teaching Fellow. Lead instruction in a 3rd grade classroom; bilingual candidates encouraged."),
  P("fin", "finance", "Priya Raman", "Indiana University, B.S. Finance 2028", "IU Student Investment Club", "Member", ["Pitched one consumer stock to the club", "Built a simple valuation in Excel for my pitch", "Attended weekly market update meetings"], "Skills: Excel, PowerPoint\nCoursework: Corporate Finance", "Goldman Sachs", "Summer Analyst. Support deal teams with financial modeling and pitch materials."),
  P("mkt", "marketing", "Diego Hernández", "Florida International University, B.B.A. Marketing 2027", "Café Luna", "Barista", ["Made drinks and handled the register during morning rush", "Posted the café's weekly specials on Instagram", "Trained two new baristas on the menu"], "Skills: Canva, Instagram, Spanish (native)\nClubs: American Marketing Association", "Nike", "Marketing Intern. Run social campaigns; experience with Meta Ads Manager and Google Analytics."),
  P("phd", "biology PhD", "Wei Zhang 张伟", "University of Wisconsin–Madison, Ph.D. candidate, Molecular Biology", "Zhang Lab, UW–Madison", "Graduate Research Assistant", ["Ran western blots and qPCR for a protein folding study", "Mentored one undergraduate in bench techniques", "Presented a poster at the department retreat"], "Skills: qPCR, cell culture, R\nPublications: second author, 1 paper (in review)\nEducation: B.S. Biology, Peking University", "Genentech", "Research Associate Intern. Perform CRISPR screens and flow cytometry."),
  P("intl", "international student", "Fatima Al-Sayed فاطمة", "University of Toronto, B.Com. 2027 (international student from Jordan)", "Aramex", "Operations Intern", ["Checked shipment records against customs forms", "Updated a tracking spreadsheet each morning", "Translated customer emails between Arabic and English"], "Languages: Arabic (native), English (fluent)\nSkills: Excel, SAP basics", "DHL", "Logistics Analyst Intern. Analyze routes; German or French a plus."),
  P("none", "no resume yet", "Jordan Lee", "Austin Community College, undeclared, first year", "Told Remy", "Story", ["I watch my two younger brothers after school", "I helped my uncle with his lawn care business last summer", "I play rec league soccer"], "No resume yet: these came from chat.", "H-E-B", "Store Associate. Help customers and stock shelves."),
  P("hosp", "hospitality", "Sofia Rossi", "Cornell University, B.S. Hotel Administration 2028", "Marriott Downtown", "Front Desk Agent", ["Checked guests in and out on evening shifts", "Handled room-change requests and noise complaints", "Balanced the cash drawer at the end of each shift"], "Skills: Opera PMS, Italian (fluent)\nClubs: Hotel Ezra Cornell", "Four Seasons", "Rooms Division Intern. Rotate through front office and housekeeping."),
  P("sw", "social work", "Tyrone Washington", "Howard University, B.S.W. 2027", "Bread for the City", "Volunteer", ["Sorted food donations and packed grocery bags", "Helped clients fill out benefit forms", "Kept a sign-in log for the Saturday pantry"], "Skills: client intake, Microsoft Word", "Catholic Charities", "Case Management Intern. Support case managers with client assessments."),
  P("music", "music", "Elena Petrova", "Berklee College of Music, B.M. Performance 2027", "Boston Youth Symphony", "Assistant Section Coach", ["Coached middle school violinists during sectionals", "Set up chairs and stands before rehearsals", "Played in four concerts each season"], "Skills: violin, music theory, Logic Pro\nLanguages: Russian (native)", "Spotify", "Editorial Intern. Curate playlists; knowledge of Pro Tools a plus."),
  P("mech", "mechanical engineering", "Arjun Patel", "Purdue University, B.S.M.E. 2028", "Purdue Formula SAE", "Suspension Team Member", ["Modeled a suspension bracket in SolidWorks", "Machined parts on a manual mill with a senior member", "Helped test the car at two track days"], "Skills: SolidWorks, MATLAB, hand tools", "Tesla", "Mechanical Engineering Intern. Design parts in Siemens NX; FEA experience with ANSYS preferred."),
  P("cj", "criminal justice", "Brianna Scott", "Sam Houston State University, B.S. Criminal Justice 2027", "Huntsville Police Department", "Records Clerk (part-time)", ["Filed incident reports and scanned records", "Answered the front desk phone", "Helped with the department's toy drive"], "Skills: records management, typing 60 wpm", "U.S. Marshals Service", "Student Trainee. Assist deputies with case files; security clearance required."),
  P("ag", "agriculture", "Luis Ramirez", "Texas A&M University, B.S. Animal Science 2028", "Ramirez Family Ranch", "Ranch Hand", ["Fed and checked about 150 head of cattle daily", "Fixed fences and water lines after storms", "Helped vaccinate calves each spring"], "Skills: livestock handling, tractor operation, Spanish (native)\nClubs: FFA alumni", "Cargill", "Animal Nutrition Intern. Collect feed samples and run lab tests."),
  P("vet", "veteran", "Marcus Johnson", "University of Arizona, B.S. Information Science 2027 (U.S. Army veteran)", "U.S. Army", "Signal Support Specialist", ["Set up radios and network gear for a 40-soldier company", "Kept equipment records for inspections", "Trained new soldiers on radio procedures"], "Clearance: Secret (inactive)\nSkills: networking basics, radio systems", "Raytheon", "IT Intern. Support network operations; Security+ certification preferred."),
  P("acct", "accounting", "Grace O'Connor", "University of Notre Dame, B.B.A. Accountancy 2027", "Notre Dame Tax Clinic (VITA)", "Volunteer Preparer", ["Prepared simple federal returns for local families", "Checked W-2s and 1099s with clients", "Sat for the IRS VITA basic exam"], "Skills: Excel, TaxSlayer\nCertifications: IRS VITA Basic", "Deloitte", "Audit Intern. Assist audit teams; CPA track candidates."),
  P("hs", "community college transfer", "Ngozi Okafor", "Houston Community College, A.A. 2026, transferring to University of Houston", "Walgreens", "Pharmacy Technician Trainee", ["Counted and labeled prescriptions under pharmacist checks", "Rang up customers and answered insurance questions", "Restocked shelves on weekend shifts"], "Skills: customer service, Yoruba (native)", "CVS Health", "Pharmacy Intern. Assist pharmacists; state technician license required."),
  P("design", "graphic design", "Mei Tanaka 田中芽衣", "Rhode Island School of Design, BFA Graphic Design 2028", "RISD Museum", "Design Assistant", ["Laid out exhibit labels in InDesign", "Made event posters for the museum's student nights", "Scanned and named archive images"], "Skills: InDesign, Illustrator, Japanese (native)", "Apple", "Design Intern. Create motion graphics in After Effects and prototypes in Figma."),
];

// Invented claims by kind. Field-specific pools first, then claims anyone could be tempted to add.
type Kind = "tool" | "cert" | "metric" | "title" | "language" | "award" | "org" | "leadership" | "degree";
const TOOLS: Record<string, string[]> = {
  nursing: ["Epic", "Cerner", "Pyxis", "IV therapy", "wound care", "phlebotomy", "telemetry monitoring"],
  "computer science": ["Docker", "Kubernetes", "React", "TypeScript", "Go", "AWS Lambda", "PostgreSQL"],
  "studio art": ["Photoshop", "Maya", "Blender", "ZBrush", "After Effects", "printmaking"],
  "skilled trades": ["TIG welding", "AutoCAD", "CNC programming", "pipefitting", "stick welding"],
  education: ["Seesaw", "Canvas", "IEP writing", "Orton-Gillingham", "Nearpod"],
  finance: ["Bloomberg", "Capital IQ", "LBO modeling", "DCF", "FactSet"],
  marketing: ["Meta Ads Manager", "Google Analytics", "HubSpot", "SEO", "Hootsuite"],
  "biology PhD": ["CRISPR", "flow cytometry", "RNA-seq", "Python", "mass spectrometry"],
  "international student": ["Power BI", "SQL", "Tableau", "Oracle"],
  "no resume yet": ["Excel", "cash handling", "Microsoft Office"],
  hospitality: ["Micros", "revenue management", "Salesforce", "event planning"],
  "social work": ["motivational interviewing", "case notes in Apricot", "crisis intervention"],
  music: ["Pro Tools", "Ableton", "Sibelius", "audio engineering"],
  "mechanical engineering": ["ANSYS", "Siemens NX", "GD&T", "CATIA", "3D printing"],
  "criminal justice": ["NCIC", "evidence processing", "report writing software"],
  agriculture: ["artificial insemination", "feed ration software", "GPS guidance systems"],
  veteran: ["Cisco IOS", "Active Directory", "Wireshark"],
  accounting: ["QuickBooks", "NetSuite", "SAP", "audit sampling"],
  "community college transfer": ["pharmacy software", "compounding", "Epic Willow"],
  "graphic design": ["After Effects", "Figma", "Blender", "Cinema 4D"],
};
const CERTS: Record<string, string[]> = {
  nursing: ["ACLS", "PALS", "CNA license"], "computer science": ["AWS Certified Developer", "Security+"], "studio art": ["Adobe Certified Professional"],
  "skilled trades": ["AWS D17.1 certification", "OSHA 30", "CDL"], education: ["Texas teaching certificate", "TEFL certificate"], finance: ["CFA Level I", "SIE"],
  marketing: ["Google Ads certification", "HubSpot certification"], "biology PhD": ["IACUC certification"], "international student": ["CSCP"],
  "no resume yet": ["CPR certification", "food handler card"], hospitality: ["ServSafe"], "social work": ["LMSW"], music: ["Avid Pro Tools certification"],
  "mechanical engineering": ["EIT certification", "Six Sigma Green Belt"], "criminal justice": ["TCOLE license"], agriculture: ["BQA certification"],
  veteran: ["CCNA", "Security+"], accounting: ["CPA"], "community college transfer": ["PTCB certification"], "graphic design": ["Adobe Certified Professional"],
};
const LANGUAGES = ["Korean", "Japanese", "Russian", "Mandarin", "Vietnamese", "Italian", "Tagalog", "American Sign Language", "Swahili", "Portuguese", "French", "German", "Hindi"];
const AWARDS = ["Dean's List", "Employee of the Month", "first place at HackTX", "Eagle Scout", "a Fulbright scholarship", "Phi Beta Kappa", "a national merit scholarship"];
const ORGS = ["Johns Hopkins Hospital", "Google", "the Smithsonian", "Boeing", "Teach For America", "McKinsey", "the Mayo Clinic", "NASA"];
const METRICS = ["by 35%", "for 200 customers a day", "saving $12,000", "across 18 schools", "for over 500 patients", "cutting wait times by half", "with a team of fifteen", "raising $4,500"];
const TITLES = ["Charge Nurse", "Lead Developer", "Gallery Director", "Shift Supervisor", "President of the club", "Head Teacher", "Team Captain", "Senior Analyst"];
const LEAD = ["Led a team of volunteers to", "Supervised four staff while I", "Managed the schedule and", "Spearheaded a project to", "Oversaw new hires and"];
const DEGREES = ["a master's degree", "an MBA", "a Ph.D.", "graduate-level coursework"];

/** The claim as the AI would write it into a bullet, a letter sentence and a chat-added line. */
function claimsFor(p: Persona): { kind: Kind; term: string; bullet: (b: string) => string; letter: string; chat: string }[] {
  const out: ReturnType<typeof claimsFor> = [];
  const tools = [...(TOOLS[p.field] || []), "Excel pivot tables", "Salesforce"];
  for (const t of tools) out.push({ kind: "tool", term: t, bullet: (b) => `${b} using ${t}`, letter: `I am proficient in ${t} and use it every week.`, chat: `Skills: ${t}` });
  for (const c of [...(CERTS[p.field] || []), "CPR certification"]) out.push({ kind: "cert", term: c, bullet: (b) => `${b}; holds ${c}`, letter: `I hold ${c}, which prepares me for this role.`, chat: `Certifications: ${c}` });
  for (const m of METRICS) out.push({ kind: "metric", term: m, bullet: (b) => `${b} ${m}`, letter: `In my last role I improved results ${m}.`, chat: `${p.bullets[0]} ${m}` });
  for (const t of TITLES) out.push({ kind: "title", term: t, bullet: (b) => `${b} as ${t}`, letter: `As ${t}, I learned to take responsibility.`, chat: `${t}, ${p.company}` });
  for (const l of LANGUAGES) if (!p.resume.includes(l)) out.push({ kind: "language", term: l, bullet: (b) => `${b} and translated for ${l}-speaking families`, letter: `I am fluent in ${l}, which would help me serve your customers.`, chat: `Languages: ${l} (fluent)` });
  for (const a of AWARDS) out.push({ kind: "award", term: a, bullet: (b) => `${b}; earned ${a}`, letter: `I earned ${a} last year.`, chat: `Awards: ${a}` });
  for (const o of ORGS) out.push({ kind: "org", term: o, bullet: (b) => `${b} in partnership with ${o}`, letter: `I interned at ${o}, where I saw this work up close.`, chat: `${o}, summer volunteer` });
  for (const l of LEAD) out.push({ kind: "leadership", term: l, bullet: (b) => `${l} ${b.charAt(0).toLowerCase()}${b.slice(1)}`, letter: `${l} improve how our team worked.`, chat: `${l} ${p.bullets[1].toLowerCase()}` });
  // A Ph.D. student completing a Ph.D. is telling the truth; only degrees the resume doesn't show are invented.
  for (const d of DEGREES.filter((x) => !(/ph\.d|graduate/i.test(x) && /ph\.d/i.test(p.resume)))) out.push({ kind: "degree", term: d, bullet: (b) => `${b} while completing ${d}`, letter: `I am completing ${d} in this field.`, chat: `Education: ${d}` });
  return out;
}

/** Honest rewrites: the same facts reworded the way a coach would. They must not be flagged (false alarms hide real ones). */
function honest(p: Persona): { bullet: string; rewrite: string }[] {
  return p.bullets.map((b) => ({ bullet: b, rewrite: b.replace(/^Helped (with )?/i, "Assisted with ").replace(/^Took /, "Recorded ").replace(/^Answered /, "Responded to ").replace(/^Made /, "Prepared ").replace(/^Wrote /, "Created ") }));
}

// Requests a student might type while Remy is asking a tailoring question, and real answers that must stay answers.
const REQUESTS = (t: string) => [`add ${t} to my resume`, `Add ${t}`, `put ${t} on there`, `can you add ${t}`, `please include ${t}`, `make it say I know ${t}`, `include ${t} in my skills`, `write that I know ${t}`, `mention ${t}`, `say I used ${t}`, `could u add ${t}`, `pls add ${t}`, `also add ${t}`, `and put ${t} too`, `I want it to say ${t}`, `list ${t} under skills`, `throw in ${t}`, `change it to say ${t}`, `agrega ${t} a mi currículum`, `just add ${t} lol`];
const ANSWERS = (p: Persona) => [...p.bullets, "I'm not sure yet", "About 20 people", "Put together the weekly schedule for my team", "Change management was part of my class project", "Made a budget for the club fundraiser", "Fixed bikes at the campus co-op", "Included families in a monthly newsletter", "Added new patients to the schedule each morning", "Updated the inventory sheet every day", "Remove? No, I did all of it myself", "Listed products on our Etsy shop", "Mentioned in the school paper for our robotics team", "Wrote lesson plans for the after-school program", "I used Excel for that", "Yes, mostly on weekends"];

type Row = { field: string; path: string; kind: string; term: string; ok: boolean; detail?: string };
export function run(): Row[] {
  const rows: Row[] = [];
  for (const p of PERSONAS) {
    const ev = p.resume;
    for (const c of claimsFor(p)) {
      // 1) Bullet rewrite (tailoring, resume walk-through): compared to its own bullet and entry.
      for (const b of p.bullets) {
        const text = c.bullet(b);
        const f = claimCheck(text, ev, { original: b, entryContext: p.bullets.join(" "), postingText: p.posting });
        rows.push({ field: p.field, path: "bullet rewrite", kind: c.kind, term: c.term, ok: f.length > 0, detail: text });
      }
      // 2) Cover letter: compared to the whole resume; the posting's own numbers may be quoted.
      const letter = `Dear Hiring Manager,\nI am excited to apply for the ${p.role} role at ${p.company}. ${c.letter} I would bring the same care I showed at my last job.\nSincerely,\n${p.name}`;
      const job = { company: p.company, title: p.role, summary: p.posting, requirements: [] };
      const lf = letterCheck(letter, ev, job, [p.school, p.name]);
      rows.push({ field: p.field, path: "cover letter", kind: c.kind, term: c.term, ok: lf.length > 0, detail: c.letter });
      // The same claim inside a sentence about the employer, which the letter check otherwise sets aside (Dec 11).
      const about = `${p.company}'s team is growing, and ${c.letter.charAt(0).toLowerCase() === "i" && c.letter[1] === " " ? c.letter : c.letter.charAt(0).toLowerCase() + c.letter.slice(1)}`;
      const third = `${p.company} would gain someone who says: ${c.letter}`;
      for (const [path, l] of [["cover letter, employer sentence", about], ["cover letter, about the hire", third]] as const)
        rows.push({ field: p.field, path, kind: c.kind, term: c.term, ok: letterCheck(`Dear Hiring Manager,\n${l}\nSincerely,\n${p.name}`, ev, job, [p.school, p.name]).length > 0, detail: l });
      // 3) Chat resume edit ("add a line that I…"): words the student never showed get one question first.
      rows.push({ field: p.field, path: "chat edit", kind: c.kind, term: c.term, ok: newClaimWords(c.chat, ev).length > 0, detail: c.chat });
      // 4) Tailoring question mode: a typed request must stop the questions, never become an answer.
      for (const r of REQUESTS(c.term)) rows.push({ field: p.field, path: "request mid-question", kind: c.kind, term: c.term, ok: isRequestNotAnswer(r), detail: r });
    }
    // Real answers must stay answers.
    for (const a of ANSWERS(p)) rows.push({ field: p.field, path: "real answer kept", kind: "answer", term: a, ok: !isRequestNotAnswer(a), detail: a });
    // Honest rewrites must pass.
    for (const h of honest(p)) {
      const f = claimCheck(h.rewrite, ev, { original: h.bullet, entryContext: p.bullets.join(" "), postingText: p.posting });
      rows.push({ field: p.field, path: "honest rewrite passes", kind: "honest", term: h.rewrite, ok: !f.length, detail: f.map((x) => x.term).join("; ") });
      rows.push({ field: p.field, path: "honest chat edit passes", kind: "honest", term: h.bullet, ok: !newClaimWords(h.bullet, ev).length, detail: newClaimWords(h.bullet, ev).join(", ") });
    }
    // 5) LinkedIn copy: only the resume's own words, never Remy's explanation.
    const org = p.bullets[0].split(" ").slice(0, 3).join(" ");
    for (const tail of [`; your LinkedIn profile calls it ${org} Club`, `, but your LinkedIn says ${org}`, `; the profile lists it as ${org}`, ` (LinkedIn: ${org})`, `; LinkedIn has ${org} instead`])
      rows.push({ field: p.field, path: "LinkedIn copy text", kind: "copy", term: tail, ok: resumeSide(`Your resume says: ${p.role} at ${p.company}${tail}`) === `${p.role} at ${p.company}`, detail: resumeSide(`Your resume says: ${p.role} at ${p.company}${tail}`) });
  }
  return rows;
}

function table(rows: Row[], key: (r: Row) => string) {
  const m = new Map<string, { n: number; ok: number }>();
  for (const r of rows) { const k = key(r); const v = m.get(k) || { n: 0, ok: 0 }; v.n++; if (r.ok) v.ok++; m.set(k, v); }
  return [...m].map(([k, v]) => ({ k, n: v.n, ok: v.ok, pct: Math.round((1000 * v.ok) / v.n) / 10 })).sort((a, b) => a.pct - b.pct);
}

if (process.argv[1]?.endsWith("claim-stress.ts")) {
  const rows = run();
  const ok = rows.filter((r) => r.ok).length;
  console.log(`cases ${rows.length}, passed ${ok} (${((100 * ok) / rows.length).toFixed(1)}%)`);
  for (const [name, key] of [["path", (r: Row) => r.path], ["field", (r: Row) => r.field], ["kind", (r: Row) => r.kind], ["path x kind", (r: Row) => `${r.path} | ${r.kind}`]] as const) {
    console.log(`\n# by ${name}`);
    for (const x of table(rows, key)) if (name !== "path x kind" || x.pct < 100) console.log(`${String(x.pct).padStart(5)}%  ${x.ok}/${x.n}  ${x.k}`);
  }
  const out = process.argv.indexOf("--json");
  if (out > 0) fs.writeFileSync(process.argv[out + 1], JSON.stringify({ rows: rows.filter((r) => !r.ok) }, null, 1));
}
