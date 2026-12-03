// Looks (owners, Simpler Remy, Dec 3): four live design directions to compare on the real pages before one is picked.
// Night is the default being tried (Dilan, Dec 3), not the final pick. Kept per device in localStorage; "?look=slate" in any URL switches too. The CSS lives at the end of index.css.
export const LOOKS = [["", "Current"], ["slate", "Slate"], ["paper", "Paper"], ["night", "Night"], ["campus", "Campus"]] as const;
export type Look = (typeof LOOKS)[number][0];

const KEY = "remy.look";
export function getLook(): Look {
  try {
    const q = new URLSearchParams(location.search).get("look");
    if (q !== null && LOOKS.some(([k]) => k === q)) localStorage.setItem(KEY, q);
    const v = localStorage.getItem(KEY) ?? "night"; // Dec 3: owners try Night by default; "Current" stays one tap away
    return (LOOKS.some(([k]) => k === v) ? v : "") as Look;
  } catch { return ""; }
}
export function setLook(v: Look) {
  try { localStorage.setItem(KEY, v); } catch { /* private window: this visit only */ }
  applyLook(true);
}
/** Sets html[data-look]. Every look has a light and a dark version, picked by the usual theme switch. */
export function applyLook(on: boolean) {
  const el = document.documentElement, v = on ? getLook() : "";
  if (v) el.dataset.look = v; else delete el.dataset.look;
}
