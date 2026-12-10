// How much motion this device can afford (owner view, Dec 3). Sets <html data-motion="full|lite|still"> and
// data-motion-why, which index.css reads (the "Motion" block at the end).
//   still: the student asked for reduced motion.
//   lite:  a device that would stutter or drain: drawing without the GPU (hardware acceleration off), Battery saver /
//          Low Power Mode (frames capped near 30 a second), a low battery, Data saver, or a small CPU and little memory.
//          Ambient loops pause and panels snap; quick feedback (presses, spinners, toasts) stays.
//   full:  everything else.
// Add ?motion=lite|full|still to the URL to try a tier (kept for the tab).
// Since Dec 10 it runs for everyone (students too), and glide() below makes whatever a click opens ease in, so moving
// around Remy feels continuous instead of like a slide deck (Dilan).

type Tier = "full" | "lite" | "still";
type Nav = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean }; getBattery?: () => Promise<Battery> };
type Battery = EventTarget & { charging: boolean; level: number };

/** No usable GPU: browsers refuse a WebGL context with failIfMajorPerformanceCaveat when they would draw in software. */
function softwareDrawing(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl", { failIfMajorPerformanceCaveat: true }) as WebGLRenderingContext | null;
    if (!gl) return true;
    // Some browsers hand out a software renderer anyway; its name gives it away.
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch { return true; }
}

/** Median time between frames over ~0.5 s. About 33 ms means the browser or OS caps frames at 30 (power saving). */
function frameGap(): Promise<number> {
  return new Promise((done) => {
    if (document.hidden) return done(0);
    const t: number[] = [];
    const step = (now: number) => { t.push(now); if (t.length < 32) requestAnimationFrame(step); else {
      const gaps = t.slice(1).map((x, i) => x - t[i]).sort((a, b) => a - b);
      done(gaps[gaps.length >> 1]);
    } };
    requestAnimationFrame(step);
  });
}

export function startMotion(): () => void {
  const root = document.documentElement, nav = navigator as Nav;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const asked = new URLSearchParams(location.search).get("motion") || sessionStorage.getItem("motion") || "";
  if (/^(full|lite|still)$/.test(asked)) sessionStorage.setItem("motion", asked);
  const why = new Set<string>();
  const cores = navigator.hardwareConcurrency || 8, mem = nav.deviceMemory || 8;
  if (cores <= 2 || mem <= 2 || (cores <= 4 && mem <= 4)) why.add("small-device");
  if (nav.connection?.saveData) why.add("data-saver");
  if (softwareDrawing()) why.add("no-gpu");

  const apply = () => {
    const tier: Tier = /^(full|lite|still)$/.test(asked) ? (asked as Tier) : reduce.matches ? "still" : why.size ? "lite" : "full";
    root.dataset.motion = tier;
    root.dataset.motionWhy = [...why].join(" ");
  };
  apply();

  let battery: Battery | undefined;
  const onBattery = () => { if (!battery) return; battery.charging || battery.level > 0.2 ? why.delete("low-battery") : why.add("low-battery"); apply(); };
  nav.getBattery?.().then((b) => { battery = b; b.addEventListener("chargingchange", onBattery); b.addEventListener("levelchange", onBattery); onBattery(); }).catch(() => {});

  // Frame cap: checked once things settle after load, and again whenever the tab comes back (plugged in or out meanwhile).
  let cancelled = false;
  const probe = () => setTimeout(async () => {
    const gap = await frameGap();
    if (cancelled || !gap) return;
    gap > 24 ? why.add("frame-cap") : why.delete("frame-cap");
    apply();
  }, 1500);
  let timer = probe();
  const onVisible = () => { if (!document.hidden) { clearTimeout(timer); timer = probe(); } };
  document.addEventListener("visibilitychange", onVisible);
  reduce.addEventListener("change", apply);
  const stopGlide = glide();
  return () => {
    stopGlide();
    cancelled = true; clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
    reduce.removeEventListener("change", apply);
    battery?.removeEventListener("chargingchange", onBattery); battery?.removeEventListener("levelchange", onBattery);
    delete root.dataset.motion; delete root.dataset.motionWhy;
  };
}

/** Whatever a click (or Enter/Space) adds to the page in the next moment eases in: a tab's contents, an opened panel or
 *  row, a menu, Remy's reply, a page that was still loading. Only opacity and transform, run by the browser off the main
 *  thread. Skipped: elements with their own CSS animation (pages, toasts, pop-ups keep theirs), anything marked
 *  data-no-glide, tiny bits, and everything on "still". Lite fades only, a little faster, with no stagger. */
