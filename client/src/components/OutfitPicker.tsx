// Remy's outfits from his chat (Dec 4 2026, Dilan: "keep switching his clothes in chatbot window"). Tap his face at the
// top of the chat to pick an outfit; locked ones say which achievement unlocks them. Round faces only (no cut-off Remy).
import { useEffect, useRef, useState } from "react";
import { Shirt } from "lucide-react";
import { outfitsOf } from "@shared/achievements";
import { useStore } from "../lib/store";
import { Remy, type RemyMood } from "./common";
import { OUTFITS } from "./scholar";
import "../pages/achievements.css";

const ORDER = ["suit", "tweed", "navy", "cardigan", "camel", "oxblood", "gown"];
const SHORT: Record<string, string> = { suit: "Suit", tweed: "Tweed", navy: "Navy", cardigan: "Cardigan", camel: "Camel", oxblood: "Oxblood", gown: "Gown" };

/** Remy head to shoes in a circle, wearing an outfit (no cut-off Remy: 80% tall so the circle never crops him). */
export function OutfitFace({ outfit, size = 40, mood = "idle" }: { outfit?: string; size?: number; mood?: RemyMood }) {
  return <span className="of-face" style={{ width: size, height: size }}><Remy shape="full" size={Math.round(size * 0.8)} outfit={outfit} mood={mood} /></span>;
}

export function OutfitPicker({ mood, className = "", big = false }: { mood: RemyMood; className?: string; /** Simpler Remy's hello: his face big in a ring */ big?: boolean }) {
  const { ws, save } = useStore();
  const [open, setOpen] = useState(false);
  const pop = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent | KeyboardEvent) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !pop.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener("mousedown", off); addEventListener("keydown", off);
    return () => { removeEventListener("mousedown", off); removeEventListener("keydown", off); };
  }, [open]);
  if (!ws) return null;
  const owned = outfitsOf(ws), wearing = ws.game?.outfit && owned.includes(ws.game.outfit) ? ws.game.outfit : "suit";
  const wear = (o: string) => save("game", { ...(ws.game || { weeks: {} }), outfit: o }).catch(() => {});
  return (
    <span className="of-wrap">
      <button className={"of-btn " + (big ? "asst-avatar asst-hello-face " : "asst-face ") + className} onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Change Remy's outfit" title="Change Remy's outfit" data-testid="button-remy-outfit">
        <Remy shape="bust" size={big ? 72 : 40} mood={mood} /><span className="of-hint" aria-hidden="true"><Shirt size={10} /></span>
      </button>
      {open && <div className="of-pop" ref={pop} role="dialog" aria-label="Remy's outfit" data-testid="outfit-picker">
        <h3>Remy's outfit</h3>
        <div className="of-grid">
          {ORDER.filter((o) => owned.includes(o)).map((o) => (
            <button key={o} className={"of-opt" + (wearing === o ? " on" : "")} aria-pressed={wearing === o} onClick={() => wear(o)} title={OUTFITS[o].name} data-testid={`button-wear-${o}`}>
              <OutfitFace outfit={o} size={44} />{SHORT[o]}
            </button>))}
        </div>
        {ORDER.length > owned.length && <p>A few big achievements bring Remy a thank-you outfit.</p>}
      </div>}
    </span>
  );
}
