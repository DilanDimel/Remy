import crypto from "node:crypto";
import type { Me, Workspace } from "@shared/types";
import { deletePosthogPerson } from "./posthog";
import { jsonSafe, q, q1, tx } from "./sql";
import { r2Delete, r2Get, r2Put, r2Ready } from "./r2";
import { SizedCache } from "./sizedCache";
import { copyAll, deleteCopy, forgetCopy, jobsFromTable, jobsMode, primeJobs, syncJobs, type Written } from "./studentJobs";

export const nowIso = () => new Date().toISOString();
export { uid } from "./ids";
export const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

export function emptyWorkspace(): Workspace {
  return {
    version: 2,
    started: false,
    onboarding: { step: 0, done: false, answers: [], questions: [] },
    profile: {
      name: "", preferredName: "", email: "", applicationEmail: "", school: "", major: "", classYear: "",
      graduation: "", location: "", targetRoles: "", goals: "", interests: "", workAuth: "", relocation: "",
      regions: "", opportunityTypes: "", gpa: "", minors: "", timeline: "", avoid: "", dreamEmployers: "", path: "", goal: "", constraints: "", tried: "", worries: "", degreeFirst: "",
    },
    imports: [],
    memory: [],
    jobs: [],
    savedJobIds: [],
    fits: {},
    hiddenJobIds: [],
    jobFeedback: {},
    jobFeedbackVersion: 0,
    applications: [],
    tracker: [],
    inbox: [],
    suggestions: [],
    tasks: [],
    calendar: [],
    contacts: [],
    outreach: [],
    chat: [],
    aiLog: [],
    incidents: [],
    settings: { theme: "system", assistantOpen: true, navCollapsed: false, notify: { deadlines: true, statusChanges: true, weeklyPlan: false } },
    updatedAt: nowIso(),
  };
}

export async function ensureUser(me: Me) {
  // New user: insert. Signed-in user: keep name, email and photo current. Guests never change.
  await q(
    `INSERT INTO users (id, kind, email, name, picture) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, name = EXCLUDED.name, picture = EXCLUDED.picture
     WHERE users.kind IN ('google','supabase')`,
    [me.id, me.kind, me.email, me.name, me.picture],
  );
}
export async function getUser(id: string): Promise<Me | null> {
  const r = await q1("SELECT id, kind, email, name, picture, school_email FROM users WHERE id=$1", [id]);
  return r ? { id: r.id, kind: r.kind, email: r.email, name: r.name, picture: r.picture, ...(r.school_email ? { schoolEmail: r.school_email } : {}) } : null;
}

// ---------- email sign-in codes ----------
/** Stores a new sign-in code for an email (replacing any pending one) and returns it to be emailed. */
export async function newSigninCode(email: string): Promise<string> {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  const e = email.toLowerCase();
  await q(
    `INSERT INTO signin_codes (email, code_hash, expires_at, tries) VALUES ($1,$2,$3,0)
     ON CONFLICT (email) DO UPDATE SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at, tries = 0`,
    [e, sha("signin:" + e + ":" + code), new Date(Date.now() + CODE_MINUTES * 60_000)],
  );
  return code;
}
/** Checks a sign-in code; "ok" uses it up. Five wrong tries or ten minutes and it's gone. */
export async function checkSigninCode(email: string, code: string): Promise<"ok" | "wrong" | "expired" | "none"> {
  const e = email.toLowerCase();
  return tx(async (run) => {
    const r = (await run("SELECT code_hash, expires_at, tries FROM signin_codes WHERE email=$1 FOR UPDATE", [e]))[0];
    if (!r) return "none";
    if (new Date(r.expires_at).getTime() < Date.now() || r.tries >= MAX_TRIES) {
      await run("DELETE FROM signin_codes WHERE email=$1", [e]);
      return "expired";
    }
    if (sha("signin:" + e + ":" + code) !== r.code_hash) {
      await run("UPDATE signin_codes SET tries = tries + 1 WHERE email=$1", [e]);
      return "wrong";
    }
    await run("DELETE FROM signin_codes WHERE email=$1", [e]);
    return "ok";
  });
}
/** The signed-in account that already uses this email (the most recently active one), if any. */
export async function userByEmail(email: string): Promise<Me | null> {
  const r = await q1(
    `SELECT u.id FROM users u LEFT JOIN workspaces w ON w.user_id = u.id
     WHERE lower(u.email) = lower($1) AND u.kind IN ('google','supabase') ORDER BY w.updated_at DESC NULLS LAST LIMIT 1`,
    [email],
  );
  return r ? getUser(String(r.id)) : null;
}

