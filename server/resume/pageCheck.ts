// Remy checks the page (Dec 4, Dilan: "I want it to be able to see and think, like 'oh I saw ur resume, the format and
// if we add one more, it go over 1 page'"). Measure first, look second: everything here is measured from the student's
// own PDF (pdfTwin's text pieces with font, size and spot), so the answer is exact. A vision model only adds what
// geometry can't say (server/resume/pageLook.ts), and these facts overrule it.
import type { PageFacts, PageOdd } from "@shared/types";
import { linesOf, type Item, type Twin, type TwinPage } from "./pdfTwin";

const textOf = (l: Item[]) => l.map((i) => i.str).join("").replace(/\s+/g, " ").trim();
const chars = (l: Item[]) => l.reduce((n, i) => n + i.str.trim().length, 0);
const r2 = (n: number) => Math.round(n * 2) / 2;
/** The family a font belongs to, without its weight or slant ("Arial-BoldMT" and "ArialMT" are one family). */
const family = (name: string) => name.replace(/^[A-Z]{6}\+/, "").replace(/[-,]?(bold|italic|oblique|regular|semibold|medium|light|black|mt|ps|roman|demi|book)+/gi, "").replace(/[^a-z]/gi, "").toLowerCase() || name;
/** The value most of the letters share. */
function most<T>(pairs: [T, number][]): T | undefined {
  const m = new Map<T, number>();
  for (const [k, n] of pairs) m.set(k, (m.get(k) || 0) + n);
  return [...m].sort((a, b) => b[1] - a[1])[0]?.[0];
}

const MON = "jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec";
const DATE_STYLES: [string, RegExp][] = [
  ["Aug 2025", new RegExp(`\\b(${MON})\\.? (19|20)\\d{2}\\b`, "i")],
  ["August 2025", /\b(january|february|march|april|june|july|august|september|october|november|december) (19|20)\d{2}\b/i],
  ["08/2025", /\b(0?[1-9]|1[0-2])\/(19|20)\d{2}\b/],
  ["2025-08", /\b(19|20)\d{2}-(0[1-9]|1[0-2])\b/],
  ["08/12/2025", /\b\d{1,2}\/\d{1,2}\/(19|20)?\d{2}\b/],
];

