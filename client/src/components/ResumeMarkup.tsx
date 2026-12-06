// Redesign stage 3 (owners first, Nov 21, 2026): the whole resume on one page, colour-coded like the reference the team
// shared (action words, hard skills, soft skills, numbers, results), with every problem marked on its own line and one
// "Things to fix" list beside it. The checks are Remy's existing ones (shared/bullets.ts, shared/review.ts); the colours
// only show what's already in the student's words, nothing is added or guessed.
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ResumeDoc, ResumeStyle } from "@shared/types";
import { isListSection } from "@shared/bullets";
import { filePages, reviewResume, type BulletRef } from "@shared/review";
import { X, ArrowLeft, ArrowRight, Eye } from "lucide-react";
import { BulletFix } from "./ResumeReview";
import { Remy } from "./common";
import { useStore } from "../lib/store";
import { closeRemy, takeWalk } from "../lib/tailorChat";
import { CATS, explain, fixLines, issues, ranges, toolsRegex, type Cat, type FixLine } from "@shared/markup";
import { PHONE_QUERY } from "../hooks/use-mobile";
export { CATS, explain, issues, ranges, toolsRegex, type Cat, type Range } from "@shared/markup";

// The look of the student's own file (font, size, margins Remy read from it), so the page looks like theirs.
const FONTS: [RegExp, string][] = [
  [/garamond/i, 'Garamond, "EB Garamond", "Times New Roman", serif'], [/calibri|carlito/i, 'Calibri, Carlito, "Segoe UI", Arial, sans-serif'],
  [/cambria|caladea/i, 'Cambria, Caladea, Georgia, serif'], [/times/i, '"Times New Roman", Times, serif'], [/georgia/i, "Georgia, serif"],
  [/palatino|antiqua/i, '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif'], [/helvetica|arial|liberation ?sans/i, "Arial, Helvetica, sans-serif"],
  [/aptos/i, 'Aptos, Calibri, "Segoe UI", Arial, sans-serif'], [/roboto/i, "Roboto, Arial, sans-serif"], [/courier|mono|consolas/i, '"Courier New", Courier, monospace'],
];
export function paperStyle(st?: ResumeStyle): Record<string, string> | undefined {
  if (!st) return undefined;
  const named = st.font ? FONTS.find(([re]) => re.test(st.font!))?.[1] || `"${st.font.replace(/"/g, "")}", ${st.serif ? "Georgia, serif" : "Arial, sans-serif"}` : st.mono ? FONTS[9][1] : st.serif ? '"Times New Roman", Georgia, serif' : "Arial, Helvetica, sans-serif";
  // Points to screen pixels (96/72); a Letter page is 8.5in = 816px wide.
  return { fontFamily: named, fontSize: `${(st.size * 4) / 3}px`, padding: `${Math.round((st.margin * 4) / 3 * 0.75)}px ${Math.round((st.margin * 4) / 3)}px` };
}

function marked(text: string, tools: RegExp, on: Set<Cat>): ReactNode {
  const rs = ranges(text, tools).filter((r) => on.has(r[2]));
  if (!rs.length) return text;
  const parts: ReactNode[] = [];
  let at = 0;
  rs.forEach(([s, e, c], i) => { if (s > at) parts.push(text.slice(at, s)); parts.push(<mark key={i} className={`rm-${c}`}>{text.slice(s, e)}</mark>); at = e; });
  if (at < text.length) parts.push(text.slice(at));
  return parts;
}
/** The line with its tags, the last word and the tags kept together so a tag never wraps onto a line by itself. */
function tagged(text: string, flags: ReactNode[], tools: RegExp, on: Set<Cat>): ReactNode {
  if (!flags.length) return marked(text, tools, on);
  const k = text.trimEnd().lastIndexOf(" ") + 1;
  if (k <= 0 || ranges(text, tools).some(([s, e]) => s < k && e > k)) return <span className="rm-tail">{marked(text, tools, on)}{flags}</span>;
  return <>{marked(text.slice(0, k), tools, on)}<span className="rm-tail">{marked(text.slice(k), tools, on)}{flags}</span></>;
}
/** `plain`: just the page, no colours, tags or side list (the resume preview where a browser can't show the PDF). */
/** `side`: replaces the built-in "things to fix" list (stage 3 puts Remy's review with its inline fixes there). */
/** `real`: draws the student's own file (with colours) in place of Remy's drawn page; null = use the drawn page. */
const PAGE_W = 1000; // the drawn page's layout width (CSS px, unzoomed): its column at 1440 with Remy's panel closed
const zoomOf = (el: Element) => (el as Element & { currentCSSZoom?: number }).currentCSSZoom || 1;
type Step = { b: BulletRef; kind: "numbers" | "verbs" };
/** What the side panel (`panel` mode) gets: start the walk (at a line), the open question when it can't sit under its
 *  line (their own PDF or Word file is a picture, nothing can be pushed apart there), and the highlight filter. */
