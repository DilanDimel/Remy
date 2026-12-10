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

/** Why a sign-in didn't work, as a plain reason only: never the email, the code or the message text. */
export function signinFailReason(e: { status?: number; code?: string; message?: string }): string {
  if (e.code === "expired" || /took too long|expired/i.test(e.message || "")) return "expired";
  if (e.code === "wrong") return "wrong_code";
  if (e.code === "beta") return "not_invited";
  if (e.status === 429) return "rate_limited";
  if (/cancel/i.test(e.message || "")) return "cancelled";
  if (/didn't finish in this browser/i.test(e.message || "")) return "other_browser";
  if (/isn't set up/i.test(e.message || "")) return "not_set_up";
  return "failed";
}
