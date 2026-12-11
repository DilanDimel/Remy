// Alumni routing (Dec 11): Remy coaches a student's question before it goes to alumni, and scores who should get it.
// Shared so the composer coaches as the student types and the server checks the same rules. Coaching follows the Dec 8
// research: short, one specific ask, says what the student already tried, advice before any referral, no contact details.
import { FIELD_MAJORS } from "./fields";

export interface CoachTip { id: string; say: string; block?: boolean }

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** What Remy says about a draft question. A tip with block stops it from going out; the rest are suggestions. */
export function coachQuestion(text: string): { tips: CoachTip[]; ready: boolean } {
  const t = text.trim(), n = words(t);
  const tips: CoachTip[] = [];
  if (n < 12) tips.push({ id: "short", say: "Add a line about you and what you're deciding, so they can answer you and not everyone.", block: true });
  if (!/\?/.test(t)) tips.push({ id: "ask", say: "End with the one thing you want to know, as a question.", block: true });
  if (/[\w.+-]+@[\w-]+\.[\w.]+|\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/.test(t)) tips.push({ id: "contact", say: "Leave out your email and phone. Answers come back to you here.", block: true });
  if (n > 150) tips.push({ id: "long", say: `Cut it to about 100 words (now ${n}). Short questions get answered more.` });
  if ((t.match(/\?/g) || []).length > 2) tips.push({ id: "many", say: "Ask one thing. Save the rest for when they answer." });
  if (/\b(refer(ral)?|get me (an? )?(job|interview|internship)|hire me|put in a (good )?word)\b/i.test(t)) tips.push({ id: "referral", say: "Ask for advice first. Referrals usually come after a conversation, not before." });
  if (/\b(any (advice|tips)|tell me everything|what should i do with my life)\b/i.test(t)) tips.push({ id: "vague", say: "Make it specific: name the role, company or choice you're stuck on." });
  if (n >= 12 && !/\b(i('ve| have)|i tried|i applied|i read|i looked|i'm (taking|in|a)|my )\b/i.test(t)) tips.push({ id: "tried", say: "Say what you've already tried or looked at. It shows you did your homework." });
  return { tips, ready: !tips.some((x) => x.block) };
}

/** Field labels (shared/fields.ts) that a major, title or goal points to. */
export const fieldsOf = (...text: string[]) => Object.keys(FIELD_MAJORS).filter((f) => text.some((s) => s && FIELD_MAJORS[f].test(s)));

/** How well one helper fits a question: shared field counts most, then the topic they offered, then being 2-5 years out. */
export function matchScore(q: { fields: string[]; topic: string; words: string }, h: { fields: string[]; helps?: string[]; company?: string; recent?: number }): number {
  let s = 0;
  if (q.fields.some((f) => h.fields.includes(f))) s += 4;
  if (h.helps?.some((x) => x.toLowerCase().includes(q.topic.toLowerCase().split(" ")[0] || "~"))) s += 1;
  if (h.company && q.words.toLowerCase().includes(h.company.toLowerCase())) s += 3;
  s += 2 - Math.min(2, h.recent ?? 2);
  return s;
}

/** How many people a question goes to at once, how long each has before it passes on, and how many waves at most. */
export const ROUTE = { fanout: 3, days: 3, waves: 3 } as const;
export const QUESTION_TOPICS = ["Recruiting timeline", "Getting the internship", "The job day to day", "Classes and skills", "Something else"] as const;
