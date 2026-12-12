// Resend tells Remy when an address hard-bounces or its owner marks an email as spam (webhook POST /api/email/events,
// signed like every Svix webhook). Resend then refuses that address for good, so without this a student who once tapped
// "Spam" on a digest could never get a sign-in code again, and nobody would know.
import { fathomSigned } from "../meetings/links";
import { q, q1 } from "../platform/sql";

export type Block = "bounced" | "complained";

/** Svix signature check with Resend's header names (same scheme as Fathom's). */
export const resendSigned = (secret: string, h: Record<string, string | undefined>, raw: Buffer, now = Date.now()) =>
  fathomSigned(secret, { "webhook-id": h["svix-id"], "webhook-timestamp": h["svix-timestamp"], "webhook-signature": h["svix-signature"] }, raw, now);

/** The addresses and what happened, from one Resend event; [] for events Remy doesn't act on (a soft bounce retries). */
export function blocksOf(ev: any): { email: string; kind: Block; detail: string }[] {
  const d = ev?.data || {};
  const to: string[] = (Array.isArray(d.to) ? d.to : [d.to]).filter((x: unknown): x is string => typeof x === "string");
  const kind: Block | null =
    ev?.type === "email.complained" ? "complained"
      : ev?.type === "email.bounced" && !/transient|temporary/i.test(String(d.bounce?.type || "")) ? "bounced"
        : null;
  if (!kind) return [];
  const detail = [d.subject, d.bounce?.message].filter(Boolean).join(" · ").slice(0, 300);
  return to.map((e) => ({ email: e.trim().toLowerCase(), kind, detail })).filter((b) => b.email.includes("@"));
}

export async function saveBlock(b: { email: string; kind: Block; detail: string }) {
  await q("INSERT INTO email_blocks (email, kind, detail) VALUES ($1, $2, $3) ON CONFLICT (email) DO UPDATE SET kind = EXCLUDED.kind, detail = EXCLUDED.detail, at = now()", [b.email, b.kind, b.detail]);
}

export async function blockOf(email: string): Promise<Block | null> {
  const r: any = await q1("SELECT kind FROM email_blocks WHERE email = $1", [email.trim().toLowerCase()]);
  return r ? (r.kind as Block) : null;
}