/** Who a provider-verified sign-in (Google, LinkedIn) opens: the account already using that email, with the provider's
 *  name and photo where it has none, else the provider's own new account. One email, one account. */
export async function accountFor(me: Me): Promise<Me> {
  const found = me.email ? await userByEmail(me.email) : null;
  return found ? { ...found, name: found.name || me.name, picture: found.picture || me.picture } : me;
}

// ---------- school email verification ----------
const CODE_MINUTES = 10;
const MAX_TRIES = 5;
const codeHash = (userId: string, code: string) => sha(userId + ":" + code);

/** Who already verified this school email, if anyone. */
export async function schoolEmailOwner(email: string): Promise<string | null> {
  const r = await q1("SELECT id FROM users WHERE lower(school_email) = lower($1)", [email]);
  return r ? r.id : null;
}
/** Stores a new code (replacing any pending one) and returns it to be emailed. */
export async function newSchoolCode(userId: string, email: string): Promise<string> {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  await q(
    `INSERT INTO school_email_codes (user_id, email, code_hash, expires_at, tries) VALUES ($1,$2,$3,$4,0)
     ON CONFLICT (user_id) DO UPDATE SET email = EXCLUDED.email, code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at, tries = 0`,
    [userId, email.toLowerCase(), codeHash(userId, code), new Date(Date.now() + CODE_MINUTES * 60_000)],
  );
  return code;
}
/** Checks a code. "ok" marks the school email verified and uses the code up. */
export async function checkSchoolCode(userId: string, code: string): Promise<{ result: "ok" | "wrong" | "expired" | "none" | "taken"; email?: string }> {
  return tx(async (run) => {
    const r = (await run("SELECT email, code_hash, expires_at, tries FROM school_email_codes WHERE user_id=$1 FOR UPDATE", [userId]))[0];
    if (!r) return { result: "none" };
    if (new Date(r.expires_at).getTime() < Date.now() || r.tries >= MAX_TRIES) {
      await run("DELETE FROM school_email_codes WHERE user_id=$1", [userId]);
      return { result: "expired" };
    }
    if (codeHash(userId, code) !== r.code_hash) {
      await run("UPDATE school_email_codes SET tries = tries + 1 WHERE user_id=$1", [userId]);
      return { result: "wrong" };
    }
    const owner = (await run("SELECT id FROM users WHERE lower(school_email) = lower($1) AND id <> $2", [r.email, userId]))[0];
    if (owner) return { result: "taken" };
    await run("UPDATE users SET school_email=$2, school_email_at=now() WHERE id=$1", [userId, r.email]);
    await run("DELETE FROM school_email_codes WHERE user_id=$1", [userId]);
    return { result: "ok", email: r.email };
  });
}
export async function removeSchoolEmail(userId: string) {
  await q("UPDATE users SET school_email=NULL, school_email_at=NULL WHERE id=$1", [userId]);
}

export async function createSession(userId: string) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expires = Date.now() + 1000 * 60 * 60 * 24 * 30;
  await q("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1,$2,$3)", [sha(token), userId, new Date(expires)]);
  return { token, expires };
}
export async function sessionUser(token: string): Promise<string | null> {
  const r = await q1("SELECT user_id FROM sessions WHERE token_hash=$1 AND expires_at > now()", [sha(token)]);
  return r ? r.user_id : null;
}
export async function deleteSession(token: string) {
  await q("DELETE FROM sessions WHERE token_hash=$1", [sha(token)]);
}

