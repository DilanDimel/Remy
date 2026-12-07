// My Path testers (Dec 7, Julio's ask, Dilan picked "owner switch + invite link"): testers can switch My Path between the
// New plan and the Before (Dec 3) layout and say which helped more. Everyone who applied through the beta form and every
// Beta Insider starts as a tester; owners switch anyone on or off; an invite link makes whoever redeems it a tester.
// Kept in site_settings 'testers' as JSON, so no migration. Answers live in each workspace's pathTest section.
import { randomBytes } from "node:crypto";
import type { PathTest, PathVersion } from "@shared/types";
import { isOwner } from "./admin";
import { normEmail } from "./beta";
import { q } from "./sql";

type Saved = { on: string[]; off: string[]; code: string };
const EMPTY: Saved = { on: [], off: [], code: "" };
let cache: { at: number; s: Saved; applied: Set<string> } = { at: 0, s: EMPTY, applied: new Set() };

async function load() {
  if (Date.now() - cache.at <= 30_000) return cache;
  const row = (await q("SELECT value FROM site_settings WHERE key = 'testers'"))[0];
  let s: Saved = EMPTY;
  try { if (row) { const v = JSON.parse(String(row.value)); s = { on: [...(v.on || [])], off: [...(v.off || [])], code: String(v.code || "") }; } } catch { /* a bad row means nobody was added by hand */ }
  const applied = new Set((await q("SELECT email FROM beta_applications WHERE decided_by IS DISTINCT FROM 'joined in the app'")).map((r) => normEmail(String(r.email))));
  cache = { at: Date.now(), s, applied };
  return cache;
}
async function store(by: string, s: Saved) {
  await q(`INSERT INTO site_settings (key, value, updated_by) VALUES ('testers', $1, $2)
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`, [JSON.stringify(s), by]);
  cache.at = 0;
}

export type TesterWhy = "applied" | "insider" | "added" | "";
/** Why this account is a tester ("" = not one). An owner's "off" wins over everything. */
export async function testerWhy(email: string, insider: boolean): Promise<TesterWhy> {
  const e = normEmail(email);
  if (!e) return "";
  const { s, applied } = await load();
  if (s.off.includes(e)) return "";
  if (s.on.includes(e)) return "added";
  if (applied.has(e)) return "applied";
  return insider ? "insider" : "";
}

export async function setTester(by: string, email: string, on: boolean) {
  const e = normEmail(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw Object.assign(new Error("That doesn't look like an email."), { status: 400 });
  const { s } = await load();
  await store(by, { ...s, on: on ? [...new Set([...s.on, e])] : s.on.filter((x) => x !== e), off: on ? s.off.filter((x) => x !== e) : [...new Set([...s.off, e])] });
}

/** The invite code, made on first use; renewing makes old links stop working. */
export async function inviteCode(by: string, renew = false) {
  const { s } = await load();
  if (s.code && !renew) return s.code;
  const code = randomBytes(9).toString("base64url");
  await store(by, { ...s, code });
  return code;
}
export async function redeem(email: string, code: string) {
  const { s } = await load();
  if (!s.code || !code || code !== s.code) throw Object.assign(new Error("That tester link has expired. Ask the Remy team for a new one."), { status: 400 });
  if (!s.off.includes(normEmail(email))) await setTester("invite link", email, true); // an owner's "off" isn't undone by an old link
}

/** Half start on New, half on Before: whichever has fewer testers so far (New on a tie). */
export async function pickFirst(): Promise<PathVersion> {
  const r = (await q(`SELECT data->'pathTest'->>'first' AS f, COUNT(*)::int AS n FROM workspaces WHERE data->'pathTest'->>'first' IN ('new','before') GROUP BY 1`));
  const n = (v: string) => Number(r.find((x) => x.f === v)?.n || 0);
  return n("before") < n("new") ? "before" : "new";
}

const median = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2); };

/** The owners' Testers card: everyone who is a tester, plus anyone who has tried the comparison. */
export async function overview(by: string, host: string) {
  const { s, applied } = await load();
  const rows = await q(
    `SELECT DISTINCT ON (lower(u.email)) lower(u.email) AS email, w.data->'profile'->>'name' AS name, w.data->'profile'->>'major' AS major,
            w.data->'profile'->>'classYear' AS year, (w.data ? 'insider') AS insider, w.data->'pathTest' AS t
     FROM users u JOIN workspaces w ON w.user_id = u.id WHERE u.kind IN ('google','supabase') AND u.email <> ''
     ORDER BY lower(u.email), (w.data ? 'pathTest') DESC, u.created_at LIMIT 3000`,
  );
  const people: { email: string; name: string; major: string; year: string; why: TesterWhy; tester: boolean; test: PathTest | null }[] = [];
  for (const r of rows) {
    if (await isOwner({ kind: "google", email: String(r.email) })) continue; // the team checks it, but isn't a tester
    const why = await testerWhy(String(r.email), !!r.insider);
    const t = (r.t || null) as PathTest | null;
    if (!why && !t?.first && !s.off.includes(String(r.email))) continue;
    people.push({ email: String(r.email), name: String(r.name || ""), major: String(r.major || ""), year: String(r.year || ""), why, tester: !!why, test: t });
  }
  const accounts = new Set(rows.map((r) => String(r.email)));
  const answers = people.map((p) => p.test?.answer).filter(Boolean) as NonNullable<PathTest["answer"]>[];
  const secs = (v: PathVersion) => median(people.map((p) => p.test?.secs?.[v] || 0).filter((x) => x > 0));
  return {
    link: `https://${host}/path?tester=${await inviteCode(by)}`,
    applicants: applied.size, applicantsWithAccount: [...applied].filter((e) => accounts.has(e)).length,
    testers: people.filter((p) => p.tester).length,
    picks: { new: answers.filter((a) => a.pick === "new").length, before: answers.filter((a) => a.pick === "before").length, same: answers.filter((a) => a.pick === "same").length },
    medianSecs: { new: secs("new"), before: secs("before") },
    people,
  };
}
