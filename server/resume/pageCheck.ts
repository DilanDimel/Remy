// Remy checks the page (Dec 4, Dilan: "I want it to be able to see and think, like 'oh I saw ur resume, the format and
// if we add one more, it go over 1 page'"). Measure first, look second: everything here is measured from the student's
// own PDF (pdfTwin's text pieces with font, size and spot), so the answer is exact. A vision model only adds what
// geometry can't say (server/resume/pageLook.ts), and these facts overrule it.
import type { PageFacts, PageOdd } from "@shared/types";
import { linesOf, type Item, type Twin, type TwinPage } from "./pdfTwin";

/** A line's words, with a space where two pieces have a gap between them ("Acme Capital" + "Aug 2025"). */
const textOf = (l: Item[]) => l.map((i, k) => (k && i.x - (l[k - 1].x + l[k - 1].w) > i.size * 0.15 ? " " : "") + i.str).join("").replace(/\s+/g, " ").trim();
const chars = (l: Item[]) => l.reduce((n, i) => n + i.str.trim().length, 0);
const r2 = (n: number) => Math.round(n * 2) / 2;
/** The family a font belongs to, without its weight or slant ("Arial-BoldMT" and "ArialMT" are one family). */
const family = (name: string) => {
  const f = name.replace(/^[A-Z]{6}\+/, "").replace(/_\d+wght$/i, "").replace(/^(cm|lm)[a-z]{1,4}\d+$/i, "computermodern").replace(/[-,]?(bold|italic|oblique|regular|semibold|medium|light|black|mt|ps|roman|demi|book)+/gi, "").replace(/[^a-z]/gi, "").toLowerCase();
  return LOOKALIKE[f] || f || name;
};
// Faces made to look and measure the same: a reader can't tell a Times line from a Times New Roman one.
const LOOKALIKE: Record<string, string> = Object.fromEntries([["times", ["timesnew", "timesnewroman", "liberationserif", "tinos", "nimbusroman", "nimbusromno", "texgyretermes"]], ["arial", ["helvetica", "liberationsans", "arimo", "nimbussans", "nimbussanl", "texgyreheros"]],
  ["calibri", ["carlito"]], ["cambria", ["caladea"]], ["couriernew", ["courier", "liberationmono", "cousine", "nimbusmono"]]].flatMap(([k, v]) => (v as string[]).map((x) => [x, k as string])));
/** The value most of the letters share. */
function most<T>(pairs: [T, number][]): T | undefined {
  const m = new Map<T, number>();
  for (const [k, n] of pairs) m.set(k, (m.get(k) || 0) + n);
  return [...m].sort((a, b) => b[1] - a[1])[0]?.[0];
}

// Date styles, counted only in date ranges ("Aug 2025 – May 2026", "08/2025 - now"), so a birthday or a single date isn't one.
// May, June and July are written out in either style, so they count as neither.
const MON = "jan|feb|mar|apr|aug|sep|sept|oct|nov|dec";
const DATE_STYLES: [string, RegExp][] = [
  ["Aug 2025", new RegExp(`\\b(${MON})\\.? '?(19|20)?\\d{2}\\b`, "i")],
  ["August 2025", /\b(january|february|march|april|august|september|october|november|december),? (19|20)\d{2}\b/i],
  ["08/2025", /(?<![\d/.])(0?[1-9]|1[0-2])[/.](19|20)\d{2}(?![\d/.]\d)/],
  ["2025-08", /(?<![\d/.])(19|20)\d{2}[-.](0[1-9]|1[0-2])(?![\d/])/],
];
const RANGE = /((19|20)\d{2}|\d{2}\/\d{2})\s*([–—-]|to)\s*(\p{L}{3,9}\.?\s*)?((19|20)\d{2}|\d{1,2}[/.]|present|now|current|today|nay)/iu;
// Signs plus any other symbol, Word's private-use Symbol bullets and a sign the file never mapped to a letter ("\u0000").
const BULLET = /^[•●▪◦‣∙·*–—\-■□▸►✓✔➢➤○◆◇\p{So}\p{Co}\p{Cc}]/u;