function fromStored(data: any): Workspace {
  if (!data || data.version !== 2) return emptyWorkspace();
  // forward-fill any keys added later
  const empty = emptyWorkspace();
  const ws: Workspace = { ...empty, ...data, profile: { ...empty.profile, ...data.profile }, settings: { ...empty.settings, ...data.settings } };
  // Sample contacts/emails and the old TCU alumni list (no permission to use it) were removed; drop any saved copies.
  const gone = (c: { id: string; label?: string }) => c.id.startsWith("alum-") || c.label === "Demo data";
  ws.outreach = ws.outreach.filter((o) => !ws.contacts.some((c) => c.id === o.contactId && gone(c)));
  ws.contacts = ws.contacts.filter((c) => !gone(c));
  ws.inbox = ws.inbox.filter((m) => m.label !== "Sample email");
  // Accounts made before "Match device" stored "light" without anyone choosing it.
  if (ws.settings.theme === "light" && !ws.settings.themeChosen) ws.settings.theme = "system";
  ws.jobFeedback ||= {};
  ws.jobFeedbackVersion = Number.isSafeInteger(ws.jobFeedbackVersion) ? ws.jobFeedbackVersion : 0;
  return ws;
}
// Every request reads the student's workspace (up to ~1.5 MB, mostly saved openings), and Supabase bills each byte read
// as data transfer. So the server keeps the last copy it read or wrote and downloads it again only when the row's
// updated_at changed (another server, or a write it didn't make). Copies older than a day are read fresh (not hourly:
// the hourly background jobs read every workspace). A hand edit in the database must set updated_at = now().
// Capped by bytes too: 200 copies of workspaces up to 1.5 MB held over a GB of heap and set off DigitalOcean's memory
// alert (Nov 28). 40 MB of JSON is about 200 MB in memory, still every recently active student.
const cache = new SizedCache<{ v: string; data: any; at: number }>(200, 40_000_000);
const CACHE_MS = 24 * 60 * 60_000;
// On Render the copies are also kept, encrypted, in a private Cloudflare R2 bucket (./r2.ts), so a deploy (dozens a
// day) doesn't re-download every workspace. They're still checked against updated_at before use, so a stale copy is never served.
// shortcut: files are removed only when an account or workspace is deleted; add an R2 lifecycle rule if the bucket grows.
const cacheName = (userId: string) => `ws/${sha(userId)}`;
/** For the memory log: workspaces kept and their JSON size. */
export const workspaceCacheStats = () => ({ count: cache.size, mb: Math.round(cache.bytes / 1e6) });
function remember(userId: string, v: string, data: any, at = Date.now(), share = true, bytes?: number) {
  cache.set(userId, { v, data, at }, bytes);
  if (share) r2Put(cacheName(userId), { v, at, data });
}
async function fromShared(userId: string) {
  if (!r2Ready() || cache.has(userId)) return;
  const f = await r2Get(cacheName(userId));
  if (f?.v && !cache.has(userId)) remember(userId, f.v, f.data, f.at, false);
}
function forget(userId: string) {
  cache.delete(userId);
  r2Delete(cacheName(userId));
}
const parse = (d: any) => (typeof d === "string" ? JSON.parse(d) : d);
// Taken before the query: another request may replace the entry while this one waits.
const cached = async (userId: string) => { await fromShared(userId); const c = cache.get(userId); return c && Date.now() - c.at < CACHE_MS ? c : { v: "", data: null }; };
/** The stored JSON (never mutate it): the cached copy when the row is unchanged, else downloaded and cached. */
async function readStored(run: typeof q, userId: string, lock = ""): Promise<any> {
  const c = await cached(userId);
  const r = (await run(`SELECT updated_at::text AS v, CASE WHEN updated_at::text = $2 THEN NULL ELSE data END AS data FROM workspaces WHERE user_id=$1 ${lock}`, [userId, c.v]))[0];
  if (!r) { forget(userId); return null; }
  if (c.v && r.v === c.v) return c.data;
  const data = parse(r.data);
  remember(userId, r.v, data);
  return data;
}
export async function loadWorkspace(userId: string): Promise<Workspace> {
  const ws = fromStored(structuredClone(await readStored(q, userId)));
  // The student_jobs switch on 'owners': owners' openings come from their own table (server/platform/studentJobs.ts).
  const fromTable = await jobsFromTable(userId);
  if (fromTable) ws.jobs = fromTable;
  return ws;
}
/** The hourly copy into student_jobs (when its switch is on): a few accounts not copied yet, each under its workspace
 *  row lock so a save can't slip in between. Workspaces are read through the cache, like the other hourly jobs. */
