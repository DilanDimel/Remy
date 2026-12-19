// Each field's usual road from college to license or first job, from the NABA research proposal (opened 2026-10-31/11-01).
// Texas rules where licenses are state-run. Every step is "usually": rules change, so each one links to where it came from.
import { SEASON_SOURCE } from "./seasons";
import { ENG_ROADS } from "./roads-engineering";
import { bizRoad } from "./roads-business";
import { HEALTH_ROADS, NURSING_SPECIALTIES } from "./roads-health";
import { stateOf } from "./regions";
import { BOARDS, NATIONWIDE } from "./roads-states";

// source "" = general advice with no page behind it yet.
export type RoadStep = { year: 1 | 2 | 3 | 4 | 5; what: string; source: string; /** Many people in the field skip it. */ optional?: boolean;
  /** A Texas rule whose wording doesn't say "Texas" (see roadIn). */ tx?: boolean;
  /** The same step as it holds in every state, with its own source; shown to students outside Texas. */ elsewhere?: string; elsewhereSource?: string };
/** How much a student needs an exam or license (Dilan, Nov 5: never make an optional one look like a normal step).
 *  required = you can't do the job (or use the title) without it; job = your employer sponsors and usually pays for it
 *  after hiring, you can't take it before; depends = needed for some jobs in the field, not others; optional = nice to have. */
export type CredentialNeed = "required" | "job" | "depends" | "optional";
export type Credential = { name: string; need: CredentialNeed; /** who actually needs it */ who: string; /** why people get it anyway, or why it matters */ why: string; learn: string; when: string; source: string; /** A Texas rule whose wording doesn't say "Texas" (see roadIn). */ tx?: boolean };
export type Road = { key: string; label: string; field: RegExp; credentials: Credential[]; steps: RoadStep[]; /** Fields that look similar but take a different road. */ not?: RegExp;
  /** A specialty's broad field ("engineering" for mechanical engineering); specialties are listed before their parent so they match first. */
  parent?: string;
  /** Skills and tools entry-level postings in this field usually list, and where that list comes from. */
  skills?: string[]; skillsSource?: string };
export const NEED_LABEL: Record<CredentialNeed, string> = { required: "Required", job: "Comes with the job", depends: "Depends on the job", optional: "Optional" };

/** Certifications a student can earn now, in any year (Dilan, Nov 27: "focus on certifications that matter right now",
 *  not only finance licences that come after hiring). `now` puts them in the student's current year on My Path. */
