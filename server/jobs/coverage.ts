// How far the job catalog reaches for EVERY student, not one profile (Dilan, Dec 10: "every job, every location").
// Student-level catalog postings counted by field (the setup field chips) x US census region, so a gap like
// "nursing in the Midwest" shows up as a number before and after new job sources are added.
import { industryOf } from "./openings";
import type { Raw } from "./sources";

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
  // "Washington, DC" is DC, not the state.
  if (/washington,?\s*d\.?c\b/i.test(l)) return "DC";
  if (name) return CODES[NAMES.findIndex((n) => n.toLowerCase() === name.toLowerCase())];
  const code = l.match(BY_CODE)?.[1];
  if (code) return code;
  return /\bremote\b|anywhere|work from home/i.test(l) ? "Remote" : "";
}

export const regionOf = (location: string) => { const s = stateOf(location); return s === "Remote" ? "Remote" : REGION[s] || "Unknown or outside US"; };

export type Coverage = { postings: number; byRegion: Record<string, number>; byField: Record<string, Record<string, number>>; byState: Record<string, number> };

/** Counts postings by field x region (fields with no match go under "Other"). */
export function coverage(raws: Pick<Raw, "title" | "location">[]): Coverage {
  const out: Coverage = { postings: raws.length, byRegion: {}, byField: {}, byState: {} };
  for (const r of raws) {
    const region = regionOf(r.location || "");
    const field = industryOf(r.title || "") || "Other";
    const st = stateOf(r.location || "");
    out.byRegion[region] = (out.byRegion[region] || 0) + 1;
    (out.byField[field] ||= {})[region] = (out.byField[field][region] || 0) + 1;
    if (st && st !== "Remote") out.byState[st] = (out.byState[st] || 0) + 1;
  }
  return out;
}
