// Company logos for employers Remy doesn't list (Dilan, Nov 26: most cards showed letters, on desktop and phone).
// Most live openings come from applicant systems (Greenhouse, Lever, Ashby, Workday...), whose links can't give the
// employer's own site, so shared/logos.ts had no domain and the card fell back to initials. Here the server finds the
// employer's real web domain once per company and the card loads its icon from the favicon service:
//   1. a domain Remy already knows, or the posting's own site (shared/logos.ts logoDomain),
//   2. a link on the company's applicant-system board that is clearly its own site ("security.opensesame.com"),
//   3. "<name>.com" when that site's title or site name says the company's name.
// A domain is used only when the favicon service has a real icon for it, so a wrong guess shows initials, never
// someone else's logo.
import { baseDomain, domainFits, logoDomain, nameWords } from "@shared/logos";
export { baseDomain, domainFits, nameWords };
import { orgKey } from "@shared/org";
import { fetchPublic } from "../resume/parse";
import { createHash } from "node:crypto";
import { r2Get, r2Put } from "../platform/r2";
import { faviconUrl, knownDomain } from "@shared/logos";
const KNOWN = (c: string) => !!knownDomain(c);

const UA = "Mozilla/5.0 (compatible; RemyBot/1.0; student career assistant)";
const DAY = 864e5;
const cache = new Map<string, { domain: string; at: number }>();
const pending = new Map<string, Promise<string>>();
let running = 0;
const queue: (() => void)[] = [];
const MAX_AT_ONCE = 4;

/** The applicant-system board page for a posting link, when it's one whose board lists the employer's links. */
export function boardPage(url: string): string {
  let u: URL;
  try { u = new URL(url); } catch { return ""; }
  const slug = u.pathname.split("/").filter(Boolean)[0] || "";
  if (!/^[a-z0-9_-]{2,80}$/i.test(slug)) return "";
  if (/(^|\.)greenhouse\.io$/.test(u.hostname)) return `https://job-boards.greenhouse.io/${slug}`;
  if (u.hostname === "jobs.lever.co") return `https://jobs.lever.co/${slug}`;
  if (u.hostname === "jobs.ashbyhq.com") return `https://jobs.ashbyhq.com/${slug}`;
  return "";
}

// Through fetchPublic (server/resume/parse.ts): a company name is caller-chosen ("<name>.com"), so every hop's address is
// checked and a site can't redirect this read to an internal address.
async function get(url: string): Promise<{ text: string; finalUrl: string; blocked?: boolean } | null> {
  try {
    const r = await fetchPublic(url);
    if (r.status === 403 || r.status === 429 || r.status === 503) return { text: "", finalUrl: url, blocked: true };
    if (r.status < 200 || r.status >= 300) return null;
    return { text: r.html.slice(0, 600_000), finalUrl: r.finalUrl };
  } catch { return null; }
}

/** The employer's own logo image on its applicant-system page, when the board shows one (Greenhouse, Lever, Ashby,
 *  Workable, JazzHR). Their cards had letters because these boards never link the employer's site (Dilan, Nov 27). */
export function logoOnBoard(html: string): string {
  const pats = [
    /https:\/\/[a-z0-9-]*recruiting\.cdn\.greenhouse\.io\/external_greenhouse_job_boards\/logos\/[^"'\s<>]+/i,
    /https:\/\/lever-client-logos\.s3[^"'\s<>]+/i,
    /"logoSquareImageUrl":"(https:\/\/app\.ashbyhq\.com\/api\/images\/[^"]+)"/,
    /"logoWordmarkImageUrl":"(https:\/\/app\.ashbyhq\.com\/api\/images\/[^"]+)"/,
    /https:\/\/[a-z0-9]+\.cloudfront\.net\/accounts\/[0-9a-f-]+\/192x192\/[^"'\s<>]+/i,
    /(?:https:)?\/\/s3\.amazonaws\.com\/resumator\/customer_[^"'\s<>]+\/logos\/[^"'\s<>]+/i,
  ];
  for (const p of pats) {
    const m = html.match(p);
    if (m) { const u = (m[1] || m[0]).replace(/&amp;/g, "&"); return u.startsWith("//") ? "https:" + u : u; }
  }
  return "";
}

/** The page that shows the employer's logo for a posting link on a board that has one. */
export function logoPage(url: string): string {
  let u: URL;
  try { u = new URL(url); } catch { return ""; }
  if (u.hostname === "apply.workable.com") return url;
  if (u.hostname.endsWith(".applytojob.com")) return `https://${u.hostname}/apply`;
  if (u.hostname.endsWith(".bamboohr.com")) return `https://${u.hostname}/careers/company-info`;
  return boardPage(url);
}

