// Cornell Career Services' recruiting timeline by career pathway (opened 2026-10-31): cited by the roads' year steps.
export const SEASON_SOURCE = "https://career.cornell.edu/resources/recruiting-timeline-by-career-pathways/";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const inWindow = (m: number, s: { from: number; to: number }) => (s.from <= s.to ? m >= s.from && m <= s.to : m >= s.from || m <= s.to);

// Owners (Simpler Remy, Dec 3): newer windows from the recruiting-windows study (33 industries, 202 sources, read
// Dec 3, 2026; /mnt/project-files/simplify-dec3/recruiting-windows/). Months are when summer internships usually open
// and close; `years` says what that means for each class year (1 first-year … 3 junior). Typical, not deadlines.
// `later`: class years whose note means "not yet" (Dec 11: a nursing first-year was told to save 3 internships and apply
// to 1 right under "Externships need clinical coursework, so they come later").
type Window = { field: RegExp; label: string; from: number; to: number; ahead: string; years: Partial<Record<1 | 2 | 3, string>>; later?: number[]; source: string };
const WINDOWS: Window[] = [
  { field: /account|audit|\btax\b|\bcpa\b/i, label: "Accounting", from: 8, to: 11, ahead: "about 18 months ahead", later: [1], source: "https://app.the-trackr.com/us-finance", years: {
    1: "Few Big 4 programs take first-years now. Go to firm events and get ready for sophomore fall.",
    2: "This is your year: Big 4 firms recruit sophomores from late August to November for the summer after junior year.",
    3: "Big 4 junior-summer spots mostly filled a year ago. Mid-size and regional firms recruit later and hire for tax season." } },
  { field: /actuar|insur/i, label: "Insurance and actuarial", from: 8, to: 12, ahead: "about 9 months ahead", source: "https://www.extern.com/post/insurance-internships-summer-2027-guide", years: {
    2: "Most programs prefer juniors with an exam passed, so a first actuarial exam now helps.",
    3: "This is your year: carriers post August to December." } },
  { field: /consult/i, label: "Consulting", from: 3, to: 9, ahead: "about 15 months ahead at the top firms", later: [1], source: "https://managementconsulted.com/consulting-application-deadlines/", years: {
    1: "Firms run exploration events for first-years; internships come later.",
    2: "Top firms take applications in the spring and summer of sophomore year for junior summer. Their sophomore programs close in the fall.",
    3: "Top-firm junior-summer seats were decided a year earlier. Boutique firms recruit September to December." } },
  { field: /invest|bank|financ|econom|wealth|private equity|hedge|trading/i, label: "Banking and finance", from: 9, to: 2, ahead: "18 to 21 months ahead", later: [1], source: "https://app.the-trackr.com/us-finance", years: {
    1: "Bank analyst programs don't take first-years. Look for insight programs, some of which open around February.",
    2: "This is your year: banks hire sophomores from September to February for the internship in the summer after junior year. Corporate finance programs come later, mostly for juniors.",
    3: "Junior-summer bank seats mostly filled a year ago. Look at middle-market banks, off-cycle roles and corporate finance programs (August to January)." } },
  { field: /nurs/i, label: "Nursing", from: 11, to: 1, ahead: "about 7 months ahead", later: [1, 2], source: "https://www.uofmhealth.org/bsn-student-nurse-extern-program", years: {
    1: "Externships need clinical coursework, so they come later.",
    2: "Most externships take students entering their final year; a few take students after their first clinical year.",
    3: "This is your year: hospitals open externships November to January." } },
  { field: /software|computer|cyber|program|developer/i, label: "Tech", from: 7, to: 2, ahead: "9 to 12 months ahead", source: "https://placed.dev/recruiting-calendar", years: {
    1: "Some big tech programs (like Microsoft Explore) take first- and second-years and open in the fall. Startups hire later, often in spring.",
    2: "Sophomore programs plus regular intern roles that take any year. Big tech opens July to October; startups post January to May.",
    3: "This is your year: apply August to November, since many big tech seats fill by December." } },
  { field: /data|analytic|statist|information system|\bbis\b|\bmis\b/i, label: "Data and analytics", from: 7, to: 2, ahead: "about 9 months ahead", source: "https://www.extern.com/post/data-analytics-internships-summer-2027-guide", years: {
    2: "Some sophomores get in through sophomore tech programs.",
    3: "This is your year: roles follow tech and finance, July to February." } },
  { field: /civil|construct|architect/i, label: "Civil and construction", from: 8, to: 3, ahead: "6 to 10 months ahead", source: "https://www.extern.com/post/jacobs-solutions-internship-guide", years: {
    2: "Some firms take sophomores; others want junior year or later.",
    3: "This is your year: firms post August to January, agencies January to March." } },
  { field: /engineer|manufactur/i, label: "Engineering", from: 8, to: 2, ahead: "6 to 10 months ahead", source: "https://www.extern.com/post/engineering-internships-summer-2027-guide", years: {
    1: "Few spots for first-years, mostly through career fairs and small firms.",
    2: "Common for sophomores. Fall career fairs (September and October) drive most of it.",
    3: "This is your year: big employers post August to October and fill by February." } },
  { field: /energy|petrol|oil|geolog/i, label: "Energy", from: 8, to: 12, ahead: "about 9 months ahead", source: "https://www.extern.com/post/engineering-internships-summer-2027-guide", years: {
    2: "Some energy companies run internships for students with two summers left.",
    3: "This is your year: campus recruiting runs September to October." } },
  { field: /supply|logistic|operations|retail|merchandis/i, label: "Supply chain and retail", from: 8, to: 3, ahead: "about 9 months ahead", source: "https://www.extern.com/post/retail-cpg-internships-summer-2027-guide", years: {
    2: "A few sophomore programs exist (some run in the summer before).",
    3: "This is your year: big retailers and manufacturers post in August and September." } },
  { field: /pharm|biotech|biolog|chemist|biochem/i, label: "Pharma and biotech", from: 8, to: 2, ahead: "about 9 months ahead", source: "https://www.pfizer.com/en/about/careers/pfizer-futures", years: {
    2: "Some programs take undergraduates of any year.",
    3: "This is your year: most open August to November." } },
  { field: /health|medic|kinesi|public health/i, label: "Healthcare", from: 10, to: 2, ahead: "about 8 months ahead", source: "https://www.upmc.com/careers/admin-residency/apply", years: {
    2: "Some health systems take sophomores.",
    3: "This is your year: health systems post October to January." } },
  { field: /market|advertis|public relations|\bpr\b|communicat|media|journal|film/i, label: "Marketing and media", from: 12, to: 3, ahead: "about 6 months ahead", source: "https://builtin.com/job/2027-ogilvy-group-general-summer-internship/12405735", years: {
    1: "Few agency programs take first-years; media companies often take any year.",
    2: "Agencies and media companies open December to March. In-house brand marketing opens earlier, in August and September.",
    3: "Many agency programs want rising seniors, so this is a strong year to apply." } },
  { field: /sport/i, label: "Sports business", from: 10, to: 3, ahead: "about 8 months ahead", source: "https://careers.nba.com/nba-internship-2027", years: {
    2: "League offices mostly want rising seniors. Teams run their own, later timelines.",
    3: "This is your year: league offices open in October." } },
  { field: /government|policy|politic|public admin|international|criminal|law/i, label: "Government and policy", from: 8, to: 3, ahead: "9 to 15 months ahead for programs with security clearances", source: "https://www.house.gov/educators-and-students/college-internships", years: {
    1: "Many agencies and congressional offices take any year.",
    2: "Programs that need a security clearance close about a year ahead. Capitol Hill posts around February.",
    3: "Federal honors programs aim at juniors and close early, so apply as soon as they open." } },
  { field: /nonprofit|non-profit|social work|education|teach/i, label: "Nonprofit and education", from: 9, to: 4, ahead: "3 to 9 months ahead", source: "https://www.extern.com/post/nonprofit-social-impact-internships-summer-2027-guide", years: {
    2: "Any year can apply. Large organizations post September to January; smaller ones 4 to 6 weeks before the start." } },
];

