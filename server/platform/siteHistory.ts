// Owners' "go back in history" view (Admin → History, Dec 12, Dilan: "a way to go back in history like doc, to see how
// it looked like and what changed"). Versions are pictures of each main page that .github/workflows/site-history.yml keeps
// on the public site-history branch (sample student only, no real data); what changed is the merged pull requests.
import type { SiteHistory, SiteVersion, SiteChange } from "@shared/types";

const REPO = "DilanDimel/Remy";
export const HISTORY_RAW = process.env.SITE_HISTORY_RAW || `https://raw.githubusercontent.com/${REPO}/site-history/`; // env: local testing only
const headers = (): Record<string, string> => ({ accept: "application/vnd.github+json", "user-agent": "remy-dashboard", ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) });
type Fetch = typeof fetch;

const str = (v: unknown, max = 300) => (typeof v === "string" ? v.slice(0, max) : "");
const path = (v: unknown) => (typeof v === "string" && /^v\/[\w.-]+\/[a-z]+-(desk|phone)\.jpg$/.test(v) ? v : undefined);

/** Keeps only well-formed versions from the branch's index.json, newest first. */
export function readIndex(raw: unknown): SiteVersion[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((v: any): SiteVersion[] => {
    if (!v || typeof v.id !== "string" || !Date.parse(v.date)) return [];
    const pages: SiteVersion["pages"] = {};
    for (const [k, p] of Object.entries(v.pages && typeof v.pages === "object" ? v.pages : {})) {
      if (!/^[a-z]+$/.test(k) || !p || typeof p !== "object") continue;
      const desk = path((p as any).desk), phone = path((p as any).phone);
      if (desk || phone) pages[k] = { desk, phone };
    }
    return [{ id: str(v.id, 80), date: new Date(v.date).toISOString(), sha: str(v.sha, 40), pr: Number.isInteger(v.pr) ? v.pr : null, label: str(v.label), pages }];
  }).sort((a, b) => (a.date < b.date ? 1 : -1));
}

/** Merged pull requests, newest first (up to 300, three pages). */
export async function mergedPrs(get: Fetch = fetch): Promise<SiteChange[]> {
  const out: SiteChange[] = [];
  for (let page = 1; page <= 3; page++) {
    const r = await get(`https://api.github.com/repos/${REPO}/pulls?state=closed&per_page=100&sort=updated&direction=desc&page=${page}`, { headers: headers(), signal: AbortSignal.timeout(8000) });
    if (!r.ok) break;
    const list = (await r.json()) as any[];
    for (const p of list) if (p?.merged_at) out.push({ pr: p.number, title: str(p.title), at: p.merged_at, url: str(p.html_url), by: str(p.user?.login, 60) });
    if (list.length < 100) break;
  }
  return out.sort((a, b) => (a.at < b.at ? 1 : -1));
}

let cache: { at: number; value: SiteHistory } | null = null;
/** Versions and merged PRs, cached 10 minutes (GitHub allows 60 calls an hour without a token). */
export async function siteHistory(get: Fetch = fetch, now = Date.now()): Promise<SiteHistory> {
  if (cache && now - cache.at < 10 * 60_000) return cache.value;
  const [versions, changes] = await Promise.all([
    get(HISTORY_RAW + "index.json", { signal: AbortSignal.timeout(8000) }).then((r) => (r.ok ? r.json() : [])).then(readIndex).catch(() => []),
    mergedPrs(get).catch(() => []),
  ]);
  const value: SiteHistory = { base: HISTORY_RAW, versions, changes };
  if (versions.length || changes.length) cache = { at: now, value };
  return value;
}
export const clearHistoryCache = () => { cache = null; };
