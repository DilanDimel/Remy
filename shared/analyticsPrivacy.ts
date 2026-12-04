// What PostHog may keep about a clicked element (client/src/lib/analytics.ts before_send). Only Remy's own button
// names (data-testid, e.g. "job-save-button") and the tag/position: never the button's words, links (mailto: holds
// addresses), classes, ids or values, so a rage click reads "Jobs · job-save-button" and still names no one.
const KEEP = new Set(["tag_name", "nth_child", "nth_of_type", "attr__data-testid", "order"]);

type El = Record<string, unknown>;
export function tidyElements(list: unknown): El[] | undefined {
  if (!Array.isArray(list)) return undefined;
  return list.map((el: El) => Object.fromEntries(Object.entries(el || {}).filter(([k]) => KEEP.has(k))));
}

/** The same rule for the string form PostHog can send instead: `button:attr__data-testid="x"nth-child="2"…`. */
export function tidyElementsChain(chain: unknown): string | undefined {
  if (typeof chain !== "string") return undefined;
  return chain.split(";").map((part) => {
    const head = part.match(/^[a-zA-Z0-9-]*/)?.[0] || "";
    const keep = [...part.matchAll(/(attr__data-testid|nth-child|nth-of-type)="((?:[^"\\]|\\.)*)"/g)].map((m) => `${m[1]}="${m[2]}"`).join("");
    return keep ? `${head}:${keep}` : head;
  }).join(";");
}
