import { useEffect, useState, type CSSProperties } from "react";

// Owners (Dilan, Dec 3): drag the left menu's or Remy's edge to choose how wide it is, instead of closing it.
// Widths are this browser's own preference (localStorage), clamped so the page in the middle keeps room.
type Side = "nav" | "asst";
const KEY = "remy.panel-widths";
const LIMIT: Record<Side, [number, number, number]> = { nav: [180, 236, 340], asst: [300, 360, 620] }; // min, default, max
const MIN_PAGE = 560;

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
  const style = (on ? { "--nav-user": w.nav ? `${w.nav}px` : undefined, "--asst-user": w.asst ? `${w.asst}px` : undefined } : {}) as CSSProperties;
  return { widths: w, set, style };
}

/** A thin handle on a panel's inner edge: drag, arrow keys (16 px), or double-click to go back to the default. */
export function PanelResize({ side, width, onSize }: { side: Side; width?: number; onSize: (v?: number) => void }) {
  const [drag, setDrag] = useState(false);
  const current = width ?? LIMIT[side][1];
  useEffect(() => {
    if (!drag) return;
    document.documentElement.classList.add("panel-resizing");
    const move = (e: PointerEvent) => {
      const z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--app-zoom")) || 1; // the shell is zoomed on laptops
      const v = side === "nav" ? e.clientX : window.innerWidth - e.clientX;
      const other = document.querySelector(side === "nav" ? ".assistant" : ".sidebar")?.getBoundingClientRect().width || 0;
      onSize(Math.min(v, window.innerWidth - other - MIN_PAGE * z) / z);
    };
    const up = () => setDrag(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); document.documentElement.classList.remove("panel-resizing"); };
  }, [drag, side]);
  const grow = side === "nav" ? "ArrowRight" : "ArrowLeft", shrink = side === "nav" ? "ArrowLeft" : "ArrowRight";
  return (
    <div className={`panel-resize panel-resize-${side}${drag ? " on" : ""}`} role="separator" aria-orientation="vertical" tabIndex={0}
      aria-label={side === "nav" ? "Resize the menu" : "Resize Remy's panel"} aria-valuenow={current} aria-valuemin={LIMIT[side][0]} aria-valuemax={LIMIT[side][2]}
      title="Drag to resize. Double-click to reset."
      onPointerDown={(e) => { e.preventDefault(); setDrag(true); }}
      onDoubleClick={() => onSize(undefined)}
      onKeyDown={(e) => { if (e.key === grow) onSize(current + 16); else if (e.key === shrink) onSize(current - 16); else return; e.preventDefault(); }}
      data-testid={`resize-${side}`} />
  );
}
