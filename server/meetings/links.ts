// Notes apps the student connects (Dec 10, meeting notes into Tracker). Granola, Otter, Read AI and Fireflies each run an
// MCP server with OAuth sign-in, so one MCP client covers them all: the student signs in on the app's own page, Remy keeps
// an encrypted token (never a password) and reads recent meetings when they open Tracker. Fathom has no MCP; it sends each
// call to a private webhook link instead. Meetings wait in meeting_inbox (encrypted) until the student reviews them, and
// are deleted once read, dismissed, or after 14 days. Disconnecting deletes the token and everything pulled in.
import crypto from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { auth, type OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import { NOTE_TOOLS, type InboxMeeting, type NotesTool } from "@shared/meetingNotes";
import { q, q1 } from "../platform/sql";

// Tokens and notes are encrypted at rest, so a copy of the database alone can't read anyone's meetings.
const secret = () => process.env.MEETINGS_SECRET || process.env.GCAL_CLIENT_SECRET || process.env.CRON_SECRET || (process.env.NODE_ENV === "production" ? "" : "remy-dev-only");
export const linksReady = () => !!secret();
const key = () => crypto.createHash("sha256").update("remy-meetings:" + secret()).digest();
export function seal(s: string) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(), iv);
  return Buffer.concat([iv, c.update(s, "utf8"), c.final(), c.getAuthTag()]).toString("base64");
}
export function unseal(s: string) {
  const b = Buffer.from(s, "base64");
  const d = crypto.createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(b.length - 16));
  return Buffer.concat([d.update(b.subarray(12, b.length - 16)), d.final()]).toString("utf8");
}

type Data = { client?: any; tokens?: any; verifier?: string; state?: string; secret?: string };
type Row = { data: string; connected: boolean; hook: string | null; pulled_at: string | null };
const row = async (userId: string, tool: string) => (await q1("SELECT data, connected, hook, pulled_at FROM meeting_links WHERE user_id=$1 AND tool=$2", [userId, tool])) as Row | undefined;
const read = (r?: Row): Data => { try { return r ? JSON.parse(unseal(r.data)) : {}; } catch { return {}; } };
async function write(userId: string, tool: string, d: Data, connected?: boolean) {
  await q(`INSERT INTO meeting_links (user_id, tool, data, connected) VALUES ($1,$2,$3,$4)
           ON CONFLICT (user_id, tool) DO UPDATE SET data=EXCLUDED.data, connected=COALESCE($5::boolean, meeting_links.connected)`,
    [userId, tool, seal(JSON.stringify(d)), !!connected, connected ?? null]);
}

/** What the Connect screen shows: every tool, whether it's connected, and when Remy last looked. */
export async function sources(userId: string) {
  const rows = await q("SELECT tool, connected, pulled_at, hook FROM meeting_links WHERE user_id=$1", [userId]);
  return NOTE_TOOLS.map((t) => { const r = rows.find((x: any) => x.tool === t.key); return { key: t.key, label: t.label, what: t.what, how: t.how, connected: !!r?.connected, checkedAt: r?.pulled_at ? new Date(r.pulled_at).toISOString() : "" }; });
}