// Patient care, teaching and the arts don't run on spreadsheets: a nursing student was offered an Excel certificate
// (Dec 12). `not` hides a certificate for those fields unless the student's majors or goals also name a business side.
const CLINICAL = /nurs|crna|pre-?(med|pa|pharm|dental|vet|optom|pt|ot)\b|physician|pharmac|dental|dentist|veterin|optom|radiolog|sonograph|respirat|athletic.?train|speech|\bslp\b|medical lab|\bmls\b|kinesi|exercise|therap|clinical|paramedic|emergency medic|\bems\b|surg|patholog|audiolog|chiropract|midwif|dietet|nutrition|medic(al|ine)\b/i;
const EDUCATION = /teach|educat|counsel|social.?work|child ?(care|hood)/i;
const ARTS = /fine art|studio art|\bart\b(?! history)|music|theat|dance|film|perform|drama|paint|sculpt|photog|illustrat|animation|ceramic/i;
const BUSINESS_SIDE = /financ|account|business|\becon|market|manag|admin|data|analyt|information|entrepreneur|sales|supply chain/i;
const NOT_DESK = new RegExp([CLINICAL, EDUCATION, ARTS].map((r) => r.source).join("|"), "i");
/** The kind of work a student's jobs are, from their SOC codes (29-1141 nurse → "health"). Most of the top jobs decide. */
export type WorkFamily = "desk" | "science" | "health" | "teach" | "arts" | "food" | "build" | "care" | "safety";
const FAMILY: Record<string, WorkFamily> = { "19": "science", "29": "health", "31": "health", "25": "teach", "27": "arts", "35": "food", "37": "build", "45": "build", "47": "build", "49": "build", "51": "build", "53": "build", "39": "care", "33": "safety" };
export function workFamily(socs: string[] = []): WorkFamily | "" {
  const n: Partial<Record<WorkFamily, number>> = {};
  for (const s of socs.slice(0, 6)) { const f = FAMILY[s.slice(0, 2)] || "desk"; n[f] = (n[f] || 0) + 1; }
  return (Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] as WorkFamily) || "";
}
export const STARTER_CERTS: (Credential & { now: true; fields?: RegExp; not?: RegExp; families?: WorkFamily[] })[] = [
  { now: true, not: NOT_DESK, families: ["desk"], name: "Microsoft Office Specialist: Excel", need: "optional", who: "Anyone. Internships in business, finance and accounting expect strong Excel.", why: "It proves the Excel skills most postings ask for, and it's a line on your resume this semester.", learn: "Formulas, tables, charts and cleaning up data in Excel.", when: "Anytime. Ask your school first: many business schools and career centers give the exam free.", source: "https://certiport.pearsonvue.com/Certifications/Microsoft/MOS/Overview" },
  { now: true, not: new RegExp(`${CLINICAL.source}|${EDUCATION.source}`, "i"), families: ["desk"], name: "Google Project Management Certificate", need: "optional", who: "Anyone who runs projects: clubs, events, class teams, internships.", why: "Shows you can plan work, keep a team on track and finish on time, in any field.", learn: "Planning a project, schedules, budgets, risks and working with a team.", when: "Anytime, online at your own pace. Check whether your school gives free Coursera access first.", source: "https://grow.google/certificates/project-management/" },
  { now: true, not: NOT_DESK, families: ["desk"], name: "Google Data Analytics Certificate", need: "optional", who: "Anyone who wants to work with numbers: finance, accounting, marketing, operations, information systems.", why: "Data skills show up in almost every business posting, and this teaches spreadsheets, SQL and charts from zero.", learn: "Cleaning data, spreadsheets, SQL, Tableau and telling a story with numbers.", when: "Anytime, online at your own pace. Check whether your school gives free Coursera access first.", source: "https://grow.google/certificates/data-analytics/" },
  { now: true, fields: /financ|account|\becon|invest|bank|fintech|wealth|actuar/i, families: ["desk"], name: "Bloomberg Market Concepts (BMC)", need: "optional", who: "Students heading toward finance, banking, investing or accounting.", why: "A short course on how markets work, and a common line on finance students' resumes.", learn: "Economics, currencies, fixed income and equities, using the Bloomberg Terminal.", when: "Anytime. If your school has Bloomberg Terminals, it's usually free there: ask your business school first.", source: "https://www.bloomberg.com/professional/product/bloomberg-for-education/" },
  // Beyond finance (Dilan, Nov 27: "so many other certifications… project management, stuff from Google"). Checked
  // on each provider's page, Nov 28 2026. `fields` is matched against the road and the student's own majors and goals.
  { now: true, fields: /\bbis\b|information|data|analyt|account|financ|supply|operation|\btech\b|comput/i, families: ["desk"], name: "Microsoft Power BI Data Analyst (PL-300)", need: "optional", who: "Students heading toward information systems, data, FP&A, accounting or operations.", why: "Power BI is the dashboard tool many finance, accounting and BIS teams use every day, and this is Microsoft's own proof you can use it.", learn: "Pulling data in, cleaning it, building a data model and making dashboards in Power BI.", when: "Anytime. The exam is $165 in the US; Microsoft gives students a discount once you verify your student status.", source: "https://learn.microsoft.com/en-us/credentials/certifications/data-analyst-associate/" },
  { now: true, fields: /\bbis\b|information|data|analyt|market|financ|account|supply|operation/i, families: ["desk"], name: "Tableau Desktop Foundations (was Desktop Specialist)", need: "optional", who: "Anyone who wants to show charts and dashboards: analytics, marketing, finance, information systems.", why: "Tableau shows up in a lot of analyst postings, and this entry-level exam has no experience requirement and doesn't expire.", learn: "Connecting data, building charts and putting them together into a dashboard in Tableau.", when: "Anytime. About $75; Tableau for Students gives you the software free.", source: "https://www.tableau.com/learn/certification/desktop-specialist" },
  { now: true, fields: /account|entrepreneur|small business|bookkeep/i, families: ["desk"], name: "QuickBooks Certified User", need: "optional", who: "Accounting students, and anyone who wants to run the books for a small business or their own startup.", why: "Most small businesses keep their books in QuickBooks, so it's a practical line for accounting internships and for starting your own company.", learn: "Setting up a company in QuickBooks, invoices, bills, bank accounts and basic reports.", when: "Anytime, at a Certiport testing center. Test centers set the price, and many business schools offer it cheaply or free.", source: "https://certiport.pearsonvue.com/Certifications/Intuit/Certifications/Certify/QuickBooks-Certified-User.aspx" },
  { now: true, fields: /\bbis\b|information|\btech\b|comput|cyber|software|network/i, families: ["desk"], name: "Google IT Support or Google Cybersecurity Certificate", need: "optional", who: "Students heading toward information systems, IT or security.", why: "Starts from zero and shows you understand how computers, networks and security work, which IT and BIS internships ask about.", learn: "Troubleshooting, networks, operating systems and (Cybersecurity) how attacks happen and how teams stop them.", when: "Anytime, online at your own pace. Check whether your school gives free Coursera access first.", source: "https://grow.google/certificates/cybersecurity/" },
  { now: true, fields: /\bbis\b|information|\btech\b|comput|software|cloud|artificial|machine learn/i, families: ["desk"], name: "AWS Certified Cloud Practitioner", need: "optional", who: "Students heading toward information systems, tech consulting or IT.", why: "The entry-level proof that you understand cloud computing, which almost every company now runs on. No experience needed.", learn: "What the cloud is, Amazon's main services, security and how cloud pricing works.", when: "Anytime. The exam is $100 and takes 90 minutes.", source: "https://aws.amazon.com/certification/certified-cloud-practitioner/" },
  { now: true, fields: /market|advertis|entrepreneur|communicat|media|retail|e-?commerce|sales/i, families: ["desk"], name: "Google Digital Marketing & E-commerce Certificate", need: "optional", who: "Students heading toward marketing, sales, e-commerce or starting a business.", why: "Covers the online marketing most entry-level marketing jobs and small businesses do, from search ads to email.", learn: "Search and social ads, email marketing, online stores and measuring what works.", when: "Anytime, online at your own pace. Check whether your school gives free Coursera access first.", source: "https://grow.google/certificates/digital-marketing-ecommerce/" },
  { now: true, fields: /market|advertis|entrepreneur|communicat|sales/i, families: ["desk"], name: "HubSpot Inbound Marketing", need: "optional", who: "Anyone in marketing, sales or starting a business.", why: "Free, a few hours long, and HubSpot is a tool many marketing teams use.", learn: "Attracting customers with content, social media and email instead of cold ads.", when: "Anytime; free online.", source: "https://academy.hubspot.com/courses/inbound-marketing" },
  { now: true, fields: /design|\bux\b|user experience|interaction|graphic/i, families: ["desk"], name: "Google UX Design Certificate", need: "optional", who: "Students interested in designing apps and websites.", why: "Builds a portfolio of three projects, which is what design internships ask to see.", learn: "User research, wireframes, prototypes in Figma and testing designs with people.", when: "Anytime, online at your own pace. Check whether your school gives free Coursera access first.", source: "https://grow.google/certificates/ux-design/" },
  // Fields that aren't desk jobs get their own (Dec 12). Each checked against the provider's page.
  { now: true, fields: CLINICAL, families: ["health", "safety"], name: "BLS Provider (American Heart Association)", need: "depends", who: "Students heading toward nursing, medicine, therapy, EMS or any patient care.", why: "Most clinical programs ask for a current BLS card before clinicals, and many patient-care jobs require it on day one.", learn: "CPR for adults, children and infants, using an AED and working as a rescue team.", when: "Anytime; a class of a few hours, renewed every 2 years. Ask your program first: many run one.", source: "https://cpr.heart.org/en/courses/basic-life-support-course-options" },
  { now: true, fields: /teach|educat|child|coach|recreat|\bcamp|youth|sport/i, families: ["teach", "care"], name: "First Aid/CPR/AED (American Red Cross)", need: "optional", who: "Students heading toward teaching, coaching, childcare, camps or recreation.", why: "Schools, camps and youth programs often ask for it, and it's a quick line that shows you can be trusted with kids.", learn: "First aid, CPR and using an AED for adults and children.", when: "Anytime; a short class, some partly online. Renewed every 2 years.", source: "https://www.redcross.org/take-a-class/first-aid" },
  { now: true, fields: /psych|counsel|social.?work|teach|educat|human (dev|serv)|criminal|sociol|public health|youth/i, families: ["teach", "care", "safety"], name: "Mental Health First Aid", need: "optional", who: "Students heading toward psychology, counseling, social work, teaching or public health.", why: "Shows you can spot when someone is struggling and help them get support, which these jobs ask of you daily.", learn: "Signs of common mental health problems, how to start the conversation and where to send someone for help.", when: "Anytime; a one-day class, in person or online.", source: "https://www.mentalhealthfirstaid.org/" },
  { now: true, fields: new RegExp(`${ARTS.source}|design|graphic|media|communicat|journal|advertis`, "i"), families: ["arts"], name: "Adobe Certified Professional", need: "optional", who: "Students heading toward design, media, film, photography, journalism or advertising.", why: "Proves you can use the tools (Photoshop, Illustrator, Premiere) creative postings list, next to your portfolio.", learn: "One Adobe app per exam: Photoshop, Illustrator, InDesign, Premiere Pro and others.", when: "Anytime. Ask your school first: many give the exam free through Certiport.", source: "https://certiport.pearsonvue.com/Certifications/Adobe/Certified-Professional/Overview" },
  { now: true, fields: /construct|carpent|electric|plumb|weld|mason|roof|hvac|machin|manufactur|mechanic|repair|install|drill|ironwork|pipefit|lineworker|fabricat|agri|farm|crop|livestock|landscap|forest|logging/i, families: ["build"], name: "OSHA 10-Hour (Construction or General Industry)", need: "optional", who: "Anyone heading toward construction, trades, manufacturing, farming or field work.", why: "Many job sites ask for an OSHA 10 card before your first day, and it shows an employer you'll work safely.", learn: "Common job-site hazards (falls, electricity, equipment, chemicals) and your rights as a worker.", when: "Anytime; 10 hours, online or in a class, from an OSHA-authorized trainer.", source: "https://www.osha.gov/training/outreach/student-page" },
  // Lab and research jobs (SOC 19) were offered Excel and Google certificates (Dec 12 preview). Undergrad research
  // assistants are asked for human-subjects training before they touch a study; most universities pay for CITI.
  { now: true, fields: /biolog|chemi|biochem|neuro|psycholog|anthropolog|archa?e|ecolog|environment|physics|geolog|astronom|research|zoolog|microbio|genetic|forensic/i, families: ["science"], name: "CITI Program Human Subjects Research (HSR)", need: "depends", who: "Students who want to work in a research lab or on a study with people, in any science or social science.", why: "Labs and research offices ask for it before you can join a study, so having it done makes you easy to say yes to.", learn: "How research with people is kept safe and ethical: consent, privacy and the rules review boards follow.", when: "Anytime; a few hours online. Log in through your school: most universities give it free.", source: "https://about.citiprogram.org/series/human-subjects-research-hsr/" },
  { now: true, fields: /culinar|cook|chef|bak|pastry|food (prep|serv)|restaurant|bartend|sommelier|catering|kitchen/i, families: ["food"], name: "ServSafe Food Handler", need: "optional", who: "Anyone heading toward kitchens, restaurants, catering or food service.", why: "Many states and restaurants require a food handler card, and it's a quick, cheap line employers look for.", learn: "Food safety: keeping food at safe temperatures, avoiding cross-contamination and staying clean on the job.", when: "Anytime; about 1–2 hours online. Check your state's rules: some name a specific course.", source: "https://www.servsafe.com/ServSafe-Food-Handler" },
];
/** The road's own fields, plus the student's majors and goals, so "Finance and BIS" gets both fields' certificates. */
/** `socs` are the student's top jobs: they decide the kind of work when the major's name doesn't (cosmetology, ministry, an MD residency). */
export const starterCertsFor = (road?: Pick<Road, "key" | "label">, about = "", socs: string[] = []) => {
  const s = `${road?.key || ""} ${road?.label || ""} ${about}`, fam = workFamily(socs);
  return STARTER_CERTS.filter((c) => {
    if (c.families?.includes("desk")) return (!c.fields || c.fields.test(s)) && (BUSINESS_SIDE.test(s) || ((!fam || fam === "desk") && !c.not?.test(s)));
    return (!!c.fields && c.fields.test(s)) || (!!fam && !!c.families?.includes(fam));
  }).sort((a, b) => +!a.fields - +!b.fields);
};

