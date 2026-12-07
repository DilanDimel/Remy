// Alumni who help students (Dec 7, Dilan): they join from an invite link, confirm their email with a code, fill a one-minute
// card and set how many students a month they'll take. They have no Remy account: a private key, kept on their device,
// opens their page again (a new email code gets a new key). Students see the cards; asking records the ask (so the
// monthly cap holds) and hands back the alum's email or LinkedIn so the question opens in the student's own mail app.
// Remy never sends for the student. Tables: migration 026.
import crypto from "node:crypto";
import { q, q1, tx } from "../platform/sql";
import { sha } from "../platform/db";
import { ALUM_CAPS, ALUM_HELPS, type AlumCard, type AlumMe, type AlumProfile } from "@shared/types";

const token = (n = 9) => crypto.randomBytes(n).toString("base64url");
const MONTH = "date_trunc('month', now())";
const fail = (message: string, status = 400): never => { throw Object.assign(new Error(message), { status }); };
const clip = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Cleans what an alum typed; "" for a field means they left it out. Throws a plain message when the card can't go live. */
export function cleanCard(b: any): AlumCard {
  const c: AlumCard = {
    name: clip(b?.name, 80), school: clip(b?.school, 120), year: clip(b?.year, 4).replace(/\D/g, ""), major: clip(b?.major, 80),
    title: clip(b?.title, 100), company: clip(b?.company, 100), city: clip(b?.city, 80),
    helps: (Array.isArray(b?.helps) ? b.helps : []).filter((h: unknown) => (ALUM_HELPS as readonly unknown[]).includes(h)),
    note: clip(b?.note, 240), reach: b?.reach === "linkedin" ? "linkedin" : "email", linkedin: clip(b?.linkedin, 200),
  };
  if (!c.name || !c.school) fail("Add your name and school.");
  if (!c.helps.length) fail("Pick at least one way you can help.");
  if (c.reach === "linkedin" && !/^(https?:\/\/)?([a-z]{2,3}\.)?linkedin\.com\/in\/[\w%-]+\/?$/i.test(c.linkedin)) fail("Paste your LinkedIn profile link (linkedin.com/in/...), or pick email.");
  return c;
}
const capOf = (n: unknown) => ((ALUM_CAPS as readonly number[]).includes(Number(n)) ? Number(n) : 3);
const cardOf = (s: string): AlumCard => { try { return JSON.parse(s); } catch { return {} as AlumCard; } };

// ---------- invite links ----------
export async function makeInvite(label: string, madeBy: string): Promise<string> {
  const t = token();
  await q("INSERT INTO alumni_invites (token, label, made_by) VALUES ($1,$2,$3)", [t, clip(label, 80), madeBy]);
  return t;
}
/** Someone opened an invite link: counts the open and says who it's from, or null for a link that doesn't exist. */
export async function openInvite(t: string): Promise<{ label: string } | null> {
  const r = await q1("UPDATE alumni_invites SET opens = opens + 1 WHERE token=$1 RETURNING label", [clip(t, 40)]);
  return r ? { label: String(r.label) } : null;
}
const inviteExists = async (t: string) => !!t && !!(await q1("SELECT 1 FROM alumni_invites WHERE token=$1", [t]));

// ---------- the alum's own page ----------
/** Their email is confirmed: find or start their page and hand back a fresh key (old keys stop working). */
export async function confirmAlum(email: string, invite: string): Promise<string> {
  const key = token(24), e = email.toLowerCase();
  const via = (await inviteExists(invite)) ? invite : "";
  await q(
    `INSERT INTO alumni (id, email, key_hash, via) VALUES ($1,$2,$3,$4)
     ON CONFLICT (email) DO UPDATE SET key_hash = EXCLUDED.key_hash, via = CASE WHEN alumni.via = '' THEN EXCLUDED.via ELSE alumni.via END, updated_at = now()`,
    ["al_" + token(), e, sha(key), via],
  );
  return key;
}
async function byKey(key: string) {
  const k = clip(key, 64);
  const r = k.length >= 20 ? await q1("SELECT * FROM alumni WHERE key_hash=$1", [sha(k)]) : undefined;
  if (!r) fail("This alumni page link has expired. Confirm your email again to open it.", 401);
  return r!;
}
export async function alumMe(key: string): Promise<AlumMe> {
  const r = await byKey(key);
  const asks = await q(`SELECT student, topic, at FROM alumni_asks WHERE alum_id=$1 ORDER BY at DESC LIMIT 20`, [r.id]);
  const month = await q1(`SELECT count(*)::int AS n FROM alumni_asks WHERE alum_id=$1 AND at >= ${MONTH}`, [r.id]);
  const helped = await q1(`SELECT count(DISTINCT student_id)::int AS n FROM alumni_asks WHERE alum_id=$1`, [r.id]);
  const own = await q1("SELECT token FROM alumni_invites WHERE made_by=$1 ORDER BY created_at LIMIT 1", [r.id]);
  return {
    email: r.email, status: r.status, card: cardOf(r.card), cap: r.cap, thisMonth: month?.n ?? 0, helped: helped?.n ?? 0, invite: own?.token || "",
    asks: asks.map((a) => ({ student: String(a.student), topic: String(a.topic), at: new Date(a.at).toISOString() })),
  };
}
/** Saves their card. With an invite link they go live; without one an owner checks them first. */
export async function saveAlum(key: string, body: any): Promise<AlumMe> {
  const r = await byKey(key);
  const card = cleanCard(body?.card);
  const status = r.status === "new" ? (r.via ? "live" : "pending") : r.status;
  await q("UPDATE alumni SET card=$2, cap=$3, status=$4, updated_at=now() WHERE id=$1", [r.id, JSON.stringify(card), capOf(body?.cap), status]);
  // Their own link to pass to classmates and coworkers, made once.
  if (!(await q1("SELECT 1 FROM alumni_invites WHERE made_by=$1", [r.id]))) await makeInvite(`From ${card.name}`, r.id);
  return alumMe(key);
}
export async function pauseAlum(key: string, paused: boolean): Promise<AlumMe> {
  const r = await byKey(key);
  if (r.status === "live" || r.status === "paused") await q("UPDATE alumni SET status=$2, updated_at=now() WHERE id=$1", [r.id, paused ? "paused" : "live"]);
  return alumMe(key);
}
/** Deletes their page, card and asks. Their invite links stay so links already shared still open. */
export async function deleteAlum(key: string) {
  const r = await byKey(key);
  await q("DELETE FROM alumni WHERE id=$1", [r.id]);
}

