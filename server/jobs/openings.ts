// Checked openings: one shared row per public posting Remy has found or re-checked, tagged by company,
// industry (the setup field chips) and career path (the My Path road), so the team can ask
// "which finance openings did Remy check this week?" without opening a student's workspace.
// Public postings only: no student id, rating or note is ever written here.
// Old rows are discarded: anything not seen or checked for OPENINGS_KEEP_DAYS days (default 30).
import type { Job, JobCheck } from "@shared/types";
import { FIELD_MAJORS } from "@shared/fields";
import { roadFor } from "@shared/roads";
import { orgKey } from "@shared/org";
import { jsonSafe, q } from "../platform/sql";

export const keepDays = () => {
  const n = Number(process.env.OPENINGS_KEEP_DAYS);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 30;
};

// Employer directory words (server/data/employers.json "fields") → the setup field chip they mean.
// Used only when the title alone names no field ("Summer Intern").
const BOARD_FIELD: Record<string, string> = {
  finance: "Finance", quant: "Finance", economics: "Finance", insurance: "Finance", accounting: "Accounting",
  consulting: "Consulting", marketing: "Marketing", merchandising: "Marketing", retail: "Sales", sales: "Sales",
  business: "Business & management", operations: "Supply chain & operations", "supply chain": "Supply chain & operations",
  "real estate": "Real estate", tech: "Software & computer science", data: "Data & analytics", engineering: "Engineering",
  construction: "Architecture & construction", aviation: "Aviation", healthcare: "Healthcare & medicine", nursing: "Nursing",
  research: "Science & research", sustainability: "Environment & sustainability", energy: "Environment & sustainability",
  education: "Education & teaching", "social work": "Psychology & social work", legal: "Law & government", government: "Law & government",
  "public safety": "Public safety", design: "Art & design", entertainment: "Film, theater & music",
  communications: "Journalism & communications", media: "Journalism & communications", hospitality: "Hospitality & events", sports: "Sports & recreation",
  // The catalog's own field tags (server/jobs/tagFields.ts FIELD_SEARCH words) that aren't directory words above (Dec 12:
  // 31% of checked openings had no industry because these were never passed in).
  quantitative: "Finance", "customer service": "Customer service", technician: "Engineering", "information systems": "Information systems & IT",
  software: "Software & computer science", "human resources": "Human resources",
  humanities: "Humanities", nonprofit: "Nonprofit & ministry", "any major (general)": "Any major", "any major (part-time)": "Any major (part-time)",
};

/** The industry tag: the first setup field whose words appear in the title, else the employer's directory field. */
export function industryOf(title: string, boardFields: string[] = []): string {
  // Narrow labels before broad ones: "Investment banking" before "Finance", "Cybersecurity" before software.
  const order = ["Investment banking", "Cybersecurity", "Data & analytics", "Information systems & IT", ...Object.keys(FIELD_MAJORS)];
  const hit = [...new Set(order)].find((label) => FIELD_MAJORS[label]?.test(title));
  if (hit) return hit;
  for (const f of boardFields) if (BOARD_FIELD[f.toLowerCase()]) return BOARD_FIELD[f.toLowerCase()];
  return "";
}

/** The career path tag: the My Path road key for the title, else for the industry. Empty when no road really fits,
 *  for the same reason roadFor returns null: a wrong road is worse than none. */
export function careerPathOf(title: string, industry: string): string {
  return (roadFor(title) || (industry ? roadFor(industry) : null))?.key || "";
}

export type OpeningTags = { company: string; companyKey: string; industry: string; careerPath: string };
/** The catalog tagged each opening's fields when it read it (title, duties, then AI): those come before the employer's. */
export function tagsOf(job: Pick<Job, "title" | "company" | "fields">, boardFields: string[] = []): OpeningTags {
  const industry = industryOf(job.title, [...(job.fields || []), ...boardFields]);
  return { company: job.company, companyKey: orgKey(job.company), industry, careerPath: careerPathOf(job.title, industry) };
}

const urlOf = (j: Pick<Job, "applyUrl" | "sourceUrl">) => (j.sourceUrl || j.applyUrl || "").trim();
// Student-written or sample openings never go in the shared table: only postings read from a public site.
const shareable = (j: Job) => j.origin === "imported" && j.label !== "Demo data" && j.label !== "Student provided" && /^https?:\/\//i.test(urlOf(j)) && j.kind !== "event";

/** Records openings Remy just found. Seen again → last_seen moves and times_seen counts up; tags are refreshed. */
export async function recordFound(jobs: Job[], boardFieldsByCompany: Record<string, string[]> = {}): Promise<number> {
  // One row per link (the same posting can come back twice in one search); one statement for the whole batch.
  const rows = [...new Map(jobs.filter(shareable).map((j) => [urlOf(j), j])).values()];
  if (!rows.length) return 0;
  const vals = rows.map((j) => {
    const t = tagsOf(j, boardFieldsByCompany[j.company] || []);
    return { url: urlOf(j), title: j.title.slice(0, 300), company: j.company.slice(0, 200), company_key: t.companyKey, kind: j.kind,
      location: j.location.slice(0, 200), industry: t.industry, career_path: t.careerPath, source_name: j.sourceName.slice(0, 200), deadline: j.deadline || "" };
  });
  await q(
      `INSERT INTO checked_openings (url, title, company, company_key, kind, location, industry, career_path, source_name, deadline)
       SELECT url, title, company, company_key, kind, location, industry, career_path, source_name, deadline
       FROM jsonb_to_recordset($1::jsonb) AS r(url text, title text, company text, company_key text, kind text, location text, industry text, career_path text, source_name text, deadline text)
       ON CONFLICT (url) DO UPDATE SET title = EXCLUDED.title, company = EXCLUDED.company, company_key = EXCLUDED.company_key,
         kind = EXCLUDED.kind, location = EXCLUDED.location, industry = COALESCE(NULLIF(EXCLUDED.industry, ''), checked_openings.industry),
         career_path = COALESCE(NULLIF(EXCLUDED.career_path, ''), checked_openings.career_path),
         source_name = EXCLUDED.source_name, deadline = EXCLUDED.deadline, last_seen = now(), times_seen = checked_openings.times_seen + 1`,
      [JSON.stringify(vals, jsonSafe)],
    );
  return rows.length;
}