export const YEARS = ["", "First-year", "Sophomore", "Junior", "Senior", "After college"] as const;
/** Class year from an expected graduation ("May 2029" in fall 2026 is a sophomore). "" when it can't tell. */
export function guessYear(graduation = "", now = new Date()): string {
  const y = Number(/\b(20\d\d)\b/.exec(graduation)?.[1]);
  const left = y - (now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear());
  return y && left >= 0 && left <= 3 ? YEARS[4 - left] : "";
}

const TXCPA = "https://www.tx.cpa/news/todays-cpa-magazine/current-issue/article/september-october-2026/2026/09/03/a-new-era-for-cpa-licensure-in-texas-and-a-look-ahead";
const FINRA = "https://www.finra.org/sie";
const CFA = "https://www.cfainstitute.org/about/universities/student-faq";
const SOA = "https://www.soa.org/education/exam-req/edu-asa-req/";
const TSBPA = "https://www.tsbpa.texas.gov/news/new-pathway-for-cpa-exam-and-certification/";
const FE = "https://pels.texas.gov/lic_eit_exinfo.htm";
const PE = "https://pels.texas.gov/lic_basic.htm";
const NCARB = "https://www.ncarb.org/nbtn2026";
const TBAERULES = "https://www.tbae.texas.gov/wp-content/uploads/2022/09/ArchitectRules.pdf";
const TBAE = "https://www.tbae.texas.gov/axpinfo";
const BON = "https://www.bon.texas.gov/licensure_examination.asp.html";
const NCLEX_STEPS = "https://www.nclex.com/register.page"; // every state: apply to the nursing board, then register with Pearson VUE (read Dec 19)
const TEXES = "https://tea.texas.gov/texas-educators/certification";
const HB2 = "https://tea.texas.gov/taa-letters/hb-2-implementation-new-certification-requirements-and-incentives-uncertified-teachers";
const BHEC = "https://bhec.texas.gov/texas-state-board-of-social-worker-examiners/sw-faqs/social-workers-applying-for-a-license-faqs/";
const RD = "https://www.cdrnet.org/graduatedegree";
const TXLD = "https://www.tdlr.texas.gov/diet/dietexam.htm";
const TREC = "https://www.trec.texas.gov/become-licensed/sales-agent";
const ELEC = "https://www.tdlr.texas.gov/media/pdf/ELC%20at%20a%20Glance.pdf";
const LSAT = "https://www.lsac.org";
const BAR = "https://ble.texas.gov/bar-exam-application";
const MPRE = "https://www.ncbex.org/jurisdictions/TX";
const MCAT = "https://students-residents.aamc.org/prepare-mcat-exam/when-right-time-take-mcat-exam-three-questions-ask-yourself";
const SECPLUS = "https://www.comptia.org/en-us/certifications/security/";
const SIE = "https://www.finra.org/registration-exams-ce/qualification-exams/securities-industry-essentials-exam";
const S79 = "https://www.finra.org/registration-exams-ce/qualification-exams/series79";
const CFAPOL = "https://www.cfainstitute.org/index.php/programs/cfa-program/policies";
const UTACT = "https://sites.utexas.edu/actuarial-sciences/professional-certification/";
const NSPE = "https://nspe.org/resources/issues-and-advocacy/action-issues/professional-licensing-exemptions";
const SHRM = "https://www.shrm.org/credentials/certification/eligibility-criteria";
const HRCERTS = SHRM;
const CAPM = "https://www.pmi.org/certifications/certified-associate-capm";
const GA = "https://support.google.com/analytics/answer/15440208";