/** The OAuth client Remy registers with each app (Dynamic Client Registration) and the token it keeps, per student. */
function provider(userId: string, tool: NotesTool, redirect: string, onRedirect: (u: URL) => void): OAuthClientProvider {
  let cache: Data | null = null;
  const get = async () => (cache ||= read(await row(userId, tool)));
  const put = async (patch: Data, connected?: boolean) => { cache = { ...(await get()), ...patch }; await write(userId, tool, cache, connected); };
  return {
    get redirectUrl() { return redirect; },
    get clientMetadata() { return { client_name: "Remy", client_uri: "https://remyai.org", redirect_uris: [redirect], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" }; },
    state: async () => { const s = crypto.randomBytes(18).toString("base64url"); await put({ state: s }); return s; },
    clientInformation: async () => (await get()).client,
    saveClientInformation: async (client) => put({ client }),
    tokens: async () => (await get()).tokens,
    saveTokens: async (tokens) => put({ tokens, verifier: undefined, state: undefined }, true),
    redirectToAuthorization: (u) => onRedirect(u),
    saveCodeVerifier: async (verifier) => put({ verifier }),
    codeVerifier: async () => { const v = (await get()).verifier; if (!v) throw new Error("No sign-in in progress"); return v; },
  };
}
const urlOf = (tool: NotesTool) => NOTE_TOOLS.find((t) => t.key === tool)!.url!;

/** Starts sign-in with the app: the URL of its consent page. */
export async function startLink(userId: string, tool: NotesTool, redirect: string): Promise<string> {
  let to = "";
  const r = await auth(provider(userId, tool, redirect, (u) => { to = u.toString(); }), { serverUrl: urlOf(tool) });
  if (r === "AUTHORIZED" && !to) return ""; // already connected
  return to;
}
/** The app sent the student back with a code: swap it for a token. false when the state doesn't match. */
export async function finishLink(userId: string, tool: NotesTool, redirect: string, code: string, state: string): Promise<boolean> {
  const d = read(await row(userId, tool));
  if (!d.state || !state || d.state.length !== state.length || !crypto.timingSafeEqual(Buffer.from(d.state), Buffer.from(state))) return false;
  const r = await auth(provider(userId, tool, redirect, () => {}), { serverUrl: urlOf(tool), authorizationCode: code });
  return r === "AUTHORIZED";
}
/** Forgets the app: the token, the Fathom link, and every meeting pulled from it. */
export async function unlink(userId: string, tool: NotesTool) {
  await q("DELETE FROM meeting_links WHERE user_id=$1 AND tool=$2", [userId, tool]);
  await q("DELETE FROM meeting_inbox WHERE user_id=$1 AND source=$2", [userId, tool]);
}

// ---------- Reading recent meetings through MCP ----------
type Tool = { name: string; inputSchema?: { properties?: Record<string, any>; required?: string[] } };
type Caller = { listTools(): Promise<{ tools: Tool[] }>; callTool(p: { name: string; arguments: Record<string, unknown> }): Promise<any> };
export type Pulled = { extId: string; title: string; on: string; minutes?: number; text: string };

const LIST = ["list_meetings", "search_meetings", "fireflies_get_transcripts", "get_transcripts", "list_transcripts", "search"];
const GET = ["get_meeting_by_id", "get_meetings", "get_meeting_transcript", "fireflies_get_transcript", "fireflies_fetch", "get_transcript", "fetch"];
const pick = (tools: Tool[], names: string[]) => names.map((n) => tools.find((t) => t.name === n)).find(Boolean);
/** Arguments for a tool from its schema: dates from `since`, a plain search, a small limit. */
export function argsFor(t: Tool, since: string, id?: string): Record<string, unknown> {
  const a: Record<string, unknown> = {};
  for (const [k, s] of Object.entries(t.inputSchema?.properties || {})) {
    const n = k.toLowerCase();
    if (id !== undefined && /(^|_)ids?$|meeting_?ids?|transcript_?id|^id$/.test(n)) a[k] = s?.type === "array" ? [id] : id;
    else if (id === undefined && /(from|start|since|after)/.test(n) && /(date|time|_at|after|since)/.test(n)) a[k] = s?.format === "date" || /date/.test(n) ? since : `${since}T00:00:00Z`;
    else if (id === undefined && /^(query|q|keyword|search)$/.test(n)) a[k] = "meetings in the last 3 days";
    else if (id === undefined && /^(limit|page_size|max_results|count)$/.test(n)) a[k] = 10;
  }
  return a;
}
const textOf = (res: any): string => (res?.structuredContent ? JSON.stringify(res.structuredContent) : "") || (Array.isArray(res?.content) ? res.content.filter((c: any) => c?.type === "text").map((c: any) => c.text).join("\n") : "");
const dateOf = (v: unknown) => { const t = Date.parse(String(v || "")); return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : ""; };

/** The meetings a list tool returned: JSON objects (Read AI, Otter, Fireflies) or Granola's XML tags. */
export function itemsOf(text: string): { id: string; title: string; on: string; minutes?: number; body?: string }[] {
  const out: { id: string; title: string; on: string; minutes?: number; body?: string }[] = [];
  try {
    const walk = (v: any) => {
      if (Array.isArray(v)) return v.forEach(walk);
      if (!v || typeof v !== "object") return;
      const id = v.id ?? v.meeting_id ?? v.transcript_id ?? v.ulid;
      const title = v.title ?? v.name ?? v.meeting_title;
      if (id && typeof title === "string") {
        const s = Date.parse(v.start_time ?? v.startTime ?? v.date ?? v.created_at ?? v.start ?? ""), e = Date.parse(v.end_time ?? v.endTime ?? v.end ?? "");
        const dur = Number(v.duration ?? v.duration_minutes);
        out.push({ id: String(id), title, on: dateOf(v.start_time ?? v.startTime ?? v.date ?? v.created_at ?? v.start), minutes: Number.isFinite(s) && Number.isFinite(e) && e > s ? Math.round((e - s) / 60_000) : dur > 0 && dur < 600 ? Math.round(dur) : undefined,
          body: typeof v.summary === "string" || typeof v.transcript === "string" || typeof v.text === "string" ? [v.summary, v.transcript, v.text].filter((x) => typeof x === "string").join("\n\n") : undefined });
        return;
      }
      Object.values(v).forEach(walk);
    };
    walk(JSON.parse(text));
    if (out.length) return out;
  } catch { /* not JSON */ }
  for (const m of text.matchAll(/<meeting\b([^>]*)>/g)) {
    const attr = (k: string) => (m[1].match(new RegExp(`\\b${k}="([^"]*)"`)) || [])[1] || "";
    if (attr("id")) out.push({ id: attr("id"), title: attr("title") || "Meeting", on: dateOf(attr("meeting_at") || attr("date") || attr("created_at")) });
  }
  return out;
}

/** Meetings since `since` from one connected app, through its MCP tools, with each one's notes text. */
export async function pullWith(c: Caller, since: string, seen: Set<string>, max = 5): Promise<Pulled[]> {
  const { tools } = await c.listTools();
  const list = pick(tools, LIST), get = pick(tools, GET);
  if (!list) return [];
  const items = itemsOf(textOf(await c.callTool({ name: list.name, arguments: argsFor(list, since) }))).filter((i) => (!i.on || i.on >= since) && !seen.has(i.id)).slice(0, max);
  const out: Pulled[] = [];
  for (const i of items) {
    let body = i.body || "";
    if (get && (!body || body.length < 200)) body = textOf(await c.callTool({ name: get.name, arguments: argsFor(get, since, i.id) }).catch(() => null)) || body;
    if (body.trim().length >= 40) out.push({ extId: i.id, title: i.title.slice(0, 120), on: i.on || since, minutes: i.minutes, text: body });
  }
  return out;
}

const DAY = 864e5;
/** Looks for new meetings in every connected app (at most every 10 minutes per student) and keeps them in the inbox. */
export async function pull(userId: string, redirect: string, now = Date.now()): Promise<{ added: number; failed: string[] }> {
  const rows = await q("SELECT tool, pulled_at FROM meeting_links WHERE user_id=$1 AND connected AND hook IS NULL", [userId]);
  let added = 0;
  const failed: string[] = [];
  for (const r of rows as { tool: NotesTool; pulled_at: string | null }[]) {
    if (r.pulled_at && now - Date.parse(r.pulled_at) < 10 * 60_000) continue;
    await q("UPDATE meeting_links SET pulled_at=now() WHERE user_id=$1 AND tool=$2", [userId, r.tool]);
    const since = new Date(now - 3 * DAY).toISOString().slice(0, 10);
    const transport = new StreamableHTTPClientTransport(new URL(urlOf(r.tool)), { authProvider: provider(userId, r.tool, redirect, () => {}) });
    const client = new Client({ name: "remy", version: "1.0.0" });
    try {
      await client.connect(transport);
      const seen = new Set((await q("SELECT ext_id FROM meeting_inbox WHERE user_id=$1 AND source=$2", [userId, r.tool])).map((x: any) => x.ext_id as string));
      for (const m of await pullWith(client as unknown as Caller, since, seen)) if (await keep(userId, r.tool, m)) added++;
    } catch (e: any) {
      console.error(`meeting notes pull failed (${r.tool}):`, e?.message);
      failed.push(r.tool);
      if (/unauthori[sz]ed|invalid_grant|401/i.test(String(e?.message))) await q("UPDATE meeting_links SET connected=false WHERE user_id=$1 AND tool=$2", [userId, r.tool]);
    } finally { await client.close().catch(() => {}); }
  }
  return { added, failed };
}

/** Saves one meeting in the inbox (encrypted). false when it was already there. */
export async function keep(userId: string, source: string, m: Pulled): Promise<boolean> {
  const r = await q(`INSERT INTO meeting_inbox (id, user_id, source, ext_id, title, on_date, minutes, body) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
                     ON CONFLICT (user_id, source, ext_id) DO NOTHING RETURNING id`,
    ["mt" + crypto.randomBytes(8).toString("hex"), userId, source, m.extId.slice(0, 200), m.title.slice(0, 120), m.on, m.minutes ?? null, seal(m.text.slice(0, 200_000))]);
  return r.length > 0;
}
/** Meetings waiting to be reviewed, newest first. Older than 14 days are deleted. */
export async function inbox(userId: string): Promise<InboxMeeting[]> {
  await q("DELETE FROM meeting_inbox WHERE created_at < now() - interval '14 days'");
  const rows = await q("SELECT id, source, title, on_date, minutes FROM meeting_inbox WHERE user_id=$1 AND body <> '' ORDER BY on_date DESC, created_at DESC LIMIT 20", [userId]);
  return rows.map((r: any) => ({ id: r.id, source: r.source, title: r.title, on: r.on_date, minutes: r.minutes ?? undefined }));
}
/** One inbox meeting's text, to read. Its text is wiped after (the row stays so the meeting isn't pulled again). */
export async function takeInbox(userId: string, id: string): Promise<(InboxMeeting & { text: string }) | null> {
  const r: any = await q1("SELECT id, source, title, on_date, minutes, body FROM meeting_inbox WHERE id=$1 AND user_id=$2 AND body <> ''", [id, userId]);
  if (!r) return null;
  return { id: r.id, source: r.source, title: r.title, on: r.on_date, minutes: r.minutes ?? undefined, text: unseal(r.body) };
}
export const doneInbox = (userId: string, id: string) => q("UPDATE meeting_inbox SET body='' WHERE id=$1 AND user_id=$2", [id, userId]);

// ---------- Fathom: a private webhook link per student ----------
/** Turns on Fathom with the student's API key: Remy creates the webhook in their Fathom account and keeps only its secret. */
export async function linkFathom(userId: string, apiKey: string, base: string): Promise<void> {
  const hook = crypto.randomBytes(24).toString("base64url");
  const r = await fetch("https://api.fathom.ai/external/v1/webhooks", {
    method: "POST", headers: { "X-Api-Key": apiKey.trim(), "Content-Type": "application/json" }, signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({ destination_url: `${base}/api/meetings/hook/${hook}`, triggered_for: ["my_recordings"], include_transcript: true, include_summary: true, include_action_items: true }),
  });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok || !j?.secret) throw Object.assign(new Error(r.status === 401 || r.status === 403 ? "Fathom didn't accept that API key. Copy it again from Fathom → Settings → API Access." : "Fathom didn't answer. Try again in a minute."), { status: 400 });
  await q(`INSERT INTO meeting_links (user_id, tool, data, connected, hook) VALUES ($1,'fathom',$2,true,$3)
           ON CONFLICT (user_id, tool) DO UPDATE SET data=EXCLUDED.data, connected=true, hook=EXCLUDED.hook`, [userId, seal(JSON.stringify({ secret: j.secret })), hook]);
}
/** Checks Fathom's signature (Standard Webhooks: HMAC-SHA256 of "id.timestamp.body", base64, secret after "whsec_"). */
export function fathomSigned(secretKey: string, headers: Record<string, string | undefined>, raw: Buffer, now = Date.now()): boolean {
  const id = headers["webhook-id"], ts = headers["webhook-timestamp"], sig = headers["webhook-signature"];
  if (!id || !ts || !sig || Math.abs(now / 1000 - Number(ts)) > 5 * 60) return false;
  const k = Buffer.from(secretKey.replace(/^whsec_/, ""), "base64");
  const want = crypto.createHmac("sha256", k).update(`${id}.${ts}.${raw.toString("utf8")}`).digest();
  return sig.split(" ").some((p) => { const b = Buffer.from(p.split(",")[1] || "", "base64"); return b.length === want.length && crypto.timingSafeEqual(b, want); });
}
/** The student a Fathom link belongs to, and its secret. */
export async function hookOwner(hook: string): Promise<{ userId: string; secret: string } | null> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(hook)) return null;
  const r: any = await q1("SELECT user_id, data FROM meeting_links WHERE hook=$1 AND connected", [hook]);
  const d = r && read(r);
  return d?.secret ? { userId: r.user_id, secret: d.secret } : null;
}
