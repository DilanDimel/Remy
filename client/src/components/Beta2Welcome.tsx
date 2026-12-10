// The big update (Nov 24): the first time a student opens Remy after owners release the redesign (shared/features.ts),
// Remy says what changed, once, and offers the new tour. Owners never see it; new students get setup and the tour instead.
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Award, FileCheck2, Sparkles, Target, X, type LucideIcon } from "lucide-react";
import { useSimple } from "./ComingSoon";
import { releasesOf } from "@shared/features";
import { Remy } from "./common";
import { tourAgain, tourOn } from "./Tour";
import { useMomentTurn } from "../lib/moments";
import { useOwnersOnly, useOwnerView, useStore } from "../lib/store";

/** The update's name, shown to students. One place, so a rename is one line. */
export const UPDATE_NAME = "The Big Upgrade";

const NEW: [LucideIcon, string, string][] = [
  [Sparkles, "A fresh look", "Every page is cleaner, and Remy has a new look to match."],
  [FileCheck2, "Remy does it for you", "Ask him to save an opening, add a to-do or fix a resume line. You approve every change."],
  [Award, "Rewards for every step", "My Path is now Remy's office, and the new Rewards page shows every pin, level and outfit you can earn."],
  [Target, "Openings that fit", "Each opening is checked against your major, year and resume, with the reason why."],
];

// Simpler Remy (released Dec 4): five places; the last card follows the live Tracker/Interview/Community releases.
const SIMPLE_NEW: [LucideIcon, string, string][] = [
  [Sparkles, "Five places, calmer pages", "Home, My Path, Resume, Jobs and Calendar. Everything else is out of your way."],
  [FileCheck2, "Fix your resume a line at a time", "Remy shows what's weak and suggests a fix. Nothing changes until you tap Use it."],
  [Target, "Openings that fit", "Each opening is checked against your major, year and resume, with the reason why."],
];
/** The last card names what's open and what's still being tested, from the live release switches (Dec 10: Tracker and
 *  Community opened, so a fixed "all three coming soon" was wrong). */
function moreCard(rel: Record<string, string>): [LucideIcon, string, string] {
  const names: [string, string][] = [["tracker", "Tracker"], ["interview", "Interview"], ["community", "Community"]];
  const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0]);
  const open = names.filter(([k]) => rel[k] === "released").map(([, n]) => n), soon = names.filter(([k]) => rel[k] !== "released").map(([, n]) => n);
  if (!soon.length) return [Award, "Tracker, Interview and Community", "All three are open now. Your saved work is all still here."];
  return [Award, open.length ? `${list(open)} ${open.length > 1 ? "are" : "is"} open` : "More on the way",
    `${open.length ? `${list(open)} ${open.length > 1 ? "are" : "is"} ready to use. ` : ""}${list(soon)} ${soon.length > 1 ? "are" : "is"} coming soon, once we finish testing ${soon.length > 1 ? "them" : "it"}. Your saved work is all still here.`];
}

export function Beta2Welcome() {
  const { ws, save } = useStore();
  const released = useOwnerView(), owner = useOwnersOnly();
  const { config } = useStore();
  const items = useSimple().simple ? [...SIMPLE_NEW, moreCard(releasesOf(config?.features))] : NEW;
  const show = useMomentTurn("beta2", released && !owner && !!ws?.onboarding.done && !ws.settings.beta2Seen && !tourOn(ws)); // never on top of the tour or another pop-up
  const close = () => save("settings", { beta2Seen: true }).catch(() => {});
  useEffect(() => {
    if (!show) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  if (!show) return null;
  return createPortal(
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal b2" role="dialog" aria-modal="true" aria-labelledby="b2-title" data-testid="beta2-welcome">
        <button className="icon-btn b2-x" onClick={close} aria-label="Close" data-testid="button-beta2-x"><X size={18} /></button>
        <header className="b2-head">
          <div className="asst-avatar b2-face"><Remy size={58} mood="wave" /></div>
          <div>
            <span className="b2-kicker">New update · {UPDATE_NAME}</span>
            <h2 id="b2-title">Remy just got his biggest update yet</h2>
          </div>
        </header>
        <ul className="b2-grid">
          {items.map(([Icon, t, d]) => (
            <li key={t}><span className="b2-ic"><Icon size={18} aria-hidden="true" /></span><b>{t}</b><span>{d}</span></li>
          ))}
        </ul>
        <div className="b2-actions">
          <button className="btn btn-ghost" onClick={close} data-testid="button-beta2-close">Maybe later</button>
          <button className="btn btn-primary" onClick={() => { close(); tourAgain(save); }} data-testid="button-beta2-tour">Show me around</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