type Line = { n: number; l: Item[]; text: string; x: number; y: number; size: number; font: string; fam: string; bullet: boolean; chars: number };
/** A bullet and the lines it wraps onto, measured as one. */
type Point = { head: Line; all: Line[]; size: number; fam: string; font: string; chars: number; cw: number };

/** What Remy measured on the page: how full it is, how many lines are left, and what looks out of place. */
/** `design`: the student's field expects a designed resume (art, architecture), where a whole section set in another
 *  font or size is a choice, not a paste. Mixed looks inside one job's bullets are still flagged. */
export function pageFacts(t: Twin, { design = false } = {}): PageFacts {
  const pages = t.pages.filter((p) => p.items.some((i) => i.str.trim()));
  // A font with no name can't be compared: it may be the same face embedded twice.
  const fam = (id: string) => (t.fonts[id]?.name ? family(t.fonts[id].name) : "?" + id);
  const lone = (i?: Item) => !!i && BULLET.test(i.str.trim()) && i.str.trim().length === 1;
  const all: Line[] = pages.flatMap((p, n) => linesOf(p).map((l0) => {
    // Two signs in a row ("- - Xây"): Word's own list sign hidden under the box edge, then the one the reader sees.
    const solid = l0.filter((i) => i.str.trim()), l = lone(solid[0]) && lone(solid[1]) ? l0.slice(l0.indexOf(solid[1])) : l0;
    const text = textOf(l), font = most(l.map((i) => [i.font, i.str.trim().length] as [string, number])) || "";
    // The bullet glyph is often its own piece in its own font and size: the words decide the line's look.
    const words = l.filter((i) => !BULLET.test(i.str.trim()) || i.str.trim().length > 2);
    const size = r2(most((words.length ? words : l).map((i) => [i.size, i.str.trim().length] as [number, number])) || 0);
    const wfont = most((words.length ? words : l).map((i) => [i.font, i.str.trim().length] as [string, number])) || font;
    // A bullet drawn as a little shape (a browser's or designer's PDF) instead of a "•" sign, just left of the words.
    const dot = p.shapes.find((d) => d.w > 0.5 && d.w < size * 0.7 && d.h < size * 0.7 && d.x < l[0].x && l[0].x - d.x < size * 2.5 && d.y > l[0].y - size && d.y < l[0].y + 1);
    return { n, l, text: dot ? (dot.w > size * 0.4 ? "▪ " : "• ") + text : text, x: dot ? dot.x : l[0].x, y: l[0].y, size, font: wfont, fam: fam(wfont), bullet: !!dot || BULLET.test(text), chars: chars(l) };
  }));
  const bodySize = most(all.map((x) => [x.size, x.chars] as [number, number])) || 0;
  const last = pages[pages.length - 1];
  const room = last ? roomOf(last, bodySize) : { linesLeft: 0, full: 0, lines: 0 };
  const odd: PageOdd[] = [];
  const at = (x: Line) => ({ page: x.n + 1, x: Math.round(x.x), y: Math.round(x.y), size: x.size, text: x.text.slice(0, 60) });
  const fontName = (id: string) => t.fonts[id]?.name.replace(/^[A-Z]{6}\+/, "").replace(/[-,].*$/, "").replace(/(PS)?MT$|PS$/, "").replace(/([a-z])([A-Z])/g, "$1 $2") || "another font";

  // Bullets are compared only with their siblings: the bullets in the same column (a sidebar's bullets, 1 in or more
  // away, are their own group). A real student mistake is one pasted bullet among its siblings, not a styled section.
  const points: Point[] = [];
  // A bullet point is a sentence: at least 4 words with lowercase letters, so a heading drawn with an icon
  // ("• WORK EXPERIENCE") isn't one.
  const words = (x: Line) => x.text.replace(BULLET, "").trim();
  // Nor is a job or label line drawn with one: it holds a date range ("Analyst // 2020 - Present"), ends in a colon,
  // or is short and set well above the body size.
  const isPoint = (x: Line) => {
    const w = words(x), n = w.split(/\s+/).length;
    // A title ("Software Engineer, Project Manager": most words capitalised) is a heading drawn with a bullet.
    const caps = w.split(/\s+/).filter((v) => /^\p{Lu}/u.test(v)).length / n;
    return x.bullet && n >= 4 && /\p{Ll}/u.test(w) && w !== w.toUpperCase() && !RANGE.test(w) && !/[:：]$/.test(w) && !(x.size >= bodySize + 1.5 && n <= 7)
      && !(caps >= 0.7 && n <= 8);
  };
  const glyph = (x: Line) => x.text[0];
  // A dash that is a word of the sentence sits one space from the next word; a list dash is set apart by a tab.
  const spaced = (x: Line) => x.l[0].str.trim().length > 1 || !x.l[1] || x.l[1].x - (x.l[0].x + x.l[0].w) < x.size * 0.5;
  // Where a bullet's words start: its first piece that isn't only the sign.
  const wordsX = (x: Line) => (x.l.find((i) => !BULLET.test(i.str.trim()) || i.str.trim().length > 2) || x.l[0]).x;
  for (const b of all.filter(isPoint)) {
    // A wrapped line that happens to start with "-" sits where the bullet above starts its words, and that bullet hasn't
    // ended its sentence: it's that bullet's.
    const above = points[points.length - 1], aEnd = above?.all[above.all.length - 1];
    if (above && /^[-–—]/.test(b.text) && spaced(b) && aEnd!.n === b.n && b.y - aEnd!.y < aEnd!.size * 1.9 && b.x - above.head.x > 3 && Math.abs(b.x - wordsX(above.head)) < 2 && !/[.;!?]$/.test(aEnd!.text)) { above.all.push(b); continue; }
    // Where its wrapped lines start: under its first word. When the sign and the words are one piece of text, that spot
    // isn't known, so any line starting a little right of the sign counts.
    const first = b.l.find((i) => !BULLET.test(i.str.trim()) || i.str.trim().length > 2)!;
    const wrapsAt = (x: number) => (BULLET.test(first.str.trim()) ? x > b.x + 1 && x - b.x < b.size * 2.5 : Math.abs(x - first.x) < 3);
    const wraps: Line[] = [];
    let prev = b;
    for (;;) {
      const next = all.filter((m) => m.n === b.n && !m.bullet && m.y > prev.y + 1 && m.y - prev.y < prev.size * 1.9 && wrapsAt(m.x)).sort((p, q) => p.y - q.y)[0];
      if (!next) break;
      wraps.push(next); prev = next;
    }
    const lines = [b, ...wraps];
    const c = lines.reduce((k, m) => k + m.chars, 0);
    // A title set in bold all the way ("• NAM VIET Joint Stock Company") is a heading, not a bullet.
    const pieces = lines.flatMap((m) => m.l).filter((i) => i.str.trim().length > 1);
    if (pieces.length && pieces.every((i) => t.fonts[i.font]?.bold)) continue;
    // Width per letter: a size read from the file is believed only when the letters are wider or narrower to match.
    const cw = pieces.reduce((k, i) => k + i.w, 0) / (pieces.reduce((k, i) => k + i.str.length, 0) || 1);
    points.push({ head: b, all: lines, chars: c, cw, size: most(lines.map((m) => [m.size, m.chars] as [number, number]))!, font: most(lines.map((m) => [m.font, m.chars] as [string, number]))!, fam: most(lines.map((m) => [m.fam, m.chars] as [string, number]))! });
  }
  // Within a column, a run is bullets that follow one another (one job's bullets). A bullet is checked against its run;
  // a whole run is checked against the column only for a font or a clearly bigger or smaller size (a pasted-in job),
  // since a different indent or a half-point size between sections reads as a style, not a mistake.
  const fontNote = (p: Point, of: string, them: string) => `In ${fontName(p.font)}; ${them} ${fontName(of)}.`;
  const known = (f: string) => !f.startsWith("?");
  // One font for most of the text and at most one other (a student's Word resume), so a block in a second font stands out as pasted.
  const famChars = new Map<string, number>();
  for (const x of all) famChars.set(x.fam, (famChars.get(x.fam) || 0) + x.chars);
  const totalChars = [...famChars.values()].reduce((a, b) => a + b, 0) || 1;
  const oneFont = Math.max(...famChars.values()) / totalChars >= 0.7 && [...famChars.values()].filter((c) => c / totalChars >= 0.05).length <= 2;
  // Siblings share their bullet sign too: "●" bullets and the "-" sub-bullets under them are two lists.
  const owned = new Set(points.flatMap((p) => p.all));
  const byGlyph = new Map<string, Point[]>();
  for (const p of points) byGlyph.set(glyph(p.head), [...(byGlyph.get(glyph(p.head)) || []), p]);
  for (const col of [...byGlyph.values()].flatMap((ps) => columns(ps, (p) => p.head.x, 72))) {
    const runs: Point[][] = [];
    for (const p of [...col].sort((a, b) => a.head.n - b.head.n || a.head.y - b.head.y)) {
      const r = runs[runs.length - 1], q = r?.[r.length - 1], end = q?.all[q.all.length - 1];
      // A run ends at a heading or job line (any line that isn't part of a bullet) or a wide gap.
      const between = end && all.some((m) => m.n === p.head.n && m.y > end.y + 1 && m.y < p.head.y - 1 && !owned.has(m) && m.x < p.head.x + 200 && m.x + 20 > col[0].head.x - 40);
      if (r && end!.n === p.head.n && !between && p.head.y - end!.y < Math.max(end!.size, p.size) * 6) r.push(p); else runs.push([p]);
    }
    const shape = (ps: Point[]) => {
      const c = ps.reduce((k, p) => k + p.chars, 0) || 1;
      // The usual font and size are those of most bullets (one long odd bullet can outweigh two short ones in letters).
      const w = (p: Point) => 1 + p.chars / 1e4, fam = most(ps.map((p) => [p.fam, w(p)] as [string, number]))!;
      return { c, fam, size: most(ps.map((p) => [p.size, w(p)] as [number, number]))!, font: most(ps.filter((p) => p.fam === fam).map((p) => [p.font, p.chars] as [string, number]))!, x: most(ps.map((p) => [Math.round(p.head.x), 1] as [number, number]))!,
        share: (fn: (p: Point) => boolean) => ps.filter(fn).reduce((k, p) => k + p.chars, 0) / c };
    };
    const colShape = col.length >= 4 ? shape(col) : null;
    // Whole runs in another font: in a one-font resume, or when the odd block sits between runs in the usual font (a
    // job pasted in among the others). Designed resumes set a whole section apart on purpose, at the start or the end.
    const flagged = new Set<Point[]>();
    if (!design && colShape && known(colShape.fam) && colShape.share((p) => p.fam === colShape.fam) >= 0.5) {
      const famOf = (r: Point[]) => (r.every((p) => p.fam === r[0].fam) ? r[0].fam : "");
      for (let i = 0; i < runs.length; ) {
        let j = i;
        while (j + 1 < runs.length && famOf(runs[j + 1]) === famOf(runs[i])) j++;
        const block = runs.slice(i, j + 1), f = famOf(runs[i]);
        const between = i > 0 && j < runs.length - 1 && famOf(runs[i - 1]) === colShape.fam && famOf(runs[j + 1]) === colShape.fam;
        // Sitting between two jobs in the usual font is strong proof on its own, so that block may be up to half the bullets.
        const share = colShape.share((p) => p.fam === f);
        if (f && f !== colShape.fam && known(f) && ((oneFont && share < 0.34 && colShape.share((p) => p.fam === colShape.fam) >= 0.66) || (between && share < 0.5))) {
          for (const r of block) { flagged.add(r); odd.push(...r.map((p) => ({ ...at(p.head), kind: "font" as const, detail: fontNote(p, colShape.font, "your other bullets are in") }))); }
        }
        i = j + 1;
      }
    }
    for (const run of runs) {
      if (flagged.has(run)) continue;
      const rs = shape(run);
      // A whole run clearly bigger or smaller than the column's other bullets on the same page.
      const pageCol = col.filter((p) => p.head.n === run[0].head.n), ps = pageCol.length >= 4 ? shape(pageCol) : null;
      // A pasted job keeps the indent; a block set at its own spot is a separate box in a designed resume.
      if (!design && ps && oneFont && run.length >= 2 && run.length < pageCol.length / 2 && Math.abs(rs.x - ps.x) < 2 && Math.abs(rs.size - ps.size) >= 1.5 && ps.share((p) => p.size === ps.size) >= 0.4 && run.every((p) => p.size === rs.size)
        && looksSized(run, pageCol.filter((p) => p.size === ps.size))) {
        odd.push(...run.map((p) => ({ ...at(p.head), size: p.size, kind: "size" as const, detail: `Set in ${p.size} pt; your other bullets are ${ps.size} pt.` }))); continue;
      }
      // One bullet against its own run: at least 3 bullets, and the odd one out is under a third of them.
      if (run.length < 3) continue;
      // Fonts mixed inside one job's bullets are never a design. Most of the job's bullets set the right font; in a
      // tie (two and two), the column's usual font does.
      const cnt = (f: string) => run.filter((q) => q.fam === f).length;
      const base = cnt(rs.fam) * 2 > run.length || !colShape || !cnt(colShape.fam) ? rs.fam : colShape.fam;
      // A line further out, at a spot other bullets of this list use outside the job, is the level above (a "✓" line after
      // its "•" sub-points), not a slip.
      const level = (p: Point) => col.filter((q) => !run.includes(q) && Math.abs(q.head.x - p.head.x) < 2).length >= 2;
      const few = (fn: (q: Point) => boolean) => run.filter(fn).length <= Math.max(1, Math.floor(run.length / 3));
      for (const p of run) {
        if (p.fam !== base && known(p.fam) && known(base) && cnt(p.fam) * 2 <= run.length) odd.push({ ...at(p.head), kind: "font", detail: fontNote(p, rs.font, "the bullets around it are in") });
        else if (Math.abs(p.size - rs.size) >= 1 && few((q) => q.size === p.size) && looksSized([p], run.filter((q) => q.size === rs.size))) odd.push({ ...at(p.head), size: p.size, kind: "size", detail: `Set in ${p.size} pt; the bullets around it are ${rs.size} pt.` });
        else if (Math.abs(p.head.x - rs.x) > 5.5 && few((q) => Math.abs(q.head.x - p.head.x) < 2) && !(level(p) && p.head.x < rs.x) && !odd.some((o) => o.kind === "indent" && o.page === p.head.n + 1 && o.y === Math.round(p.head.y))) {
          const d = p.head.x - rs.x;
          odd.push({ ...at(p.head), kind: "indent", detail: `This bullet starts ${Math.abs(d / 72).toFixed(2)} in ${d > 0 ? "further in" : "further out"} than the bullets around it.` });
        }
      }
    }
  }

  // Dates written more than one way ("Aug 2025 – May 2026" and "08/2025 – now"), in date ranges only.
  const styles = new Map<string, { x: Line; said: string }>();
  for (const x of all) if (RANGE.test(x.text)) for (const [name, re] of DATE_STYLES) { const m = x.text.match(re); if (m && !styles.has(name)) { styles.set(name, { x, said: m[0] }); break; } }
  if (styles.size > 1) {
    const seen = [...styles.values()];
    for (const { x } of seen.slice(1)) odd.push({ ...at(x), kind: "dates", detail: `Dates are written ${seen.length} ways (${seen.map((v) => `“${v.said}”`).join(", ")}). Pick one and use it everywhere.` });
  }
  return { pages: pages.length, bodySize, linesLeft: room.linesLeft, full: room.full, lastLines: room.lines, odd: grouped(odd).slice(0, 6) };
}