/** A federal agency's site from its initials ("Securities and Exchange Commission" → sec.gov), for USAJOBS postings. */
export function govGuesses(company: string): string[] {
  const words = (c: string) => c.replace(/[^A-Za-z ]/g, " ").split(/\s+/).filter((w) => w && !/^(of|and|the|for|on|in|u|s)$/i.test(w));
  const ini = (c: string) => words(c).map((w) => w[0]).join("").toLowerCase();
  return [...new Set([ini(company.replace(/^(U\.?S\.?\s+)?Department of (the )?/i, "")), ini(company)])].filter((x) => x.length >= 2 && x.length <= 6).map((x) => x + ".gov");
}

/** The favicon service answers an unknown domain with a 404 and its globe, so only a 200 is a real icon. */
async function hasIcon(domain: string): Promise<boolean> {
  try {
    const r = await fetch(iconUrl(domain), { signal: AbortSignal.timeout(5000) });
    return r.ok;
  } catch { return false; }
}
const host = (url: string) => { try { return new URL(url).hostname; } catch { return ""; } };
/** A board's logo link answers with a real image (not an error page or a 1 px placeholder). */
async function isImage(src: string): Promise<boolean> {
  // Only the logo hosts /api/logo/img may fetch (logoHostAllowed), hop by hop; a 1 px placeholder isn't a logo.
  const img = await fetchLogoImage(src);
  return !!img && img.body.length > 200;
}
export const iconUrl = faviconUrl;

/** A link on the board page that is clearly the employer's own site. */
export function siteFromBoard(html: string, company: string): string {
  const hosts = new Set<string>();
  for (const m of html.matchAll(/href=["'](https?:\/\/[^"'\s>]+)/gi)) { try { hosts.add(new URL(m[1]).hostname); } catch { /* not a link */ } }
  for (const h of hosts) { const d = baseDomain(h); if (!/greenhouse|lever|ashby|google|facebook|linkedin|twitter|instagram|youtube|glassdoor/.test(d) && domainFits(d, company)) return d; }
  return "";
}

/** Does the page say it's this company (title or site name holds the company's first name word)? */
export function pageNames(html: string, company: string, label = ""): boolean {
  const title = (html.match(/<title[^>]*>([^<]{0,300})/i)?.[1] || "") + " " + (html.match(/og:site_name["']\s+content=["']([^"']{0,200})/i)?.[1] || "");
  const w = nameWords(company);
  // The whole name ("cainwatters"), or the domain's own name when it's one whole word of the company's ("prolific").
  const needle = label && label !== w.join("") && w.includes(label) && label.length >= 4 ? label : w.join("").slice(0, 12);
  const t = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&amp;/g, "&").split(/[^a-z0-9]+/).join("");
  // Only the first word ("advanced.com" for Advanced Agrilytics) isn't enough: the page must name another of its words too.
  const others = w.filter((x) => x !== label && x.length >= 3);
  if (needle === label && others.length && !others.some((x) => t.includes(x))) return false;
  return !!w.length && title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&amp;/g, "&").split(/[^a-z0-9]+/).join("").includes(needle);
}

async function find(company: string, url: string): Promise<string> {
  // A known employer, or the posting's own site when it's named like the company (an aggregator's site isn't).
  const direct = logoDomain(company, url);
  if (direct && (KNOWN(company) || domainFits(direct, company))) return direct;
  const board = boardPage(url), logoAt = logoPage(url);
  const page = board ? await get(board) : null;
  const d = page && siteFromBoard(page.text, company);
  if (d && (await hasIcon(d))) return d;
  if (logoAt) {
    const lp = logoAt === board ? page : await get(logoAt);
    const img = lp ? (lp.text.match(/"logoUrl":"(https:[^"]+)"/)?.[1].replace(/\\\//g, "/") || logoOnBoard(lp.text)) : "";
    if (img && (await isImage(img))) return img;
  }
  if (/(^|\.)usajobs\.gov$/.test(host(url)) || /\b(department|administration|commission|agency|bureau)\b/i.test(company)) {
    for (const g of govGuesses(company)) if (await hasIcon(g)) return g;
  }
  const w = nameWords(company);
  const guesses = [...new Set([w.join(""), w[0] && w[0].length >= 4 ? w[0] : "", w.length > 1 ? w.slice(0, 2).join("") : ""].filter((x) => x && x.length >= 3 && x.length <= 40))].map((x) => x + ".com").slice(0, 2);
  // A one-word school name ("Baylor Careers") lives on .edu.
  if (w.length === 1 && w[0].length >= 4) guesses.push(w[0] + ".edu");
  for (const g of guesses) {
    const page = await get(`https://${g}/`);
    // Big employers' sites turn bots away or time out (boisecascade.com); a long full-name domain ("goldmansachs.com") with a real icon is theirs.
    if ((!page || page.blocked) && g === w.join("") + ".com" && w.join("").length >= 8) { if (await hasIcon(g)) return g; continue; }
    if (!page || !pageNames(page.text, company, g.replace(/\.com$/, ""))) continue;
    let d = g;
    try { d = baseDomain(new URL(page.finalUrl).hostname); } catch { /* keep the guess */ }
    if (await hasIcon(d)) return d;
  }
  return "";
}

