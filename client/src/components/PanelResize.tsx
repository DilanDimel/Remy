import { useEffect, useState, type CSSProperties } from "react";

// Owners (Dilan, Dec 3): drag the left menu's or Remy's edge to choose how wide it is, instead of closing it.
// Widths are this browser's own preference (localStorage), clamped so the page in the middle keeps room.
type Side = "nav" | "asst";
const KEY = "remy.panel-widths";
const LIMIT: Record<Side, [number, number, number]> = { nav: [240, 248, 340], asst: [320, 360, 620] }; // min (the owner row and labels still fit), default, max
// Drag past the min to fold away, like a desktop app: the menu snaps to its icon rail, Remy's panel closes (Dilan, Dec 3).
const SNAP: Record<Side, number> = { nav: 150, asst: 240 };
const MIN_PAGE = 900; // css px: pages lay out for the viewport, so below this Jobs cards, Home and Calendar get cramped (Dec 3)

function read(): Partial<Record<Side, number>> {
  try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { return {}; }
}
const clamp = (side: Side, v: number) => Math.round(Math.min(LIMIT[side][2], Math.max(LIMIT[side][0], v)));

/** The shell's width variables for the saved sizes, and a setter the handles use. */
export function usePanelWidths(on: boolean) {
  const [w, setW] = useState(read);
  const set = (side: Side, v?: number) => setW((cur) => {
    const next = { ...cur, [side]: v === undefined ? undefined : clamp(side, v) };
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private window: keep it for this visit */ }
    return next;
  });
  // A width saved on a bigger screen still leaves the page its room here (Remy's panel gives way first).
  const z = typeof window === "undefined" ? 1 : parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--app-zoom")) || 1;
  const room = typeof window === "undefined" ? Infinity : window.innerWidth / z - (w.nav || LIMIT.nav[1]) - MIN_PAGE;
  const asst = w.asst ? Math.max(LIMIT.asst[0], Math.min(w.asst, room)) : undefined;
  const style = (on ? { "--nav-user": w.nav ? `${w.nav}px` : undefined, "--asst-user": asst ? `${asst}px` : undefined } : {}) as CSSProperties;
  return { widths: w, set, style };
}

/** A thin handle on a panel's inner edge: drag, arrow keys (16 px), or double-click to go back to the default.
 *  While dragging, the width is written straight to the shell (no re-render per move) and saved on release. */
export function PanelResize({ side, width, onSize, folded = false, onFold }: { side: Side; width?: number; onSize: (v?: number) => void; folded?: boolean; onFold?: (folded: boolean) => void }) {
  const [drag, setDrag] = useState(false);
  const current = width ?? LIMIT[side][1];
  useEffect(() => {
    if (!drag) return;
    const root = document.documentElement, shell = document.querySelector<HTMLElement>(".shell");
    root.classList.add("panel-resizing");
    let last = current, fold = folded;
    const move = (e: PointerEvent) => {
      const z = parseFloat(getComputedStyle(root).getPropertyValue("--app-zoom")) || 1; // the shell is zoomed on laptops
      const v = side === "nav" ? e.clientX : window.innerWidth - e.clientX;
      const other = document.querySelector(side === "nav" ? ".assistant" : ".sidebar")?.getBoundingClientRect().width || 0;
      const want = Math.min(v, window.innerWidth - other - MIN_PAGE * z) / z;
      fold = !!onFold && want < SNAP[side];
      shell?.classList.toggle(side === "nav" ? "nav-collapsed" : "asst-folding", fold);
      if (!fold) { last = clamp(side, want); shell?.style.setProperty(side === "nav" ? "--nav-user" : "--asst-user", `${last}px`); }
    };
    const up = () => setDrag(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up);
      root.classList.remove("panel-resizing"); shell?.classList.remove("asst-folding");
      if (!fold) onSize(last);
      if (fold !== folded) onFold?.(fold);
    };
  }, [drag, side]);
  const grow = side === "nav" ? "ArrowRight" : "ArrowLeft", shrink = side === "nav" ? "ArrowLeft" : "ArrowRight";
  return (
    <div className={`panel-resize panel-resize-${side}${drag ? " on" : ""}`} role="separator" aria-orientation="vertical" tabIndex={0}
      aria-label={side === "nav" ? "Resize the menu" : "Resize Remy's panel"} aria-valuenow={folded ? 0 : current} aria-valuemin={LIMIT[side][0]} aria-valuemax={LIMIT[side][2]}
      title="Drag to resize. Double-click to reset."
      onPointerDown={(e) => { e.preventDefault(); setDrag(true); }}
      onDoubleClick={() => { onSize(undefined); if (folded) onFold?.(false); }}
      onKeyDown={(e) => { if (e.key === grow) { if (folded) onFold?.(false); else onSize(current + 16); } else if (e.key === shrink) onSize(current - 16); else return; e.preventDefault(); }}
      data-testid={`resize-${side}`} />
  );
}
