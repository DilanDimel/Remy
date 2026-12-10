// Reads one meeting's notes (Dec 10, meeting notes into Tracker): the AI finds the people, companies, next steps and a Log
// line; shared/meetingNotes.ts cleanRead() keeps only quotes that are really in the notes and drops private details. Voice
// memos become text with ElevenLabs Scribe (the ElevenLabs grant). Nothing here stores the notes or the audio.
import fs from "node:fs";
import { aiJson } from "../ai/ai";
import { cleanRead, type MeetingRead } from "@shared/meetingNotes";

/** The longest notes the AI reads at once (about 2 hours of talk). Longer notes keep the start and the end. */
export const MAX_NOTES = 60_000;
export function fitNotes(text: string): string {
  const t = text.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  return t.length <= MAX_NOTES ? t : t.slice(0, MAX_NOTES * 0.7) + "\n\n[…middle left out…]\n\n" + t.slice(-MAX_NOTES * 0.3);
}

const SYSTEM = `You read a college student's notes or transcript from a career moment (a career fair, coffee chat, info session, call or interview) and pull out what helps their career.
Return JSON: {"title": short name of the event, "on": "YYYY-MM-DD" only if the notes say the date, "minutes": length if stated,
"people": [{"name","title","org","email","topics":[what they talked about, short],"promises":[{"who":"me"|"them","text"}],"worth":[work facts worth remembering, like "prefers email" or "apps open Jan 6"],"quote": exact words from the notes that show who they are}],
"steps": [{"title": a next step for the student, verb first, "due":"YYYY-MM-DD" if a date was said, "quote": the exact words it came from}],
"log": one sentence in first person past tense for the student's log ("Went to the TCU Spring Career Fair and met recruiters from JPMorgan and Goldman Sachs."),
"leftOut": how many parts you skipped because they weren't about the student's career}.
Rules: "me" is the student (the note taker). Only people other than the student. Use only what the notes say: never guess a name, title, company, email or date. A quote must be copied word for word from the notes.
Never include personal details about anyone (health, family, relationships, religion, politics, immigration, age); count them in leftOut instead. Steps are things the student can do (apply, send, follow up, research), at most 6.`;

/** The AI's read of the notes, cleaned. `on` and `minutes` from the source win over what the notes say. */
export async function readNotes(text: string, meta: { title: string; on: string; minutes?: number; source: string }, today: string): Promise<MeetingRead> {
  const notes = fitNotes(text);
  if (notes.length < 40) throw Object.assign(new Error("There isn't enough in these notes to read. Paste a bit more, or upload the recording."), { status: 400 });
  const raw = await aiJson(SYSTEM, `Today is ${today}. Event: ${meta.title || "unknown"}${meta.on ? ` on ${meta.on}` : ""}.\n\nNOTES:\n${notes}`, 2500);
  return cleanRead(raw, notes, { ...meta, on: meta.on || today });
}

/** ElevenLabs Scribe: audio file → text with speaker labels, and its length in minutes. Uses the grant's credits (330/min). */
export async function transcribe(path: string, name: string): Promise<{ text: string; minutes: number }> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw Object.assign(new Error("Voice memos aren't set up on this server yet. Paste your notes instead."), { status: 503 });
  const form = new FormData();
  form.set("model_id", process.env.SCRIBE_MODEL || "scribe_v2");
  form.set("diarize", "true");
  form.set("tag_audio_events", "false");
  form.set("file", await fs.openAsBlob(path), name || "memo.m4a");
  const r = await fetch("https://api.elevenlabs.io/v1/speech-to-text", { method: "POST", headers: { "xi-api-key": key }, body: form, signal: AbortSignal.timeout(10 * 60_000) });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) {
    const why = j?.detail?.status || j?.detail?.code || "";
    console.error("Scribe failed", r.status, why);
    // The live key is restricted: it needs the Speech to Text permission turned on in ElevenLabs → API keys.
    if (why === "missing_permissions") throw Object.assign(new Error("Voice memos aren't switched on yet. Paste your notes for now."), { status: 503 });
    throw Object.assign(new Error("Remy couldn't hear that recording. Try another file, or paste your notes."), { status: 502 });
  }
  return { text: speakerText(j.words) || String(j.text || ""), minutes: minutesOf(j.words) };
}

/** Scribe's words → "Speaker 1: …" lines, so the AI can tell people apart. */
export function speakerText(words: unknown): string {
  if (!Array.isArray(words)) return "";
  const lines: string[] = [];
  let who = "", line = "";
  const names = new Map<string, number>();
  for (const w of words) {
    if (w?.type === "audio_event" || typeof w?.text !== "string") continue;
    const s = String(w.speaker_id || "");
    if (s !== who) { if (line.trim()) lines.push(line.trim()); if (!names.has(s)) names.set(s, names.size + 1); line = `Speaker ${names.get(s)}: `; who = s; }
    line += w.text;
  }
  if (line.trim()) lines.push(line.trim());
  return lines.join("\n");
}
export const minutesOf = (words: unknown) => (Array.isArray(words) && words.length ? Math.max(1, Math.round(Number(words[words.length - 1]?.end || 0) / 60)) : 0);

/** A Fathom webhook body (one call) → the meeting Remy keeps in the inbox until it's read. */
export function fromFathom(b: any): { extId: string; title: string; on: string; minutes?: number; text: string } | null {
  const id = String(b?.recording_id ?? b?.url ?? "");
  if (!id) return null;
  const start = Date.parse(b?.recording_start_time || b?.scheduled_start_time || b?.created_at || "");
  const end = Date.parse(b?.recording_end_time || b?.scheduled_end_time || "");
  const lines = (Array.isArray(b?.transcript) ? b.transcript : []).map((t: any) => `${t?.speaker?.display_name || "Speaker"}: ${t?.text || ""}`);
  const summary = String(b?.default_summary?.markdown_formatted || "");
  const actions = (Array.isArray(b?.action_items) ? b.action_items : []).map((a: any) => `- ${a?.description || ""}`).join("\n");
  const text = [summary && `SUMMARY:\n${summary}`, actions && `ACTION ITEMS:\n${actions}`, lines.length && `TRANSCRIPT:\n${lines.join("\n")}`].filter(Boolean).join("\n\n");
  if (!text) return null;
  return { extId: id, title: String(b?.meeting_title || b?.title || "Call").slice(0, 120), on: Number.isFinite(start) ? new Date(start).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
    minutes: Number.isFinite(start) && Number.isFinite(end) && end > start ? Math.round((end - start) / 60_000) : undefined, text };
}
