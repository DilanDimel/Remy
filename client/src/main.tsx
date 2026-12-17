import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { reportClientError } from "./components/ErrorBoundary";
import { startRouter } from "./lib/router";
import { guardDomAgainstTranslators } from "./lib/domGuard";
import { startNative } from "./lib/native";
import { hideSplash } from "./lib/splash";
import { isNetworkDrop } from "./lib/signals";

// Firefox for iOS injects its own reader script (__firefox__); its errors aren't Remy's.
window.addEventListener("error", (e) => { if (!/ResizeObserver loop|__firefox__/.test(String(e.message))) reportClientError("window", e.error || e.message); });
// A tab opened before a deploy asks for page files that are gone: load the new version once (same 30 s guard as theme.js).
window.addEventListener("vite:preloadError", (e) => {
  try { if (Date.now() - (+(sessionStorage.getItem("remy.fresh") || 0)) < 30_000) return; sessionStorage.setItem("remy.fresh", String(Date.now())); } catch { return; }
  e.preventDefault();
  location.reload();
});
// An answer from Remy's server (signed out = 401…) is shown to the student; real failures (5xx) are already reported by api().
window.addEventListener("unhandledrejection", (e) => { if (!isNetworkDrop(e.reason) && e.reason?.status === undefined) reportClientError("promise", e.reason); });

// Big monitors (1700px+ wide) zoom the app up so pages fill the screen, but only as far as the window's height allows:
// the layout always keeps the ~940px a 1440x800 laptop gets at 85%, so every page still fits with no scrolling. Keying
// on width alone (Nov 26) zoomed a 1920x1023 window to 1.15, leaving 890px and a scrolling Home. Laptops keep .85 (CSS).
const fitZoom = () => {
  const z = innerWidth < 1700 ? 0 : Math.max(1, Math.min(1.5, Math.floor((innerHeight / 940) * 20) / 20, Math.floor((innerWidth / 1450) * 20) / 20));
  if (z) document.documentElement.style.setProperty("--app-zoom", String(z)); else document.documentElement.style.removeProperty("--app-zoom");
};
fitZoom();
window.addEventListener("resize", fitZoom);

// Dual-screen phones opened flat: html.spanned turns off the desktop-only (min-width) rules, which would otherwise match
// the two screens' total width; each screen is phone-sized (index.css, "Dual-screen phones").
const spannedMq = matchMedia("(horizontal-viewport-segments: 2)");
const markSpanned = () => document.documentElement.classList.toggle("spanned", spannedMq.matches);
markSpanned();
spannedMq.addEventListener("change", markSpanned);

// Phones: the on-screen keyboard covers fixed panels (iPhone Safari and Android Chrome 108+ only shrink the visual
// viewport), so Remy's chat box sat under the keyboard. --keyboard is how much of the screen it covers; CSS lifts the panel.
const vv = window.visualViewport;
if (vv) {
  const kb = () => {
    const typing = document.activeElement?.matches("input, textarea, [contenteditable=true]");
    const h = typing ? Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) : 0;
    document.documentElement.style.setProperty("--keyboard", h + "px");
  };
  vv.addEventListener("resize", kb); vv.addEventListener("scroll", kb);
  window.addEventListener("focusout", () => setTimeout(kb, 50));
}

guardDomAgainstTranslators();
startRouter();
startNative().catch((e) => reportClientError("native", e));

createRoot(document.getElementById("root")!).render(<App />);
// Never leave the loading screen over a crash or a hung request; the app's own "getting things ready" shows under it.
setTimeout(hideSplash, 10000);
