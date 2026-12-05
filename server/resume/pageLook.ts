// Remy looks at the page, second (Dec 4). The measured facts (pageCheck.ts) are exact; a vision model only adds what
// geometry can't say ("this block looks crowded"). In Remy's live test, Claude Haiku looking at a full page alone said
// it had "room for 2 more bullets"; given the measured facts it said 0. So the facts go in with the picture, and any
// note that talks about room or page length is dropped: the measurements answer that.
import type { PageFacts } from "@shared/types";
import { aiText } from "../ai/ai";

/** A PNG of one page, drawn by the student's browser (the Resume page already renders it), sent as a JPEG under the 1 MB request cap. */
export const pageImageOk = (img: unknown): img is string => typeof img === "string" && img.length < 1_000_000 && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(img);

const SYSTEM = `You are Remy, a career coach for college students, looking at one page of a student's resume as a recruiter would.
You get the picture of the page and facts that were MEASURED from the file. The measurements are exact: never contradict them, and never talk about how much room is left, how many lines fit, page count, fonts, text sizes, indents or date formats (the measurements already cover those).
Never repeat anything already flagged, and never talk about empty space or how full the page is.
Say only what a recruiter would notice by eye that the measurements can't: crowded or cramped blocks, uneven spacing between sections, alignment that looks off, a heading that's hard to spot, something hard to read.
Return JSON only: {"notes": ["...", "..."]} with 0 to 3 notes, each one plain sentence under 18 words, most important first. Return {"notes": []} when the page looks clean.`;

/** Notes from the model that are safe to show: on topic, short, and not about room or page length. */
export function notesOf(reply: string): string[] {
  let raw: unknown;
  try { raw = JSON.parse(reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1)).notes; } catch { return []; }
  if (!Array.isArray(raw)) return [];
  const aboutRoom = /\b(room|space for|fits?|fit on|add (one|two|\d|another|more)|more (bullets?|lines?)|one page|second page|page 2|pages?\b.*\b(long|over))\b/i;
  const measured = /\b(font|typeface|pt\b|point size|text size|indent|date format|(larger|smaller|bigger|heavier) (text|type|than|size)|looks? (larger|smaller|bigger)|set (noticeably |slightly )?(larger|smaller|bigger)|different (size|style)|empty|blank|white ?space|top-heavy|bottom (half|third))/i;
  return raw.filter((n): n is string => typeof n === "string").map((n) => n.trim()).filter((n) => n && n.split(/\s+/).length <= 25 && !aboutRoom.test(n) && !measured.test(n)).slice(0, 3);
}

/** What Remy sees on the page, beyond the measurements. */
export async function lookAtPage(img: string, facts: PageFacts): Promise<string[]> {
  const measured = [
    `Pages: ${facts.pages}. Body text: ${facts.bodySize} pt. The last page is ${facts.full}% full with room for ${facts.linesLeft} more line${facts.linesLeft === 1 ? "" : "s"}.`,
    facts.odd.length ? `Already flagged: ${facts.odd.map((o) => o.detail).join(" ")}` : "Nothing else flagged.",
  ].join("\n");
  const reply = await aiText(SYSTEM, [{ type: "text", text: `Measured facts:\n${measured}` }, { type: "image_url", image_url: { url: img } }], 300);
  return notesOf(reply);
}