export async function copyJobsBatch(limit = 10): Promise<number> {
  if ((await jobsMode()) === "off") return 0;
  const ids = await q(
    `SELECT w.user_id AS id FROM workspaces w LEFT JOIN student_jobs_state s ON s.user_id = w.user_id
     WHERE s.user_id IS NULL ORDER BY w.updated_at DESC LIMIT $1`, [limit]);
  for (const { id } of ids)
    primeJobs(String(id), await tx(async (run): Promise<Written> => {
      const data = await readStored(run, String(id), "FOR UPDATE");
      return data ? copyAll(run, String(id), data.jobs) : undefined;
    }));
  return ids.length;
}
export async function hasWorkspace(userId: string) {
  return !!(await q1("SELECT 1 FROM workspaces WHERE user_id=$1", [userId]));
}
// Postgres can't store the NUL character in JSON, and pasted or uploaded text sometimes contains it.
const noNul = jsonSafe;
function trimForSave(ws: Partial<Workspace>) {
  if (ws.aiLog && ws.aiLog.length > 300) ws.aiLog = ws.aiLog.slice(-300);
  if (ws.chat && ws.chat.length > 200) ws.chat = ws.chat.slice(-200);
}
/** Replaces the whole stored workspace. */
export async function saveWorkspace(userId: string, ws: Workspace) {
  ws.updatedAt = nowIso();
  trimForSave(ws);
  const data = JSON.stringify(ws, noNul);
  if (data.length > 4_000_000) throw Object.assign(new Error("Workspace is too large."), { status: 413 });
  const r = await q1(
    `INSERT INTO workspaces (user_id, data, updated_at) VALUES ($1, $2::jsonb, now())
     ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now() RETURNING updated_at::text AS v`,
    [userId, data],
  );
  remember(userId, r!.v, JSON.parse(data), undefined, true, data.length);
  await forgetCopy(userId); // rare (sign-in merges): the hourly copy redoes this account's student_jobs
}
/** Writes only the given top-level sections, merged into what's stored in one statement,
 *  so two requests saving different sections at the same moment both keep their changes.
 *  Returns the full stored workspace after the merge. */
