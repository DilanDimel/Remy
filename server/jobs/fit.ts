import { authKind } from "@shared/workAuth";
import { opType } from "@shared/opportunityType";
import { englishMajor } from "../resume/langs";
import { sameEmployer } from "@shared/org";
import { postingSkills } from "@shared/requirements";
import type { Job, JobFit, Workspace } from "@shared/types";
import { hasKeyword } from "../resume/ats";
import { families, family } from "@shared/words";
import { norm } from "../resume/parse";
import { graduationOf, primaryEducation } from "../resume/resume";
import { locationInMetros, metrosNamed } from "./metros";

// Deterministic fit: eligibility (graduation window, class year), where the
// student wants to work, what kinds of opportunities they asked for, and which
// posting requirements their materials already show. No AI needed.

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12, spr: 5, sum: 8, fal: 12, win: 12 };
const YEARS = ["First-year", "Sophomore", "Junior", "Senior"] as const;
type Year = (typeof YEARS)[number];

/** The words in the posting that matched, so the student sees why ("Current undergraduate enrollment"). */
function quoteOf(text: string, re: RegExp): string {
  const m = text.match(re);
  if (!m || m.index === undefined) return "";
  const start = text.lastIndexOf(".", m.index) + 1, end = text.indexOf(".", m.index + m[0].length);
  return text.slice(start, end < 0 ? undefined : end).trim().slice(0, 140);
}

export function gradDate(ws: Workspace): { y: number; m: number } | null {
  const src = ws.profile.graduation || graduationOf(primaryEducation(ws.resume?.doc)?.dates || "");
  // The last month and year: a range ("Aug 2025 – May 2029") ends at graduation.
  const m = [...src.matchAll(/([A-Za-z]{3})[a-z]*\.?\s+(\d{4})/g)].pop();
  if (m) return { y: +m[2], m: MONTHS[m[1].toLowerCase()] || 5 };
  const n = [...src.matchAll(/\b(\d{1,2})\/(20\d\d)\b/g)].pop(); // "12/2026"
  if (n && +n[1] >= 1 && +n[1] <= 12) return { y: +n[2], m: +n[1] };
  const y = src.match(/20\d\d/g)?.pop();
  return y ? { y: +y, m: 5 } : null;
}

/** When the student started college: four years before graduation, else from the class year. Used to tell college from high-school entries. */
export function collegeStartOf(ws: Workspace, today = new Date()): { y: number; m: number } | undefined {
  const g = gradDate(ws);
  if (g) return { y: g.y - 4, m: 8 };
  const k = ["First-year", "Sophomore", "Junior", "Senior"].indexOf(classYearOf(ws, today));
  if (k < 0) return undefined;
  const fallStart = today.getMonth() >= 7 ? today.getFullYear() : today.getFullYear() - 1;
  return { y: fallStart - k, m: 8 };
}

// Class standing stated as such ("Class: Junior", "Sophomore standing", "(Senior)"), not a
// title that happens to contain the word ("Senior Analyst", "Junior Achievement").
const STANDING = /\b(?:class(?:ification)?|standing|year in school)\s*[:–-]\s*(freshman|first[- ]year|sophomore|junior|senior)\b|\b(freshman|first[- ]year|sophomore|junior|senior)\s+(?:student|standing)\b|\((freshman|first[- ]year|sophomore|junior|senior)\)/i;

/** Class standing from what the student said, else from the resume text, else
 * from the expected graduation date (a May 2030 graduate is a first-year in fall 2026). */
export function classYearOf(ws: Workspace, today = new Date()): Year | "Graduate student" | "" {
  const said = ws.profile.classYear.toLowerCase();
  if (/grad/.test(said)) return "Graduate student";
  if (/fresh|first/.test(said)) return "First-year";
  if (/soph/.test(said)) return "Sophomore";
  if (/junior/.test(said)) return "Junior";
  if (/senior/.test(said)) return "Senior";
  // Freshman-to-senior only fits a four-year degree (setup tests, Nov 26): a 2-year student graduating next May isn't a
  // "Senior", and a high-schooler's "Senior High School" or a veteran's dates say nothing about college standing.
  const path = ws.profile.path || "";
  if (path && path !== "four-year" && path !== "community-college") return "";
  const text = ws.resume?.rawText || "";
  const s = path === "community-college" ? null : text.match(STANDING);
  const named = (s?.[1] || s?.[2] || s?.[3])?.toLowerCase();
  if (named) return named.startsWith("f") ? "First-year" : (named[0].toUpperCase() + named.slice(1)) as Year;
  const g = gradDate(ws);
  if (!g) return "";
  // Academic year ends in May: months until graduation → years remaining.
  const yearsLeft = Math.ceil(((g.y * 12 + g.m) - (today.getFullYear() * 12 + today.getMonth() + 1)) / 12);
  if (path === "community-college") return yearsLeft >= 2 ? "First-year" : yearsLeft >= 0 ? "Sophomore" : "";
  return yearsLeft >= 4 ? "First-year" : yearsLeft === 3 ? "Sophomore" : yearsLeft === 2 ? "Junior" : yearsLeft >= 0 ? "Senior" : "";
}

/** Class years a posting is restricted to, if it says so. "Rising sophomores"
 * are current first-years. Credit-based standing is left to the student to judge. */
function requiredYears(text: string): { years: Set<Year>; definite: boolean; byCredits: boolean } | null {
  // "Junior Consultant", "Junior Digital Marketing Internship": a job level, not third-year students (Dilan's feed, Dec 4).
  const t = text.toLowerCase().replace(/\bjunior(?=[\s-]+(?!(?:or|and|students?|standing|years?|class|classification|undergrad\w*|status|level students|in college|at|year|,)\b)[a-z])/g, "jr");
  const years = new Set<Year>();
  const re = /\b(rising\s+)?(freshm[ae]n|first[- ]years?|sophomores?|juniors?|seniors?)\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const idx = m[2].startsWith("fresh") || m[2].startsWith("first") ? 0 : m[2].startsWith("soph") ? 1 : m[2].startsWith("jun") ? 2 : 3;
    const cur = m[1] ? idx - 1 : idx;
    if (cur >= 0) years.add(YEARS[cur]);
  }
  if (!years.size) return null;
  const definite = /\b(must|only|open to|restricted|currently (a|an|enrolled)|current|eligible (candidates|students|applicants)|is for|are for|designed for|exclusively)\b/.test(t);
  const byCredits = /credit hours?|by credits|credit standing|academic standing by credit/.test(t);
  return { years, definite, byCredits };
}

const DFW_CITIES = ["dallas", "fort worth", "arlington", "irving", "plano", "frisco", "richardson", "addison", "dfw", "las colinas", "grand prairie", "mckinney", "allen", "denton", "carrollton", "lewisville", "southlake", "westlake", "coppell", "garland", "mesquite", "grapevine", "flower mound", "euless", "bedford", "keller", "mansfield", "the colony", "prosper", "rockwall", "farmers branch", "north richland hills", "hurst", "haltom city", "cedar hill", "duncanville", "desoto", "lancaster", "wylie", "little elm"];
const METRO: Record<string, string[]> = {
  // "DFW area" (and "Dallas-Fort Worth") is the whole metro; it comes first so it wins over the city names inside it.
  // "Fort Worth" or "Dallas" alone means that city (Dilan, Nov 27: he picked Fort Worth only and got Dallas and Irving).
  dfw: DFW_CITIES,
  "dallas-fort worth": DFW_CITIES,
  "dallas fort worth": DFW_CITIES,
  "fort worth": ["fort worth"],
  dallas: ["dallas"],
  houston: ["houston"],
  austin: ["austin"],
  texas: ["texas", ", tx", " tx", "dallas", "fort worth", "houston", "austin", "san antonio", "irving", "plano"],
  remote: ["remote", "virtual", "online", "anywhere"],
};
// Same order as STATE.
const STATE_NAMES = "alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|district of columbia|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming".split("|");
const STATE = "AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY";
// Foreign countries and regions: always abroad. Cities that are also US town names (Dublin, Paris, Lima…) are in
// AMBIGUOUS and lose to a US state ("Dublin, OH"). Codes that are only foreign come last ("Leeds, UK").
const COUNTRIES = "deutschland|österreich|schweiz|españa|espana|italia|nederland|polska|sverige|danmark|norge|suomi|brasil|méxico|brazil|canada|india|united kingdom|england|scotland|wales|ireland|germany|france|spain|ital(?:y|ia)|poland|philippines|singapore|china|hong kong|japan|korea|taiwan|vietnam|australia|new zealand|morocco|guatemala|ukraine|russia|russian federation|belarus|turkey|türkiye|portugal|saudi arabia|saudi|emirates|uae|qatar|kuwait|bahrain|oman|netherlands|switzerland|sweden|finland|iceland|hungary|austria|greece|cyprus|malta|estonia|latvia|lithuania|slovakia|slovenia|croatia|serbia|bulgaria|costa rica|honduras|el salvador|nicaragua|dominican republic|jamaica|trinidad|argentina|colombia|chile|ecuador|venezuela|uruguay|paraguay|bolivia|israel|egypt|tunisia|algeria|nigeria|kenya|ghana|ethiopia|uganda|tanzania|rwanda|senegal|cameroon|south africa|zimbabwe|zambia|botswana|namibia|mauritius|romania|czech republic|czechia|belgium|denmark|norway|luxembourg|pakistan|bangladesh|sri lanka|nepal|indonesia|malaysia|thailand|cambodia|myanmar|kazakhstan|uzbekistan|armenia|azerbaijan|moldova|albania|bosnia|north macedonia|montenegro|kosovo|lebanon|jordan|iraq|mongolia|laos|cuba|haiti|mozambique|angola|madagascar|malawi|kyrgyzstan|tajikistan";
// Provinces and states that postings name without their country ("Remote (British Columbia, CA)", "Bangaluru, Karnataka").
const REGIONS = "emea|apac|latam|europe|asia|africa|middle east|british columbia|qu[eé]bec|saskatchewan|nova scotia|karnataka|maharashtra|tamil nadu|uttar pradesh|telangana|kerala|gujarat|haryana|west bengal|wojew[oó]dztwo|bavaria|bayern|catalonia|catalu[nñ]a|lombardy|lombardia|ncr";
const CITIES = "frankfurt|munich|hamburg|zurich|geneva|amsterdam|rotterdam|brussels|prague|budapest|bucharest|sofia|warsaw|krakow|stockholm|oslo|copenhagen|helsinki|lisbon|porto|barcelona|madrid|milan|milano|edinburgh|istanbul|moscow|kyiv|tel aviv|cairo|tunis|casablanca|lagos|nairobi|johannesburg|cape town|dubai|abu dhabi|riyadh|doha|karachi|lahore|dhaka|tokyo|osaka|seoul|shanghai|beijing|shenzhen|taipei|sydney|melbourne|brisbane|auckland|jakarta|kuala lumpur|bangkok|hanoi|ho chi minh|s[aã]o paulo|rio de janeiro|buenos aires|bogot[aá]|santiago|toronto|vancouver|montreal|ottawa|calgary|bengaluru|bangalore|hyderabad|mumbai|pune|chennai|delhi|new delhi|noida|gurgaon|gurugram|kolkata|taguig|manila|cebu|delft|eindhoven|utrecht|the hague|wroc[lł]aw|gda[nń]sk|pozna[nń]|cluj(?:-napoca)?|ia[sș]i|belgrade|zagreb|ljubljana|bratislava|vilnius|riga|tallinn|chi[sș]in[aă]u|lyon|marseille|toulouse|cologne|k[oö]ln|stuttgart|d[uü]sseldorf|leipzig|dresden|seville|bilbao|turin|torino|bologna|graz|salzburg|antwerp|ghent|reykjavik|guadalajara|monterrey|mexico city|quito|medell[ií]n|montevideo|kampala|accra|kigali|addis ababa|dar es salaam|islamabad|colombo|kathmandu|makati|pasig|quezon city|ahmedabad|jaipur|kochi|chandigarh|indore|coimbatore|nagpur|lucknow|mysuru|nantes|niort|bordeaux|lille|rennes|kaunas|mandaluyong|cham, zg";
const AMBIGUOUS = "ontario|alberta|manitoba|new brunswick|mexico|peru|lebanon|jordan|florence|london|paris|berlin|dublin|lima|athens|rome|toledo|valencia|vienna|st\\.? petersburg|manchester|cambridge|birmingham|panama city|panama";
const FOREIGN = new RegExp(`(?<![a-z])(${COUNTRIES}|${REGIONS}|${CITIES})(?![a-z])`, "i");
const AMBIGUOUS_CITY = new RegExp(`\\b(${AMBIGUOUS})\\b`, "i");
// Two-letter codes that are only foreign, after a comma and at the end of the place or before another comma.
const FOREIGN_CODE = /,\s*(UK|GB|MX|BR|SG|PH|CN|JP|AU|HK|NL|IE|FR|ES|IT|ITA|ENG|Eng|ON|BC|QC|AB)(?=\s*(,|$))/;
/** Exported for job titles: only country names, so "Africa Programs Intern" or "Intern, Lima Office" aren't dropped. */
export const COUNTRY_IN_TEXT = new RegExp(`\\b(${COUNTRIES})\\b`, "i");
const US_STATE_CODE = new RegExp(`(?:^|,\\s*|\\()(${STATE})(?=[\\s,;)]|$)`, "i");
const US_STATE_NAME = new RegExp(`\\b(${STATE_NAMES.join("|")}|united states|usa|u\\.s\\.a?\\.?)(?![a-z])`, "i");
/** True when a posting's location is outside the US ("Sao Paulo Brazil", "ES - MADRID", "Remote, Russian Federation",
 *  "Berlin, DE"). A list ("Dallas, TX; London, UK") is abroad only when every place in it is.
 *  shortcut: a word list, not geocoding; an unlisted foreign place counts as US. */
