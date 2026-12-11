import fs from "node:fs";
import path from "node:path";

// Owners (Dec 11, competitor gap 4): has this employer filed H-1B work-visa applications before? From the US
// Department of Labor's LCA disclosures, FY2010-2026, via h1b.report (CC BY 4.0), for employers with 25 or more
// filings and a filing since FY2023 (rebuilt from employers_summary.csv; see docs/CODEMAP.md). LCA filings are a
// step before the visa, not approvals.
const data: { source: string; rows: [string, string, number, number, number][] } = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "server", "intl", "sponsors.json"), "utf8"));
export const SPONSOR_SOURCE = data.source;
export type SponsorHistory = { name: string; filings: number; lastYear: number; firstYear: number };

const SUF = new Set("inc incorporated llc l c corp corporation co company ltd limited lp llp plc na n a the usa us pc pllc group holdings dba".split(" "));
export function orgKey(s: string) {
  const t = s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w && !SUF.has(w));
  while (t[t.length - 1] === "and") t.pop();
  while (t[0] === "and") t.shift();
  return t.join(" ");
}

type Row = [string, string, number, number, number];
const rows: Row[] = data.rows;
const byKey = new Map(rows.map((r) => [r[0], r]));
const bySquash = new Map<string, Row>();
for (const r of rows) { const k = r[0].replace(/ /g, ""); if (!bySquash.has(k)) bySquash.set(k, r); } // rows are biggest first

/** The matching employer, or null. The matched name is returned so the student can see what Remy matched. */
export function sponsorHistory(company: string): SponsorHistory | null {
  const k = orgKey(company);
  if (k.length < 2) return null;
  const sq = k.replace(/ /g, "");
  // Exact, then "Wal-Mart" = "Walmart", then the biggest employer whose name starts with this whole name ("Amazon" → Amazon.com Services).
  const r = byKey.get(k) || bySquash.get(sq) || rows.find((x) => x[0].startsWith(k + " ")) || (sq.length >= 6 ? rows.find((x) => x[0].replace(/ /g, "").startsWith(sq)) : undefined);
  return r ? { name: r[1], filings: r[2], lastYear: r[3], firstYear: r[4] } : null;
}
