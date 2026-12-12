// One-click "stop these emails" (RFC 8058), Dec 12. Every email Remy sends on its own (deadline reminders, the weekly
// digest, new-match emails) carries List-Unsubscribe headers, so Gmail and Outlook show their own Unsubscribe button and
// a student who's done never has to sign in or press "Report spam" (spam reports are what push Remy's mail into junk).
// The link is a signed token for one student and one kind of email: nothing else can be changed with it, and it never
// names the student. Sign-in codes don't get it: they are only sent when the student asks.
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Workspace } from "@shared/types";

export const STOP_KINDS = { reminders: "deadline reminders", digest: "the weekly digest", matches: "new-match emails" } as const;
export type StopKind = keyof typeof STOP_KINDS;

// Links are signed with MAIL_STOP_SECRET (its own key since Dec 12, so the cron secret can change without breaking them);
// links signed earlier with CRON_SECRET still work when read.
const key = () => process.env.MAIL_STOP_SECRET || process.env.CRON_SECRET || (process.env.NODE_ENV === "production" ? "" : "remy-dev-only");
const readKeys = () => [key(), process.env.CRON_SECRET || ""].filter((k, i, a) => k && a.indexOf(k) === i);
const sign = (body: string, k = key()) => createHmac("sha256", k).update("stop:" + body).digest("base64url").slice(0, 32);

export function stopToken(userId: string, kind: StopKind): string {
  const body = Buffer.from(`${userId}|${kind}`).toString("base64url");
  return `${body}.${sign(body)}`;
}

/** The student and kind a token stands for, or null if it was changed, is for another kind, or no key is set. */
export function readStopToken(t: string): { userId: string; kind: StopKind } | null {
  const [body, mac] = String(t || "").split(".");
  if (!body || !mac) return null;
  const got = Buffer.from(mac);
  if (!readKeys().some((k) => { const want = Buffer.from(sign(body, k)); return want.length === got.length && timingSafeEqual(want, got); })) return null;
  const [userId, kind] = Buffer.from(body, "base64url").toString("utf8").split("|");
  return userId && kind in STOP_KINDS ? { userId, kind: kind as StopKind } : null;
}

export const stopUrl = (host: string, userId: string, kind: StopKind) => `https://${host}/api/email/stop?t=${stopToken(userId, kind)}`;

/** Mail headers for one automatic email (none when no signing key is set, so no broken link is ever sent). */
export const stopHeaders = (host: string, userId: string, kind: StopKind): Record<string, string> | undefined =>
  key() ? { "List-Unsubscribe": `<${stopUrl(host, userId, kind)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined;

/** Turns that kind of email off in the student's own settings (the same switches as Account → Appearance & alerts). */
export function applyStop(ws: Workspace, kind: StopKind) {
  if (kind === "reminders") ws.settings.notify.deadlines = false;
  else if (kind === "digest") ws.settings.notify.weeklyPlan = false;
  else ws.settings.nudges = "off";
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
/** The page a person sees from the link. Opening it changes nothing (mail scanners open links); the button does. */
export function stopPage(kind: StopKind | null, done: boolean, t = ""): string {
  const what = kind ? STOP_KINDS[kind] : "";
  const body = !kind
    ? `<h1>That link doesn't work</h1><p>It may have been cut off. You can turn Remy's emails off in Account → Appearance &amp; alerts.</p>`
    : done
      ? `<h1>Done</h1><p>Remy won't send you ${esc(what)} anymore. You can turn ${kind === "digest" ? "it" : "them"} back on any time in Account → Appearance &amp; alerts.</p>`
      : `<h1>Stop ${esc(what)}?</h1><form method="post" action="/api/email/stop?t=${esc(t)}"><button type="submit" data-testid="button-email-stop">Stop ${esc(what)}</button></form><p>Everything else in Remy stays as it is.</p>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Remy emails</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:30rem;margin:12vh auto;padding:0 1.25rem;color:#161616;background:#f5f5f3}h1{font-size:1.4rem}button{font:inherit;padding:.7rem 1.2rem;border-radius:.6rem;border:0;background:#c2410c;color:#fff;cursor:pointer;min-height:44px}</style></head><body>${body}</body></html>`;
}