/** The letters of `these` really are bigger or smaller than those of `others`, by at least 40% of what their sizes say
 *  (width per letter also moves with the words used, a few percent either way). */
function looksSized(these: Point[], others: Point[]) {
  const avg = (ps: Point[], f: (p: Point) => number) => ps.reduce((k, p) => k + f(p), 0) / (ps.length || 1);
  const want = avg(these, (p) => p.size) / (avg(others, (p) => p.size) || 1) - 1, got = avg(these, (p) => p.cw) / (avg(others, (p) => p.cw) || 1) - 1;
  return Math.sign(got) === Math.sign(want) && Math.abs(got) >= Math.abs(want) * 0.4;
}

/** Points that start within `gap` pt of each other, chained left to right: one column's bullets. */
function columns<T>(xs: T[], x: (t: T) => number, gap: number): T[][] {
  const out: T[][] = [];
  for (const p of [...xs].sort((a, b) => x(a) - x(b))) {
    const g = out[out.length - 1];
    if (g && x(p) - x(g[g.length - 1]) <= gap / 3 && x(p) - x(g[0]) <= gap) g.push(p); else out.push([p]);
  }
  return out;
}

/** How full the page is and how many body lines still fit above its bottom margin (the top margin, mirrored, at least
 *  0.5 in; never past the page's own lowest text). */
