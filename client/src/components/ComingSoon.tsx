// Feature releases (shared/features.ts): a locked feature shows students its real page, blurred and out of reach,
// behind a "Coming soon" card with today's Remy (the Scholar fox, full body), even in the student view. Owners in owner view always get the working page.
import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { accessOf, featureAt, FEATURES, releasesOf } from "@shared/features";
import { go } from "../lib/router";
import { useOwnersOnly, useStore } from "../lib/store";
import { useT } from "../lib/i18n";
import { Remy } from "./common";

/** "open", "locked" or "hidden" for this person right now. */
export function useAccess() {
  const { config } = useStore();
  const ownerView = useOwnersOnly(); // the redesign release doesn't open owners-only features
  const r = releasesOf(config?.features);
  return (key: string) => accessOf(r, key, ownerView);
}
/** Simpler Remy (Dec 3): `simple` is on, and `game` says whether streaks, rounds, quests and the office show: only
 *  without Simpler Remy. With it, Achievements in Account are the only game (Dilan, Dec 4: the Extras switch is gone). */
export function useSimple() {
  const simple = useAccess()("simple") === "open";
  return { simple, game: !simple };
}
/** Can this person use the page a link opens? False for a locked or hidden feature (Interview, Community for students),
 *  so suggestions, pins and buttons never send a student to a "coming soon" wall. */
export function useCanGo() {
  const access = useAccess();
  return (link: string) => { const f = featureAt(link.split(/[?#]/)[0]); return !f || access(f.key) === "open"; };
}

/** The locked screen (Dilan, Dec 4: "before when you clicked on it, it showed you something"): the real page blurred
 *  behind one calm card, with Remy standing head to shoe (never cut off), the same "Coming soon" words the menu and the
 *  update card use, and a way on to Jobs so the click never dead-ends. */
export function ComingSoon({ feature, children }: { feature: string; children: ReactNode }) {
  const f = FEATURES.find((x) => x.key === feature)!;
  const t = useT();
  return (
    <div className="soon" data-testid={`coming-soon-${f.key}`}>
      <div className="soon-behind" aria-hidden="true" {...{ inert: "" }}>{children}</div>
      <div className="soon-card fade-up" role="region" aria-label={`${f.label} is coming soon`}>
        <span className="soon-remy"><Remy shape="full" size={150} mood="wave" /></span>
        <div className="soon-text">
          <span className="soon-kicker"><Lock size={12} aria-hidden="true" />{t("Coming soon")}</span>
          <h2>{t(f.label)}</h2>
          <p>{t(f.teaser)}</p>
          <p className="soon-note">{t("We're testing it now. Anything you've saved is still here.")}</p>
          <button className="btn btn-primary" onClick={() => go("/opportunities")} data-testid={`button-soon-${f.key}`}>{t("Find openings meanwhile")}</button>
        </div>
      </div>
    </div>
  );
}