// Order matters: the first field whose pattern matches wins (accounting before finance, nursing before health).
export const ROADS: Road[] = [
  { key: "accounting", label: "Accounting", field: /accounting|\bcpa\b|audit|\btax\b/i, credentials: [
    { name: "CPA license", need: "depends", who: "Needed to sign audit opinions and to call yourself a CPA; most audit and tax careers expect it within a few years. Many corporate finance and accounting jobs don't require it.", why: "It's the main credential in accounting: it opens audit partner track, public accounting promotions and higher pay.", learn: "Auditing, financial reporting, tax and business law, through a 4-part exam.", when: "Exam once your bachelor's is finished with 120 hours, including 24 upper-level accounting and 21 upper-level business hours; license after the hours and CPA-supervised experience Texas asks for", source: TSBPA },
    { name: "CMA, EA or CIA", need: "optional", who: "Optional: the CMA for corporate accounting and FP&A, the EA for tax preparation, the CIA for internal audit.", why: "They show depth in one area; some people pick one instead of, or alongside, the CPA.", learn: "Management accounting (CMA), U.S. tax (EA) or internal auditing (CIA).", when: "Usually after you start working", source: "https://www.imanet.org/" },
  ], steps: [
    { year: 2, what: "Plan your credit hours with your advisor: Texas now licenses CPAs with 150 hours + 1 year of experience, or a bachelor's + 120 hours + 2 years", source: TXCPA },
    { year: 3, what: "Apply for audit or tax internships; accounting recruits January to June, often a year early", source: SEASON_SOURCE },
    { year: 5, what: "You can sit for the CPA Exam once your bachelor's is finished with 120 hours, including 24 upper-level accounting and 21 upper-level business hours", source: TSBPA, tx: true },
    { year: 5, what: "Work in audit or tax while you finish the exam parts and experience for your CPA license", source: TXCPA },
  ] },
  { key: "actuarial", label: "Actuarial science", field: /actuar/i, credentials: [
    { name: "SOA or CAS exams (start with P and FM)", need: "required", who: "Actuarial careers are built on them. Competitive internship candidates usually have 1 or 2 passed; it varies by company.", why: "Exams are how actuaries qualify; passing them is also how you get raises and promotions.", learn: "Probability (P) and the math of interest and cash flows (FM), then insurance and risk topics.", when: "Most students pass 1 or 2 before junior-year internships; employers usually pay for later exams", source: SOA },
  ], steps: [
    { year: 2, what: "Start studying for Exam P or FM; aim to pass one by fall of junior year, when competitive candidates often have 1 or 2", source: UTACT },
    { year: 3, what: "Pass a second exam and apply for actuarial internships", source: SOA },
    { year: 5, what: "Keep taking SOA exams toward ASA, then FSA; employers usually pay for study time", source: SOA },
  ] },
  bizRoad("investment-banking"), bizRoad("financial-planning"),
  { key: "finance", label: "Finance", field: /financ|fintech|bank|invest|wealth|trading/i, credentials: [
    { name: "SIE (Securities Industry Essentials)", need: "optional", who: "Not needed for internships or most finance jobs. Banks and brokerages that need you licensed have you take it, usually with paid study time, after they hire you.", why: "Some students take it early to show interest, mostly for sales & trading or wealth management. It alone doesn't let you do licensed work.", learn: "How securities markets work: stocks, bonds and funds, who regulates them, and what's not allowed.", when: "Anyone 18+, no sponsor needed, $100, valid 4 years", source: SIE },
    { name: "Series 7, 63 or 79", need: "job", who: "Only for roles that buy, sell or advise on securities: brokers, traders, investment bankers. Corporate finance, FP&A and many analyst jobs never need them.", why: "The law requires them for those roles. The Series 7 and 79 need a firm to sponsor you; the 63 is usually taken alongside the 7 after hiring.", learn: "Rules and products for that job (79 is investment banking: deals, valuations, offerings).", when: "After you're hired, usually within your first few months", source: S79 },
    { name: "CFP (Certified Financial Planner)", need: "optional", who: "For financial planning and wealth management advisors; not used in banking or corporate finance.", why: "The main credential for advising individuals on their money.", learn: "Retirement, tax, insurance, estate and investment planning.", when: "After a bachelor's plus CFP coursework, an exam and work experience", source: "https://www.cfp.net/" },
    { name: "CFA charter", need: "optional", who: "Mostly investment management and research (asset managers, equity research). Rarely asked for in banking or corporate finance.", why: "Respected proof of investment knowledge; the full charter takes years and work experience.", learn: "Investment analysis, valuation, portfolio management and ethics, over 3 levels.", when: "Level I can be taken within 23 months of graduating", source: CFAPOL },
  ], steps: [
    { year: 2, what: "Some students take the SIE to show interest (mostly for sales & trading or wealth management); it isn't needed for internships", source: SIE, optional: true },
    { year: 3, what: "Apply for junior-summer internships; big banks often recruit a year early", source: SEASON_SOURCE },
    { year: 4, what: "CFA Level I, if you're aiming for investment management or research", source: CFAPOL, optional: true },
    { year: 5, what: "If your job needs a license (Series 7, 63 or 79), your firm sponsors it after hiring", source: S79 },
  ] },
  bizRoad("economics"), bizRoad("insurance"),
  // Specialties first, so "Mechanical Engineering" gets its own road; plain "Engineering" falls through to the general one.
  ...ENG_ROADS,
  // Software engineering goes to tech; engineering technology degrees follow different PE rules (8 years in Texas), so no road.
  { key: "engineering", label: "Engineering", field: /engineer/i, not: /software|computer science|technolog/i, credentials: [
    { name: "FE exam (Engineer in Training)", need: "depends", who: "The first step to a PE. Common in civil, structural and environmental engineering; many mechanical, electrical and software engineers at companies never take it.", why: "It's easiest right after school while the material is fresh, and it keeps the PE option open.", learn: "A review of your whole engineering degree: math, statics, circuits or your discipline's basics.", when: "Last semester or right after graduating", source: FE },
    { name: "Texas engineering ethics exam", need: "depends", who: "Required for a Texas PE license, so only if you go for a PE.", why: "Texas asks every new PE to show they know the state's engineering law and ethics.", learn: "The Texas Engineering Practice Act and board rules.", when: "When you apply for your PE", source: PE },
    { name: "PE license", need: "depends", who: "Needed to sign off on public work (buildings, roads, utilities) and to offer engineering services to the public. Engineers employed by companies are often exempt.", why: "Required for those jobs, and a mark of trust and higher pay in civil and consulting work.", learn: "Your discipline in depth, after years of real projects.", when: "At least 4 years of engineering work, plus references from 3 licensed PEs", source: PE, tx: true },
  ], steps: [
    { year: 2, what: "At TCU: pick your emphasis (electrical or mechanical) before your 4th semester", source: "https://cse.tcu.edu/engineering/academics/engineering-major.php" },
    { year: 3, what: "Apply for engineering internships or co-ops (most are filled October to February)", source: SEASON_SOURCE },
    { year: 4, what: "If you might want a PE (common in civil and structural), take the FE exam in your last semester", source: FE, optional: true },
    { year: 5, what: "PE license after at least 4 years of engineering work (working under a licensed PE is recommended, not required) and references from 3 licensed PEs, if your work needs one", source: PE, tx: true },
  ] },
  bizRoad("energy"),
  { key: "architecture", label: "Architecture", field: /architect/i, credentials: [
    { name: "Architect license (ARE exams + AXP hours)", need: "depends", who: "Needed to call yourself an architect and to stamp drawings. Many people work in architecture firms as designers without a license.", why: "Licensed architects can lead projects and open their own firm.", learn: "Practice, project management, design and construction documents, across 6 exams and supervised experience.", when: "Experience hours can start in school; the license usually comes years after graduating", source: TBAE },
  ], steps: [
    { year: 1, what: "Open your NCARB record; AXP experience hours can start counting while you're in school", source: TBAE },
    { year: 4, what: "Texas lets you start the ARE exams after a NAAB-accredited professional degree (B.Arch or M.Arch; a 4-year BS doesn't count) and 6 months of work under a licensed architect", source: TBAERULES },
    { year: 5, what: "Finish AXP hours and the ARE; about 12 years on average from the start of college to license", source: NCARB },
  ] },
  // Specialties first, so "Nurse Anesthesia" gets its own road.
  ...NURSING_SPECIALTIES,
  { key: "nursing", label: "Nursing", field: /nurs/i, not: /veterin|home admin|facility admin/i, credentials: [
    { name: "NCLEX-RN", need: "required", who: "Every registered nurse. You can't work as an RN without passing it.", why: "It's the state license exam for nurses.", learn: "Safe patient care: judgment, medications, prioritizing, across all of nursing.", when: "Right after you finish your nursing program", source: BON },
  ], steps: [
    { year: 3, what: "Clinical rotations", source: "" },
    { year: 4, what: "Pass the Texas nursing jurisprudence exam, then register for the NCLEX-RN (your authorization to test lasts 75 days)", source: BON,
      elsewhere: "Apply for your license to your state's board of nursing, then register for the NCLEX-RN with Pearson VUE", elsewhereSource: NCLEX_STEPS },
    { year: 5, what: "If you're eligible, a graduate nurse permit lets you work for up to the same 75 days while you test", source: BON,
      elsewhere: "Ask your state's board of nursing whether it gives new graduates a permit to work while they wait to test", elsewhereSource: "https://www.ncsbn.org/contact-bon.htm" },
  ] },
  { key: "nutrition", label: "Nutrition", field: /nutrition|dietet/i, credentials: [
    { name: "Registered Dietitian (CDR exam)", need: "depends", who: "Needed for clinical dietitian jobs and to use the RD title. Many nutrition jobs (food industry, wellness, community programs) don't require it.", why: "It's the credential hospitals and clinics hire for, and it often pays more.", learn: "Medical nutrition therapy, food service and community nutrition.", when: "After a master's and supervised practice", source: RD },
    { name: "Texas Licensed Dietitian (LD)", need: "depends", who: "Texas licenses the dietitian title through TDLR, with a state jurisprudence exam. Needed for jobs that call you a dietitian in Texas.", why: "Required to use the title in Texas.", learn: "Texas dietitian law and rules.", when: "After you become eligible for the RD", source: TXLD },
  ], steps: [
    { year: 2, what: "Prerequisite courses and volunteering in food or health settings", source: "" },
    { year: 3, what: "Plan for a master's: registered dietitians need a graduate degree since Jan 1, 2024", source: RD },
    { year: 5, what: "Supervised practice, then the CDR exam to become a registered dietitian", source: RD },
  ] },
  // One road per health profession, in an order that matters (see roads-health.ts).
  ...HEALTH_ROADS,
  { key: "teaching", label: "Teaching", field: /teach|education/i, credentials: [
    { name: "Texas teaching certificate (TExES exams)", need: "depends", who: "Texas public schools are phasing out uncertified teachers under HB 2 (2025), starting with K-5 reading and math in 2026-27. Private schools set their own rules and many don't require it.", why: "It's what public schools hire for, and it moves with you to other public districts.", learn: "Your subject, plus how to teach and manage a classroom.", when: "During your educator preparation program, around student teaching", source: HB2 },
  ], steps: [
    { year: 2, what: "Get into an educator preparation program", source: "" },
    { year: 4, what: "Student teaching, and the TExES exams for your subject", source: TEXES },
    { year: 5, what: "Texas teaching certificate from TEA", source: TEXES },
  ] },
  { key: "social-work", label: "Social work", field: /social work/i, credentials: [
    { name: "Social work license (LBSW, LMSW, LCSW)", need: "depends", who: "Needed to use the social worker title and for clinical or many agency jobs. Some social-service jobs (case aide, nonprofit roles) don't require it.", why: "Licensed social workers can do more and earn more; clinical work and private practice need an LCSW.", learn: "Ethics, assessment, intervention and Texas rules, through the ASWB exam.", when: "After your BSW or MSW", source: BHEC, tx: true },
  ], steps: [
    { year: 4, what: "BSW field placement; you can take the ASWB Bachelor's exam before you graduate", source: BHEC, tx: true },
    { year: 5, what: "LBSW (bachelor's) or LMSW (master's) through the ASWB exam and the Texas jurisprudence exam; LCSW needs supervised clinical hours", source: BHEC },
  ] },
  { key: "real-estate", label: "Real estate", field: /real estate|realtor|property/i, credentials: [
    { name: "Texas real estate sales agent license", need: "depends", who: "Needed to help people buy, sell or lease property for a commission. Not needed for real estate finance, development or analyst jobs.", why: "Some students get it in college to earn money and learn the market.", learn: "Property law, contracts, finance and agency rules (180 hours of courses).", when: "From age 18", source: TREC },
  ], steps: [
    { year: 1, what: "You can start at 18: Texas sales agents take 180 hours of courses, then the state exam", source: TREC },
    { year: 5, what: "Work under a sponsoring broker; it pairs well with a business degree", source: TREC },
  ] },
  { key: "law", label: "Pre-law", field: /pre-?law|\blaw\b|legal|paralegal/i, credentials: [
    { name: "LSAT (or the GRE at some schools)", need: "required", who: "Law schools require an admission test; most use the LSAT and some also accept the GRE, so check each school.", why: "Law schools use it to compare applicants, and scholarships often depend on it.", learn: "Logical reasoning and reading closely.", when: "Usually spring or summer of junior year", source: LSAT },
    { name: "MPRE", need: "required", who: "Texas requires a passing MPRE score (85) to be licensed.", why: "It tests the rules of professional conduct for lawyers.", learn: "Legal ethics.", when: "Usually during law school", source: MPRE },
    { name: "Bar exam", need: "required", who: "Every practicing lawyer.", why: "It's the license to practice law in a state.", learn: "The law you studied in law school, tested by state.", when: "After law school", source: BAR },
  ], steps: [
    { year: 3, what: "Take the LSAT, usually the spring or summer of junior year, about 2 years before you'd start law school", source: LSAT },
    { year: 4, what: "Apply to law school in the fall of senior year", source: LSAT },
    { year: 5, what: "The bar exam comes after law school (Texas moves to the NextGen bar in July 2028)", source: BAR, elsewhere: "The bar exam comes after law school; each state runs its own, so check the state where you'll practice" },
  ] },
  bizRoad("sports-business"), bizRoad("hospitality"), bizRoad("sales"),
  { key: "marketing", label: "Marketing", field: /marketing|advertising|public relations|strategic comm/i, credentials: [
    { name: "No license needed", need: "optional", who: "Marketing jobs don't require a license or certification.", why: "A portfolio (campaigns, social accounts you grew, writing samples) usually counts more.", learn: "", when: "", source: "" },
    { name: "Google Analytics or Google Ads certification", need: "optional", who: "Nice to have for digital marketing and analytics roles; rarely required.", why: "Free, and shows you can read website and ad data, which a lot of entry-level marketing work uses.", learn: "How to measure traffic, campaigns and conversions in Google's tools.", when: "Anytime; free online", source: GA },
  ], steps: [
    { year: 1, what: "Start a portfolio: run social for a club, write, design or grow something you can show", source: "" },
    { year: 3, what: "Apply for marketing internships (many post in spring for the summer)", source: SEASON_SOURCE },
    { year: 4, what: "A free Google Analytics or Ads certification if you're going into digital marketing", source: GA, optional: true },
  ] },
  { key: "hr", label: "Human resources", field: /human resources|\bhr\b|people operations|talent acquisition/i, credentials: [
    { name: "No license needed", need: "optional", who: "HR jobs don't require a license.", why: "", learn: "", when: "", source: "" },
    { name: "aPHR or SHRM-CP", need: "optional", who: "Not needed for entry-level HR jobs; some employers like to see one, and more ask for it as you move up.", why: "Shows you know HR basics and employment law before you have much experience. Students can take the SHRM-CP while pursuing an HR career; the aPHR needs no experience.", learn: "Hiring, pay and benefits, employee relations and employment law.", when: "Senior year or after graduating", source: SHRM },
  ], steps: [
    { year: 2, what: "Join your school's SHRM student chapter or a business org to meet HR people", source: "" },
    { year: 3, what: "Apply for HR or recruiting internships", source: SEASON_SOURCE },
    { year: 4, what: "The aPHR or SHRM-CP, if you want a credential early", source: HRCERTS, optional: true },
  ] },
  { key: "supply-chain", label: "Supply chain", field: /supply chain|value chain|logistics|procurement|purchasing/i, credentials: [
    { name: "No license needed", need: "optional", who: "Supply chain jobs don't require a license.", why: "", learn: "", when: "", source: "" },
    { name: "CAPM (project management)", need: "optional", who: "Optional for anyone heading into operations or project work.", why: "Students can take it: it needs 23 hours of project management education and no work experience.", learn: "How projects are planned, scheduled and run.", when: "Anytime after the 23 hours", source: CAPM },
  ], steps: [
    { year: 2, what: "Learn Excel well; most supply chain internships use it every day", source: "" },
    { year: 3, what: "Apply for supply chain, operations or purchasing internships", source: SEASON_SOURCE },
  ] },
  bizRoad("entrepreneurship"), bizRoad("international-business"),
  { key: "management", label: "Management and consulting", field: /consult|business administration|general business|^\s*(business |general )?management\s*$/i, credentials: [
    { name: "No license needed", need: "optional", who: "Consulting, management and general business jobs don't require a license.", why: "Internships, case practice and leadership in clubs count more than certifications.", learn: "", when: "", source: "" },
    { name: "CAPM (project management)", need: "optional", who: "Optional; rarely asked for from new graduates.", why: "A way to show you understand how projects run, without work experience.", learn: "How projects are planned, scheduled and run.", when: "Anytime after 23 hours of project management education", source: CAPM },
  ], steps: [
    { year: 2, what: "Lead something: a club project, a team or an event you can talk about in interviews", source: "" },
    { year: 3, what: "Apply for junior-summer internships; consulting firms recruit early, often the summer before", source: SEASON_SOURCE },
  ] },
  bizRoad("bis"),
  { key: "tech", label: "Tech and IT", field: /software|computer|data|information|cyber|\btech\b|technology|^\s*it\s*$/i, not: /technician|pharma|medical|medicine|health|lab |engineering tech|veterin|biotech|surgical|respiratory|cytotech|histotech|dental lab|ophthalmic|pulmonary|cardiovascular/i, credentials: [
    { name: "Certifications (CompTIA Security+, AWS, Azure…)", need: "optional", who: "Not needed for most software or data jobs, where projects and skills matter more. Some cybersecurity and government jobs ask for Security+.", why: "A cert can help when you have no experience yet in IT or security, and it shows you studied a topic in depth.", learn: "One area in detail: security basics, or how a cloud platform works.", when: "Anytime; no prerequisites for entry-level ones", source: SECPLUS },
  ], steps: [
    { year: 1, what: "Build projects and put them on GitHub; a portfolio matters more than a license", source: "" },
    { year: 2, what: "Try a hackathon", source: "" },
    { year: 4, what: "A certification like CompTIA Security+ or a cloud cert, mostly useful for IT and security jobs", source: SECPLUS, optional: true },
  ] },
  { key: "trades", label: "Electrician", field: /electrician|electrical (apprentic|technolog|trade|construction|lineworker)|\blinem[ae]n\b|linework/i, credentials: [
    { name: "Texas apprentice registration, then journeyman license", need: "required", who: "Anyone doing electrical work in Texas.", why: "It's the state license; pay rises as you move from apprentice to journeyman to master.", learn: "The electrical code, safety and wiring, on the job and in class.", when: "Register before you start; journeyman after about 8,000 hours", source: ELEC },
  ], steps: [
    { year: 1, what: "Register as an apprentice with TDLR before you start (from age 16)", source: ELEC },
    { year: 5, what: "Journeyman license after about 8,000 supervised hours; master electrician later", source: ELEC, tx: true },
  ] },
];

