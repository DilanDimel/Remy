// How much motion this device can afford (owner view, Dec 3). Sets <html data-motion="full|lite|still"> and
// data-motion-why, which index.css reads (the "Motion" block at the end).
//   still: the student asked for reduced motion.
//   lite:  a device that would stutter or drain: drawing without the GPU (hardware acceleration off), Battery saver /
//          Low Power Mode (frames capped near 30 a second), a low battery, Data saver, or a small CPU and little memory.
//          Ambient loops pause and panels snap; quick feedback (presses, spinners, toasts) stays.
//   full:  everything else.
// Add ?motion=lite|full|still to the URL to try a tier (kept for the tab).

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
  return () => {
    cancelled = true; clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
    reduce.removeEventListener("change", apply);
    battery?.removeEventListener("chargingchange", onBattery); battery?.removeEventListener("levelchange", onBattery);
    delete root.dataset.motion; delete root.dataset.motionWhy;
  };
}
