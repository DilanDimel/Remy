// Remy looks at the page while reading it (Dec 6, Dilan: "I thought you already added vision for resume"). The text layer
// of a PDF is read in the order the file stores it, so a sidebar, a second column or headings in a left margin can land
// in the wrong place and split sections wrong. When the page has such a layout (columnOrder in parse.ts finds a gutter),
// the AI sees the page and the numbered lines and says only the ORDER to read them in, and where a line that glued two
// columns together splits at its tab. It never writes text: every word still comes from the file.
import { aiText } from "../ai/ai";

const SYSTEM = `You see a resume (the PDF) and its text lines as a program extracted them, numbered. The program reads in the order the file stores text, so a sidebar or second column, or headings printed in a left margin, may be mixed into the wrong place, and a line may glue text from two columns together with a TAB.
Give the order a person reads the page: the name and contact first, then every section with its own lines together, each column top to bottom (the left column first, then the right, unless the page is clearly read otherwise).
Refer to lines by number. When a line glues a heading printed in the left margin to its content, refer to its TAB-separated pieces as "N:1", "N:2" (pieces in order). Keep every other line whole: a job with its date and place, and a header row with its contact details, stay one line.
Use every line (or every piece of a split line) exactly once. Never add, change or drop text.
Return JSON only: {"order": [1, 2, "5:1", 3, "5:2", ...]}. If the program's order is already right, return {"order": []}.`;

// a heading printed in the left margin: all capitals, or a usual section word ("Education", "Relevant Courses")
const MARGIN_HEAD = /^(?=.*[A-Z])[^a-z\d]{3,40}$|^(education|experience|skills|honou?rs|awards|activities|leadership|projects|courses|coursework|relevant|objective|summary|profile|interests|languages|certifications?|affiliations|publications|research|volunteer|service|additional|computer|technical)\b/i;

/** The lines in the order the page is read, or null when the order can't be trusted (or is unchanged). */
export function applyOrder(lines: string[], order: unknown): string[] | null {
  if (!Array.isArray(order) || !order.length) return null;
  const pieces = lines.map((l) => l.split("\t"));
  const used = new Map<number, Set<number>>(); // line index -> piece numbers used (0 = whole line)
  const out: string[] = [];
  for (const o of order) {
    const m = String(o).trim().match(/^(\d+)(?::(\d+))?$/);
    if (!m) return null;
    const i = +m[1] - 1, k = m[2] ? +m[2] : 0;
    if (i < 0 || i >= lines.length || k > pieces[i].length) return null;
    const u = used.get(i) ?? new Set<number>();
    if (u.has(k) || (k === 0 && u.size) || (k > 0 && u.has(0))) return null; // each line or piece once
    u.add(k);
    used.set(i, u);
    // a job and its own date or place stay one line (Dec 6 judge: splitting them was the main way the look got worse)
    // Only a heading printed in the left margin comes off its row: a job, its date and place, or a header's contact
    // pieces stay one line (Dec 6 judge: splitting rows was the main way the look made a page worse)
    if (k && !MARGIN_HEAD.test(pieces[i][0].trim())) { if (u.size === 1) out.push(lines[i]); continue; }
    out.push(k ? pieces[i][k - 1].trim() : lines[i]);
  }
  // every line read, and a split line read in all its pieces: otherwise text would be lost
  for (let i = 0; i < lines.length; i++) {
    const u = used.get(i);
    if (!lines[i].trim()) continue;
    if (!u) return null;
    if (!u.has(0) && u.size !== pieces[i].length) return null;
  }
  const res = out.filter((l) => l.trim());
  return res.join("\n") === lines.filter((l) => l.trim()).join("\n") ? null : res;
}

/** The resume text in the order the page is read, from the student's own PDF and the text Remy read from it. */
export async function readInPageOrder(pdf: Buffer, text: string): Promise<string | null> {
  const lines = text.split("\n").filter((l) => l.trim());
  if (lines.length < 8 || lines.length > 400) return null;
  const numbered = lines.map((l, i) => `${i + 1}\t${l.replace(/\t/g, " TAB ")}`).join("\n");
  const reply = await aiText(SYSTEM, [
    { type: "text", text: `Lines:\n${numbered}` },
    { type: "file", file: { filename: "resume.pdf", file_data: "data:application/pdf;base64," + pdf.toString("base64") } },
  ], 4000);
  let order: unknown;
  try { order = JSON.parse(reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1)).order; } catch { return null; }
  return applyOrder(lines, order)?.join("\n") ?? null;
}