export async function saveSections(userId: string, sections: Partial<Workspace>): Promise<Workspace> {
  const patch = { ...sections, updatedAt: nowIso() } as Partial<Workspace>;
  trimForSave(patch);
  const json = JSON.stringify(patch, noNul);
  if (json.length > 4_000_000) throw Object.assign(new Error("Workspace is too large."), { status: 413 });
  const base = JSON.stringify({ ...emptyWorkspace(), ...patch }, noNul);
  // The merged row comes back only when our cached copy isn't the version this save started from;
  // otherwise the merge is done here, and nothing large crosses the network.
  const c = await cached(userId);
  const sql =
    `WITH old AS (SELECT updated_at::text AS v FROM workspaces WHERE user_id=$1 FOR UPDATE)
     INSERT INTO workspaces (user_id, data, updated_at) VALUES ($1, $2::jsonb, now())
     ON CONFLICT (user_id) DO UPDATE SET data = workspaces.data || $3::jsonb, updated_at = now()
     RETURNING updated_at::text AS v, CASE WHEN (SELECT v FROM old) = $4 THEN NULL ELSE data END AS data`;
  const args = [userId, base, json, c.v];
  // With the student_jobs switch on, openings are also written there in the same transaction, under the row lock.
  let wrote: Written;
  const r = "jobs" in sections && (await jobsMode()) !== "off"
    ? await tx(async (run) => {
        const row = (await run(sql, args))[0];
        const after = row.data == null ? patch.jobs : parse(row.data).jobs;
        wrote = await syncJobs(run, userId, row.data == null ? c.data?.jobs : null, after);
        return row;
      })
    : await q1(sql, args);
  primeJobs(userId, wrote); // after the commit
  const stored = r!.data == null ? { ...c.data, ...JSON.parse(json) } : parse(r!.data);
  const bytes = JSON.stringify(stored).length;
  remember(userId, r!.v, stored, undefined, true, bytes);
  if (bytes > 4_000_000) throw Object.assign(new Error("Workspace is too large."), { status: 413 });
  return fromStored(structuredClone(stored));
}
export async function deleteWorkspace(userId: string) {
  forget(userId);
  await deleteCopy(userId);
  await q("DELETE FROM workspaces WHERE user_id=$1", [userId]);
  await q("DELETE FROM files WHERE user_id=$1", [userId]);
}
/** Everything stored about a user: workspace, files, AI usage, sessions and the account row. */
/** Read and edit one owner's current workspace under a database row lock.
 * Feedback edits use this so simultaneous ratings never replace each other's entries. */
export async function editWorkspace(userId: string, edit: (ws: Workspace) => void): Promise<Workspace> {
  let wrote: Written;
  const out = await tx(async (run) => {
    const row = await readStored(run, userId, "FOR UPDATE");
    const ws = fromStored(structuredClone(row));
    const before = new Map(Object.entries(ws).map(([key, value]) => [key, JSON.stringify(value)]));
    edit(ws);
    if (JSON.stringify(ws.jobFeedback) !== before.get("jobFeedback"))
      ws.jobFeedbackVersion = (ws.jobFeedbackVersion || 0) + 1;
    const changed = Object.fromEntries(Object.entries(ws).filter(([key, value]) => key !== "updatedAt" && JSON.stringify(value) !== before.get(key)));
    if (!Object.keys(changed).length) return ws;
    if (!row) throw Object.assign(new Error("Workspace not found."), { status: 404 });
    ws.updatedAt = nowIso();
    if (JSON.stringify(ws, noNul).length > 4_000_000)
      throw Object.assign(new Error("Workspace is too large."), { status: 413 });
    const patch = JSON.stringify({ ...changed, updatedAt: ws.updatedAt }, noNul);
    const up = await run("UPDATE workspaces SET data = data || $2::jsonb, updated_at = now() WHERE user_id=$1 RETURNING updated_at::text AS v", [userId, patch]);
    if ("jobs" in changed) wrote = await syncJobs(run, userId, row.jobs, ws.jobs);
    remember(userId, up[0].v, { ...row, ...JSON.parse(patch) });
    return ws;
  });
  primeJobs(userId, wrote); // after the commit
  return out;
}
/** This account plus every other signed-in account with the same sign-in email (an older Google or email-code sign-in
 *  of the same student). "Delete my account" removes them all, or the next Google sign-in lands in the old one. */