/** The employer's web domain for its logo (or its logo's own https link from its job board), or "" for initials. Cached a week per company (a miss for a day). */
export async function logoDomainFor(company: string, url = ""): Promise<string> {
  const key = orgKey(company || "");
  if (!key) return "";
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < (hit.domain ? 7 : 1) * DAY) return hit.domain;
  if (pending.has(key)) return pending.get(key)!;
  const p = (async () => {
    if (running >= MAX_AT_ONCE) await new Promise<void>((r) => queue.push(r));
    running++;
    try {
      const domain = await find(company, url);
      cache.set(key, { domain, at: Date.now() });
      // shortcut: memory only, so a deploy re-finds each company once; keep it in the database if that gets slow.
      if (cache.size > 20_000) cache.delete(cache.keys().next().value!);
      return domain;
    } finally {
      running--;
      queue.shift()?.();
      pending.delete(key);
    }
  })();
  pending.set(key, p);
  return p;
}

// Logo bytes served from Remy's own address, so the card can look at the logo's edges and let a logo with its own
// coloured background fill the tile instead of sitting inside it (Dilan, Dec 3). Only the logo hosts Remy itself
// links to are fetched (no caller-chosen sites), redirects are checked hop by hop, and only small images pass.
// Host and path together, matching exactly what iconUrl and logoOnBoard produce: shared hosts (CloudFront, S3, Google)
// only pass on their logo paths, so the proxy can't fetch anyone else's files from them.
const LOGO_URLS: [RegExp, RegExp][] = [
  [/^www\.google\.com$/, /^\/s2\/favicons$/],
  [/^t[0-9]\.gstatic\.com$/, /^\/faviconV2$/],
  [/^[a-z0-9-]*recruiting\.cdn\.greenhouse\.io$/, /^\/external_greenhouse_job_boards\/logos\//],
  [/^lever-client-logos\.s3[a-z0-9.-]*\.amazonaws\.com$/, /^\//],
  [/^app\.ashbyhq\.com$/, /^\/api\/images\//],
  [/^[a-z0-9]+\.cloudfront\.net$/, /^\/accounts\/[0-9a-f-]+\/192x192\//i],
  [/^s3\.amazonaws\.com$/, /^\/resumator\/customer_[^/]+\/logos\//],
  [/^thumb\.wikimedia\.org$/, /^\/wikipedia\/commons\/thumb\//], // shared/logos.ts SHARP
];
export function logoHostAllowed(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && !u.port && !u.username && LOGO_URLS.some(([h, p]) => h.test(u.hostname) && p.test(u.pathname));
  } catch { return false; }
}
export async function fetchLogoImage(raw: string): Promise<{ type: string; body: Buffer } | null> {
  let url = raw;
  for (let hop = 0; hop < 4; hop++) {
    if (!logoHostAllowed(url)) return null;
    let r: Response;
    try { r = await fetch(url, { headers: { "User-Agent": UA }, redirect: "manual", signal: AbortSignal.timeout(6000) }); } catch { return null; }
    if (r.status >= 300 && r.status < 400) { const next = r.headers.get("location"); if (!next) return null; url = new URL(next, url).href; continue; }
    const type = r.headers.get("content-type") || "";
    if (!r.ok || !/^(image\/(png|jpeg|gif|webp|x-icon|vnd\.microsoft\.icon)|application\/octet-stream)/.test(type) || Number(r.headers.get("content-length") || 0) > 300_000) return null;
    const body = Buffer.from(await r.arrayBuffer());
    return body.length > 300_000 ? null : { type: type.split(";")[0], body };
  }
  return null;
}

// Logo bytes kept by Remy (Dec 12): in memory, then in R2 (server/platform/r2.ts), so each logo is fetched from Google or
// a job board once for everyone instead of once per student browser, and those hosts never see who is looking.
const kept = new Map<string, { img: { type: string; body: Buffer } | null; at: number }>();
export async function keptLogoImage(src: string, fetchImg = fetchLogoImage): Promise<{ type: string; body: Buffer } | null> {
  if (!logoHostAllowed(src)) return null;
  const hit = kept.get(src);
  if (hit && Date.now() - hit.at < (hit.img ? 30 : 1) * DAY) return hit.img;
  const name = `logos/${createHash("sha256").update(src).digest("hex")}`;
  const stored = await r2Get(name);
  let img: { type: string; body: Buffer } | null = stored && Date.now() - stored.at < 30 * DAY ? { type: stored.type, body: Buffer.from(stored.b64, "base64") } : null;
  if (!img) {
    img = await fetchImg(src);
    if (img) r2Put(name, { type: img.type, b64: img.body.toString("base64"), at: Date.now() });
  }
  kept.set(src, { img, at: Date.now() });
  // shortcut: oldest-first eviction at 5,000 logos (~10 MB); R2 still holds the rest.
  if (kept.size > 5000) kept.delete(kept.keys().next().value!);
  return img;
}