export function abroad(location: string): boolean {
  const parts = location.split(/\s*[;|]\s*|\s+\/\s+/).map((x) => x.trim()).filter(Boolean);
  return parts.length > 0 && parts.every(abroadOne);
}
/** Positive sign a place is in the US: a state, "United States"/"USA", or "Remote" with nothing foreign (the employer
 *  catalog keeps only these; abroad() alone would let a vague "Hybrid" or an unlisted foreign city through). */
export function inUS(location: string): boolean {
  // Workday sites often write "US-TX-MIDLAND-2065 MARKET STREET"
  return !abroad(location) && (US_STATE_CODE.test(location) || US_STATE_NAME.test(location) || usRemote({ location, format: "" }) || /(?:^|[;,]\s*)US-[A-Z]{2}-/.test(location));
}
function abroadOne(place: string): boolean {
  const prefix = /^([A-Z]{2})\s?-\s/.exec(place);
  const rest = prefix ? place.slice(prefix[0].length) : place;
  const loc = rest.replace(/\bnew mexico\b/gi, "NM-state");
  // A named foreign country, region or (non-US-sounding) city decides it: "Bengaluru, IN", "Toronto, ON, CA", "Berlin, Germany".
  if (FOREIGN.test(loc) || FOREIGN_CODE.test(loc)) return true;
  const usMark = US_STATE_CODE.test(loc) || US_STATE_NAME.test(loc) || /NM-state/.test(loc);
  // A city that's also a US town is foreign only without a US state ("Dublin" alone vs "Dublin, OH").
  if (AMBIGUOUS_CITY.test(loc) && !usMark) return true;
  // ...or with its own country's code, which is also a state code ("Berlin, DE" is Germany, not Delaware).
  if (/\bberlin,\s*DE\b|\bparis,\s*FR\b|\blima,\s*PE\b|\bathens,\s*GR\b|\bvienna,\s*AT\b|\brome,\s*IT\b/i.test(loc)) return true;
  // Workday style "DE - FRANKFURT": a leading code that isn't a US state is a country.
  return !!(prefix && prefix[1] !== "US" && !new RegExp(`^(${STATE})$`).test(prefix[1]));
}

/** A remote posting open to someone in the US. Each place in the list counts on its own ("Hybrid - Denver · Remote"
 *  has a remote option). A remote place that also names somewhere is US-only when that somewhere is in the US: Dilan's
 *  feed (Dec 4) showed "Rzeszów, Podkarpackie, Remote", "Lucknow, UP, Remote" and "Almaty, Remote" as in his area,
 *  because a word list can't name every foreign town. "Online" counts only on its own, so an "…Online Application
 *  Consortium, IN" school isn't remote. */
