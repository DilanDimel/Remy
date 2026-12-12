// Answer shape (Dec 12, "interview that watches", owners-only behind `watch`): tags the Situation, Task, Action and Result
// in a spoken answer, each with the student's own sentence as proof, and says which part is missing. No AI and no cost: it
// reads the words, so it works the same on the website and the app. It only labels what was said; it never adds anything.
export type StarPart = "situation" | "task" | "action" | "result";
export const STAR_PARTS: StarPart[] = ["situation", "task", "action", "result"];
export const STAR_LABEL: Record<StarPart, string> = { situation: "Situation", task: "Task", action: "Action", result: "Result" };
export type StarTags = { parts: Partial<Record<StarPart, string>>; missing: StarPart[]; nudge: string | null };

const RESULT = /\b(as a result|was the right (call|move|choice)|since then|ever since|after that i (started|always|now)|now i\b|didn't (lose|miss|have|get) (another|a single|any|one)|i kept a|(still|now) (comes|holds|works|orders|calls)|it's been|has been (holding|running|working)|(was|were) (fine|okay|ok|safe|happy)|told me i (did|was|had)|used my|(they|the \w+) (used|kept|adopted|hired|asked me)|al final|como resultado|in the end|ended up|by the end|which (led|meant|helped|got)|resulted|the result|outcome|increas\w*|decreas\w*|reduc\w*|improv\w*|grew|raised|saved|cut (it|the|our|down)|won|we got|i got|got (promoted|hired|selected|accepted|an? offer)|went (up|down|from)|doubled|tripled|finished|launched|passed|feedback was|placed|under budget|recovered|more \w+ (per|a|each|every)|i learned (that|to|how|a lot)|in a row|(zero|no) (errors|mistakes|complaints|returns)|i was (top|first|promoted|named|chosen|selected|asked back|invited back)|(now|still) (\w+ )?(use|uses|runs|does|has|have)|the next (day|week|morning|month|semester|(two|three|four|few) \w+)|from \d[\d,.]* to \d|\d[\d,.]*\s?(%|percent))/i;
const TASK = /\b(my (job|role|task|goal|responsibility|assignment|challenge) (was|is)|i (was|were) (asked|responsible|tasked|in charge|supposed)|i (had|needed|wanted|was trying) to|we (had|needed|wanted) to|the (goal|problem|challenge|issue|task) was|needed to be|i had to|it was on me|(had|have|got) (only )?(\w+ ){0,2}(days?|weeks?|hours?|months?|minutes?) to|i (took|picked) (it|this|that|the \w+) on|i (stepped up|offered|volunteered|signed up) to|mi tarea|ten[ií]a que|mi trabajo era)\b/i;
const SITUATION = /\b(when i was|while (i was|working|interning|at)|at my (job|internship|school|work)|last (summer|year|semester|spring|fall|winter|month)|this past|during (my|the|an?)|in my (first|second|third|fourth|junior|senior|freshman|sophomore)|i (worked|was working|was interning|interned|volunteered|was volunteering) (at|as|for|with)|our (team|club|group|class|store|lab|chapter) (was|had|wasn't)|there was a|one time|cuando (estaba|trabajaba)|en mi trabajo)\b/i;
const ACTION = /\b(i|so i|then i|first i|i also|i then)\s+(?!(was|were|am|had|have|has|want|wanted|need|needed|think|thought|feel|felt|guess|mean|would|could|should|will|can|did not|didn't|don't|do not|really|just|like|love|hope|know|knew|guess|believe|enjoy|enjoyed)\b)[a-z]{2,}/i;

const PAST = /\b(\w{3,}ed|kept|rose|grew|fell|won|got|went|came|made|took|became|left|stayed|sold|paid|began|spent|told|gave|felt|found|saw|said|wrote|ran|beat|hit|brought|built|flew|shot|led|lost|cut|dropped|doubled|halved)\b/i;
// "I did …" sentences are the action unless they say how it ended in their own words ("I kept a 3.4", "Since then I …").
const OWN_RESULT = /\b(since then|i learned (to|that|how)|next time i|ever since|after that i (started|always|now)|now i\b|in a row|(zero|no) (errors|mistakes|complaints|returns)|i was (top|first|promoted|named|chosen|selected|asked back|invited back)|i kept a|i (got|won|earned|passed|placed|finished|made it)\b|\d[\d,.]*\s?(%|percent)|from \d[\d,.]* to \d)/i;
const iDid = (s: string) => /^(so |then |first |and |and then )?i\s/i.test(s) && ACTION.test(s) && !/^i (worked|was working|interned|was interning|volunteered) (at|as|for|with)/i.test(s);
/** Story questions ("tell me about a time", a resume line, a pressure question); the warm-up pitch isn't a story. */
export const isStoryKind = (kind: string) => kind === "posting" || kind === "resume" || kind === "pressure";

/** Sentences as said (speech-to-text often has no full stops, so "and then", "so then" also split). */
const sentences = (t: string) => t.replace(/\s+/g, " ").split(/(?<=[.!?])\s+|\s+(?=(?:and then|so then|after that|in the end|as a result)\b)/i).map((s) => s.trim()).filter((s) => s.split(" ").length >= 3);
const clip = (s: string) => (s.length > 160 ? s.slice(0, 157).replace(/\s+\S*$/, "") + "…" : s);

/** Null for answers too short to be a story (under ~30 words). */
export function starTags(answer: string): StarTags | null {
  if ((answer.match(/\S+/g) || []).length < 30) return null;
  const parts: Partial<Record<StarPart, string>> = {};
  const ss = sentences(answer);
  let acted = -1;
  // "We …" right after the action is usually more of the action; as the closing line it's usually how it ended.
  const last = ss.findLastIndex((s) => !/^(looking back|in hindsight|next time)\b/i.test(s));
  const labelOf = (s: string, i: number): StarPart | null => {
    // One label per sentence: what they had to do ("I wanted to cut…") beats a result word; "I did …" is the action unless
    // it says how it ended; then result words, the setting, and any other "I …".
    if (TASK.test(s)) return "task";
    if (iDid(s)) return OWN_RESULT.test(s) && i > 0 ? "result" : "action";
    if (RESULT.test(s) && i > 0) return "result";
    if (SITUATION.test(s)) return "situation";
    if (ACTION.test(s)) return "action";
    // After the action, a past-tense line about someone or something else ("Load time dropped", "She kept coming") is the
    // result; a hedge ("I thought…", "I just said…") is still the story.
    if (acted < 0 || !PAST.test(s) || /\b(i thought|i wasn.t sure|i didn.t|i just)\b/i.test(s) || /^(i|so i|then i|and i|and then|then)\b/i.test(s)) return null;
    return !/^(we|and we|so we)\b/i.test(s) || i === last ? "result" : null;
  };
  ss.forEach((s, i) => {
    const kind = labelOf(s, i);
    if (kind === "action" && acted < 0) acted = i;
    if (kind && !parts[kind]) parts[kind] = clip(s);
  });
  // The first sentence usually sets the scene even without a cue word.
  if (!parts.situation && ss[0] && !Object.values(parts).includes(clip(ss[0]))) parts.situation = clip(ss[0]);
  const missing = STAR_PARTS.filter((p) => !parts[p]);
  const nudge = missing.includes("result") ? "I didn't hear a result. End with what changed because of you, with a number if you have one, even a rough one like “about 20 people”."
    : missing.includes("action") ? "I didn't hear what you did yourself. Say “I …” for the steps you took, not only what the team did."
    : null; // strong spoken answers often skip saying the task out loud, so a missing task or setting gets no nudge
  return { parts, missing, nudge };
}
