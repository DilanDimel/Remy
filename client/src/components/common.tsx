import type React from "react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, Sparkles, X } from "lucide-react";
import type { Label } from "@shared/types";
import { outfitsOf } from "@shared/achievements";
import { pinColor, topPins } from "@shared/pins";
import { daysUntil, fmtDate, useStore } from "../lib/store";
import { scholarMarkup, startScholar } from "./scholar";

export type RemyMood = "idle" | "wave" | "think" | "happy";

/** Remy, the fox coach: the Scholar fox everywhere, signed in or not, so the old fox never flashes while the account loads.
 *  NO CUT-OFF REMY (Dilan, Dec 4): only ever his head. Never the full body (Dilan: "I don't like his full body at all")
 *  and never chest-up. The "bust" shape is only for the office/places scenes and the two places Dilan kept (the round
 *  chat button, homepage hero portrait + Welcome medals); script/contract.ts allows it nowhere else. */
export function Remy({ size = 56, mood = "idle", className = "", outfit, shape = "head" }: { size?: number; mood?: RemyMood; className?: string; outfit?: string; shape?: "head" | "bust" }) {
  return <ScholarRemy size={size} mood={mood} className={className} outfit={outfit} head={shape === "head"} />;
}

// Owner view (Nov 22): the Scholar fox the team picked, in his business suit. Drawing, outfits and the things he
// does on his own live in scholar.ts (shared with the mascot demo); moods arrive as classes.
function ScholarRemy({ size, mood, className, outfit: asked, head }: { size: number; mood: RemyMood; className: string; outfit?: string; head?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const life = useRef<ReturnType<typeof startScholar>>();
  const outfit = useOutfit(asked), pool = useOwned();
  const ws = useStore()?.ws;
  // His three best career pins on his chest, where he's big enough to see them (Rewards, Nov 24).
  const pins = useMemo(() => (ws && !head && size >= 80 ? topPins(ws, 3).map(pinColor).join() : ""), [ws, size, head]);
  // Layout effect: the drawing goes in before the first paint, so a newly shown Remy never flashes an empty circle.
  useLayoutEffect(() => {
    if (!ref.current) return;
    const pinList = pins ? pins.split(",") : [];
    ref.current.innerHTML = scholarMarkup(outfit, pinList, head);
    life.current = startScholar(ref.current, { outfit, outfits: pool.split(","), pins: pinList, head, auto: size >= 30 }); // tiny icons stay calm
    return () => life.current?.stop();
  }, [size, outfit, pool, pins, head]);
  useEffect(() => { if (mood === "wave") life.current?.play("wave", true); }, [mood]);
  const cls = `fox scholar ${mood}${size < 56 ? " small" : ""}${head ? " head" : ""} ${className}`;
  // Head: a square crop around his ears, face and cap, so nothing below the chin is ever drawn.
  if (head) return <svg ref={ref} className={cls} width={size} height={size} viewBox="20 8 160 160" role="img" aria-label="Remy the fox, your career coach" />;
  return <svg ref={ref} className={cls} width={size} height={Math.round(size * 222 / 200)} viewBox="0 -8 200 222" role="img" aria-label="Remy the fox, your career coach" />;
}

// He wears what the student picked from what they've earned (levels unlock outfits), and only changes into those.
function useOwned() {
  const ws = useStore()?.ws;
  return (ws ? outfitsOf(ws) : ["suit"]).join();
}
function useOutfit(asked?: string) {
  const g = useStore()?.ws?.game, owned = useOwned().split(",");
  return asked || (g?.outfit && owned.includes(g.outfit) ? g.outfit : "suit");
}

const LABEL_CLASS: Record<Label, string> = {
  Live: "chip-live",
  "Demo data": "chip-demo",
  "Needs setup": "chip-setup",
  "Needs verification": "chip-verify",
  "Student provided": "chip-student",
};
/** A to-do's due date: "Overdue · Nov 25", "Today", "Tomorrow" or the date, so a missed one stands out. */
export function DueChip({ due, done }: { due: string; done?: boolean }) {
  const d = done ? null : daysUntil(due);
  const text = d === null ? fmtDate(due) : d < 0 ? `Overdue · ${fmtDate(due)}` : d === 0 ? "Today" : d === 1 ? "Tomorrow" : fmtDate(due);
  return <span className={"chip " + (d !== null && d < 0 ? "chip-bad" : d !== null && d <= 1 ? "chip-setup" : "chip-plain")} data-testid="chip-due">{text}</span>;
}

export function StatusChip({ label, children }: { label: Label; children?: ReactNode }) {
  return (
    <span className={`chip ${LABEL_CLASS[label]}`} data-testid={`label-${label.replace(/\s/g, "-").toLowerCase()}`}>
      <span className="dot" aria-hidden />
      {children ?? label}
    </span>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  // Drawn on <body>: inside an animated page (a leftover transform) a fixed pop-up would sit far down the page.
  return createPortal(
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} style={wide ? { maxWidth: 860 } : undefined}>
        <div className="row-between modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close" data-testid="button-close-modal"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Spinner() {
  return <span className="spinner" aria-hidden />;
}

export function Busy({ busy, children }: { busy: boolean; children: ReactNode }) {
  return <>{busy ? <Spinner /> : null}{children}</>;
}

/** A labelled sample of what a feature makes, shown in place of a paragraph before the student has their own (owners first, Nov 22, 2026). */
export function Example({ children, testid }: { children: ReactNode; testid?: string }) {
  return <div className="example" data-testid={testid}><span className="example-tag">Example</span>{children}</div>;
}

/** The page's area tile next to its title (owners in Simpler Remy; hidden otherwise by index.css). */
export function AreaTile({ hue, children }: { hue: "jobs" | "resume" | "track" | "cal" | "path" | "int" | "people" | "acct"; children: ReactNode }) {
  return <span className="area-tile" style={{ "--h": `var(--hue-${hue})` } as React.CSSProperties} aria-hidden="true">{children}</span>;
}

/** One header on every tab (one design, Dec 5): area tile, title, one line, actions on the right, then an optional
 *  context row ("Searching for", "Planning for") of chips. Pages used to copy this markup each in their own way. */
/** On phones the title sits in the top bar, so a header that only holds a fixed intro line (.ph-intro) is hidden there. */
export function PageHead({ hue, icon, title, line, actions, context, testid }: { hue: Parameters<typeof AreaTile>[0]["hue"]; icon: ReactNode; title: ReactNode; line?: ReactNode; actions?: ReactNode; context?: ReactNode; testid?: string }) {
  return (<>
    <div className={"page-head" + (typeof line === "string" && !actions ? " ph-intro" : "")} data-hue={hue} style={{ "--h": `var(--hue-${hue})` } as React.CSSProperties} data-testid={testid}>
      <div><h1><AreaTile hue={hue}>{icon}</AreaTile>{title}</h1>{typeof line === "string" ? <p>{line}</p> : line}</div>
      {actions}
    </div>
    {context && <div className="search-for ctx-row">{context}</div>}
  </>);
}

/** Remy's next step (one design, Dec 5): the one place Remy suggests something, right under the header on every tab.
 *  A title, an orange "Why" line, one main button and Not now; a count on the right. No face here: the Ask Remy
 *  button in the corner is Remy's face on every tab. */
export function RemyNext({ title, why, label, onDo, onNotNow, count, testid = "remy-next", ids = {}, alt }: { title: ReactNode; why?: ReactNode; label: ReactNode; onDo: () => void; onNotNow?: () => void; count?: { n: ReactNode; of: string }; testid?: string; ids?: { title?: string; button?: string; count?: string; notNow?: string }; alt?: { label: string; run: () => void; testid: string } }) {
  return (
    <section className="remy-next" aria-label="Remy's next step" data-testid={testid}>
      <div className="remy-next-text">
        <span className="remy-next-k"><Sparkles aria-hidden="true" /> Remy's next step</span>
        <div>
          <h2 data-testid={ids.title}>{title}</h2>
          {why && <p className="why-line"><b>Why</b> {why}</p>}
        </div>
      </div>
      <div className="remy-next-acts">
        <button className="btn btn-primary" onClick={onDo} data-testid={ids.button || `button-${testid}`}>{label}</button>
        {alt && <button className="btn btn-secondary" onClick={alt.run} data-testid={alt.testid}>{alt.label}</button>}
        {onNotNow && <button className="btn btn-ghost" onClick={onNotNow} data-testid={ids.notNow || `button-${testid}-not-now`}>Not now</button>}
      </div>
      {count && <div className="remy-next-count" data-testid={ids.count}><b>{count.n}</b>{count.of}</div>}
    </section>
  );
}

/** Nothing here yet. Students: Remy, a title, a line, an action, centred. Owners in Simpler Remy (polish pass, Dec 4):
 *  the same parts in one row, a coloured icon tile instead of Remy (index.css "Polish pass"). */
export function Empty({ title, body, action, icon }: { title: string; body?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="empty">
      <Remy size={44} />
      <span className="empty-tile" aria-hidden="true">{icon ?? <Sparkles size={20} />}</span>
      <div className="empty-text">
        <h3 style={{ color: "var(--ink)" }}>{title}</h3>
        {body && <p className="small">{body}</p>}
      </div>
      {action}
    </div>
  );
}

export function AiUnavailableNote() {
  return (
    <div className="notice notice-warn" role="note">
      <strong>AI needs setup.</strong>
      <div>This server has no AI model configured, so AI-written drafts are unavailable. Uploads, editing, checks and exports still work.</div>
    </div>
  );
}

/** Remy is still in development; shown beside the logo everywhere. */
/** Remy's one logo, the same on every page (Dec 10: Ashton's lowercase "remy." with a round orange dot). The dot takes the
 *  colour each theme gives `.logo b`. */
export const Logo = () => <span className="logo-text">remy<b aria-hidden="true" /></span>;
/** The browser tab says which page you're on first, Remy last (Dec 10 research: tabs truncate from the right). */
export const HOME_TITLE = "Remy · Find the jobs you can actually get";
export function useTitle(page?: string, exact?: string) { const t = exact || (page ? `${page} · Remy` : HOME_TITLE); useEffect(() => { document.title = t; }, [t]); }
export const BetaBadge = () => <span className="beta-badge" title="Remy is in development: features may change or be unfinished">Beta</span>;

/** Remy's replies: **bold** and "•"/"-" bullet lines, nothing else (no links or HTML from the AI). */
export function Rich({ text }: { text: string }) {
  const bold = (line: string) => line.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part.replace(/\*\*/g, "")));
  const blocks: JSX.Element[] = [];
  let items: string[] = [];
  const flush = () => { if (items.length) blocks.push(<ul key={blocks.length} className="bubble-list">{items.map((t, i) => <li key={i}>{bold(t)}</li>)}</ul>); items = []; };
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*(?:[•*-]|\d+[.)])\s+(.*)$/);
    if (m) { items.push(m[1]); continue; }
    flush();
    if (line.trim()) blocks.push(<p key={blocks.length}>{bold(line)}</p>);
  }
  flush();
  return <>{blocks}</>;
}

/** Long AI work: names the stages Remy goes through, in order, so a wait doesn't look frozen. Stays on the last one. */
export function WorkingSteps({ steps, every = 4000 }: { steps: string[]; every?: number }) {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((n) => Math.min(n + 1, steps.length - 1)), every); return () => clearInterval(t); }, [steps.length, every]);
  return (
    <div className="working-steps" role="status" aria-live="polite" data-testid="working-steps">
      {steps.map((s, k) => <span key={s} className={k < i ? "done" : k === i ? "now" : ""}>{k < i ? <Check size={12} /> : k === i ? <Spinner /> : <i />}{s}</span>)}
    </div>
  );
}

/** Copy with a visible "Copied" checkmark on the button itself (not only a toast far away). */
export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const copy = () => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1600); }, () => setFailed(true));
  return (
    <button className={"btn btn-ghost btn-sm" + (done ? " copied" : "")} onClick={copy} aria-live="polite">
      {done ? <><Check size={14} style={{ color: "var(--success, #22a05a)" }} /> Copied</> : failed ? "Select and copy it" : <><Copy size={14} /> {label}</>}
    </button>
  );
}
