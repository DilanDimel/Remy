// Achievements (Dec 4 2026, Dilan: "rework rewards... I still want a little bit of gamification, like 'new achievement'
// pop up"). Replaces levels, XP, quests, the daily chest, streaks and Remy's office with one short list of real career
// milestones. Each is counted from data Remy already keeps, earned once, never lost, and a few unlock an outfit for Remy.
// Research (rewards-rework-dec4): badges for real progress help; volume, streak and leaderboard pressure don't.
import type { Workspace } from "./types";
import { counters } from "./game";

export type Achievement = { id: string; name: string; how: string; did: string; link: string; hue: string; outfit?: string; count: (w: Workspace) => boolean };

const interviewed = (t: Workspace["tracker"][number]) => t.status === "Interview" || t.status === "Offer" || t.events.some((e) => e.status === "Interview" || e.status === "Offer");
const offered = (t: Workspace["tracker"][number]) => t.status === "Offer" || t.events.some((e) => e.status === "Offer");

/** In the order a student usually reaches them. hue = a --gem-* token. outfit = key of OUTFITS in scholar.ts. */
export const ACHIEVEMENTS: Achievement[] = [
  { id: "resume", outfit: "camel", did: "Your resume is confirmed.", name: "Resume ready", how: "Confirm your resume", link: "/resume", hue: "sky", count: (w) => !!w.resume?.confirmedAt },
  { id: "numbers", did: "Three resume lines now show real numbers.", name: "Numbers person", how: "Put a real number in 3 resume lines", link: "/resume", hue: "green", count: (w) => counters(w).numbered >= 3 },
  { id: "linkedin", did: "Remy checked your LinkedIn.", name: "LinkedIn checked", how: "Let Remy check your LinkedIn", link: "/resume?tab=linkedin", hue: "blue", count: (w) => !!w.linkedin?.text },
  { id: "tailor", did: "Your first tailored resume.", name: "Made to fit", how: "Tailor your resume for an opening", link: "/opportunities", hue: "ruby", count: (w) => counters(w).tailored > 0 },
  { id: "applied", outfit: "oxblood", did: "Your first application is out. That's the hardest one.", name: "First application", how: "Send an application and mark it Applied", link: "/progress", hue: "teal", count: (w) => counters(w).sent > 0 },
  { id: "thickskin", did: "A no, and you kept going.", name: "Kept going", how: "After a no, add the next steps Remy suggests", link: "/progress", hue: "green", count: (w) => w.tracker.some((t) => t.recovery === "added") },
  { id: "network", did: "You added someone you met.", name: "First connection", how: "Add someone you met", link: "/community", hue: "blue", count: (w) => w.contacts.length > 0 },
  { id: "story", did: "An interview story, ready to tell.", name: "Story ready", how: "Finish an interview story (all four parts)", link: "/interview", hue: "violet", count: (w) => (w.stories || []).some((s) => s.situation && s.task && s.action && s.result) },
  { id: "practice", did: "You finished a practice interview.", name: "Practiced out loud", how: "Finish a practice interview with Remy", link: "/interview", hue: "sky", count: (w) => (w.interviews || []).some((i) => i.finishedAt) },
  { id: "interview", did: "You got an interview.", name: "First interview", how: "Get an interview and mark it in Tracker", link: "/progress", hue: "pink", count: (w) => w.tracker.some(interviewed) },
  { id: "offer", outfit: "gown", did: "You got an offer!", name: "First offer", how: "Get an offer and mark it in Tracker", link: "/progress", hue: "gold", count: (w) => w.tracker.some(offered) },
];

export type AchievementState = Achievement & { earned: boolean };
export const achievementsOf = (w: Workspace): AchievementState[] => ACHIEVEMENTS.map((a) => ({ ...a, earned: a.count(w) }));
/** Free to wear from day one (research: cosmetics are a choice, not a grind). */
export const FREE_OUTFITS = ["suit", "tweed", "navy", "cardigan"];
/** Outfits Remy can wear: the free ones, plus a thank-you outfit for a few big achievements (the gown also on graduating). */
export const outfitsOf = (w: Workspace) => [...FREE_OUTFITS, ...achievementsOf(w).filter((a) => a.earned && a.outfit).map((a) => a.outfit!),
  ...(/grad|alum/i.test(w.profile.classYear || "") ? ["gown"] : [])].filter((o, i, all) => all.indexOf(o) === i);
/** Achievements earned since the student last saw them, for the pop-up. Seen ones are kept in game.pins (the old pin
 *  record, same ids), so nobody gets a pop-up again for a pin they already celebrated. */
export const newAchievements = (w: Workspace) => achievementsOf(w).filter((a) => a.earned && !(w.game?.pins?.[a.id]));
export const achievementsSeen = (w: Workspace) => Object.fromEntries(achievementsOf(w).filter((a) => a.earned).map((a) => [a.id, 1]));