export type SideCtx = { start: (line?: string) => void; coach: ReactNode; walking: boolean; filter: Cat | null };
const sq = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, "");

/** `upd`: Remy walks the flagged lines one at a time right on the page, his question under each line (owners). */
/** `panel` (owners, Simpler Remy, Dec 3): highlights are filters (problems only by default), each fix opens under its
 *  line and pushes the page apart instead of floating over it, and the 6-second view blurs the page itself. */
export function ResumeMarkup({ doc, onFix, plain = false, look, side, real, upd, panel = false }: { doc: ResumeDoc; onFix: (where: "review" | "edit", line?: { text: string; kind: string }) => void; plain?: boolean; look?: ResumeStyle; side?: ReactNode | ((walk: () => void, ctx: SideCtx) => ReactNode); real?: (on: Set<Cat>) => ReactNode; upd?: (fn: (d: ResumeDoc) => void) => void; panel?: boolean }) {
  const [on, setOn] = useState<Set<Cat>>(new Set(plain || panel ? [] : CATS.map(([c]) => c)));
  const [glance, setGlance] = useState(false); // the 6-second view: only names, titles, employers and dates stay sharp
  const { ws } = useStore();
  const tools = useMemo(() => toolsRegex(doc), [doc.skills]);
  const ownFile = glance ? null : real?.(on) ?? null;
  const inline = panel && !ownFile; // the question goes right under its line on Remy's drawn page
  const review = useMemo(() => reviewResume(doc, { listLike: true, pages: filePages(ws?.resume) }), [doc, ws?.resume]); // owners' page: certifications listed like skills need no dates
  // Tap a highlight or a flag: Remy's reason and what to change, beside the tap.
  const [why, setWhy] = useState<{ kind: string; text: string; line: string; x: number; y: number } | null>(null);
  const tap = (target: EventTarget | null, x: number, y: number) => {
    if (plain) return false;
    const el = (target as Element | null)?.closest?.("mark, .rm-flag, .rr-hl") as HTMLElement | null;
    if (!el) { setWhy(null); return false; }
    const flag = el.classList.contains("rm-flag");
    const cat = [...el.classList].find((k) => /^rm-(action|hard|soft|number|result)$/.test(k))?.slice(3);
    const text = el.dataset.t || el.textContent || "";
    const kinds = flag ? text.split(" · ").map((t) => t.trim()) : [cat || ""];
    // Placed inside the page body, so the popover scrolls with its line (Dilan, Nov 23: "it moves with it"). Units are
    // the body's own pixels: the app shell is zoomed, screen pixels are divided by that zoom.
    const h = body.current!.getBoundingClientRect(), z = zoomOf(body.current!);
    const left = Math.max(0, Math.min((x - h.left) / z, h.width / z - 328)), below = y + 290 <= window.innerHeight;
    setWhy({ kind: kinds.join("|"), text: flag ? "" : text, line: el.closest("li, p")?.textContent || "", x: left, y: (y - h.top) / z + (below ? 14 : -290) });
    return true;
  };
  const onTap = (e: React.MouseEvent) => { if (tap(e.target, e.clientX, e.clientY)) { e.preventDefault(); e.stopPropagation(); } };
  const body = useRef<HTMLDivElement>(null);
  // Desktop: the drawn page is laid out at one fixed width and scaled to fit, so opening Remy's panel shrinks it like
  // a page instead of re-wrapping every line (Demetre, Nov 24). Phones keep the wrapping layout.
  const paper = useRef<HTMLElement>(null);
  useEffect(() => {
    const host = body.current, el = paper.current;
    if (!host || !el) return;
    const fit = () => {
      el.style.zoom = "";
      if (matchMedia(PHONE_QUERY).matches) return;
      const col = el.getBoundingClientRect().width / zoomOf(host);
      el.style.zoom = String(Math.min(1.25, col / PAGE_W));
    };
    // No separate first fit(): the observer's first call lands before the first paint anyway, and each fit() forces a
    // page layout twice (zoom reset, then measure), which doubled the Resume page's opening cost on slow laptops.
    const ro = new ResizeObserver(fit);
    ro.observe(host);
    ro.observe(el); // its column narrows when Remy's card moves beside it (open foldables)
    return () => ro.disconnect();
  }, [!!ownFile]);
  useEffect(() => { // taps inside the Word-file frame (ResumeReal) arrive as "rr-tap"
    const el = body.current; if (!el) return;
    const on = (e: Event) => { const d = (e as CustomEvent).detail; tap(d.el, d.x, d.y); };
    el.addEventListener("rr-tap", on); return () => el.removeEventListener("rr-tap", on);
  });
  // Remy's walk through the flagged lines, asked on the resume itself (Dilan, Nov 23: "not through chat bot ... on the
  // literally resume"). The list is fixed when the walk starts, so a line stays in it after its fix.
  const [walk, setWalk] = useState<{ list: Step[]; i: number } | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  // The soft highlight around the line Remy is rewriting, drawn over the page so it fits any view (Dilan, Nov 24: the
  // outline was tight, clipped the bullet and looked crude).
  const [mark, setMark] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const startWalk = (line = "") => {
    const list: Step[] = fixLines(doc).map(({ kind, ...b }: FixLine) => ({ b, kind }));
    if (!list.length) return;
    closeRemy(); // Remy is on the resume now, so his side panel makes room (Demetre, Nov 24)
    setWalk({ list, i: Math.max(0, list.findIndex((x) => sq(line).includes(sq(x.b.text).slice(0, 40)))) });
  };
  useEffect(() => { // a "fix my resume" from chat (Simpler Remy) starts this walk, once
    if (!upd) return;
    const on = () => { if (takeWalk()) startWalk(); };
    on(); window.addEventListener("remy-walk", on); return () => window.removeEventListener("remy-walk", on);
  }, [upd]);
  const cur = walk?.list[walk.i];
  const scrolledTo = useRef("");
  useEffect(() => {
    if (!cur) { setPos(null); setMark(null); return; }
    const place = () => {
      const host = body.current; if (!host) return;
      const live = doc.sections.flatMap((s) => s.entries.flatMap((e) => e.bullets)).find((x) => x.id === cur.b.id)?.text ?? cur.b.text;
      const key = sq(live).slice(0, 40);
      const frame = host.querySelector<HTMLIFrameElement>("iframe.rr-frame");
      const pdf = host.querySelector<HTMLElement>(".rr-pdf");
      const paper = (frame || host.querySelector(".rm-paper") || pdf)?.getBoundingClientRect();
      // Their own PDF (page images): the line's flag tag marks where the line ends (Nov 24: the walk never showed there).
      const el = frame?.contentDocument
        ? Array.from(frame.contentDocument.querySelectorAll<HTMLElement>("p")).find((p) => sq(p.textContent || "").includes(key)) ?? null
        : pdf ? Array.from(pdf.querySelectorAll<HTMLElement>(".rr-flag")).find((f) => sq(f.dataset.line || "") === sq(cur.b.text) || sq(f.dataset.line || "") === sq(live)) ?? null
        : host.querySelector<HTMLElement>(`[data-bid="${cur.b.id}"]`);
      if (!el || !paper) { if (!pdf) { setPos(null); setMark(null); } return; } // a fixed line loses its flag on the PDF: stay put
      // All in the body's own pixels: screen pixels over the shell's zoom. Rects inside the frame are already in them.
      const r = el.getBoundingClientRect(), h = host.getBoundingClientRect(), z = zoomOf(host);
      const px = (paper.left - h.left) / z, pw = paper.width / z;
      // The line's box in body pixels, padded to take in the bullet on the left and the tag on the right.
      const box = frame ? { t: (paper.top - h.top) / z + r.top, l: px + r.left, w: r.width, h: r.height }
        : pdf ? { t: (r.top - h.top) / z, l: px + pw * 0.06, w: (r.right - h.left) / z - (px + pw * 0.06), h: r.height / z }
        : { t: (r.top - h.top) / z, l: (r.left - h.left) / z, w: r.width / z, h: r.height / z };
      const ml = Math.max(px + 4, box.l - 22), mr = Math.min(px + pw - 4, box.l + box.w + 8);
      const m = { top: box.t - 4, left: ml, width: mr - ml, height: box.h + 8 };
      setMark((p) => (p && Math.abs(p.top - m.top) < 1 && Math.abs(p.left - m.left) < 1 && Math.abs(p.width - m.width) < 1 && Math.abs(p.height - m.height) < 1 ? p : m));
      const top = frame ? (paper.top - h.top) / z + r.bottom + 6 : (r.bottom - h.top) / z + 6;
      const lineLeft = frame ? px + r.left : pdf ? px : (r.left - h.left) / z;
      const width = Math.min(540, pw - 16);
      const left = Math.max(px + 8, Math.min(lineLeft, px + pw - width - 8));
      setPos((p) => (p && Math.abs(p.top - top) < 1 && Math.abs(p.left - left) < 1 && p.width === width ? p : { top, left, width }));
    };
    place();
    const t = setInterval(place, 400); // shortcut: polls, because the Word frame redraws by itself after each change; fine for one open walk
    return () => clearInterval(t);
  }, [cur?.b.id, walk?.i, doc]);
  const coach = useRef<HTMLDivElement>(null);
  const markEl = useRef<HTMLDivElement>(null);
  useEffect(() => { // bring each new question into view, whatever scrolls the page
    if (!pos || !walk || scrolledTo.current === cur!.b.id + walk.i) return;
    scrolledTo.current = cur!.b.id + walk.i;
    // Phones: the question is a card pinned above the tab bar, so bring the line itself up top instead.
    const phone = matchMedia(PHONE_QUERY).matches;
    // Panel with their own file: the question sits in the panel, so bring the line itself into view.
    (phone ? markEl.current : panel && !inline ? markEl.current : coach.current)?.scrollIntoView({ behavior: "smooth", block: phone ? "start" : "center" });
  }, [pos, walk?.i]);
  const step = (d: number) => setWalk((w) => (w && w.i + d >= 0 && w.i + d < w.list.length ? { ...w, i: w.i + d } : null));
  const bullets = doc.sections.filter((s) => !isListSection(s.heading, true)).flatMap((s) => s.entries.flatMap((e) => e.bullets.map((b) => b.text))).filter((t) => t.trim());
  const count = (c: Cat) => bullets.filter((b) => ranges(b, tools).some((r) => r[2] === c)).length;
  const flip = (c: Cat) => setOn((s) => { const n = new Set(s); n.has(c) ? n.delete(c) : n.add(c); return n; });
  const pick = (c: Cat) => setOn((s) => (s.has(c) && s.size === 1 ? new Set() : new Set([c]))); // panel: one filter at a time
  const filter = panel && on.size === 1 ? [...on][0] : null;
  const coachCard = (style?: React.CSSProperties) => walk && cur && upd ? (
          <div ref={coach} className={"rm-coach" + (panel ? " rm-coach-inline" : "")} style={style} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Remy's question about this line" data-testid="rm-coach">
            <div className="row-between" style={{ gap: 8, flexWrap: "nowrap" }}>
              <span className="row small" style={{ gap: 8, flexWrap: "nowrap" }}><Remy size={26} mood="think" /><b>Let's make this line stronger</b></span>
              <span className="row xs muted" style={{ gap: 2, flexWrap: "nowrap", flex: "none" }}>
                {walk.i + 1} of {walk.list.length}
                <button className="btn btn-ghost btn-sm" onClick={() => step(-1)} disabled={walk.i === 0} aria-label="Previous line" data-testid="button-walk-prev"><ArrowLeft size={14} /></button>
                <button className="btn btn-ghost btn-sm" onClick={() => step(1)} disabled={walk.i === walk.list.length - 1} aria-label="Skip this line" data-testid="button-walk-skip"><ArrowRight size={14} /></button>
                <button className="btn btn-ghost btn-sm" onClick={() => setWalk(null)} aria-label="Stop" data-testid="button-walk-stop"><X size={14} /></button>
              </span>
            </div>
            <BulletFix key={cur.b.id + walk.i} b={cur.b} kind={cur.kind} upd={upd} autoFocus compact onNext={walk.i < walk.list.length - 1 ? () => step(1) : () => setWalk(null)} />
          </div>
  ) : null;
  const c = doc.contact;
  return (
    <section className={"rm" + (plain ? " rm-plain" : "")} data-testid={plain ? "resume-plain" : "resume-markup"}>
      {!plain && panel && <div className="rm-filters" role="group" aria-label="Show on my resume">
        <span className="xs muted hide-phone">Show on my resume:</span>
        <button className="rm-pill" aria-pressed={!on.size} onClick={() => setOn(new Set())} data-testid="rm-filter-problems">Problems only</button>
        {CATS.map(([k, label]) => <button key={k} className="rm-pill" aria-pressed={filter === k} onClick={() => pick(k)} data-testid={`rm-key-${k}`}>{label}</button>)}
        <button className="rm-pill rm-pill-glance" aria-pressed={glance} onClick={() => setGlance(!glance)} data-testid="button-six-second"><Eye size={13} /> 6-second view</button>
      </div>}
      {glance && <p className="xs muted" data-testid="six-second-note">Recruiters often decide in about 7 seconds whether to keep reading, and their eyes go to names, titles, employers and dates. If those alone don't tell your story, move your strongest title or employer up.</p>}
      {!plain && !panel && <div className="rm-legend" role="group" aria-label="Highlight">
        {CATS.map(([k, label]) => (
          <button key={k} className={`rm-key rm-${k}`} aria-pressed={on.has(k)} onClick={() => flip(k)} data-testid={`rm-key-${k}`}>
            {label} <b>{count(k)}/{bullets.length}</b>
          </button>
        ))}
        {upd && !walk && <button className="btn btn-primary btn-sm rm-walk-start" onClick={() => startWalk()} data-testid="button-walk-start">Fix with Remy, line by line</button>}
      </div>}
      <div className={"rm-body" + (glance ? " rm-glance" : "")} ref={body} onClick={onTap}>
        {ownFile ?? <article ref={paper} className="rm-paper" aria-label="Your resume, colour-coded" style={paperStyle(look)}>
          <h2 className="rm-name">{c.name || "Your name"}</h2>
          <p className="rm-contact">{[c.location, c.phone, c.email, c.links].filter((x) => x.trim()).join(" | ")}</p>
          {doc.sections.map((s) => (
            <Fragment key={s.id}>
              <h3 className="rm-head">{s.heading}</h3>
              {s.entries.map((e) => (
                <div key={e.id} className="rm-entry">
                  <div className="rm-row"><b>{e.org}</b><span>{e.location}</span></div>
                  <div className="rm-row rm-sub"><i>{e.role}</i><span>{e.dates || (plain || isListSection(s.heading, true) || !(e.role.trim() || e.org.trim()) ? null : <span className="rm-flag">No dates</span>)}</span></div>
                  <ul>
                    {e.bullets.filter((b) => b.text.trim()).map((b) => {
                      const probs = plain || isListSection(s.heading, true) ? [] : issues(b.text, doc);
                      return (
                        <Fragment key={b.id}>
                        <li data-bid={b.id} className={(probs.length ? "rm-has-issue" : "") + (inline && cur?.b.id === b.id ? " rm-cur" : "")}>
                          {tagged(b.text.replace(/^[•\-–*]\s*/, ""), probs.map((p) => <button key={p} className="rm-flag" title="Why?" data-testid="rm-flag">{p}</button>), tools, on)}
                        </li>
                        {inline && cur?.b.id === b.id && <li className="rm-coach-li">{coachCard()}</li>}
                        </Fragment>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </Fragment>
          ))}
          {doc.skills.length > 0 && (<>
            <h3 className="rm-head">Skills</h3>
            {doc.skills.map((k) => <p key={k.id} className="rm-skill"><b>{k.label ? k.label + ": " : ""}</b>{marked(k.items, tools, on)}</p>)}
          </>)}
        </article>}
        {walk && cur && mark && upd && !inline && <div ref={markEl} className="rm-coach-mark" style={mark} aria-hidden="true" data-testid="rm-coach-mark" />}
        {walk && cur && pos && upd && !panel && coachCard({ position: "absolute", top: pos.top, left: pos.left, width: pos.width })}
        {why && (
          <div className="rm-why" role="dialog" aria-label="Why Remy marked this" style={{ left: why.x, top: Math.max(0, why.y), position: "absolute" }} onClick={(e) => e.stopPropagation()} data-testid="rm-why">
            {why.kind.split("|").map((k) => { const x = explain(k, why.text); return (
              <div key={k} className="stack-sm">
                <b>{x.title}</b>
                <span className="small">{x.body}</span>
                {x.alt && <span className="small"><b>Try:</b> {x.alt}</span>}
              </div>
            ); })}
            <div className="row" style={{ gap: 6 }}>
              {why.kind.split("|").some((k) => explain(k, "").fix) && <button className="btn btn-primary btn-sm" onClick={() => { setWhy(null); if (upd) startWalk(why.line); else onFix("review", { text: why.line, kind: why.kind }); }} data-testid="button-why-fix">Fix with Remy</button>}
              {why.kind === "No dates" && <button className="btn btn-primary btn-sm" onClick={() => { setWhy(null); onFix("edit"); }} data-testid="button-why-edit">Add dates</button>}
              <button className="btn btn-ghost btn-sm" onClick={() => setWhy(null)} data-testid="button-why-close">Close</button>
            </div>
          </div>
        )}
        {!plain && side && <aside className={panel ? "rm-side rfp" : "rm-side rm-side-review"} aria-label="What to fix">{typeof side === "function" ? side(() => startWalk(), { start: startWalk, coach: panel && !inline ? coachCard() : null, walking: !!walk, filter }) : side}</aside>}
        {!plain && !side && <aside className="rm-side" aria-label="What to fix">
          <h3>{review.todo.length ? `${review.todo.length} thing${review.todo.length === 1 ? "" : "s"} to fix` : "Nothing big to fix"}</h3>
          {review.todo.map((t, i) => (
            <div key={i} className="rm-todo">
              <b>{t.title}</b>
              {"why" in t && <span className="xs muted">{t.why}</span>}
              <button className="btn btn-secondary btn-sm" onClick={() => onFix(t.kind === "contact" || t.kind === "dates" ? "edit" : "review")} data-testid="rm-fix">{t.kind === "contact" || t.kind === "dates" ? "Fix it" : "Fix with Remy"}</button>
            </div>
          ))}
          {review.good.length > 0 && <div className="rm-good">{review.good.map((g) => <span key={g} className="xs">✓ {g}</span>)}</div>}
          <p className="xs muted">Colours show what's already in your words; Remy never adds anything you didn't write.</p>
        </aside>}
      </div>
    </section>
  );
}