export async function accountsWithEmail(userId: string): Promise<string[]> {
  const rows = await q(
    `SELECT o.id FROM users u JOIN users o ON lower(o.email) = lower(u.email) AND o.kind IN ('google','supabase')
     WHERE u.id = $1 AND u.kind IN ('google','supabase') AND coalesce(u.email, '') <> ''`,
    [userId],
  );
  return [...new Set([userId, ...rows.map((r) => String(r.id))])];
}
export async function deleteAccount(userId: string) {
  const u = await q1("SELECT email, school_email FROM users WHERE id=$1", [userId]);
  const email = String(u?.email || "").trim().toLowerCase();
  // Also the verified school email: a beta application made with it goes too, even when they sign in with Gmail.
  const emails = [...new Set([email, String(u?.school_email || "").trim().toLowerCase()].filter(Boolean))];
  await tx(async (run) => {
    // Everything that identifies the student: their feedback and error reports, and (by email) their Founding Cohort
    // application and place on the beta list, so "Delete everything" leaves nothing behind.
    await run("DELETE FROM error_reports WHERE user_id=$1", [userId]);
    for (const e of emails) {
      await run("DELETE FROM beta_applications WHERE lower(email)=$1", [e]);
      await run("DELETE FROM beta_list WHERE lower(email)=$1", [e]);
      await run("DELETE FROM signin_codes WHERE lower(email)=$1", [e]);
    }
    // Their alumni asks, questions (with the answers routed to them), referral asks and helper card. Not tied to users by a
    // key, so they'd outlive the account; an invite link they shared keeps working, without their name on it.
    await run("DELETE FROM alumni_asks WHERE student_id=$1", [userId]);
    await run("DELETE FROM alumni_referrals WHERE student_id=$1", [userId]);
    await run("DELETE FROM alumni_questions WHERE student_id=$1", [userId]);
    await run("DELETE FROM alumni_routes WHERE who=$1", [userId]);
    await run("DELETE FROM alumni_helpers WHERE student_id=$1", [userId]);
    await run("DELETE FROM chat_threads WHERE student_id=$1 OR helper_id=$1", [userId]); // their chats, messages and reports (cascade)
    await run("DELETE FROM chat_age WHERE student_id=$1", [userId]);
    await run("UPDATE alumni_invites SET label='', made_by='' WHERE made_by=$1", [userId]);
    forget(userId);
    await run("DELETE FROM workspaces WHERE user_id=$1", [userId]);
    await run("DELETE FROM files WHERE user_id=$1", [userId]);
    await run("DELETE FROM ai_usage WHERE user_id=$1", [userId]);
    await run("DELETE FROM student_events WHERE user_id=$1", [userId]);
    await run("DELETE FROM sessions WHERE user_id=$1", [userId]);
    await run("DELETE FROM users WHERE id=$1", [userId]);
    // So a restore from an older backup deletes this account again (backup.ts deleteAgain).
    await run("INSERT INTO deleted_accounts (id_hash) VALUES ($1) ON CONFLICT DO NOTHING", [idHash(userId)]);
  });
  // Their analytics too (events and masked replays in PostHog), as the Privacy page promises.
  void deletePosthogPerson([userId]);
}
/** One-way hash of an account id: what deleted_accounts keeps instead of the id. */
export const idHash = (userId: string) => crypto.createHash("sha256").update(userId).digest("hex");
/** Signed-in students who visited on or after `since` (YYYY-MM-DD), filtered in the database so background jobs
 *  don't load every account. `setupDone` also requires finished setup. Longest-waiting search first. */
