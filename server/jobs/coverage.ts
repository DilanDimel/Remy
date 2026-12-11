// How far the job catalog reaches for EVERY student, not one profile (Dilan, Dec 10: "every job, every location").
// Student-level catalog postings counted by field x US census region. A field counts a posting when the same title rule
// that shows jobs to students of that field (fit.ts FIELD_TITLES) matches it, so the meter measures what students see;
// one posting can count for several fields, so a gap like
// "nursing in the Midwest" shows up as a number before and after new job sources are added.
import { ANY_MAJOR, duties, dutyFields, FIELD_SEARCH, FIELD_TITLES, GENERAL } from "./fit";
import { junkTitle, type Raw } from "./sources";

const CODES = "AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY".split("|");
const NAMES = "Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|District of Columbia|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming".split("|");
const REGION: Record<string, string> = {};
for (const [r, list] of Object.entries({
  Northeast: "CT ME MA NH RI VT NJ NY PA",
  Midwest: "IL IN MI OH WI IA KS MN MO NE ND SD",
  South: "DE DC FL GA MD NC SC VA WV AL KY MS TN AR LA OK TX",
  West: "AZ CO ID MT NV NM UT WY AK CA HI OR WA",
})) for (const c of list.split(" ")) REGION[c] = r;
const BY_NAME = new RegExp(`\\b(${NAMES.join("|")})\\b`, "i");
const BY_CODE = new RegExp(`(?:,|\\b)\\s*(${CODES.join("|")})\\b(?!\\.)`);

/** "Columbus, OH" / "Austin, Texas" / "Remote - US" → its state code, "Remote", or "" when no US state is named. */
export function stateOf(location: string): string {
  const l = location || "";
  const name = l.match(BY_NAME)?.[1];
  // "Washington, DC" / "Washington, District of Columbia" is DC, not the state.
  if (/washington,?\s*d\.?c\b|district of columbia/i.test(l)) return "DC";
  if (name) return CODES[NAMES.findIndex((n) => n.toLowerCase() === name.toLowerCase())];
  const code = l.match(BY_CODE)?.[1];
  if (code) return code;
  return /\bremote\b|anywhere|work from home/i.test(l) ? "Remote" : "";
}

export const regionOf = (location: string) => { const s = stateOf(location); return s === "Remote" ? "Remote" : REGION[s] || "Unknown or outside US"; };

export type Coverage = { postings: number; byRegion: Record<string, number>; byField: Record<string, Record<string, number>>; byState: Record<string, number>; bySource: Record<string, number>; untagged: { titles: string[]; words: [string, number][] }; viaDuties: number };

/** The fields a posting counts for, the way students see it (fit.ts fieldMatch): its title, else (a title that names
 *  no field, like "Summer Intern 2027") its duties, else every major's part-time list (cashier, lifeguard), else the
 *  fields tagged when it was read (tagFields.ts), else "Other". */
export function fieldsOf(r: Pick<Raw, "title" | "text" | "fields">): string[] {
  const title = r.title || "";
  let hits = FIELD_SEARCH.filter((_, i) => FIELD_TITLES[i][1].test(title));
  if (!hits.length && r.text) { const f = dutyFields(duties(r.text)); hits = FIELD_SEARCH.filter((_, i) => f.has(FIELD_TITLES[i][1])); }
  return hits.length ? [...new Set(hits)] : ANY_MAJOR.test(title) ? ["any major (part-time)"] : GENERAL.test(title) ? ["any major (general)"] : r.fields?.length ? r.fields : ["Other"];
}

/** Counts postings by field x region (fields with no match go under "Other"). */
export function coverage(all: Pick<Raw, "title" | "location" | "text" | "ats" | "fields">[]): Coverage {
  // Test and ad-spam postings never reach students (sources.ts drops them from every search), so they aren't counted.
  const raws = all.filter((r) => !junkTitle(r.title || ""));
  const out: Coverage = { postings: raws.length, byRegion: {}, byField: {}, byState: {}, bySource: {}, untagged: { titles: [], words: [] }, viaDuties: 0 };
  // What the untagged postings are, so field tagging can be improved from real titles: an even sample and the commonest words.
  const other: string[] = [];
  const words = new Map<string, number>();
  for (const r of raws) {
    const region = regionOf(r.location || "");
    const fields = fieldsOf(r);
    // How many were placed only by their duties, which can match several fields at once (a check on that guess).
    if (fields[0] !== "Other" && !FIELD_TITLES.some(([, t]) => t.test(r.title || "")) && !fields[0].startsWith("any major")) out.viaDuties++;
    if (fields[0] === "Other") {
      other.push(r.title || "");
      for (const w of new Set((r.title || "").toLowerCase().match(/[a-z][a-z&+-]{2,}/g) || [])) words.set(w, (words.get(w) || 0) + 1);
    }
    const st = stateOf(r.location || "");
    out.byRegion[region] = (out.byRegion[region] || 0) + 1;
    out.bySource[r.ats || "other"] = (out.bySource[r.ats || "other"] || 0) + 1;
    for (const field of fields) (out.byField[field] ||= {})[region] = (out.byField[field][region] || 0) + 1;
    if (st && st !== "Remote") out.byState[st] = (out.byState[st] || 0) + 1;
  }
  const step = Math.max(1, Math.floor(other.length / 500));
  out.untagged.titles = other.filter((_, i) => i % step === 0).slice(0, 500);
  out.untagged.words = [...words].sort((a, z) => z[1] - a[1]).slice(0, 200);
  return out;
}