function roomOf(p: TwinPage, bodySize: number) {
  const text = p.items.filter((i) => i.str.trim());
  const top = Math.min(...text.map((i) => i.y - i.size)), low = Math.max(...text.map((i) => i.y));
  const limit = Math.max(low, p.h - Math.max(36, Math.min(top, 72)));
  // One line of body text, as the page spaces it: the usual gap between baselines of body-size lines.
  // The tighter end (lower quarter) is a wrapped line; bigger gaps are space added between bullets and sections.
  const ys = [...new Set(text.filter((i) => Math.abs(i.size - bodySize) < 0.6).map((i) => Math.round(i.y * 4) / 4))].sort((a, b) => a - b);
  const gaps = ys.slice(1).map((y, k) => y - ys[k]).filter((g) => g > bodySize * 0.9 && g < bodySize * 2.2).sort((a, b) => a - b);
  const lead = gaps[Math.floor(gaps.length / 4)] || bodySize * 1.2;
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

/** The measured page in plain words for Remy's chat, so "will one more bullet fit?" is answered from the file, not guessed. */
export function factsForChat(f: PageFacts): string {
  const room = f.pages > 1 ? `The resume runs onto page ${f.pages}: ${f.lastLines} line${f.lastLines === 1 ? "" : "s"} sit on the last page.`
    : `One page, ${f.full}% full; ${f.linesLeft === 0 ? "no room left: one more line goes onto page 2" : `room for about ${f.linesLeft} more line${f.linesLeft === 1 ? "" : "s"} of ${f.bodySize} pt text`}.`;
  const odd = f.odd.map((o) => `"${o.text.replace(/^\S+\s/, "").slice(0, 50)}"${(o.lines || 1) > 1 ? ` (+${o.lines! - 1} more)` : ""}: ${o.detail}`);
  return `${room} ${odd.length ? `Out of place: ${odd.join(" ")}` : "Fonts, sizes, indents and dates all match."}`;
}