let until = 0;
const armed = () => { until = performance.now() + 700; };
/** For api() in store.tsx: a request a click started (Think deeply, Explain fit, Build my path...) can answer seconds
 *  later. Its answer should ease in too, so the click's window opens again when the answer (or each streamed line) lands. */
export const glideFollows = () => {
  if (performance.now() > until) return () => {};
  return armed;
};

export function glide(): () => void {
  const root = document.documentElement;
  const onKey = (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") armed(); };
  // Things around the click that move because of it (a card opening pushes the ones below down; a passed job leaves a
  // gap the rest close) slide to their new place instead of jumping: where they were is noted on press, and once the
  // page changes each one starts at its old spot and glides home (transform only). Full motion only.
  let before: { at: string; tops: Map<Element, number> } | null = null;
  const onPress = (e: PointerEvent) => {
    armed();
    before = null;
    if (root.dataset.motion !== "full" || !(e.target instanceof Element)) return;
    const tops = new Map<Element, number>();
    for (let el: Element | null = e.target, lvl = 0; el?.parentElement && el !== document.body && lvl < 8; el = el.parentElement, lvl++)
      for (const sib of el.parentElement.children) {
        if (tops.size >= 48) break;
        if (sib === el || tops.has(sib)) continue;
        const r = sib.getBoundingClientRect();
        if (r.height && r.bottom > 0 && r.top < innerHeight) tops.set(sib, r.top);
      }
    before = { at: location.href, tops };
  };
  const seen = new WeakSet<Element>();
  const mo = new MutationObserver((records) => {
    const tier = root.dataset.motion;
    if (performance.now() > until || tier === "still" || !tier) return;
    if (before && before.at === location.href && !root.classList.contains("route-vt")) {
      for (const [el, top] of before.tops) {
        const dy = top - el.getBoundingClientRect().top;
        if (el.isConnected && Math.abs(dy) > 2 && Math.abs(dy) < innerHeight && !el.closest("[data-no-glide]"))
          (el as HTMLElement).animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 240, easing: "cubic-bezier(.2, .8, .2, 1)" });
      }
    }
    before = null;
    const added: HTMLElement[] = [], retexted = new Set<HTMLElement>();
    for (const r of records) {
      // Words that change in place (React reuses the element: "No events" becomes "No openings") fade in too.
      if (r.type === "characterData") { if (r.target.parentElement) retexted.add(r.target.parentElement); continue; }
      r.addedNodes.forEach((n) => {
        if (n instanceof HTMLElement) { if (!seen.has(n)) added.push(n); }
        else if (n.nodeType === Node.TEXT_NODE && r.target instanceof HTMLElement) retexted.add(r.target);
      });
    }
    // Only the outermost new element animates; its children come along with it.
    const tops = added.filter((el) => el.isConnected && !added.some((o) => o !== el && o.contains(el))).slice(0, 16);
    const perParent = new Map<Node | null, number>();
    for (const el of tops) {
      seen.add(el);
      if (el.closest("[data-no-glide], textarea, [contenteditable]")) continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.display === "contents" || (cs.animationName && cs.animationName !== "none")) continue;
      if (el.offsetHeight < 12 || el.offsetWidth < 12) continue;
      // A fixed element (or one holding a fixed bar) would jump if moved, so it only fades.
      const fadeOnly = tier === "lite" || cs.position === "fixed" || cs.position === "sticky" || !!el.querySelector(".modal-back, .toast-wrap");
      const i = perParent.get(el.parentNode) || 0;
      perParent.set(el.parentNode, i + 1);
      el.animate(fadeOnly ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], {
        duration: tier === "lite" ? 120 : 220,
        delay: tier === "lite" ? 0 : Math.min(i, 6) * 28, // a list comes in one row after another
        easing: "cubic-bezier(.2, .8, .2, 1)",
        fill: "backwards", // never holds a transform afterwards (fixed bars inside would sit against it)
      });
    }
    for (const el of retexted) {
      if (!el.isConnected || tops.some((t) => t.contains(el)) || el.closest("[data-no-glide], textarea, [contenteditable]") || el.offsetHeight > 240) continue;
      el.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: tier === "lite" ? 100 : 180, easing: "ease-out" });
    }
  });
  const main = document.getElementById("root") || document.body;
  mo.observe(main, { childList: true, subtree: true, characterData: true });
  // Pop-ups rendered straight into <body> (menus, sheets) too.
  if (main !== document.body) mo.observe(document.body, { childList: true });
  addEventListener("pointerdown", onPress, true);
  addEventListener("click", armed, true);
  addEventListener("keydown", onKey, true);
  return () => { mo.disconnect(); removeEventListener("pointerdown", onPress, true); removeEventListener("click", armed, true); removeEventListener("keydown", onKey, true); };
}
