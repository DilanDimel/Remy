import nodemailer, { type Transporter } from "nodemailer";
import { blockOf } from "./bounces";

// SMTP_URL picks the sender. Today: Gmail (smtps://remy.account%40gmail.com:<app-password>@smtp.gmail.com:465).
// Moving to Resend on mail.remyai.org (Dilan, Nov 22): RESEND_SMTP_URL=smtps://resend:<api-key>@smtp.resend.com:465,
// MAIL_FROM="Remy <remy@mail.remyai.org>", MAIL_REPLY_TO=hello@remyai.org. Once RESEND_SMTP_URL is set, SMTP_URL
// (Gmail) becomes the fallback, used only when Resend fails, so a bad key or an unverified domain can't stop sign-in
// codes. The fallback's From is MAIL_FALLBACK_FROM or its own login. Remove SMTP_URL once Resend has run cleanly.
type Sender = { transport: Transporter; from: string };

const fromOf = (url: string, set?: string) => set || `Remy <${decodeURIComponent(new URL(url).username)}>`;
const make = (url: string, from?: string): Sender | null => (url ? { transport: nodemailer.createTransport(url), from: fromOf(url, from) } : null);

/** Main sender plus optional fallback; exported for tests. */
export function mailer(main: Sender | null, fallback: Sender | null, replyTo?: string) {
  return {
    ready: () => !!(main || fallback),
    /** `fallbackFirst`: Resend refuses this address (server/notify/bounces.ts), so try the other sender first. */
    async send(to: string, subject: string, text: string, html?: string, headers?: Record<string, string>, fallbackFirst = false) {
      const first = (fallbackFirst && fallback) || main || fallback;
      if (!first) throw Object.assign(new Error("Email isn't set up on this server yet."), { status: 503 });
      const mail = { to, subject, text, ...(html ? { html } : {}), ...(replyTo ? { replyTo } : {}), ...(headers ? { headers } : {}) };
      try {
        await first.transport.sendMail({ ...mail, from: first.from });
      } catch (e: any) {
        const other = first === fallback ? (fallbackFirst ? main : null) : fallback;
        if (!other) throw e;
        console.error("main email sender failed, using the fallback:", e?.message);
        await other.transport.sendMail({ ...mail, from: other.from });
      }
    },
  };
}

const resend = process.env.RESEND_SMTP_URL || "";
const live = mailer(
  resend ? make(resend, process.env.MAIL_FROM) : make(process.env.SMTP_URL || "", process.env.MAIL_FROM),
  resend ? make(process.env.SMTP_URL || "", process.env.MAIL_FALLBACK_FROM) : null,
  process.env.MAIL_REPLY_TO, // replies reach a real inbox when sending from a no-inbox address
);

export const emailReady = live.ready;
/** `headers`: e.g. List-Unsubscribe for automatic emails (server/notify/stop.ts). */
/** `kind: "code"` for sign-in and verify codes: those still go to an address Resend refuses (through the fallback);
 *  every other email skips it, so a bounced or spam-flagged address gets nothing more. */
export async function sendEmail(to: string, subject: string, text: string, html?: string, headers?: Record<string, string>, kind: "code" | "other" = "other") {
  const blocked = await blockOf(to).catch(() => null); // no table yet (tests, first boot): send as before
  if (blocked && kind !== "code") { console.log(`email skipped: ${blocked} address`); return; }
  await live.send(to, subject, text, html, headers, !!blocked);
}

/** The student's own email log with one more sent email (newest last, at most 30). */
export const logEmail = (ws: { emails?: { at: string; kind: "match" | "reminder" | "digest"; subject: string }[] }, kind: "match" | "reminder" | "digest", subject: string, at = new Date().toISOString()) =>
  [...(ws.emails || []), { at, kind, subject: subject.slice(0, 200) }].slice(-30);

/** One budget across Remy's automatic emails (Dec 12 research: LinkedIn saw 45% more unsubscribes and spam reports from
 *  sending everything). Optional ones (match emails) wait while another went out in the last 20 hours or 4 in 7 days;
 *  deadline reminders and the weekly digest the student set up still go, and count toward it. */
export function inboxFull(log: { at: string }[] | undefined, now = new Date()) {
  const ago = (x: { at: string }) => (now.getTime() - Date.parse(x.at)) / 36e5;
  const recent = (log || []).filter((x) => ago(x) >= 0);
  return recent.some((x) => ago(x) < 20) || recent.filter((x) => ago(x) < 24 * 7).length >= 4;
}