/** The road for a student's field. Null when Remy has no road that really fits: a wrong road (the MCAT for
 *  pre-dental, electrician licensing for a welder, the SIE for economics) is worse than none. Trade and
 *  apprenticeship paths only get the electrician road when the field is electrical. */
/** What internship postings ask for, for the roads written before skill lists existed (Dec 7: My Path's "Learn on the
 *  way" read "0 of 0" for 17 of 57 roads, tech and nursing among them). Names are kept short so they match resume
 *  wording; each list leans on the O*NET occupation's hot technologies and top skills. */
const ROAD_SKILLS: Record<string, [string, string[]]> = {
  accounting: ["13-2011.00", ["Excel", "Accounting principles (GAAP)", "QuickBooks", "Attention to detail", "Data tools (like Power BI or Alteryx)"]],
  actuarial: ["15-2011.00", ["Probability and statistics", "Excel", "SQL", "Python or R", "Explaining numbers to non-math people"]],
  finance: ["13-2051.00", ["Excel", "Financial statement analysis", "PowerPoint", "Financial modeling", "Data tools (like Power BI, Tableau or SQL)"]],
  engineering: ["17-2199.00", ["CAD (like SolidWorks or AutoCAD)", "MATLAB", "Python", "Excel", "Technical writing"]],
  architecture: ["17-1011.00", ["Revit", "AutoCAD", "SketchUp or Rhino", "Adobe Creative Cloud", "Hand sketching and model making"]],
  nursing: ["29-1141.00", ["Patient assessment", "Electronic health records (like Epic)", "Medication safety", "Talking with patients and families", "Teamwork under pressure"]],
  nutrition: ["29-1031.00", ["Nutrition assessment", "Counseling", "Meal planning", "Electronic health records", "Presenting"]],
  teaching: ["25-2031.00", ["Lesson planning", "Classroom management", "Google Classroom or Canvas", "Explaining ideas clearly", "Supporting students who learn differently"]],
  "social-work": ["21-1021.00", ["Active listening", "Case notes", "Community resources", "Crisis response", "Working with families"]],
  "real-estate": ["41-9022.00", ["Talking with clients", "Excel", "Market research", "CRM software", "Negotiation"]],
  law: ["23-1011.00", ["Legal research (like Westlaw or Lexis)", "Writing", "Public speaking", "Microsoft Word", "Excel"]],
  marketing: ["13-1161.00", ["Social media", "Google Analytics", "Canva", "Copywriting", "Excel", "HubSpot"]],
  hr: ["13-1071.00", ["Recruiting", "Workday", "Excel", "Employment law basics", "Interviewing"]],
  "supply-chain": ["13-1081.00", ["Excel", "SAP", "Data analysis", "Forecasting", "Negotiation"]],
  management: ["13-1111.00", ["Excel", "PowerPoint", "Data analysis", "Presenting", "Project management"]],
  tech: ["15-1252.00", ["Python", "Java", "SQL", "Git", "Data structures and algorithms", "AWS"]],
  trades: ["47-2111.00", ["Reading blueprints", "National Electrical Code", "OSHA 10", "Math for measurements", "Hand and power tools"]],
};
for (const r of ROADS) if (!r.skills?.length && ROAD_SKILLS[r.key]) { const [soc, skills] = ROAD_SKILLS[r.key]; r.skills = skills; r.skillsSource = `https://www.onetonline.org/link/summary/${soc}`; }