// ---------- students ----------
/** Live alumni with asks left this month first. shortcut: one school (TCU) for now, filter by the student's school once a second school joins. */
export async function liveAlumni(): Promise<AlumProfile[]> {
  const rows = await q(
    `SELECT a.id, a.card, a.cap, (SELECT count(*)::int FROM alumni_asks k WHERE k.alum_id = a.id AND k.at >= ${MONTH}) AS used
     FROM alumni a WHERE a.status = 'live' ORDER BY a.created_at`,
  );
  return rows
    .map((r) => { const { linkedin: _, ...c } = cardOf(r.card); return { ...c, id: String(r.id), cap: r.cap, left: Math.max(0, r.cap - r.used) }; })
    .sort((a, b) => Number(b.left > 0) - Number(a.left > 0));
}
/** A student asks: counts toward the cap and returns where to write. The cap check and the insert are one step. */
export async function askAlum(alumId: string, studentId: string, student: string, topic: string): Promise<{ email: string; linkedin: string; name: string }> {
  return tx(async (run) => {
    const r = (await run("SELECT id, email, card, cap, status FROM alumni WHERE id=$1 FOR UPDATE", [clip(alumId, 40)]))[0];
    if (!r || r.status !== "live") return fail("This alum isn't taking questions right now.", 404);
    const used = (await run(`SELECT count(*)::int AS n FROM alumni_asks WHERE alum_id=$1 AND at >= ${MONTH}`, [r.id]))[0].n;
    const again = (await run(`SELECT 1 FROM alumni_asks WHERE alum_id=$1 AND student_id=$2 AND at >= ${MONTH}`, [r.id, studentId]))[0];
    if (!again && used >= r.cap) fail("They've helped all the students they can this month. Try them again next month.", 409);
    if (!again) await run("INSERT INTO alumni_asks (alum_id, student_id, student, topic) VALUES ($1,$2,$3,$4)", [r.id, studentId, clip(student, 80), clip(topic, 120)]);
    const c = cardOf(r.card);
    return { email: c.reach === "email" ? r.email : "", linkedin: c.reach === "linkedin" ? c.linkedin : "", name: c.name };
  });
}

// ---------- owners ----------
export async function alumniAdmin() {
  const invites = await q(`SELECT i.token, i.label, i.made_by, i.opens, i.created_at, (SELECT count(*)::int FROM alumni a WHERE a.via = i.token AND a.status <> 'new') AS joined
                           FROM alumni_invites i ORDER BY i.created_at DESC`);
  const people = await q(`SELECT a.id, a.email, a.status, a.via, a.card, a.cap, a.created_at, i.label AS via_label,
                            (SELECT count(*)::int FROM alumni_asks k WHERE k.alum_id = a.id AND k.at >= ${MONTH}) AS used,
                            (SELECT count(*)::int FROM alumni_asks k WHERE k.alum_id = a.id) AS asks
                          FROM alumni a LEFT JOIN alumni_invites i ON i.token = a.via ORDER BY a.created_at DESC`);
  const joined = people.filter((p) => p.status !== "new");
  return {
    funnel: { links: invites.length, opened: invites.reduce((n, i) => n + i.opens, 0), joined: joined.length, live: people.filter((p) => p.status === "live").length, asked: people.filter((p) => p.asks > 0).length },
    invites: invites.map((i) => ({ token: String(i.token), label: String(i.label), opens: i.opens, joined: i.joined, at: new Date(i.created_at).toISOString(), owners: String(i.made_by).includes("@") })),
    alumni: people.map((p) => { const c = cardOf(p.card); return { id: String(p.id), email: String(p.email), status: String(p.status), name: c.name || "", line: [c.school, c.year, c.company].filter(Boolean).join(" · "), via: p.via_label ? `Invite link: ${p.via_label}` : "No invite link", used: p.used, cap: p.cap, asks: p.asks }; }),
  };
}
/** Owners approve (live), pause or remove someone. */
export async function setAlumStatus(id: string, status: string) {
  if (status === "remove") return void (await q("DELETE FROM alumni WHERE id=$1", [id]));
  if (status !== "live" && status !== "paused") fail("Say live, paused or remove.");
  await q("UPDATE alumni SET status=$2, updated_at=now() WHERE id=$1 AND status <> 'new'", [id, status]);
}