/** Records the result of a page check (still open, closed wording, unreachable). Adds the opening if it's new. */
export async function recordCheck(job: Job, check: JobCheck): Promise<void> {
  if (!shareable(job)) return;
  await recordFound([job]);
  await q("UPDATE checked_openings SET last_checked = $2, check_result = $3, http_status = $4 WHERE url = $1",
    [urlOf(job), check.at, check.result, check.httpStatus]);
}

/** Discards openings not seen or checked for `days` days, copying each into openings_archive first (migration 038) so
 *  its lifetime survives for the ghost-posting estimates. Returns how many were removed. */
export async function pruneOpenings(days = keepDays()): Promise<number> {
  const r = await q(
    `WITH gone AS (DELETE FROM checked_openings WHERE GREATEST(last_seen, COALESCE(last_checked, last_seen)) < now() - make_interval(days => $1::int) RETURNING *),
          kept AS (INSERT INTO openings_archive (url, title, company, company_key, kind, location, industry, career_path, source_name, first_seen, last_seen, times_seen, last_checked, check_result)
                   SELECT url, title, company, company_key, kind, location, industry, career_path, source_name, first_seen, last_seen, times_seen, last_checked, check_result FROM gone
                   ON CONFLICT (url, first_seen) DO UPDATE SET last_seen = EXCLUDED.last_seen, times_seen = EXCLUDED.times_seen, last_checked = EXCLUDED.last_checked, check_result = EXCLUDED.check_result, archived_at = now())
     SELECT url FROM gone`,
    [days],
  );
  return r.length;
}

export type OpeningFilter = { company?: string; industry?: string; careerPath?: string; status?: "open" | "closed" | "unchecked"; limit?: number };
/** Openings by tag, newest first. "open" = the last check reached the page with no closed wording. */
export async function listOpenings(f: OpeningFilter = {}) {
  const where: string[] = [], params: unknown[] = [];
  const add = (sql: string, v: unknown) => { params.push(v); where.push(sql.replace("?", `$${params.length}`)); };
  if (f.company) add("company_key = ?", orgKey(f.company));
  if (f.industry) add("lower(industry) = lower(?)", f.industry);
  if (f.careerPath) add("career_path = ?", f.careerPath);
  if (f.status === "open") where.push("check_result = 'reachable'");
  if (f.status === "closed") where.push("check_result = 'closed-signal'");
  if (f.status === "unchecked") where.push("check_result IS NULL");
  params.push(Math.min(Math.max(f.limit || 100, 1), 500));
  return q(
    `SELECT url, title, company, kind, location, industry, career_path, source_name, deadline, first_seen, last_seen, times_seen, last_checked, check_result, http_status
     FROM checked_openings ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY last_seen DESC, url LIMIT $${params.length}`,
    params,
  );
}

/** Counts per industry and career path, for the owners' dashboard. */
export async function openingsSummary() {
  const [byIndustry, byPath, totals] = await Promise.all([
    q("SELECT industry, COUNT(*)::int AS n FROM checked_openings GROUP BY industry ORDER BY n DESC, industry"),
    q("SELECT career_path, COUNT(*)::int AS n FROM checked_openings GROUP BY career_path ORDER BY n DESC, career_path"),
    q(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE check_result = 'closed-signal')::int AS closed,
              COUNT(*) FILTER (WHERE check_result IS NULL)::int AS unchecked, COUNT(DISTINCT company_key)::int AS companies FROM checked_openings`),
  ]);
  return { ...totals[0], keepDays: keepDays(), byIndustry, byPath };
}

/** Re-checks the shared openings themselves, not only students' saved ones (Dec 12: 92% had never been checked):
 *  never-checked first, then the most-seen, then anything checked over a week ago. Polite: `limit` pages a run, at most
 *  `perHost` per employer site. `check` fetches one page (the same plain fetch as "Is it still open?", no AI). */
export async function recheckOpenings(check: (url: string) => Promise<Pick<JobCheck, "at" | "result" | "httpStatus">>, limit = 60, perHost = 5): Promise<number> {
  const rows = await q(
    `SELECT url FROM checked_openings WHERE last_checked IS NULL OR last_checked < now() - interval '7 days'
     ORDER BY (last_checked IS NULL) DESC, times_seen DESC, last_seen DESC LIMIT $1`, [limit * 8]);
  const hosts = new Map<string, number>();
  let done = 0;
  for (const { url } of rows as { url: string }[]) {
    if (done >= limit) break;
    let host = "";
    try { host = new URL(url).host; } catch { continue; }
    if ((hosts.get(host) || 0) >= perHost) continue;
    hosts.set(host, (hosts.get(host) || 0) + 1);
    const c = await check(url);
    await q("UPDATE checked_openings SET last_checked = $2, check_result = $3, http_status = $4 WHERE url = $1", [url, c.at, c.result, c.httpStatus]);
    done++;
  }
  return done;
}
