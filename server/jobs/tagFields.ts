// Every opening the catalog keeps gets a field at the moment it is read (Dilan, Dec 11: "every time you find new
// openings, make sure to create a system that automatically tags it"), so none sits untagged and hidden from students.
// Chain: the title and duty rules (coverage.ts fieldsOf); then an AI reads the few they miss and picks Remy's own
// fields, says it fits every major, or says it isn't a student job (dropped); if the AI can't answer, the opening is
// shown to every major ("any major (general)") rather than to nobody.
import { aiJson } from "../ai/ai";
import { fieldsOf } from "./coverage";
import { FIELD_SEARCH } from "./fit";
import type { Raw } from "./sources";

export const ANY_GENERAL = "any major (general)";
/** One AI verdict per opening: Remy's field names, "any" (fits every major) or "drop" (not a job for a student). */
export type Classify = (openings: { title: string; duties: string }[]) => Promise<(string[] | "any" | "drop")[]>;

const BATCH = 40;

export const classifyPrompt = (openings: { title: string; duties: string }[]) => ({
  system: `You sort job openings for college students into fields of study. The fields are exactly: ${FIELD_SEARCH.join("; ")}.
For each numbered opening, reply with the 1 to 3 fields whose students it is for, or "any" if a student of any major could do it, or "drop" if it is not a job for a college student or recent graduate (senior, licensed or executive roles).`,
  user: `${openings.map((o, i) => `${i}. ${o.title}${o.duties ? ` | ${o.duties}` : ""}`).join("\n")}\n\nReply as {"tags":[{"i":0,"fields":["finance"]},{"i":1,"fields":"any"},{"i":2,"fields":"drop"}]}`,
});

/** Reads the AI reply; anything it got wrong for an opening (a made-up field, a missing row) becomes "any". */
export function classifyReply(out: any, n: number): (string[] | "any" | "drop")[] {
  const res: (string[] | "any" | "drop")[] = Array(n).fill("any");
  for (const t of Array.isArray(out?.tags) ? out.tags : []) {
    const i = Number(t?.i);
    if (!Number.isInteger(i) || i < 0 || i >= n) continue;
    if (t.fields === "drop" || t.fields === "any") { res[i] = t.fields; continue; }
    const f = (Array.isArray(t.fields) ? t.fields : []).map(String).filter((x: string) => FIELD_SEARCH.includes(x));
    res[i] = f.length ? [...new Set(f)].slice(0, 3) as string[] : "any";
  }
  return res;
}

export const aiClassify: Classify = async (openings) => {
  const p = classifyPrompt(openings);
  return classifyReply(await aiJson(p.system, p.user, 1500), openings.length);
};

/** Tags the openings the rules leave as "Other" (sets `fields`) and drops the ones that aren't student jobs.
 *  Never leaves one untagged: a failed AI call tags its batch "any major (general)". */
export async function tagUntagged(raws: Raw[], classify: Classify = aiClassify): Promise<Raw[]> {
  const other = raws.filter((r) => { delete r.fields; return fieldsOf(r)[0] === "Other"; });
  const drop = new Set<Raw>();
  for (let at = 0; at < other.length; at += BATCH) {
    const chunk = other.slice(at, at + BATCH);
    const tags = await classify(chunk.map((r) => ({ title: r.title, duties: (r.text || "").replace(/\s+/g, " ").slice(0, 300) }))).catch(() => null);
    chunk.forEach((r, k) => {
      const t = tags?.[k] ?? "any";
      if (t === "drop") drop.add(r);
      else r.fields = t === "any" ? [ANY_GENERAL] : t;
    });
  }
  if (other.length) console.log(`catalog: tagged ${other.length - drop.size} openings the rules missed, dropped ${drop.size} that aren't student jobs`);
  return drop.size ? raws.filter((r) => !drop.has(r)) : raws;
}
