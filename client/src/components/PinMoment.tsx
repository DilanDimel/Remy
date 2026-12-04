// "New achievement" pop-up (Dec 4 2026, replaces the new-pin modal). Small, in the bottom corner, gone after 6 seconds
// (paused while hovered or focused), announced politely to screen readers, one at a time. The first time it runs it only
// records what the student already has. A first interview or offer still gets its own bigger moment.
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { achievementsSeen, newAchievements, type AchievementState } from "@shared/achievements";
import { useStore } from "../lib/store";
import { go } from "../lib/router";
import { tourOn } from "./Tour";
import { useMomentTurn } from "../lib/moments";
import { Badge } from "../pages/Rewards";
import { OUTFITS } from "./scholar";
import { Remy } from "./common";

const shownCount = { n: 0 };
export function PinMoment() {
  const { ws, save } = useStore();
  const [queue, setQueue] = useState<AchievementState[]>([]);
  const fresh = ws ? newAchievements(ws) : [];
  const first = !!ws && !ws.game?.pins;
  const sig = fresh.map((a) => a.id).join(",") + (first ? "+first" : "");
  const touring = !!ws && tourOn(ws);
  useEffect(() => {
    if (!ws || touring || (!fresh.length && !first)) return;
    save("game", { ...(ws.game || { weeks: {} }), pins: { ...(ws.game?.pins || {}), ...achievementsSeen(ws) } }).catch(() => {});
    // At most two pop-ups a visit; the rest are on the Achievements page (research: more turns into noise).
    if (!first) setQueue((q) => [...q, ...fresh].slice(0, Math.max(0, 2 - shownCount.n)));
  }, [sig, touring]); // eslint-disable-line react-hooks/exhaustive-deps
  const a = queue[0], next = () => { shownCount.n++; setQueue((q) => q.slice(1)); };
  const turn = useMomentTurn("pin", !!a);
  const [hold, setHold] = useState(false);
  useEffect(() => { if (!a || !turn || hold) return; const t = setTimeout(next, 6000); return () => clearTimeout(t); }, [a?.id, turn, hold]);
  if (!a || !turn) return null;
  const gift = a.outfit ? OUTFITS[a.outfit].name.toLowerCase() : "";
  return (
    <div className="ach-toast" role="status" aria-live="polite" data-testid="achievement-toast" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
      <span className="ach-art"><Badge a={a} size={52} /><Remy size={30} mood="happy" /></span>
      <span className="ach-txt"><span className="achv-kicker">New achievement</span><b>{a.name}</b>
        <small>{a.did}{gift ? <> Remy's {gift} is unlocked.</> : null}{queue.length > 1 ? ` (+${queue.length - 1} more)` : ""}</small></span>
      <span className="ach-acts">
        <button className="btn btn-secondary btn-sm" onClick={() => { next(); go("/rewards"); }} data-testid="button-achievement-see">See</button>
        <button className="ach-x" onClick={next} aria-label="Close" data-testid="button-achievement-close"><X size={16} /></button>
      </span>
      <i className="ach-bar" aria-hidden="true" />
    </div>
  );
}