export async function recentStudents(since: string, setupDone = false): Promise<{ id: string; email: string; kind: string; name: string }[]> {
  return (await q(
    `SELECT u.id, u.email, u.kind, u.name FROM users u JOIN workspaces w ON w.user_id = u.id
     WHERE u.kind IN ('google','supabase')
       AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(w.data->'visits') = 'array' THEN w.data->'visits' ELSE '[]'::jsonb END) v WHERE v >= $1)
       AND (NOT $2::boolean OR COALESCE(w.data->'onboarding'->>'done', 'false') = 'true')
     ORDER BY COALESCE(w.data->>'openingsCheckedAt', '') ASC, u.id`,
    [since, setupDone],
  )) as { id: string; email: string; kind: string; name: string }[];
}
/** Removes expired sessions and guest accounts untouched for `days` days. Returns how many guests were removed. */
export async function cleanupOld(days = 30) {
  await q("DELETE FROM sessions WHERE expires_at < now()");
  // Codes nobody came back for (they're only removed on a retry otherwise).
  await q("DELETE FROM signin_codes WHERE expires_at < now()");
  await q("DELETE FROM school_email_codes WHERE expires_at < now()");
  // Past the oldest backup (8 weekly full copies = 56 days), the deletion record isn't needed any more.
  await q("DELETE FROM deleted_accounts WHERE deleted_at < now() - interval '70 days'");
  const stale = await q(
    `SELECT u.id FROM users u LEFT JOIN workspaces w ON w.user_id = u.id
     WHERE u.kind = 'guest' AND COALESCE(w.updated_at, u.created_at) < now() - make_interval(days => $1::int)`,
    [days],
  );
  for (const { id } of stale) await deleteAccount(id);
  return stale.length;
}

// Guests are free to create, so they get a smaller daily allowance, and the whole
// site has a daily budget so scripted accounts can't drain the shared AI quota.
const SITE_DAILY_AI = Number(process.env.OR_AI_DAILY_BUDGET) || 1500;
export async function aiAllowed(userId: string, guest = false, heavy?: { kind: string; max: number; message: string }): Promise<{ ok: boolean; message?: string }> {
  await q("DELETE FROM ai_usage WHERE at < now() - interval '1 day'");
  const r = await q1(
    `SELECT COUNT(*)::int AS site,
            COUNT(*) FILTER (WHERE user_id = $1)::int AS day,
            COUNT(*) FILTER (WHERE user_id = $1 AND at > now() - interval '1 minute')::int AS recent,
            COUNT(*) FILTER (WHERE user_id = $1 AND kind = $2 AND kind <> '')::int AS heavy
     FROM ai_usage`,
    [userId, heavy?.kind || ""],
  );
  if (r!.site >= SITE_DAILY_AI) return { ok: false, message: "Remy's AI has reached today's limit for the whole site. It resets within 24 hours; everything else still works." };
  const dayMax = guest ? 40 : 120;
  if (r!.day >= dayMax) return { ok: false, message: guest ? "Guest workspaces get 40 AI requests a day. Sign in to get more." : "Daily AI limit reached for this account (120 requests per 24 hours)." };
  if (r!.recent >= 12) return { ok: false, message: "That was a lot of AI requests at once. Please wait a minute and try again." };
  if (heavy && r!.heavy >= heavy.max) return { ok: false, message: heavy.message };
  await q("INSERT INTO ai_usage (user_id, kind) VALUES ($1, $2)", [userId, heavy?.kind || ""]);
  return { ok: true };
}

// Original uploaded files (the base resume), kept so students can preview and
// download exactly what they uploaded. One per kind per user.
export async function saveFile(userId: string, kind: string, name: string, mime: string, data: Buffer) {
  await q(
    `INSERT INTO files (user_id, kind, name, mime, data) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (user_id, kind) DO UPDATE SET name = EXCLUDED.name, mime = EXCLUDED.mime, data = EXCLUDED.data, at = now()`,
    [userId, kind, name, mime, data],
  );
}
export async function getFile(userId: string, kind: string): Promise<{ name: string; mime: string; data: Buffer } | null> {
  const r = await q1("SELECT name, mime, data FROM files WHERE user_id=$1 AND kind=$2", [userId, kind]);
  return r ? { name: r.name, mime: r.mime, data: Buffer.from(r.data) } : null;
}
export async function deleteFile(userId: string, kind: string) {
  await q("DELETE FROM files WHERE user_id=$1 AND kind=$2", [userId, kind]);
}
export async function deleteFiles(userId: string) {
  await q("DELETE FROM files WHERE user_id=$1", [userId]);
}