/** Owners: the field's recruiting window plus what it means for this class year (1 first-year … 4 senior). */
export function recruitingFor(field: string, year: number, today: Date = new Date()) {
  const s = WINDOWS.find((x) => x.field.test(field));
  if (!s) return null;
  const m = today.getMonth() + 1;
  const open = inWindow(m, s);
  const forYear = year >= 1 && year <= 3 ? s.years[year as 1 | 2 | 3] || null : null;
  return { label: s.label, from: s.from, to: s.to, open, monthsUntil: open ? 0 : (s.from - m + 12) % 12, window: `${MONTHS.at(s.from - 1)} to ${MONTHS.at(s.to - 1)}`, opens: MONTHS.at(s.from - 1)!, ahead: s.ahead, forYear, later: !!s.later?.includes(year), source: s.source };
}

/** The field's internship season for everyone (students and owners read the same windows, Dec 4: students had been
 *  told finance "opens in January" while owners heard "recruiting now"). `year` (1 first-year … 4 senior) adds what it
 *  means for them when it's known; the note falls back to how far ahead programs open. */
export function seasonFor(field: string, today: Date = new Date(), year = 0) {
  const r = recruitingFor(field, year, today);
  return r && { ...r, note: r.forYear || `Most open ${r.ahead} of the summer they're for.` };
}
