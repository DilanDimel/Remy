import type { Workspace } from "@shared/types";
import { accessOf } from "@shared/features";
import { isOwner } from "../platform/admin";
import { releases } from "../platform/features";
import { loadWorkspace, recentStudents, saveSections } from "../platform/db";

// App push (the `push` switch, owners first): the channel ladder's time-sensitive lane, between in-app and email.
// Expo's push service is free (600 a second); it hands the message to Apple and Google. No key is needed for Expo
// itself; the app's Expo project holds the Apple and Google credentials (EAS).
const EXPO = "https://exp.host/--/api/v2/push/send";
export const isPushToken = (t: unknown): t is string => typeof t === "string" && /^Expo(nent)?PushToken\[[\w-]{10,200}\]$/.test(t);
export interface PushMessage { title: string; body: string; url?: string }
type Ticket = { status: "ok" | "error"; details?: { error?: string } };

/** Sends one message to every token. Returns how many Expo took and the tokens Apple or Google say are gone
 *  (the app was deleted), so the caller can forget them. */
export async function sendPush(tokens: string[], m: PushMessage, post: typeof fetch = fetch): Promise<{ ok: number; gone: string[] }> {
  const to = tokens.filter(isPushToken).slice(0, 100); // Expo's limit per request; a student has a few phones at most
  if (!to.length) return { ok: 0, gone: [] };
  const r = await post(EXPO, {
    method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(to.map((t) => ({ to: t, title: m.title, body: m.body, sound: "default", data: { url: m.url || "/" } }))),
  });
  if (!r.ok) throw new Error(`Expo push ${r.status}`);
  const data = ((await r.json()) as { data?: Ticket[] }).data || [];
  return { ok: data.filter((t) => t.status === "ok").length, gone: to.filter((_, i) => data[i]?.details?.error === "DeviceNotRegistered") };
}

const days = (from: string, to: string) => Math.round((Date.parse(to + "T12:00:00Z") - Date.parse(from + "T12:00:00Z")) / 864e5);

/** The one push due today, or null: deadline reminders on, a phone registered, a deadline today or tomorrow not
 *  pushed yet (and not "Not now" in a reminder email), at most one push a day. */
export function urgentPush(ws: Workspace, today: string): { key: string; msg: PushMessage } | null {
  if (!ws.push?.tokens?.length || !ws.settings.notify.deadlines || !ws.onboarding.done) return null;
  const sent = ws.push.sent || [];
  if (sent.some((x) => x.day === today)) return null;
  const done = new Set([...sent.map((x) => x.key), ...(ws.reminded || []).filter((k) => k.endsWith(":skip")).map((k) => k.slice(0, -5))]);
  const due = ws.calendar
    .filter((c) => c.kind === "Deadline" && c.date && [0, 1].includes(days(today, c.date)) && !done.has(`${c.id}:${c.date}`))
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!due) return null;
  const when = days(today, due.date) === 0 ? "today" : "tomorrow";
  return { key: `${due.id}:${due.date}`, msg: { title: `${due.title} closes ${when}`, body: "Tap to finish it in Remy.", url: "/calendar" } };
}

/** Background run (hourly sweep), 8am to 10pm Central only: one deadline push per student who is due and has the
 *  `push` switch open (owners only until it's released). */
export async function sendPushes(activeSince: string, today: string, hour: number, send = sendPush) {
  if (hour < 8 || hour >= 22) return 0;
  const rel = await releases();
  let sent = 0;
  for (const u of await recentStudents(activeSince, true)) {
    if (accessOf(rel, "push", await isOwner({ kind: u.kind as "google", email: u.email })) !== "open") continue;
    const ws = await loadWorkspace(u.id);
    const p = urgentPush(ws, today);
    if (!p) continue;
    let r: { ok: number; gone: string[] };
    try { r = await send(ws.push!.tokens, p.msg); } catch (e: any) { console.error("push failed", e?.message); continue; }
    await saveSections(u.id, { push: { tokens: ws.push!.tokens.filter((t) => !r.gone.includes(t)), sent: [...(ws.push!.sent || []), { key: p.key, day: today, at: new Date().toISOString() }].slice(-100) } });
    if (r.ok) sent++;
  }
  return sent;
}
