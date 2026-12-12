// Remy's speaking voice (Nov 25, Dilan picked "Arthur" from ElevenLabs demos over the browser's robotic default).
// Each line is made once, then kept: in memory, and sealed in R2 (./platform/r2.ts) so a deploy doesn't pay again.
// Not configured (no ELEVENLABS_API_KEY) or ElevenLabs fails → null, and Remy stays quiet (no robot browser voice).
import crypto from "node:crypto";
import { r2Get, r2Put } from "../platform/r2";

export const VOICE_ID = "3LPKEa2TICTsITcoxL7H"; // Arthur, Conversational American (ElevenLabs library)
const MODEL = "eleven_v4_turbo"; // the v4 voice Dilan picked, in its real-time version
export const MAX_CHARS = 1000;

export const voiceReady = () => !!process.env.ELEVENLABS_API_KEY;

/** The words to say: trimmed, and long replies cut at the last sentence end before MAX_CHARS. */
export function forSpeech(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= MAX_CHARS) return t;
  const cut = t.slice(0, MAX_CHARS);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return end > MAX_CHARS / 2 ? cut.slice(0, end + 1) : cut;
}

// shortcut: memory keeps the last 300 lines per server; R2 keeps every line for good. Add an R2 lifecycle rule if it grows.
const mem = new Map<string, Buffer>();
const keyOf = (text: string) => `voice/${VOICE_ID}/${MODEL}/${crypto.createHash("sha256").update(text).digest("hex")}`;

/** MP3 bytes of Remy saying `text`, plus whether it was already made (cached lines cost nothing). Null when unavailable. */
/** cacheOnly: only lines already made (students hear the fixed tour and setup lines owners have played; nothing new is bought). */
export async function speech(text: string, f: typeof fetch = fetch, cacheOnly = false): Promise<{ mp3: Buffer; cached: boolean } | null> {
  const key = keyOf(text);
  const hit = mem.get(key) ?? (await r2Get(key).then((v) => (typeof v?.mp3 === "string" ? Buffer.from(v.mp3, "base64") : null)));
  if (hit) { remember(key, hit); return { mp3: hit, cached: true }; }
  if (cacheOnly) return null;
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return null;
  try {
    const r = await f(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_64`, {
      method: "POST",
      headers: { "xi-api-key": apiKey, "Content-Type": "application/json", accept: "audio/mpeg" },
      body: JSON.stringify({ text, model_id: MODEL }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) { console.warn("voice: ElevenLabs", r.status, (await r.text()).slice(0, 200)); return null; }
    const mp3 = Buffer.from(await r.arrayBuffer());
    made.lines++; made.chars += text.length; made.credits += Number(r.headers.get("character-cost")) || 0;
    remember(key, mp3);
    r2Put(key, { mp3: mp3.toString("base64") });
    // ElevenLabs keeps every line in the account's history (zero retention is Enterprise only), and questions can quote a
    // student's resume. We keep our own copy in R2, so theirs is deleted. Best effort: a key without that permission just leaves it.
    const item = r.headers.get("history-item-id");
    if (item) void f(`https://api.elevenlabs.io/v1/history/${encodeURIComponent(item)}`, { method: "DELETE", headers: { "xi-api-key": apiKey }, signal: AbortSignal.timeout(8000) })
      .then((d) => { if (!d.ok) console.warn("voice: history delete", d.status); }, () => {});
    return { mp3, cached: false };
  } catch (e: any) {
    console.warn("voice: ElevenLabs failed:", e?.message);
    return null;
  }
}

// What this server has bought since it started: ElevenLabs reports each line's credits in the character-cost header.
export const made = { lines: 0, chars: 0, credits: 0 };

/** The plan the server's key draws from (Dec 7: the ElevenLabs grant, 33M credits a year), for Admin → System. Never the key itself. */
export async function voiceAccount(f: typeof fetch = fetch) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return { available: false as const };
  try {
    const r = await f("https://api.elevenlabs.io/v1/user/subscription", { headers: { "xi-api-key": apiKey }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) {
      // ElevenLabs names why: missing_permissions (a working key that can't read its plan) vs invalid_api_key (a dead key).
      const why = String(((await r.json().catch(() => null)) as any)?.detail?.status || "");
      const error = why === "invalid_api_key" ? "ElevenLabs doesn't accept this key any more: make a new one and set ELEVENLABS_API_KEY"
        : why === "missing_permissions" || r.status === 401 ? "The key works but can't read its plan (give it User read access in ElevenLabs)" : `ElevenLabs answered ${r.status}`;
      return { available: true as const, error, why, made };
    }
    const d = (await r.json()) as any;
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    const reset = num(d.next_character_count_reset_unix);
    return { available: true as const, tier: String(d.tier || ""), used: num(d.character_count), limit: num(d.character_limit), resetsAt: reset ? new Date(reset * 1000).toISOString() : null, made };
  } catch {
    return { available: true as const, error: "Couldn't reach ElevenLabs", made };
  }
}

function remember(key: string, mp3: Buffer) {
  mem.delete(key);
  mem.set(key, mp3);
  if (mem.size > 300) mem.delete(mem.keys().next().value!);
}