export function usRemote(job: Pick<Job, "location" | "format">): boolean {
  const l = job.location || "";
  // "Hybrid - Denver · Remote", "Florence (on-site) · Remote": the remote word is an option at an office, not US remote.
  if (abroad(l) || /\b(hybrid|on-?site|in[- ]office)\b/i.test(l)) return false;
  const parts = l.split(/\s*[·;|]\s*|\s+\/\s+/).map((x) => x.trim()).filter(Boolean);
  const unstated = !parts.length || parts.every((x) => /^not stated$/i.test(x));
  if (unstated) return /\bremote\b/i.test(job.format || "");
  return parts.some((x) => {
    if (!/\b(remote|virtual)\b/i.test(x) && !/^\s*online\s*$/i.test(x)) return false;
    if (abroad(x)) return false;
    const place = x.replace(/\b(fully|100%|remote|virtual|online|hybrid|anywhere|work from home|wfh|job|global|united states( of america)?|usa|u\.s\.a?\.?|us|u\.s|nationwide|in|or|and)\b/gi, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    // "Remote - Maryland", "Virtual, FL": remote within that state (you must live there), so it matches that place
    // only, not every student's (batch 3, Dec 5: 1 in 5 place misses).
    return !place;
  });
}

/** true / false when the student named regions; null when they didn't (or "anywhere"). */
export function regionMatch(ws: Workspace, job: Job): boolean | null {
  let wants = (ws.profile.regions || "").toLowerCase().split(/[,;/]+/).map((x) => x.trim()).filter(Boolean);
  // "Anywhere in Texas" (a setup choice) means all of Texas, not anywhere at all: it used to switch location off,
  // so every opening scored as "place unknown" (live test Nov 19: 0 of 60 openings counted as in the student's area).
  // Only an exact state name or code counts ("Anywhere in TX" too); "Anywhere in USA", "…Texas or Oklahoma" and the
  // like keep meaning no limit, as before (skeptic review).
  const stateOf = (x: string) => { const t = x.trim(); const k = STATE.split("|").findIndex((c) => c.toLowerCase() === t); return k >= 0 ? STATE_NAMES[k] : STATE_NAMES.includes(t) ? t : ""; };
  const wholeStates = wants.map((w) => stateOf(w.match(/^anywhere in (.+)$/)?.[1] || "")).filter(Boolean);
  wants = wants.filter((w) => !stateOf(w.match(/^anywhere in (.+)$/)?.[1] || ""));
  if ((!wants.length && !wholeStates.length) || wants.some((w) => /^anywhere\b|open to (any|all)|united states|^us$|usa/.test(w))) return null;
  // "Dallas-Fort Worth, Texas": the state labels the metro; it doesn't mean anywhere in Texas.
  if (wants.some((w) => Object.keys(METRO).some((k) => !STATE_NAMES.includes(k) && k !== "remote" && w.includes(k)))) wants = wants.filter((w) => !STATE_NAMES.includes(w));
  // "Austin, TX": a state right after a city labels that city; it doesn't mean the whole state.
  const isState = (w: string) => STATE_NAMES.includes(w) || new RegExp(`^(${STATE})$`, "i").test(w);
  const codeOf = (w: string) => (STATE_NAMES.includes(w) ? STATE.split("|")[STATE_NAMES.indexOf(w)] : w.toUpperCase());
  // ...and that state picks which metro the city is ("Columbus, OH", not Columbus, GA).
  const stateAfter = new Map(wants.map((w, i) => [w, isState(wants[i + 1] || "") && !isState(w) ? codeOf(wants[i + 1]) : ""]));
  wants = wants.filter((w, i) => !(i > 0 && isState(w) && !isState(wants[i - 1])));
  // A state the student chose as a whole ("Anywhere in Texas") stays, even next to a metro or after a city.
  wants = [...wants, ...wholeStates];
  // Picking both Dallas and Fort Worth means the area between them too (Irving, Arlington).
  if (wants.some((w) => w.includes("dallas")) && wants.some((w) => w.includes("fort worth"))) wants.push("dfw");
  const loc = ` ${job.location} ${job.format} `.toLowerCase();
  // Virtual and remote postings can be done from anywhere in the US, so they match every region.
  if (usRemote(job)) return true;
  // Texas metros: a posting that names only other states ("Arlington, VA", "Plano, IL") isn't in Texas.
  const states = [...` ${job.location} `.matchAll(new RegExp(`[,\\s](${STATE})(?=[\\s,;)]|$)`, "g"))].map((m) => m[1].toLowerCase());
  const elsewhere = states.length > 0 && !states.includes("tx") && !/texas/i.test(job.location);
  return wants.some((w) => {
    const key = Object.keys(METRO).find((k) => w.includes(k));
    // "Remote" means US remote, which usRemote already said yes to above; the word alone ("Utrecht · Remote",
    // "Bangaluru, Karnataka, Remote") isn't enough (batch 2 rerun, Dec 5: 1 in 3 place misses were remote abroad).
    if (key === "remote") return /\b(remote|virtual)\b/i.test(`${job.format} ${job.location}`) && !abroad(job.location);
    if (key && elsewhere) return false;
    // Any other U.S. metro: the whole area (suburbs with their state), from Census data (server/jobs/metros.ts).
    if (!key && !isState(w)) {
      const metros = metrosNamed(w, stateAfter.get(w) || undefined);
      if (metros.length) return locationInMetros(job.location, metros) || (!states.length && loc.includes(w));
    }
    // "New York" and "Washington" are a state and a city: either counts (Jersey City, NJ for a "New York" student).
    if (!key && isState(w) && locationInMetros(job.location, metrosNamed(w))) return true;
    // A state name also matches its abbreviation ("California" → "Glendale, CA").
    const a = STATE.split("|")[STATE_NAMES.indexOf(w)]?.toLowerCase() || (isState(w) ? w : undefined);
    return (key ? METRO[key] : a ? [w, `, ${a},`, `, ${a} `, `,${a} `] : [w]).some((needle) => loc.includes(needle));
  });
}

// The student's fields (target roles, major, interests) → job titles that belong to them.
// A title must match one of the student's fields; fields that map to nothing don't filter.
// Fields follow the National Career Clusters (Advance CTE, 2024), split where college students commonly go.
// Each row: [what the student says (major, roles, interests), job titles that belong to it, Workday search word].
const FIELDS: [RegExp, RegExp, string][] = [
  [/financ|bank|invest|m&a|capital|fintech|account|econ|wealth|cpa/i, /financ|bank|invest|m&a|merger|capital|equity|credit|(?:financial|finance|investment|credit|equity|research|risk|budget|pricing|valuation|treasury|fp&a|accounting|banking|business|portfolio|quantitative|quant|tax) analyst|summer analyst|analyst (?:program|intern)|account|bookkeep|audit|(?<!non-)tax|assurance|advisory|treasury|fp&a|valuation|trading|\btraders?\b|risk|wealth|asset|\bfund\b|corporate development|strategy|business (?:analyst|analysis|banking|valuation|finance)|\bteller\b|payroll|billing|cost (?:containment|specialist|account)|mortgage|annuit|insurance|underwrit|(?:loan|mortgage|real estate) closing|lending|loan|collections|benefits advisor|economists?\b|economics|economic (?:analyst|research|consult)/i, "finance"],
  [/quant|math|statistic|actuar|physics/i, /quant|research|trading|analyst|data|actuar|statistic|model/i, "quantitative"],
  // "marketing", not bare "market": "middle-market" and "capital markets" are finance words.
  [/marketing|market research|brand|advertis|social media|public relations|\bpr\b|strategic communication|\bseo\b|lead generation|digital media/i, /marketing|market research|brand|e-?commerce|growth|content|social|communication|advertis|creative|public relations|\bpr\b|digital|campaign|audience/i, "marketing"],
  [/sales|business development/i, /sales|business development|account (executive|manager)|partnerships|customer success|retail|store (?:associate|manager|supervisor|lead|coordinator)|key ?holder|floor (?:lead|supervisor)|beauty advisor|fragrance|stylist|dealer|fabric|esthetician|aesthetician|cosmetolog|bookstore|c-store|cannabis/i, "sales"],
  [/customer service|customer support|call center|\bbpo\b|^\s*support\s*$|client services/i, /customer|support|service|call center|client|representative|help desk|success/i, "customer service"],
  [/^\s*(?:business\s*(?:&|and)?\s*)?management\s*$|business\s*(?:&|and)?\s*management|management information|entrepreneur|business admin|\bbba\b|general business|startup|product manag/i, /business|operations|(?<!(?:construction|property|emergency|case|waste|facilit(?:y|ies)|wildlife|land|forest|water|health|hotel|restaurant|nursing) )\bmanagement (?:intern|trainee|associate|analyst|program|consult)|associate|analyst|strateg|(?:project|program) (?:manag|coordinat)|leadership (?:development )?program|rotational|marketing|financ|human resources|supply chain|sales|accounting|consult|brand (?:manag|market|strateg|ambassador)|product (?:manag|owner|market|analyst|operations)|founder|entrepreneur|venture|administrative|office (?:assistant|coordinator|manager|supervisor)|receptionist|purchasing|\bbuy(?:er|ing)\b|leadership trainee|management trainee|executive assistant|admissions|reservations|records|area manager|team leader|licensing|member coordinator|office of the president|transformation|leadership|staffing coordinator|registration/i, "business"],
  [/consult/i, /consult|strategy|analyst|advisory/i, "consulting"],
  [/human resources|\bhr\b|people|talent|recruit/i, /human resources|\bhr\b|people (?:operations|ops|partner|analytics|team|experience)|talent (?:acquisition|management|development|sourc\w*|operations|partner|coordinator|programs?)|recruit|university relations|campus recruit\w*|employee experience|total rewards|benefits (?:specialist|assistant|administrator)|\bculture\b(?! (?:tech|lab))|belonging|employment specialist/i, "human resources"],
  [/data|analytic|statistic/i, /data|analytic|insight|intelligence|research|quant|machine learning|software|developer/i, "data"],
  // Business information systems sits between business and tech: analyst, IT and fintech roles, not engineering.
  [/information systems|\bbis\b|\bmis\b|business analytics|fintech/i, /business analyst|systems analyst|information systems|\bit\b|information technology|technology (?:analyst|consult|risk|audit|intern|operations|services)|data analy\w*|database|analytics|business intelligence|fintech|product (?:manag|owner|analyst)|\berp\b|\bsap\b|cyber|security analyst|digital transformation|software (?:implementation|support|consult)|solutions analyst|\bcrm\b|salesforce|help desk|onestream|erp|sap\b|netsuite/i, "information systems"],
  // "Engineer" only with software context, so petroleum, safety or field engineering isn't read as software.
  [/software|computer science|computer engineering|\bcs\b|developer|\btech\b|programming|information technology|cyber|\bjava\b|python|javascript|\.net|\bphp\b|node\.?js|golang|\bruby\b|flutter|\bc\+\+|scala|\brust\b|android|\bios\b|devops|\bqa\b|quality assurance|software testing|automation testing|^\s*testing\s*$|sysadmin|systems administrat|network (administrat|security|engineer)|blockchain|hadoop|\betl\b|\bsql\b|database|unity|game (design|develop)|security analyst|information security/i, /software|developer|programmer|(data|ml|machine learning|cloud|platform|back[- ]?end|front[- ]?end|full[- ]?stack|devops|security|network|systems|site reliability|qa|test|web|mobile|ai) engineer|machine learning|data(?! cent(?:er|re))|cyber|(?:cyber|information|network|cloud|application|it) security|security (?:engineer|analyst|operations|intern)|network|systems (analyst|administrator)|\bit\b|technology|cloud|technical (?:support|analyst|specialist|program)|\bqa\b|quality assurance|tester|(?:software|qa|automation|penetration|pen) testing|testing (?:engineer|analyst)|devops|database|game|\bunity\b|android|ios|\bai\b|a\.i\.|python|programming|(?<!medical )\bcoding\b|\bcode\b(?! (?:enforcement|compliance|of conduct))|artificial intelligence|robotics|automation|identity and access|implementation specialist|\baws\b|cloud/i, "software"],
  [/mechanical|civil|electrical|industrial|aerospace|chemical|biomedical|manufacturing|petroleum|structural|\bengineering\b/i, /^(?!.*(?:software|back[- ]?end|front[- ]?end|full[- ]?stack|security|\bdata\b|devops|machine learning|\bai\b|\bml\b|forward deployed|platform|cloud|\bweb\b|mobile|desktop|site reliability|\bsre\b|network|motion planning|sales|solutions)).*(engineer|engineering|manufacturing|design engineer|(?:mechanical|civil|electrical|structural|site|hardware|circuit|pcb|physical) design|process|quality|field (?:engineer|service)|project engineer|mechanical|\bcad\b|prototyp)|structural|civil|controls|low-voltage|commissioning|materials|r&d|electronics|continuous improvement|geospatial|\bgis\b|\bplant\b|propulsion|vehicle|autonomous|public works|\bsafety\b|electrical|autocad|draft(?:er|sman|ing)|bim\b|\bvdc\b/i, "engineering"],
  [/architect|construction|interior design|urban planning|landscape/i, /architect|construction|project|design|planning|estimat|field|site|superintendent|roofing|survey|estimat|inspector/i, "construction"],
  [/supply chain|operations|logistics|transportation|project manag|program manag|\bpmo\b|scrum/i, /operations|supply|logistics|procurement|(?:supply|demand|production|inventory|material|capacity|operations) planning|planner|transportation (?:coordinator|planner|analyst|operations|intern)|warehouse|distribution|project (?:coordinator|management|manager|assistant|analyst)|program (?:coordinator|management|manager|assistant|analyst)|scrum|inventory|receiving|equipment|assembly|facilities (?:assistant|coordinator|management|operations|intern)/i, "operations"],
  [/weld|hvac|electrician|electrical technology|plumb|diesel|automotive|automobile|\bmechanics?\b|carpent|machinist|machining|\bcdl\b|lineman|linework|construction trades|millwright|\btrades?\b/i, /weld|hvac|electrician|technician|mechanic|apprentice|plumb|maintenance|installer|machinist|fabricat|diesel|automotive|service tech|helper|operator|lineman|carpent|millwright|driver|rigger|driller|molder|painter|conductor|\bcdl\b|assembler|forklift|laborer|groundskeep|landscap|body shop|diver|repair|flagger|yardmaster|railroad|partsrunner|parts runner|foam|\bndt\b|roofer|detailer/i, "technician"],
  [/aviation|pilot|flight|aerospace|air traffic/i, /aviation|pilot|flight|airport|aircraft|aerospace|air operations|(?:aircraft|aviation|airframe|avionics|hangar|line) maintenance|ramp agent|air cargo/i, "aviation"],
  [/real estate|property/i, /real estate|property|leasing|appraisal|acquisitions|capital markets|valuation|financ|investment|(?:real estate|property|acquisitions?|investment|underwriting|leasing|development|asset management) analyst/i, "real estate"],
  [/health|pharma|biotech|medical|pre-?med|medicine|doctor|physician|dental|dentist|pharmacy|physical therapy|occupational therapy|\bpa\b|physician assistant|kinesiolog|nutrition|dietetic|public health|pre-?health|radiolog|sonograph|respiratory|medical assist|phlebotom|athletic training|speech|audiolog|optometr|veterinar|vet tech|surgical tech/i, /health|clinical|pharma|patient|medical|biotech|hospital|scribe|research assistant|\blab(?:oratory)?\b|therapist|(?:physical|occupational|speech|respiratory|massage|recreational|behavior\w*|aba) therap\w*|therapy (?:aide|assistant|tech\w*)|dental|pharmacy|\bcare\b|caregiver|radiolog|imaging|x-ray|sonograph|technologist|phlebotom|veterinar|dietitian|nutrition|ultrasound|optometr|ophthalm|diagnostic|\blpn\b|\blvn\b|\bcna\b|\bdvm\b|\bvet\b|veterinar|animal (?:care|hospital)|kennel|surgical|med tech|medication|\bstna\b|precertification|\bot\b|\bpt (?:aide|tech\w*)|occupational|physical therap|lysosom|metabolism|anesthesiolog|clinic|hearing aid|audiolog|practicum|orderly|donor|rehabilitation|\bprp\b/i, "healthcare"],
  // "Extern" as a word: a nurse extern is nursing, an "Underwriting Externship" isn't.
  [/nurs|\brn\b|\bbsn\b/i, /nurs|\brn\b|\blpn\b|\blvn\b|patient care|care (tech|assistant)|(?<!(?:data|science|software|engineering|marketing|finance|design|legal) )\bextern\b|clinical(?! (?:social|psych|research|fellow|data|trial))|\bcna\b|hospital|scribe|medical assistant/i, "nursing"],
  [/psycholog|social work|counsel|human services|sociolog|child development|family studies/i, /social work|case manag|counsel|mental health|behavior|psych|advocate|family|youth|human services|community|research assistant|child welfare|crisis|shelter|juvenile|interventionist|homemaker|\bdsp\b|direct support|day treatment|life enrichment|helpline|\b988\b|resident supervisor|respite|group facilitator|mentor|activit(?:y|ies) assistant|work with children|autism|residential advisor/i, "social work"],
  [/biology|chemistry|physics|neuroscience|environmental science|geolog|research|lab science|biochem|meteorolog|atmospheric|astronom|oceanograph/i, /research|\blab(?:oratory)?\b|(?<!(?:data|ai|applied) )scientist|chemist|biolog|(?<!(?:computer|data|applied|political|social) )science|(?:lab|research|field|environmental|chem\w*|bio\w*|science|water|soil) technician|field (?:tech|research|crew|assistant|biolog|scien|work|sampl|survey)|weather|meteorolog|weather forecast|forecaster|climate|geolog|glassware|fisheries|telephone interviewer|interviewer/i, "research"],
  [/environment|sustainab|agricultur|ranch|conservation|energy|natural resources|wildlife|forestry|animal science|agronom|horticult|viticult|enolog|turf|crop|soil|food science|\bag\b/i, /environment|sustainab|energy|conservation|agricultur|ranch|wildlife|\bparks?\b|field (?:research|crew|technician|assistant|biolog\w*|work|sampl\w*|survey\w*)|natural resources|agronom|crop|farm|grain|livestock|animal|veterinar|harvest|vineyard|winery|cellar|turf|golf course|greenhouse|horticult|forest|timber|wildland|\bag\b|seed|food (?:science|safety|systems)|dairy|barn|feed mill|cheese|equine|fisheries|stewardship|restoration/i, "sustainability"],
  [/educat|teach/i, /teach|\beducation\b|tutor|intervention(?:ist| specialist)|instruct|classroom|school|\bcamps?\b|youth|early learning|head start|lunch monitor|child ?care|preschool|\bta\b|teaching assistant|stem activity|dorm parent|student leader/i, "education"],
  [/\blaw\b|legal|pre-?law|paralegal|political science|government|public policy|international relations|advocate|attorney|lawyer/i, /legal|\blaw\b|paralegal|litigat|e-?discovery|clerk|policy|government|legislative|public affairs|compliance|court|advocacy|campaign|(?:policy|legal|legislative|political) research|organizer|attorney|lawyer|political|contracts?\b|integrity|consumer rights|economic justice|pro bono|external affairs|public sector/i, "legal"],
  [/police|criminal justice|criminology|corrections|homeland security/i, /police|officer|corrections|public safety|emergency|(?<!(?:cyber|information|it|network|cloud|ai|data|application|product|software|national) ?)security(?! (?:engineer|research|consult|analyst|operations center))|investigat|dispatch|cadet|probation|legal|\blaw\b|paralegal|court|clerk|deput|detention|sheriff|jail|commissary|criminal justice/i, "public safety"],
  // Fire, EMS and the military aren't legal careers (Fire Science students were shown Legal Assistant first).
  [/firefight|fire science|\bemt\b|paramedic|emergency medical|emergency management|military|public safety|rotc/i, /fire|firefighter|\bemt\b|paramedic|dispatch|cadet|emergency|public safety|rescue|wildland|officer|security|military/i, "public safety"],
  [/\bart\b|(?<!culinary\s)\barts\b|studio art|graphic design|design|fashion|apparel|textile|photograph|animation|illustrat|museum|art history|artist/i, /(?:graphic|visual|product|ux|ui|interaction|experiential|interior|fashion|web|brand|motion|game|industrial|creative|exhibit|set|costume|lighting|textile|print|packaging) design|\bdesigner\b(?<!(?:chip|circuit|asic|electrical|mechanical|structural) designer)|creative|\bart\b|artist|studio|fashion|apparel|merchandis|photograph|animation|illustrat|museum|gallery|visual/i, "design"],
  [/film|theat(er|re)|acting|actor|actress|perform|music|dance|entertainment|cinema/i, /film|production|theat|acting|music|dance|entertainment|(?:live|stage|theat\w*|musical|arts?) performance|performing arts|\bstage\b|studio|talent (?:agency|management|booking)|video|audio|scenic|stagehand|costume|gaffer|\bgrip\b/i, "entertainment"],
  [/journalis|english|creative writing|writing|communication|broadcast|media/i, /journalis|reporter|editor|(?<!ticket )writer|writing|content|media|broadcast|news|communications|copy|public relations|\bpr\b|marketing|social media|radio|announcer/i, "communications"],
  [/hospitality|hotel|event|tourism|culinary|restaurant|\bchef|\bcook|food and beverage|baking|pastry|bartend/i, /hospitality|hotel|event|guest|tourism|culinary|restaurant|food|venue|front desk|chef|cook|kitchen|beverage|banquet|catering|bartend|barista|\bhost(?:ess)?\b|dining|concierge|housekeep|dishwasher|busser|\bserver\b(?! (?:engineer|administrator|admin|developer))|barback|reservation|vacation|travel (?:assistant|agent|booker)|booker/i, "hospitality"],
  [/sport|athletic|recreation|exercise science|coaching|fitness|personal train/i, /\bsports?\b|athletic|recreation|fitness|(?<!(?:care|life|career|health|wellness|sales|success|patient|peer|job|reading|writing|academic|tech) )coach|team operations|ticket (?:sales|office|operations)|ticketing|stadium|trainer|gym|tennis|pickleball|golf|box office|softball|baseball|basketball|football|soccer|volleyball|weight room|adaptive pe\b|\bpe intern/i, "sports"],
  [/histor(?!y of)|philosoph|anthropolog|archaeolog|classics|linguistic|spanish|french|german|chinese|japanese|arabic|portuguese|foreign language|modern languages|translation|interpret|sign language|\basl\b|librar|archiv|humanities|liberal arts|religio|theolog|ministry|divinity/i, /museum|minister|ministry|worship|chaplain|pastoral|archiv|librar|curator|histor|(?:historical|archival|humanities|policy|social science|undergraduate) research|research assistant|\bwriter\b(?<!ticket writer)|writing|editor|translat|interpret|language|bilingual|teach|tutor|policy|communications|content|heritage|cultural|philosoph|anthropolog|archaeolog/i, "humanities"],
  [/nonprofit|non-profit|ministry|religio|social impact|philanthrop/i, /nonprofit|program|volunteer|community|outreach|development|ministry|advocacy|pastor|church|americorps|chaplain|kingdom/i, "nonprofit"],
];
// What the job itself involves: a posting's sentences minus benefits, "about us", equal-opportunity and
// "any major" lines, which mention fields without being about the work (from Julio's relevance design).
const NOT_DUTIES = /benefit|insurance|wellness|discount|equal opportunity|protected by law|about us|our (company|platform|mission)|any major|qualifications:|we provide|perks/i;
export const duties = (text: string) => text.split(/(?<=[.!?])\s+|\n+/).filter((x) => !NOT_DUTIES.test(x)).join(" ");
// One stray word ("writing", "program", "data") is in nearly every posting, so a field whose words come up at least
// twice wins; only when none does, every field named once counts (a vet externship was shown to History majors for
// one "program").
const GLOBAL = new WeakMap<RegExp, RegExp>();
const hits = (re: RegExp, d: string) => {
  let g = GLOBAL.get(re);
  if (!g) GLOBAL.set(re, (g = new RegExp(re.source, re.flags.replace("g", "") + "g")));
  return (d.match(g) || []).length;
};
/** The title rules (FIELD_TITLES' second column) a posting's duties text belongs to. */
export function dutyFields(d: string): Set<RegExp> {
  const counts = FIELD_TITLES.map(([, t]) => [t, hits(t, d)] as const);
  const top = Math.max(0, ...counts.map(([, n]) => n));
  // The fields its duties lean on most; words spread thin over many fields say nothing about the job.
  const lead = counts.filter(([, n]) => n > 0 && n >= Math.ceil(top * 0.6));
  return new Set(lead.length > 5 ? [] : lead.map(([t]) => t));
}

/** Everyday jobs open to every major (cashier, lifeguard, custodian, campus jobs): part of every field for a student who
 *  wants part-time or campus work, and of none for one who wants internships. */
export const ANY_MAJOR = /\b(cashiers?|custodi\w*|janitor\w*|cleaners?|housekeep\w*|lifeguards?|swim instructor|nann(?:y|ies)|babysit\w*|pet sitter|dog walker|groom(?:er|ing)?|bathers?|budtender|stock(?:ers?| associate| coordinator)|floater|crew member|work crew|team member|porter|trash|valet|ushers?|ambassadors?|orientation leader|resident (?:advisor|assistant)|student (?:worker|assistant|employee)|work[- ]study|proctors?|demonstrator|sales associate|delivery driver|package handler|material handler|picker|packer|general labor|attendant|greeter|camp counselor|aide|cook|servers?|host(?:ess)?|dishwasher|clean\w*|courier|laundry|packaging|shift lead(?:er)?|campus (?:coordinator|liaison)|grounds|summer worker|leader in training|utility|funeral)\b/i;
const WANTS_ANY_MAJOR = /part[- ]?time|campus/i;
/** A general internship or program that names no field anywhere ("Intern", "2027 Summer Internship", "Student
 *  Employment Application"): open to every major, so a field never hides it. */
export const GENERAL = /\b(intern(?:ship)?s?|extern(?:ship)?s?|co-?op|fellow(?:ship)?|shadow(?:ing)?|practicum|rotation|apprentice(?:ship)?|trainee|general|application|applicant|positions?|opportunit(?:y|ies)|student|new hire|new grad(?:uate)?|pathways?|entry[- ]level|part[- ]?time|assistant|trainee|junior)\b/i;
/** True when neither the title nor the posting's duties name any field. */
export const namesNoField = (title: string, text = "") => !FIELD_TITLES.some(([, t]) => t.test(title)) && !(text && dutyFields(duties(text)).size);

export const FIELD_TITLES: [RegExp, RegExp][] = FIELDS.map(([who, title]) => [who, title]);
// The search word for each FIELD_TITLES row, in the same order.
export const FIELD_SEARCH = FIELDS.map(([, , word]) => word);
/** The title rules of the fields an opening was tagged with at ingest. */
export const taggedTitles = (fields: string[] = []) => fields.map((f) => FIELD_TITLES[FIELD_SEARCH.indexOf(f)]?.[1]).filter((t): t is RegExp => !!t);

/** Postings the student pasted in themselves are never hidden by field or type: they chose them. */
const studentAdded = (job: Job) => job.origin === "imported" && !/job board|researcher/i.test(job.sourceName || "");
/** The fields a student CHOSE, as text: their target roles and their major. "Undecided" isn't a field, and what
 *  they said they enjoy (profile.interests, e.g. "working with people") isn't a choice of field either. */
export const chosenFieldText = (p: Pick<Workspace["profile"], "targetRoles" | "major">) =>
  [p.targetRoles, /undecided|undeclared|exploring|not sure/i.test(p.major || "") ? "" : [p.major, englishMajor(p.major || "")].filter(Boolean).join(", ")].join(" ");

/** true / false when the student named fields Remy recognizes; null when not.
 *  Only fields the student CHOSE (target roles, major) can rule a posting out. What they said they enjoy
 *  ("working with people") can make a posting match, but never hides one: an undecided student chose no field. */
const NEAR: [RegExp, RegExp][] = [
  [/sport|athletic|recreation/i, /marketing|sales|\bevents?\b|promotions|sponsor|partnerships|community relations|social media|guest services/i],
  [/aviation|flight|aerospace|air traffic/i, /logistics|dispatch|transportation (?:coordinator|planner|specialist|analyst|intern|operations)|(?:aircraft|aviation|avionics|airframe|a&p|aerospace) (?:technician|mechanic|maintenance)|\bsafety\b|ground (?:handl|crew|operations)/i],
];
export function resumeFieldText(ws: Workspace): string {
  const doc = ws.resume?.doc;
  if (!doc) return "";
  const roles = (doc.sections || []).filter((x) => /experience|work|intern|employment/i.test(x.heading)).flatMap((x) => x.entries).slice(0, 4).map((e) => e.role);
  return [primaryEducation(doc)?.role, ...roles].filter(Boolean).join(", ");
}

// Engineering majors share one field row, but a mechanical engineering student isn't looking for a geotechnical or
// FPGA job: a title that names another discipline (and none of theirs or a close one) isn't in their field.
const DISCIPLINES: [string, RegExp, string[]][] = [
  ["mechanical", /mechanical/i, ["manufacturing", "aerospace", "materials"]],
  ["civil", /civil|geotechnical|structural|bridge|transportation engineer|water resources|wastewater|site design|\brail engineer|construction materials|materials testing/i, ["environmental"]],
  ["electrical", /electrical|power systems|electronics|\bfpga\b|hardware|circuit|\bpcb\b|\brf\b|silicon|physical design|\bdft\b|\basic\b|vlsi/i, ["computer"]],
  ["computer", /computer engineer/i, ["electrical"]],
  ["chemical", /chemical/i, ["materials", "environmental"]],
  ["industrial", /industrial|supply chain engineer/i, ["manufacturing"]],
  ["manufacturing", /manufacturing|additive|process engineer/i, ["mechanical", "industrial", "materials"]],
  ["aerospace", /aerospace|propulsion|avionics/i, ["mechanical"]],
  ["biomedical", /biomedical/i, []],
  ["petroleum", /petroleum|reservoir|drilling engineer/i, ["chemical"]],
  ["environmental", /environmental engineer/i, ["civil", "chemical"]],
  ["materials", /materials engineer/i, ["mechanical", "chemical", "manufacturing"]],
];
// Some titles need a specific major whatever row they sit in: a DVM externship isn't for a kinesiology student.
const NEEDS_MAJOR: [RegExp, RegExp][] = [
  [/\bdvm\b|veterinar|\bvet\b|kennel|animal (?:care|hospital)/i, /veterinar|\bvet\b|animal|pre-?vet|zoolog|agricultur|equine|biolog/i],
  [/\b(?:lpn|lvn|cna|stna|rn)\b|nurs(?:e|ing)\b/i, /nurs|pre-?health|health|medical|patient care/i],
  [/biolog/i, /biolog|biochem|chem|life science|neuro|medic|health|genetic|molecular|micro|zoolog|ecolog|environmental|agricultur|animal|pharm|nurs|kinesiolog|biotech|\bai\b|computer|data/i],
  [/chemi(?:st|stry|cal|nformatics)/i, /chem|biolog|pharm|material|data|computer|engineer/i],
  [/geolog|geoscien|hydrogeolog/i, /geolog|geoscien|earth|environmental|geograph|hydrolog|petroleum|civil|mining/i],
  [/scene understanding|computer vision|robotics|perception|motion planning/i, /computer|software|data|electrical|mechanical|robot|math|physics|cognitive|\bai\b|machine learning/i],
  [/\btraders?\b|\btrading\b/i, /financ|econ|math|stat|quant|business|computer|engineer|physics|data/i],
];
export const needsOtherMajor = (major: string, title: string) => NEEDS_MAJOR.some(([t, m]) => t.test(title) && !m.test(major));

export function otherDiscipline(major: string, title: string): boolean {
  const mine = DISCIPLINES.filter(([, re]) => re.test(major));
  if (!mine.length || !/engineer|intern|co-?op|design/i.test(title)) return false;
  const ok = new Set(mine.flatMap(([name, , near]) => [name, ...near]));
  const theirs = DISCIPLINES.filter(([, re]) => re.test(title)).map(([name]) => name);
  return theirs.length > 0 && !theirs.some((n) => ok.has(n));
}

export function fieldMatch(ws: Workspace, job: Job): boolean | null {
  const p = ws.profile;
  const titlesFor = (s: string) => FIELD_TITLES.filter(([field]) => field.test(s)).map(([, title]) => title);
  const chosen = titlesFor(chosenFieldText(p));
  // What the resume shows (the degree line and the roles held) can make an opening match when the student left their
  // major and target roles empty or "undecided", but like their interests it never hides one.
  const liked = titlesFor(`${p.interests || ""} ${resumeFieldText(ws)}`);
  // Conferences were found for the student's field already; their names ("NABA Convention") aren't job titles.
  if ((!chosen.length && !liked.length) || job.kind === "event") return null;
  if (otherDiscipline(chosenFieldText(p), job.title) || (chosen.length && needsOtherMajor(chosenFieldText(p), job.title))) return false;
  if ([...chosen, ...liked].some((t) => t.test(job.title))) return true;
  // Tagged at ingest (tagFields.ts) because no word rule placed its title: its fields decide, and "fits every major" hides it from no one.
  if (job.fields?.length) {
    if (job.fields.includes("any major (general)")) return null;
    if (taggedTitles(job.fields).some((t) => [...chosen, ...liked].includes(t))) return true;
  }
  // A title that names no field ("Summer Intern 2027", "Associate") is judged by its duties, as the search does
  // (sources.ts discoverJobs): it used to be found for the student and then hidden as "not in your field".
  if (job.postingText && !ANY_MAJOR.test(job.title) && !FIELD_TITLES.some(([, t]) => t.test(job.title)) && (() => { const d = dutyFields(duties(job.postingText!)); return [...chosen, ...liked].some((t) => d.has(t)); })()) return true;
  // Nearby fields where the student's own has few openings (jobs thread, Nov 26: team and airline jobs sit behind
  // TeamWork Online and partner systems): sports majors start in ticket sales, marketing and events; aviation
  // majors in airport operations, dispatch and logistics.
  if (!ANY_MAJOR.test(job.title) && NEAR.some(([who, t]) => who.test(chosenFieldText(p)) && t.test(job.title))) return true;
  // A cashier or lifeguard job is in every field for a student looking for part-time or campus work.
  if (WANTS_ANY_MAJOR.test(p.opportunityTypes || "") && ANY_MAJOR.test(job.title)) return true;
  if (!ANY_MAJOR.test(job.title) && GENERAL.test(job.title) && namesNoField(job.title, job.postingText)) return null;
  return chosen.length ? false : null;
}

const TYPE_OF: Record<Job["kind"], string> = { internship: "internship", job: "full-time", program: "program", campus: "campus", event: "event" };
export function typeMatch(ws: Workspace, job: Job): boolean | null {
  const t = (ws.profile.opportunityTypes || "").toLowerCase();
  if (!t.trim()) return null;
  // A part-time or student-worker job is what "Part-time / campus jobs" means, not a full-time job (batch 1, Dec 4:
  // 29 of 29 part-time seekers got an empty feed, because every employer job counted as full-time).
  const k = job.kind === "job" && /^(parttime|campus)$/.test(opType(job).type) ? "campus" : TYPE_OF[job.kind];
  // The "Where are you right now?" kinds of work (Dec 12): co-ops are internships; apprenticeships, government, fellowship or
  // rotational programs and seasonal work are jobs or programs.
  if (k === "internship") return /intern|co-?op/.test(t);
  // "Part-time / campus jobs" has the word "jobs" in it but isn't a wish for full-time work.
  if (k === "full-time") return /full|job|apprentic|government|seasonal/.test(t.replace(/part[- ]?time(\s*\/\s*campus)?(\s+jobs?)?|campus jobs?/g, ""));
  if (k === "program") return /program|insight|intern|fellow|rotation|apprentic/.test(t);
  if (k === "campus") return /part|campus|seasonal/.test(t);
  // Summits and insight events are what "Programs & insight days" means in practice.
  return /event|competition|career fair|network|insight/.test(t) || /competition/i.test(job.title) && /competition/.test(t);
}

/** Why a posting is ruled out by something the student told Remy, or "" if nothing does:
 *  they need visa sponsorship and the posting won't sponsor; it's for MBA/graduate students and they're
 *  an undergraduate; it's in something they said to avoid; or it names a summer they didn't pick. */
export function dealbreaker(ws: Workspace, job: Job, today = new Date()): string {
  return notEligible(ws, job, today) || notWanted(ws, job);
}

/** A rule in the posting the student doesn't meet (shown as "Not eligible"), or "". */
export function notEligible(ws: Workspace, job: Job, today = new Date()): string {
  const p = ws.profile;
  const text = `${job.title} ${job.eligibility.join(" ")} ${job.summary} ${job.postingText || ""}`;
  const auth = authKind(p.workAuth);
  // Students on OPT can usually take the job now, so "won't sponsor" only rules out students who'll need sponsorship.
  if (auth === "sponsor" && /\b(?:no|not|unable to|cannot|will not|won't|does not)\b[^.]{0,40}\bsponsor|without (?:the need for )?(?:current or future |now or in the future )?(?:visa |employment )?sponsorship|not eligible for (?:visa )?sponsorship/i.test(text))
    return "This posting says it won't sponsor a work visa, and you told Remy you'll need sponsorship.";
  const citizensOnly = citizensOnlySentence(text);
  if ((auth === "sponsor" || auth === "opt" || auth === "resident") && citizensOnly)
    return `This posting is only for U.S. citizens: “${citizensOnly.trim().slice(0, 160)}”, and you told Remy you're ${auth === "resident" ? "a green card holder" : auth === "opt" ? "on F-1 / OPT" : "going to need sponsorship"}.`;
  if (classYearOf(ws, today) !== "Graduate student" && /\bMBA\b(?! or undergraduate)|(?:currently )?(?:enrolled in|pursuing) an? (?:master'?s|graduate|ph\.?d)/i.test(`${job.title} ${job.eligibility.join(" ")} ${job.summary} ${job.requirements.map((r) => `${r.keyword} ${r.quote}`).join(" ")}`))
    return "This one is for MBA or graduate students.";
  // Law school roles ("Legal Intern" for 1L/2L/3L, "LL.M.") and DoD SkillBridge (service members in their last months of
  // duty) were shown to an undergraduate business student (Dilan's feed, Dec 4).
  const lawText = `${job.title} ${job.eligibility.join(" ")} ${job.summary} ${(job.postingText || "").slice(0, 3000)}`;
  if (classYearOf(ws, today) !== "Graduate student" && (/\b[123]Ls?\b|\bLL\.?M\b/.test(`${job.title} ${job.eligibility.join(" ")}`) || /\blaw students?\b|\b(?:enrolled in|attending|currently in) (?:an? )?(?:accredited |ABA[- ]accredited )?law school\b|\bJ\.?D\.? (?:students?|candidates?|program)\b|\b(?:first|second|third)[- ]year law\b/i.test(lawText)))
    return "This one is for law students.";
  if (p.path !== "military" && /\bskill ?bridge\b|\bactive[- ]duty (?:military|service ?members?)? ?only\b|\btransitioning (?:service ?members?|military)\b/i.test(`${job.title} ${job.summary} ${(job.postingText || "").slice(0, 3000)}`))
    return "This one is for service members leaving the military (DoD SkillBridge).";
  // Postdoc, technical and clinical fellowships and licensure-track counseling internships (RCSWI, RMHCI) need a finished
  // or graduate degree; veterans-only and tribal-member-only roles are for those groups (300-account test, Dec 4).
  if (classYearOf(ws, today) !== "Graduate student" && /\bpost-?doc\w*|\btechnical fellow|\bclinical fellow(?:ship)?\b|\b(?:rcswi|rmhci)\b|\bregistered (?:clinical|mental health)[^,|]{0,40}intern/i.test(job.title))
    return "This one needs a graduate degree or one you've finished.";
  if (p.path !== "military" && /\bmilitary vet(?:eran)?s?\b|\bveterans? only\b|\bfor (?:military )?veterans\b/i.test(job.title))
    return "This one is for military veterans.";
  if (/\bmust be (?:an? )?(?:enrolled )?[\w ]{0,30}tribal member/i.test(`${job.title} ${(job.postingText || "").slice(0, 2000)}`))
    return "This one is for members of a specific tribe.";
  if (/\bhigh[- ]school\b/i.test(job.title) && p.path !== "high-school" && classYearOf(ws, today) !== "") return "This one is for high school students.";
  // Openings for college students, when the student isn't in college (trade school, apprenticeship, high school, working, military).
  // Community college counts as college, except where the posting asks for a bachelor's or four-year program.
  const elig = [job.title, ...job.eligibility].join(". ");
  const forCollege = /\bundergrad(uate)?s?\b|\b(enrolled|enrollment|pursuing|working toward|currently attending)\b[^.]{0,60}\b(college|university|bachelor'?s|undergraduate|degree)\b/i;
  const forFourYear = /\b(enrolled|enrollment|pursuing|working toward)\b[^.]{0,60}\b(bachelor'?s|four-year|4-year)\b/i;
  const notCollege = ["trade", "apprenticeship", "high-school", "working", "military", "some-college"].includes(p.path || "");
  // Postings that also take high school, trade or certificate students don't rule this student out.
  if (notCollege && !/\bhigh[- ]school\b|\btrade\b|\btechnical\b|\bvocational\b|\bcertificate\b|\bapprentice/i.test(elig) && forCollege.test(elig)) return `This one is for college students: “${quoteOf(elig, forCollege)}”.`;
  if (p.path === "community-college" && !/\bassociate'?s?\b/i.test(elig) && forFourYear.test(elig)) return `This one asks for a bachelor's program: “${quoteOf(elig, forFourYear)}”.`;
  // A full-time job that needs a finished bachelor's, for a student more than a year from graduating.
  const g = gradDate(ws), months = g ? g.y * 12 + g.m - (today.getFullYear() * 12 + today.getMonth() + 1) : 0;
  // Only a sentence that says the degree is required; "preferred", "or equivalent experience" and "in progress" don't count.
  const degreeNeeded = text.split(/(?<=[.;!?])\s+|\n+/).some((x) =>
    /\bbachelor'?s\b[^.]{0,60}\b(required|must)\b|\b(requires?|must have|minimum(?: of)?|completed?)\b[^.]{0,30}\bbachelor'?s\b/i.test(x) &&
    !/\b(preferred|equivalent|a plus|in progress|pursuing|expected|candidate|currently enrolled|working toward)\b/i.test(x));
  const studentRole = /\b(intern|internship|co-?op|apprentice|summer|student|extern|fellow|campus)\b/i.test(job.title);
  const takesStudents = /\b(pursuing|currently enrolled|working toward)\b[^.]{0,40}\bbachelor/i.test(text);
  // Fellowships and "early career programs" that need a finished degree are first jobs, not student programs.
  const postGradProgram = job.kind === "program" && !/\b(intern|internship|co-?op|summer|students?|sophomores?|juniors?|freshm[ae]n|first[- ]year|undergrad\w*|insight|discovery|campus)\b/i.test(job.title);
  if (((job.kind === "job" && !studentRole) || postGradProgram) && months > 12 && degreeNeeded && !takesStudents)
    return `This ${job.kind === "program" ? "program" : "job"} asks for a finished bachelor's degree, and you expect to finish in ${ws.profile.graduation || g!.y}.`;
  // "New Grad RN Residency", "Recent Graduate Program": for people who've finished, not a sophomore (Dilan, Nov 23).
  if (months > 12 && /\bnew[- ]grad(uate)?s?\b|\brecent (college )?grad(uate)?s?\b|\bearly[- ]career (?:program|development|rotation)/i.test(job.title) && !/\b(intern|internship|co-?op|students?)\b/i.test(job.title))
    return `This one is for new graduates, and you expect to finish in ${ws.profile.graduation || g!.y}.`;
  return "";
}

/** Something the student said they don't want (hidden, but not a question of qualifying), or "". */
function notWanted(ws: Workspace, job: Job): string {
  const p = ws.profile;
  // Things to leave out: whole words (avoiding "sales" doesn't hide "Salesforce"), with trailing words like "roles" or
  // "companies" dropped ("defense sales roles" → "defense sales"), in the company, the title or the skills it requires.
  const required = job.requirements.map((r) => r.keyword).join(" ; ");
  for (const raw of (p.avoid || "").split(/[,;]+/).map((x) => x.trim().toLowerCase()).filter((x) => x.length > 2)) {
    const a = raw.replace(/\s+(roles?|jobs?|positions?|work|companies|company|industry|industries|firms?)$/i, "").trim();
    if (a.length < 3) continue;
    const re = new RegExp(`(^|[^a-z0-9])${a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}s?(?![a-z0-9])`, "i");
    if (re.test(`${job.company} ${job.title}`)) return `You told Remy to avoid "${raw}".`;
    if (re.test(required)) return `This posting asks for "${a}", which you told Remy to avoid.`;
  }
  const want = [...(p.timeline || "").matchAll(/summer\s*(20\d\d)/gi)].map((m) => m[1]);
  const named = job.title.match(/summer\s*(20\d\d)|(20\d\d)\s*summer/i);
  const y = named && (named[1] || named[2]);
  if (want.length && y && !want.includes(y)) return `This is for Summer ${y}; you're looking for ${want.map((w) => "Summer " + w).join(" or ")}.`;
  return "";
}

// Words in a major or target role that say nothing about the field ("Bachelor of Science in…", "engineering intern").
const GENERIC_TITLE_WORDS = new Set(["with", "and", "for", "certification", "certificate", "minor", "engineer", "engineering", "business", "intern", "internship", "analyst", "associate", "science", "sciences", "studies", "student", "program", "summer", "major", "minor", "degree", "bachelor", "master", "technology", "general", "role", "roles", "position", "entry", "level", "career", "work", "certificate", "and"].map(family));

// Bump when the fit rules change, so verdicts saved under older rules are worked out again.
/** Why an opening outside the student's places is still worth showing, from their own "Open to relocating?" answer
 *  (council, Nov 19): "Yes" keeps every one; "For the right role" keeps one with a reason they'd recognize (a dream
 *  employer, or a title in their own field words); "No" or no answer keeps them to their places (""). */
export function relocateReason(ws: Workspace, title: string, company: string, location = ""): string {
  // Open to moving means within the US: an opening abroad (Bangalore) is never "worth relocating for".
  if (location && abroad(location)) return "";
  const r = (ws.profile.relocation || "").trim().toLowerCase();
  if (r === "yes") return "you're open to relocating";
  if (r !== "for the right role") return "";
  // Same employer however it's written ("J.P. Morgan" = "JPMorgan Chase & Co."), never a short name inside another
  // ("EY" isn't Disney): shared/org.ts.
  const dream = (ws.profile.dreamEmployers || "").split(/[,;]+/).map((d) => d.trim()).filter((d) => d.length > 1);
  if (company.trim() && dream.some((d) => sameEmployer(d, company))) return `${company} is a dream employer`;
  const own = [...families(`${ws.profile.major} ${ws.profile.targetRoles}`)].filter((f) => f.length >= 4 && !GENERIC_TITLE_WORDS.has(f));
  const hit = own.filter((f) => families(title).has(f));
  return hit.length ? "the title is in your field" : "";
}

export const FIT_RULES_VERSION = 34; // 34: "Where are you right now?" (Dec 12): co-ops, apprenticeships, government, fellowship or rotational and seasonal kinds of work; "Left college" counts as not in college. 33: hybrid and on-site postings aren't US remote, and "Remote - Maryland" is remote within Maryland only (batch 3, Dec 5). 32: a "Remote" place means US remote only, not any posting with the word. 31: more countries and cities abroad ("Remote · Moldova", "Delft · Remote" aren't US remote; batch 2, Dec 5). 30: from the 300-account batch (Dec 4): part-time and student-worker jobs are what "Part-time / campus jobs" means; "Cybersecurity" isn't public safety, a bare "Research Intern" isn't law, "Data Science Extern" isn't nursing, "Computer Science" and "Labs" aren't lab science; postdoc, clinical-fellow, licensure-track, veterans-only and tribal-only roles are ruled out. 29: from scrolling Dilan's own feed (Dec 4): a remote posting that names a foreign place ("Rzeszów, Remote") isn't local; law-school and SkillBridge roles are ruled out; business and BIS titles no longer take "Program", "Production", "Brand", software or design jobs; "Junior Consultant" is a job level, not a class year; one readable skill isn't a full match; in-city beats remote. 28: no resume yet says "Add your resume to see how your experience matches this role." (Julio's user testing, Nov 27). 27: an event's sign-up countdown ranks live (shared/order.ts eventTiming), not frozen in the saved fit; events use the resume field when none was chosen; "all majors" isn't early-student wording. 26: "Fort Worth" or "Dallas" alone is that city ("DFW area" is the metro); openings abroad are never "worth relocating for". 25: the resume's degree line and recent roles can make an opening match when the student chose no field (never hide). 24: events, conferences and competitions rank by the student's field words, a close sign-up date and early-student fit. 23: Nov 23 owners-first fit fixes reach students (New Grad titles, externships, "…or related field" lists, "management" alone); nearby fields for sports and aviation. 22: 22: fields from the 11,041-resume test: trades, imaging/respiratory/vet health, agriculture, humanities and languages, customer service, tech languages (Java, QA, DevOps); "X Management" majors aren't business; fire/EMS aren't legal; US metros everywhere (Census), not only Texas; plainer "why it fits" sentence. 21: field titles widened from the 1,000-resume test (Bookkeeper is accounting, PR is communications, a business major fits marketing/finance/HR/supply chain, criminal justice fits legal). 20: 20 (owners): a "…or related field" major list that shares nothing with the major is "check", not "You qualify"; "management" alone isn't a field word. 19: "New Grad" titles are for graduates; "externship" alone isn't nursing. 18: "degree conferred in 2025 or 2026" and "graduating in/by YYYY" are graduation rules. 17: out-of-area openings say why they're shown (relocation answer). 16: "Anywhere in Texas" means Texas, not anywhere (it switched location off). 15: "Microsoft Excel" is the resume's "Excel"; "Microsoft Office" is shown by its apps. 14: what a student enjoys never hides an opening, only fields they chose. 13: U.S.-citizens-only rule, license/major cautions, legal notices aren't skills. 12: avoid list matches whole words and required skills. 11: titles naming the student's own field words rank first. 10: jobs abroad aren't local, US towns with foreign names are. 9: "You qualify" only for a rule Remy checked; college-only and finished-degree rules; hidden-by-preference is its own line. 8: skills are the posting's own words ("Excel", not "Software Skills"). 7: skills match by word family, not their first 5 letters ("pivot tables" isn't Tableau). 6: "Arlington, VA" isn't DFW
/** The version a verdict is saved under: owner view runs owners-only rules, so its verdicts are kept apart from students'. */
/** Events, conferences and competitions have no skills list or class-year rule, so they used to share one flat score.
 *  This ranks them by what Remy can check: the student's own field words (or, when they chose none, their resume's
 *  degree and roles) in the name or summary, and first- and second-years for events that say they welcome beginners.
 *  How soon sign-up closes is ranked live in shared/order.ts (eventTiming): a saved fit is reused for days, so a
 *  countdown saved here went stale. Nothing here hides an event. (Demetre, #614/#615; improved Nov 28.) */
export function eventSignals(ws: Workspace, job: Job, today = new Date()): { bonus: number; why: string } {
  if (job.kind !== "event") return { bonus: 0, why: "" };
  const p = ws.profile;
  const chosen = chosenFieldText(p).trim();
  const words = [...families(`${chosen || resumeFieldText(ws)} ${p.interests}`)].filter((f) => f.length >= 4 && !GENERIC_TITLE_WORDS.has(f));
  const text = families(`${job.title} ${job.summary}`);
  const hit = words.filter((f) => text.has(f));
  const reasons: string[] = [];
  let bonus = 0;
  if (hit.length) { bonus += Math.min(12, 6 + 3 * hit.length); reasons.push(chosen ? "it names your field" : "it matches your resume"); }
  const year = classYearOf(ws, today);
  // "All majors" only says who may come, not that beginners are welcome, so it doesn't count here.
  if ((year === "First-year" || year === "Sophomore") && /\b(first[- ]year|freshm[ae]n|sophomores?|no experience|beginners?)\b/i.test(`${job.title} ${job.summary} ${job.eligibility.join(" ")}`)) { bonus += 6; reasons.push("it welcomes early students"); }
  const what = /competition|challenge|hackathon|case/i.test(job.title) ? "competition" : "event";
  return { bonus, why: reasons.length ? `This ${what} ranks higher because ${reasons.join(" and ")}.` : "" };
}

export const fitVersion = () => FIT_RULES_VERSION;
/** The "why" line when there is no resume yet (Julio's user testing, Nov 27): the match is real, the skills part waits for the resume. */
export const NO_RESUME_WHY = "Add your resume to see how your experience matches this role.";
export function computeFit(ws: Workspace, job: Job, evidence: string): JobFit {
  const g = gradDate(ws);
  const year = classYearOf(ws);
  let eligibility: JobFit["eligibility"] = "unknown";
  // True only when the posting states a rule Remy checked and the student meets it; that's when "You qualify" shows.
  let checked = false;
  let note = "Add your class year or expected graduation date so Remy can check eligibility.";
  let excluded = false;
  const elig = [job.eligibility.join(" "), job.title].join(" ");
  const range = elig.match(/between\s+([A-Za-z]+)\s+(\d{4})\s+and\s+([A-Za-z]+)\s+(\d{4})/i) || elig.match(/graduating\s+([A-Za-z]+)\s+(\d{4})\s*[–-]\s*([A-Za-z]+)\s+(\d{4})/i);
  const classOf = elig.match(/class of (\d{4})/i);
  // "Undergraduate degree conferred in 2025 or 2026", "graduating in 2027", "degree completed by 2026": a list of
  // graduation years ("by" = that year or earlier). Live, Nov 22: Point72's fellowship said it, and Remy told a 2030
  // graduate the posting "doesn't limit class year".
  const conferred = elig.match(/\b(?:degree\s+(?:conferred|completed|awarded|earned)|conferred|graduat(?:e|es|ing|ion))\s+(in|by|during)\s+((?:(?:spring|summer|fall|winter|may|june|december|[a-z]+)\s+)?20\d\d(?:\s*(?:,|or|and|\/)\s*(?:(?:spring|summer|fall|winter|[a-z]+)\s+)?20\d\d)*)/i);
  const conferredYears = conferred ? [...conferred[2].matchAll(/20\d\d/g)].map((m) => +m[0]) : [];
  const years = requiredYears(elig);
  // A class year in the title ("Sophomore Summer Analyst") is a restriction, not a hint.
  if (years && requiredYears(job.title)) years.definite = true;
  if (ws.profile.path === "high-school" && (range || classOf)) {
    // Graduation years in a posting are college graduation years.
    eligibility = "unlikely";
    excluded = true;
    note = "This posting's graduation rule is for college students.";
  } else if (g && range) {
    const v = g.y * 12 + g.m;
    const a = +range[2] * 12 + (MONTHS[range[1].slice(0, 3).toLowerCase()] || 1);
    const b = +range[4] * 12 + (MONTHS[range[3].slice(0, 3).toLowerCase()] || 12);
    eligibility = v >= a && v <= b ? "likely" : "unlikely";
    checked = eligibility === "likely";
    excluded = eligibility === "unlikely";
    note = `This posting asks for graduation between ${range[1]} ${range[2]} and ${range[3]} ${range[4]}; you expect ${ws.profile.graduation || g.y}.`;
  } else if (g && classOf) {
    eligibility = +classOf[1] === g.y ? "likely" : "unlikely";
    checked = eligibility === "likely";
    excluded = eligibility === "unlikely";
    note = `This posting is for the Class of ${classOf[1]}; you expect to graduate in ${g.y}.`;
  } else if (g && conferredYears.length) {
    const by = conferred![1].toLowerCase() === "by";
    const ok = by ? g.y <= Math.max(...conferredYears) : conferredYears.includes(g.y);
    eligibility = ok ? "likely" : "unlikely";
    checked = ok;
    excluded = !ok;
    note = `This posting is for students whose degree is finished ${by ? "by" : "in"} ${conferredYears.join(" or ")}; you expect to graduate in ${g.y}.`;
  } else if (years) {
    const list = [...years.years].join(" or ");
    if (ws.profile.path === "high-school") {
      // "Seniors" in a posting means college seniors.
      eligibility = "unlikely";
      excluded = true;
      note = `This posting is for college ${list.toLowerCase()} students.`;
    } else if (!year) {
      eligibility = "unknown";
      note = `This posting is for ${list.toLowerCase()} students. Add your class year and Remy will check it for you.`;
    } else if (year !== "Graduate student" && years.years.has(year)) {
      eligibility = "likely";
      checked = true;
      note = `This posting is for ${list.toLowerCase()} students, and you're a ${year.toLowerCase()}.`;
    } else {
      // Standing by credit hours can differ from class year, so that case stays open rather than hidden.
      eligibility = years.byCredits ? "likely" : "unlikely";
      excluded = years.definite && !years.byCredits;
      note = years.byCredits
        ? `This posting counts ${list.toLowerCase()} standing by credit hours; you may qualify if your credits put you there.`
        : `This posting is for ${list.toLowerCase()} students, and you're a ${year.toLowerCase()}.`;
    }
  } else if (g || year) {
    // No class-year or graduation rule in the posting: nothing rules the student out.
    eligibility = "likely";
    note = "This posting doesn't limit class year or graduation date.";
  }
  // A stated GPA minimum, checked against the student's GPA when Remy knows it.
  const gpaText = `${job.eligibility.join(" ")} ${job.postingText || ""}`;
  const minGpa = gpaText.match(/(?:minimum|min\.?|at least|cumulative|overall)?\s*(?:gpa|grade point average)\s*(?:of|:)?\s*(?:at least\s*)?([2-3]\.\d{1,2})/i) || gpaText.match(/\b([2-3]\.\d{1,2})\s*(?:\/\s*4\.0\s*)?(?:or (?:higher|above|better)\s*)?(?:cumulative\s*)?gpa\b/i);
  const myGpa = parseFloat(ws.profile.gpa || "");
  if (minGpa && eligibility !== "unlikely") {
    if (myGpa && myGpa < +minGpa[1]) { eligibility = "unlikely"; checked = false; note = `This posting asks for a ${minGpa[1]} GPA; yours is ${ws.profile.gpa}.`; }
    else if (myGpa) { note += ` It asks for a ${minGpa[1]} GPA, and yours is ${ws.profile.gpa}.`; if (eligibility === "likely") checked = true; }
    else note += ` It asks for a ${minGpa[1]} GPA; add yours in your profile and Remy will check it.`;
  }
  // Rules Remy can't fully check from the profile (a license, a list of majors): said plainly, not hidden.
  const caution = cautionFor(ws, job, evidence);
  if (caution && eligibility !== "unlikely") note = `${note} ${caution}`.trim();
  // Owners (Nov 23 PM review): "Must be in a degree program in Emergency Management, Public Administration, or related
  // field" showed "You qualify" to a finance student. A "…or related field" list that shares nothing with their major
  // isn't a firm no, but it isn't a yes either: it says so and asks them to check.
  const looseList = !caution ? looseMajorList(ws, job) : "";
  if (looseList && eligibility === "likely") { eligibility = "check"; checked = false; note = `${note} It asks for a degree in ${looseList}, and your major is ${ws.profile.major.trim()}; check yours counts.`.trim(); }
  // Remy doesn't show what the student clearly can't apply for (they can still choose "Show anyway").
  if (eligibility === "unlikely") excluded = true;

  const matched: string[] = [];
  const gaps: string[] = [];
  const skills = postingSkills(job.requirements);
  for (const k of skills) {
    if (hasKeyword(evidence, k)) matched.push(k);
    else gaps.push(k);
  }
  const andList = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  const ev = eventSignals(ws, job);
  const why = job.kind === "event" && !skills.length ? (ev.why || "Remy found this for your field. Open it to check the date and how to sign up.") : matched.length
    ? `Your resume already shows ${andList(matched.length > 3 ? [...matched.slice(0, 3), `${matched.length - 3} more`] : matched)}: ${gaps.length ? `${matched.length} of the ${skills.length} things this posting asks for` : skills.length === 1 ? "what this posting asks for" : `all ${skills.length} things this posting asks for`}.`
    : !skills.length ? (ws.resume ? "Remy couldn't read the skills this posting asks for. Open it to check, or tap Explain fit." : NO_RESUME_WHY)
    : ws.resume ? "This one would be a stretch for you right now: your resume doesn't show its main asks yet, but it's worth exploring." : NO_RESUME_WHY;

  const region = regionMatch(ws, job);
  const type = typeMatch(ws, job);
  const field = fieldMatch(ws, job);
  // A rule the student doesn't meet (MBA only, college only, needs a finished degree, no sponsorship): not eligible.
  const ruledOut = studentAdded(job) ? "" : notEligible(ws, job);
  if (ruledOut) { eligibility = "unlikely"; checked = false; excluded = true; note = ruledOut; }
  // Hidden because of what the student said they want (field, kind of opportunity, things to avoid, which summer).
  // That says nothing about qualifying, so it goes in its own line instead of the eligibility note.
  let hidden = "";
  if (!studentAdded(job)) hidden = field === false ? "This isn't in the fields you chose." : type === false ? "This isn't the kind of opportunity you chose." : notWanted(ws, job);
  if (hidden) excluded = true;
  // One readable skill matched used to count as a perfect match (a Product Design intern ranked with "1 of 1"), so a
  // posting needs three skills Remy can read before its skill score can be full (Dilan's feed, Dec 4).
  const req = Math.max(3, skills.length);
  // Field first: a title with the student's own words (major, target roles: "Mechanical", "Investment Banking",
  // "Economic Research") ranks well above one that only fits their broad field ("Hardware Engineer").
  const own = [...families(`${ws.profile.major} ${ws.profile.targetRoles}`)].filter((f) => f.length >= 4 && !GENERIC_TITLE_WORDS.has(f));
  const titleWords = families(job.title);
  // Owners: "management" alone ("Business & management") isn't the field of "Emergency Management" or "Risk Management".
  const specific = own.some((f) => titleWords.has(f) && !OWNER_GENERIC.has(f));
  const score = Math.round(
    (specific ? 20 : field === true ? 6 : 0) +
    ({ likely: 40, check: 22, unknown: 18, unlikely: 0 } as const)[eligibility] +
      30 * (matched.length / req) +
      (region === true ? 15 : region === false ? -15 : 0) +
      // In the student's own city beats remote-from-anywhere: Fort Worth matches sat below remote ones (Dilan, Dec 4).
      (region === true && ws.profile.regions && !usRemote(job) ? 8 : 0) +
      (type === true ? 10 : type === false ? -10 : 0) +
      (job.label === "Live" ? 5 : 0) +
      // Discovery days and insight programs are built for first-years and sophomores (NABA: EY, PwC).
      ev.bonus +
      (job.kind === "program" && (year === "First-year" || year === "Sophomore") ? 12 : 0),
  );
  return { at: new Date().toISOString(), by: "rules", v: fitVersion(), eligibility, eligibilityNote: note, checked, ...(hidden ? { hidden } : {}), matched, gaps, why, excluded, score, regionMatch: region, ...(region === false && relocateReason(ws, job.title, job.company, job.location) ? { relocate: relocateReason(ws, job.title, job.company, job.location) } : {}), typeMatch: type };
}

// "Summer 2026" offered in October 2026: a term that has already started or ended (the AI doesn't always know the date).
const TERM_MONTH: Record<string, number> = { spring: 1, summer: 5, fall: 8, autumn: 8, winter: 12 };
export function pastTerm(text: string, today: string) {
  const m = text.toLowerCase().match(/\b(spring|summer|fall|autumn|winter)\s+(20\d\d)\b/);
  if (!m) return false;
  const [y, mo] = today.split("-").map(Number);
  return Number(m[2]) * 12 + TERM_MONTH[m[1]] <= y * 12 + mo;
}

const LICENSES = "RN|LVN|LPN|CNA|EMT|paramedic|CPA|teaching|teacher|real estate|insurance|pharmacy technician|CDL|nursing";
/** Things a posting requires that Remy can't verify, so the student checks before spending time on it: a license
 *  their resume doesn't show, or a list of majors that doesn't include theirs. Never hides the opening. "" if none. */
export function cautionFor(ws: Workspace, job: Job, evidence: string): string {
  const text = `${job.eligibility.join(" ")} ${job.postingText || ""}`;
  const out: string[] = [];
  const lic = text.match(new RegExp(`\\b(?:must (?:hold|have|possess)|requires?|required:?)\\s+(?:an?\\s+)?(?:active |current |valid |unrestricted )?(?:texas |state )?(${LICENSES})\\s+(?:license|licensure|certification|certificate)\\b|\\b(?:active |current |valid |unrestricted )?(${LICENSES})\\s+(?:license|licensure|certification|certificate)\\s+(?:is\\s+)?(?:required|needed)\\b`, "i"));
  const name = lic && (lic[1] || lic[2]);
  // "upon hire", "within 2 years", "or willingness to obtain": something they get on the job, not a bar to applying.
  // Only the rest of the same sentence counts ("…required. Must be eligible to work in the US" is a different rule).
  const near = lic && lic.index !== undefined ? text.slice(lic.index, lic.index + lic[0].length + 100).split(/(?<=[a-z0-9]{2}[.!?])\s/)[0] : "";
  const later = /\b(?:upon hire|after hire|within \d+ (?:days?|months?|years?)|willing(?:ness)? to obtain|ability to obtain|or be \w+ eligible|eligible to (?:sit|obtain|apply for)|obtain(?:ed)? (?:within|after|by)|interns? (?:are|is) not)\b/i.test(near);
  if (name && !later && !new RegExp(`\\b${name}\\b`, "i").test(evidence))
    out.push(`It requires ${/^[aeiouAEIOU]|^(?:RN|LVN|LPN|EMT|MIS)$/.test(name) ? "an" : "a"} ${name} license or certification, which Remy doesn't see on your resume; check before applying.`);
  // "Majors in Accounting or Finance": only a firm list (no "related field", "any major", "such as", "preferred").
  const sentence = job.eligibility.join(". ").split(/(?<=[.!?])\s+|\n+/).find((x) => /\b(?:majoring in|majors? in|major(?:s)?:|degree in)\b/i.test(x));
  const major = (ws.profile.major || "").trim();
  if (sentence && major && !/related|similar|equivalent|any major|all majors|any discipline|such as|e\.g\.|preferred|a plus|including but|also (?:considered|welcome|eligible)|other majors/i.test(sentence)) {
    const list = sentence.replace(/^.*?\b(?:majoring in|majors? in|majors?:|degree in)\s*/i, "").replace(/[.;]+$/, "").trim();
    // Short names postings use: CS, MIS, IS, Econ, Math, Stats, EE, ME, CE.
    const spelled = list.replace(/\bCS\b/g, "Computer Science").replace(/\bM?IS\b/g, "Information Systems").replace(/\bEcon\b/gi, "Economics")
      .replace(/\bMath\b/gi, "Mathematics").replace(/\bStats?\b/gi, "Statistics").replace(/\bEE\b/g, "Electrical Engineering").replace(/\bME\b/g, "Mechanical Engineering").replace(/\bCE\b/g, "Civil Engineering");
    const mine = [...families(major)].filter((f) => f.length >= 4 && !/^(bachelor|science|studi|degree|major|minor|master|art)/.test(f));
    if (list && mine.length && !mine.some((f) => families(spelled).has(f)))
      out.push(`It asks for a degree in ${list.slice(0, 120)}, and your major is ${major}; check before applying.`);
  }
  return out.join(" ");
}

const OWNER_GENERIC = new Set(["management", "manager", "operations", "services", "service"].map(family));
/** A "…or related field" list of majors that shares no word with the student's major ("Emergency Management, Public
 *  Administration" for a finance major), or "". Firm lists are cautionFor's job. */
export function looseMajorList(ws: Workspace, job: Job): string {
  const major = (ws.profile.major || "").trim();
  const sentence = job.eligibility.join(". ").split(/(?<=[.!?])\s+|\n+/).find((x) => /\b(?:majoring in|majors? in|major(?:s)?:|degree (?:program )?in)\b/i.test(x));
  if (!major || !sentence || !/\brelated\b|similar|equivalent/i.test(sentence) || /any major|all majors|any discipline/i.test(sentence)) return "";
  const list = sentence.replace(/^.*?\b(?:majoring in|majors? in|majors?:|degree (?:program )?in)\s*/i, "").replace(/,?\s*(?:or|and)?\s*(?:a\s+)?(?:closely\s+)?(?:related|similar|equivalent)\b.*$/i, "").replace(/[.;,]+$/, "").trim();
  const mine = [...families(major)].filter((f) => f.length >= 4 && !/^(bachelor|science|studi|degree|major|minor|master|art)/.test(f));
  const theirs = families(list);
  return list && mine.length && theirs.size && !mine.some((f) => theirs.has(f)) ? list.slice(0, 120) : "";
}

/** The sentence that limits a posting to U.S. citizens, or "". A sentence that also lets others in ("citizens or
 *  permanent residents", "…and international students with OPT", "authorized to work") or says "not only" doesn't count. */
export function citizensOnlySentence(text: string): string {
  const CITIZEN = /\b(?:u\.?\s?s\.?|united states)\s+citizen(?:s|ship)?\b/i;
  const LIMITS = /\b(?:must be|must hold|required|requires|only|exclusively|limited to|restricted to)\b/i;
  // Groups a sentence also lets in ("…or permanent residents", "…and international students with OPT").
  const OTHERS = /\b(?:permanent residents?|green card|authori[sz]ed|eligible to work|work authori[sz]ation|international|foreign nationals?|non-?citizens?|opt|cpt|visa holders?|lawful|refugees?|asylees?|daca)\b/i;
  // Not a limit: "non-U.S. citizens", "is not required", "citizenship status", "may be required for certain projects".
  const SOFT = /\bnon[- ]?(?:u\.?\s?s\.?|united states)|\b(?:not|no|never|some|certain|except|unless|preferred|encouraged|welcome)\b|\b(?:may|might)(?: be)? requir|citizenship status/i;
  // Sentence ends need two lowercase letters before the stop, so "U.S. citizen" isn't cut at "U.S.".
  for (const sentence of text.split(/(?<=[a-z0-9]{2}[.!?]|;)\s+|\n+/)) {
    const m = sentence.match(CITIZEN);
    if (!m || m.index === undefined || !LIMITS.test(sentence) || SOFT.test(sentence)) continue;
    // What follows "citizen(s)" in the same sentence: "or permanent residents", ", and international students…".
    if (OTHERS.test(sentence.slice(m.index + m[0].length))) continue;
    return sentence;
  }
  return "";
}

/** The openings the plan may mention, one per line with where each is. Nearby ones only, when there are any. */
export const planJobs = (open: Job[], near: (j: Job) => boolean): string => {
  const nearby = open.filter(near);
  return (nearby.length ? nearby : open).map((j) => `${j.id}: ${j.company} — ${j.title}, ${j.location || "location not stated"} (deadline ${j.deadline || "n/a"})`).join("\n");
};
