// Outcome graph and ghost predictor (owners first, Dec 12, key "outcomes"): builds shared/outcomes.ts's graph from every
// real student's Tracker, and dates how long public postings have been up (checked_openings, plus openings_archive for
// ones already gone). Only Tracker items and a hash of each approved tailored resume leave the database; never a name,
// email, note or resume text. Rebuilt at most every 30 minutes.
import { buildGraph, OLD_POSTING_DAYS, outcomeRow, publicOutcomes, type OutcomeGraph, type OutcomeRow } from "@shared/outcomes";
import type { TrackItem } from "@shared/types";
import { studentsOnly } from "../platform/admin";
import { q } from "../platform/sql";

let cached: { graph: OutcomeGraph; until: number } | null = null;
export const forgetOutcomes = () => { cached = null; };

/** The whole graph (owners' page). Students get publicOutcomes() of it. */
export async function outcomeGraph(now = new Date()): Promise<OutcomeGraph> {
  if (cached && cached.until > now.getTime()) return cached.graph;
  const SIGNED_IN = await studentsOnly();
  // One row per student: their Tracker, and the approved version of each tailored application as a short hash.
  const rows = await q(
    `SELECT CASE WHEN jsonb_typeof(w.data->'tracker') = 'array' THEN w.data->'tracker' ELSE '[]'::jsonb END AS tracker,
            (SELECT COALESCE(jsonb_object_agg(a->>'id', left(md5(COALESCE(a->'versions'->-1->'resume', a->'id')::text), 10)), '{}'::jsonb)
               FROM jsonb_array_elements(CASE WHEN jsonb_typeof(w.data->'applications') = 'array' THEN w.data->'applications' ELSE '[]'::jsonb END) a) AS versions
     FROM users u JOIN workspaces w ON w.user_id = u.id
     WHERE ${SIGNED_IN} AND jsonb_typeof(w.data->'tracker') = 'array' AND jsonb_array_length(w.data->'tracker') > 0`,
  );
  const perStudent: OutcomeRow[][] = rows.map((r) => {
    const versions = (r.versions || {}) as Record<string, string>;
    return ((r.tracker || []) as TrackItem[]).map((t) => outcomeRow(t, now, (id) => versions[id] || "tailored")).filter((x): x is OutcomeRow => !!x);
  });
  const graph = buildGraph(perStudent, now);
  cached = { graph, until: now.getTime() + 30 * 60_000 };
  return graph;
}

export const studentOutcomes = async () => publicOutcomes(await outcomeGraph());

/** Days since Remy first saw each of these posting links, for the ones still in checked_openings. */
export async function postingAges(urls: string[]): Promise<Record<string, number>> {
  const list = [...new Set(urls.filter((u) => /^https?:\/\//i.test(u)))].slice(0, 600);
  if (!list.length) return {};
  const r = await q(
    `SELECT url, floor(extract(epoch FROM now() - first_seen) / 86400)::int AS days FROM checked_openings WHERE url = ANY($1::text[])`,
    [list],
  );
  return Object.fromEntries(r.map((x) => [String(x.url), Number(x.days)]));
}

/** Owners: postings up OLD_POSTING_DAYS+ and still reachable, oldest first, and how long gone postings had stayed up. */
export async function ghostPostings() {
  const [old, life, counts] = await Promise.all([
    q(`SELECT url, title, company, location, floor(extract(epoch FROM now() - first_seen) / 86400)::int AS days, times_seen, check_result
       FROM checked_openings WHERE first_seen < now() - make_interval(days => $1::int) AND COALESCE(check_result, 'reachable') <> 'closed-signal'
       ORDER BY first_seen, url LIMIT 50`, [OLD_POSTING_DAYS]),
    q(`SELECT company, COUNT(*)::int AS n, percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM last_seen - first_seen) / 86400)::int AS median_days
       FROM openings_archive GROUP BY company_key, company HAVING COUNT(*) >= 5 ORDER BY n DESC, company LIMIT 20`),
    q(`SELECT (SELECT COUNT(*)::int FROM checked_openings WHERE first_seen < now() - make_interval(days => $1::int) AND COALESCE(check_result, 'reachable') <> 'closed-signal') AS old,
              (SELECT COUNT(*)::int FROM checked_openings) AS live, (SELECT COUNT(*)::int FROM openings_archive) AS archived`, [OLD_POSTING_DAYS]),
  ]);
  return { days: OLD_POSTING_DAYS, ...counts[0], oldest: old, lifetimes: life };
}
