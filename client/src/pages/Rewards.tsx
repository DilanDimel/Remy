// Achievements (Dec 4 2026, replaces the Rewards page of pins, levels, office, streak and quests). Dilan: "remove stuff
// like Remy's office... keep switching his clothes... a little bit of gamification, like 'new achievement' pop up".
// One short list of real career milestones: what you've earned, what's next and how, and the outfits a few unlock.
import { type CSSProperties } from "react";
import { ArrowRight, Award, BookOpen, Briefcase, Check, FileText, Hash, Linkedin, Lock, Mic, Scissors, Shield, Trophy, Users, type LucideIcon } from "lucide-react";
import { achievementsOf, outfitsOf, type AchievementState } from "@shared/achievements";
import { useStore } from "../lib/store";
import { go } from "../lib/router";
import { useCanGo } from "../components/ComingSoon";
import { OUTFITS } from "../components/scholar";
import { OutfitSwatch } from "../components/OutfitPicker";
import "./achievements.css";

const ICON: Record<string, LucideIcon> = { resume: FileText, numbers: Hash, linkedin: Linkedin, tailor: Scissors, applied: Briefcase, practice: Mic,
  thickskin: Shield, network: Users, story: BookOpen, interview: Users, offer: Trophy };

/** One achievement badge: filled in its own colour once earned, an outline until then. */
export function Badge({ a, size = 48 }: { a: AchievementState; size?: number }) {
  const I = ICON[a.id] || Award;
  return <span className={"achv-badge" + (a.earned ? " got" : "")} style={{ width: size, height: size, "--pin": `var(--gem-${a.hue})` } as CSSProperties} aria-hidden="true"><I size={Math.round(size * 0.44)} /></span>;
}

/** The page without Simpler Remy; with it, the same list is Account → Achievements (`bare`: Account's own heading says the count). */
export default function Rewards({ bare }: { query?: URLSearchParams; bare?: boolean }) {
  const { ws } = useStore();
  const w = ws!, list = achievementsOf(w), got = list.filter((a) => a.earned).length;
  const canGo = useCanGo();
  const next = list.find((a) => !a.earned && canGo(a.link));
  const owned = outfitsOf(w);
  return (
    <div className={"achv" + (bare ? " achv-bare" : "")} data-testid="rewards-page">
      {!bare && <div className="page-head achv-head">
        <div>
          <h1>Achievements</h1>
          <p>Real steps in your search. Each one is yours for good, and a few bring Remy a thank-you outfit.</p>
        </div>
        <span className="achv-count" data-testid="achievements-count"><b>{got}</b> of {list.length}</span>
      </div>}
      {next && <section className="achv-next" aria-label="Next achievement" data-testid="achievement-next">
        <Badge a={next} size={44} />
        <div><span className="achv-kicker">Next up</span><b>{next.name}</b><small>{next.how}{next.outfit ? ` · unlocks Remy's ${OUTFITS[next.outfit].name.toLowerCase()}` : ""}</small></div>
        <button className="btn btn-primary btn-sm" onClick={() => go(next.link)} data-testid="button-achievement-next">Go <ArrowRight size={14} /></button>
      </section>}
      <ul className="achv-grid" data-testid="achievements-list">
        {list.map((a) => {
          const locked = !a.earned && !canGo(a.link);
          return (
            <li key={a.id} className={"achv-item" + (a.earned ? " got" : "")} data-testid={`achievement-${a.id}`}>
              <Badge a={a} />
              <div><b>{a.name}</b><small>{a.earned ? <><Check size={12} strokeWidth={3} /> Earned</> : locked ? <><Lock size={11} /> Coming soon</> : a.how}</small></div>
              {a.outfit && <span className={"achv-gift" + (owned.includes(a.outfit) ? " got" : "")} title={`Unlocks Remy's ${OUTFITS[a.outfit].name.toLowerCase()}`}><OutfitSwatch outfit={a.outfit} size={20} /><span>{owned.includes(a.outfit) ? "Outfit won" : "+ outfit"}</span></span>}
            </li>
          );
        })}
      </ul>
      <p className="achv-foot">Change Remy's outfit any time from the top of his chat.</p>
    </div>
  );
}