export function roadFor(field: string, path = ""): Road | null {
  const trade = path === "trade" || path === "apprenticeship";
  if (trade) return /electric/i.test(field) ? ROADS.find((r) => r.key === "trades")! : null;
  // A road whose "not" matches is skipped, and later roads still get a chance (MIS → tech).
  return ROADS.find((r) => r.field.test(field) && !r.not?.test(field)) || null;
}

/** The road as a student in `state` should read it (Dilan, Dec 10: build for everyone; Dec 19: a nursing student
 *  anywhere was told to pass the Texas jurisprudence exam). State-run licenses here were researched for Texas. In Texas
 *  the road is unchanged. Elsewhere a step uses its nationwide wording when it has one; any other Texas rule stays,
 *  clearly marked as Texas's, so nothing about another state is invented.
 *  shortcut: Texas rules marked, not replaced, upgrade when each state's licensing rules are researched with sources. */
const TEXAS_WORDS = /\bTexas\b|\bTMDSAS\b|\bTExES\b|\bTABC\b|\bTDLR\b|\bTEA\b|\bTX JAM\b/;
const TCU_SCHOOL = /\bTCU\b|Texas Christian/i, TCU_ASIDE = /\s*\(TCU[^)]*\)|[.;:]\s*TCU\b.*$/;
export function roadIn(road: Road, state = "", school = ""): Road {
  // TCU's own programs are for TCU students; anyone else gets the step without them.
  const steps = TCU_SCHOOL.test(school) ? road.steps
    : road.steps.filter((x) => !/^At TCU\b/.test(x.what)).map((x) => /\bTCU\b/.test(x.what) ? { ...x, what: x.what.replace(TCU_ASIDE, "") } : x);
  const tcu = TCU_SCHOOL.test(school), creds = tcu ? road.credentials : road.credentials.map((c) => /\bTCU\b/.test(c.when) ? { ...c, when: c.when.replace(TCU_ASIDE, "") } : c);
  if (state === "Texas") return tcu ? road : { ...road, steps, credentials: creds };
  const theirs = state ? `${state}'s` : "your state's", it = state || "your state";
  const named = (t: string) => state ? t.replace(/\byour state's/g, theirs).replace(/\byour state\b/g, state) : t;
  const boards = BOARDS[road.key] || BOARDS[road.parent || ""];
  return { ...road,
    steps: steps.map((x) => {
      const us = x.elsewhere ? [x.elsewhere, x.elsewhereSource ?? x.source] : NATIONWIDE.find(([from]) => x.what.startsWith(from))?.slice(1);
      return us ? { ...x, what: named(us[0]), source: us[1] }
        : x.tx || TEXAS_WORDS.test(x.what) ? { ...x, what: `${x.what} (Texas's rule; ${theirs} may differ)` } : x;
    }),
    credentials: creds.map((c) => c.tx || TEXAS_WORDS.test([c.name, c.who, c.why, c.when].join(" "))
      ? { ...c, who: `${c.who} That's how it works in Texas. Check what ${it} asks for.`, source: boards || c.source } : c) };
}
/** A student's road: by major, else by the roles and interests they named, read for the state they're in. */
export function roadForStudent(p: { major: string; path?: string; targetRoles: string; interests: string; location?: string; school?: string }): Road | null {
  const road = roadFor(p.major, p.path) || roadFor([p.targetRoles, p.interests].join(" "), p.path);
  return road && roadIn(road, stateOf(p.location, p.school), p.school);
}

/** Is this student in Texas? (the footers say whose rules the licenses are) */
export const texan = (p: { location?: string; school?: string }) => stateOf(p.location, p.school) === "Texas";
/** Any road by key (the field picker), read for the student's state like their own road. */
export function roadByKey(key: string, p: { location?: string; school?: string }): Road | undefined {
  const road = ROADS.find((r) => r.key === key);
  return road && roadIn(road, stateOf(p.location, p.school), p.school);
}

/** Not in school now (working, a trade, the military, left college, just graduated): My Path plans for them as after
 *  college, not as a first-year (Dec 12: someone who left college saw "Planning for First-year"). */
export const NOT_IN_SCHOOL = ["working", "trade", "apprenticeship", "military", "some-college", "graduated"];
/** Year names as this student should read them. A two-year college has no junior or senior year (Dec 19): the
 *  roads are written for four years, so their years 3 and 4 come after transferring. */
const TWO_YEAR = ["", "First-year", "Sophomore", "Year 3 (after you transfer)", "Year 4 (after you transfer)", "After college"] as const;
export const yearsFor = (path = ""): readonly string[] => path === "community-college" ? TWO_YEAR : YEARS;
/** The year My Path plans for, 1–5 (5 = after college), from the class year or, without one, the path. */
export const planYear = (p: { classYear: string; path?: string }) =>
  !yearNumber(p.classYear) && NOT_IN_SCHOOL.includes(p.path || "") ? 5 : Math.min(5, Math.max(1, yearNumber(p.classYear) || 1));

/** "First-year" … "Senior" as 1–4; graduate students and graduates count as after college. */
export const yearNumber = (classYear: string) => {
  const i = YEARS.findIndex((y) => y && classYear.toLowerCase().startsWith(y.toLowerCase().slice(0, 5)));
  return i > 0 ? i : /fresh/i.test(classYear) ? 1 : /grad|alum/i.test(classYear) ? 5 : 0;
};