/** What Remy measured on the page: how full it is, how many lines are left, and what looks out of place. */
export function pageFacts(t: Twin): PageFacts {
  const pages = t.pages.filter((p) => p.items.some((i) => i.str.trim()));
  const all = pages.flatMap((p, n) => linesOf(p).map((l) => ({ l, n, text: textOf(l), size: r2(most(l.map((i) => [i.size, i.str.length] as [number, number])) || 0), font: most(l.map((i) => [i.font, i.str.length] as [string, number])) || "" })));
  const fam = (id: string) => family(t.fonts[id]?.name || id);
  const bodySize = most(all.map((x) => [x.size, chars(x.l)] as [number, number])) || 0;
  const bodyFam = most(all.map((x) => [fam(x.font), chars(x.l)] as [string, number])) || "";
  const totalChars = all.reduce((n, x) => n + chars(x.l), 0) || 1;
  const last = pages[pages.length - 1];
  const room = last ? roomOf(last, bodySize) : { linesLeft: 0, full: 0, lines: 0 };
  const odd: PageOdd[] = [];
  const at = (x: (typeof all)[number]) => ({ page: x.n + 1, x: Math.round(x.l[0].x), y: Math.round(x.l[0].y), size: x.size, text: x.text.slice(0, 60) });
  // Sentences (not headings, names, contact lines or dates) set in another font family or size than most of them:
  // pasted in from somewhere else. Under a third of the sentence text, so a resume with two deliberate fonts isn't flagged.
  const sentences = all.filter((x, k) => x.text.length >= 25 && !(x.n === 0 && k < 2) && !/@|\(\d{3}\)|\d{3}[-.]\d{3}[-.]\d{4}/.test(x.text));
  const sentChars = sentences.reduce((n, x) => n + chars(x.l), 0) || 1;
  const share = (fn: (x: (typeof all)[number]) => boolean) => sentences.filter(fn).reduce((n, x) => n + chars(x.l), 0) / sentChars;
  // "ABCDEF+TimesNewRomanPS-BoldMT" reads as "Times New Roman".
  const fontName = (id: string) => t.fonts[id]?.name.replace(/^[A-Z]{6}\+/, "").replace(/[-,].*$/, "").replace(/(PS)?MT$|PS$/, "").replace(/([a-z])([A-Z])/g, "$1 $2") || "another font";
  const bodyFont = most(sentences.filter((y) => fam(y.font) === bodyFam).map((y) => [y.font, chars(y.l)] as [string, number])) || "";
  for (const x of sentences) {
    const f = fam(x.font);
    if (f !== bodyFam && share((y) => fam(y.font) === f) < 0.34) odd.push({ ...at(x), kind: "font", detail: `In ${fontName(x.font)}; the rest of your resume is in ${fontName(bodyFont)}.` });
    else if (Math.abs(x.size - bodySize) > 0.75 && share((y) => y.size === x.size) < 0.34) odd.push({ ...at(x), kind: "size", detail: `Set in ${x.size} pt; your other lines are ${bodySize} pt.` });
  }
  // A bullet line that starts at its own left edge, apart from every other bullet (left column only: a sidebar has its own).
  const bullets = all.filter((x) => /^[•●▪◦‣∙·*–-]/.test(x.text) && x.l[0].x < pages[x.n].w * 0.5);
  const lefts = most(bullets.map((x) => [Math.round(x.l[0].x / 3) * 3, 1] as [number, number]));
  if (lefts !== undefined && bullets.length >= 4) for (const x of bullets) {
    const d = x.l[0].x - lefts;
    if (Math.abs(d) > 6 && bullets.filter((y) => Math.abs(y.l[0].x - x.l[0].x) < 3).length / bullets.length < 0.25 && !odd.some((o) => o.y === Math.round(x.l[0].y) && o.page === x.n + 1))
      odd.push({ ...at(x), kind: "indent", detail: `This bullet starts ${Math.abs(d / 72).toFixed(2)} in ${d > 0 ? "further in" : "further out"} than your other bullets.` });
  }
  // Dates written more than one way ("Aug 2025" and "08/2025").
  const styles = new Map<string, (typeof all)[number]>();
  for (const x of all) for (const [name, re] of DATE_STYLES) if (re.test(x.text) && !styles.has(name)) { styles.set(name, x); break; }
  if (styles.size > 1) {
    const seen = [...styles.keys()];
    for (const x of [...styles.values()].slice(1)) odd.push({ ...at(x), kind: "dates", detail: `Dates are written ${seen.length} ways (${seen.join(", ")}). Pick one and use it everywhere.` });
  }
  return { pages: pages.length, bodySize, linesLeft: room.linesLeft, full: room.full, lastLines: room.lines, odd: grouped(odd).slice(0, 6) };
}

/** How full the page is and how many body lines still fit above its bottom margin (the top margin, mirrored, at least
 *  0.5 in; never past the page's own lowest text). */
function roomOf(p: TwinPage, bodySize: number) {
  const text = p.items.filter((i) => i.str.trim());
  const top = Math.min(...text.map((i) => i.y - i.size)), low = Math.max(...text.map((i) => i.y));
  const limit = Math.max(low, p.h - Math.max(36, Math.min(top, 72)));
  // One line of body text, as the page spaces it: the usual gap between baselines of body-size lines.
  const ys = [...new Set(text.filter((i) => Math.abs(i.size - bodySize) < 0.6).map((i) => Math.round(i.y)))].sort((a, b) => a - b);
  const gaps = ys.slice(1).map((y, k) => y - ys[k]).filter((g) => g > bodySize * 0.9 && g < bodySize * 2.2).sort((a, b) => a - b);
  const lead = gaps[Math.floor(gaps.length / 2)] || bodySize * 1.2;
  return { linesLeft: Math.max(0, Math.floor((limit - low) / lead)), full: Math.min(100, Math.round(((low - top) / (limit - top)) * 100)), lines: new Set(text.map((i) => Math.round(i.y))).size };
}

/** Lines next to each other with the same problem are one finding ("3 lines in Arial"), pinned at the first. */
function grouped(odd: PageOdd[]): PageOdd[] {
  const out: PageOdd[] = [];
  for (const o of odd.sort((a, b) => a.page - b.page || a.y - b.y)) {
    const prev = out[out.length - 1];
    if (prev && o.kind !== "dates" && prev.kind === o.kind && prev.page === o.page && prev.detail === o.detail && o.y - prev.y - (prev.lines! - 1) * o.size * 1.5 < o.size * 3) prev.lines!++;
    else out.push({ ...o, lines: 1 });
  }
  // The dates finding is one finding, wherever the different styles sit.
  const dates = out.filter((o) => o.kind === "dates");
  return [...out.filter((o) => o.kind !== "dates"), ...dates.slice(0, 1)];
}
