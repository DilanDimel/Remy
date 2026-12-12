// Interview that watches, the device side (owners-only behind `watch`; shared/watch.ts has the rules). The mic and camera
// are read here, in the browser, and nothing they capture is uploaded or recorded: only numbers are kept, in this browser's
// storage. The face model (MediaPipe Face Landmarker, Apache-2.0) runs on the device; it's loaded only when the student
// turns the camera on.
import { addToBaseline, gazeOf, summarizeVoice, type Baseline, type Delivery, type Gaze, type GazeSample } from "@shared/watch";

const PREFS = "remy.watch.v1", BASE = "remy.watch.base", RESULTS = "remy.watch.results";
export type WatchPrefs = { voice: boolean; camera: boolean; calm?: number };
const read = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: nothing kept */ } };

export const watchPrefs = () => read<WatchPrefs>(PREFS);
export const setWatchPrefs = (p: WatchPrefs) => write(PREFS, p);
export const forgetWatch = () => { for (const k of [PREFS, BASE, RESULTS]) localStorage.removeItem(k); };

export type WatchResult = { d: Delivery; base: Baseline | null; at: number };
/** Saved per answer (interview id + question), newest 60 only. */
export const watchResult = (key: string) => read<Record<string, WatchResult>>(RESULTS)?.[key] || null;
export function saveWatchResult(key: string, d: Delivery) {
  const base = read<Baseline>(BASE);
  write(BASE, addToBaseline(base, d));
  const all = read<Record<string, WatchResult>>(RESULTS) || {};
  all[key] = { d, base, at: Date.now() }; // compared with the baseline from before this answer
  write(RESULTS, Object.fromEntries(Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, 60)));
}

/** Pitch in Hz by autocorrelation (75-400 Hz, speaking range), 0 when the frame isn't clearly voiced. */
export function pitchOf(buf: Float32Array, rate: number): number {
  let energy = 0;
  for (let i = 0; i < buf.length; i += 2) energy += buf[i] * buf[i];
  if (energy < 1e-4) return 0;
  let best = 0, bestLag = 0;
  for (let lag = Math.floor(rate / 400); lag <= Math.floor(rate / 75) && lag < buf.length / 2; lag++) {
    let c = 0;
    for (let i = 0; i + lag < buf.length; i += 2) c += buf[i] * buf[i + lag]; // every other sample: half the work, same answer
    if (c > best) { best = c; bestLag = lag; }
  }
  return bestLag && best / energy > 0.5 ? rate / bestLag : 0;
}

/** Loudness and pitch every 100 ms while the student talks. Frames add up across "Say more". */
export function voiceMeter() {
  const frames: [number, number][] = [];
  let stopNow: (() => void) | null = null;
  return {
    frames,
    async start() {
      if (stopNow) return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const an = ctx.createAnalyser();
      an.fftSize = 2048;
      ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Float32Array(an.fftSize);
      const t = setInterval(() => {
        an.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        frames.push([Math.max(-100, 10 * Math.log10(sum / buf.length + 1e-10)), pitchOf(buf, ctx.sampleRate)]);
      }, 100);
      stopNow = () => { clearInterval(t); stream.getTracks().forEach((x) => x.stop()); void ctx.close(); stopNow = null; };
    },
    stop() { stopNow?.(); },
    summary: () => summarizeVoice(frames),
  };
}

// The model file comes from Google's public model bucket the first time (a download, nothing is sent).
const MODEL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
let landmarker: Promise<any> | null = null;
async function loadLandmarker() {
  const [{ FaceLandmarker }, loader, binary] = await Promise.all([
    import("@mediapipe/tasks-vision"),
    import("@mediapipe/tasks-vision/vision_wasm_internal.js?url"),
    import("@mediapipe/tasks-vision/vision_wasm_internal.wasm?url"),
  ]);
  return FaceLandmarker.createFromOptions({ wasmLoaderPath: loader.default, wasmBinaryPath: binary.default }, {
    baseOptions: { modelAssetPath: MODEL, delegate: "GPU" },
    runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true,
  });
}

const deg = (r: number) => (r * 180) / Math.PI;
/** One frame → head turn and where the eyes look. Only the eye-direction blend shapes are read, never expressions. */
export function sampleOf(res: any): GazeSample {
  const shapes: { categoryName: string; score: number }[] = res?.faceBlendshapes?.[0]?.categories || [];
  const m: number[] | undefined = res?.facialTransformationMatrixes?.[0]?.data;
  if (!shapes.length || !m) return { face: false, yaw: 0, pitch: 0, down: 0, side: 0 };
  const s = (n: string) => shapes.find((c) => c.categoryName === n)?.score || 0;
  return {
    face: true,
    yaw: deg(Math.atan2(m[8], m[10])), // column-major 4x4: rotation about the vertical axis
    pitch: deg(Math.asin(Math.max(-1, Math.min(1, -m[9])))),
    down: (s("eyeLookDownLeft") + s("eyeLookDownRight")) / 2,
    side: Math.max(s("eyeLookInLeft"), s("eyeLookOutLeft"), s("eyeLookInRight"), s("eyeLookOutRight")),
  };
}

/** Camera on a small self-view: 2 seconds of "look at the camera" sets the student's own level, then counts where they look
 *  while `counting` is on. Five looks a second is enough and keeps phones cool. */
export async function startGaze(video: HTMLVideoElement, calm: number | undefined, onLook: (g: Gaze | "calibrating") => void) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240, facingMode: "user" }, audio: false });
  video.srcObject = stream;
  await video.play().catch(() => {});
  let lm: any;
  try { lm = await (landmarker ||= loadLandmarker()); } catch (e) { landmarker = null; stream.getTracks().forEach((x) => x.stop()); throw e; }
  const counts: Record<Gaze, number> = { camera: 0, screen: 0, away: 0 };
  const cal: number[] = [];
  let level = calm, counting = false, tries = 0;
  const t = setInterval(() => {
    if (video.readyState < 2) return;
    const s = sampleOf(lm.detectForVideo(video, performance.now()));
    if (level === undefined) {
      if (s.face) cal.push(s.down);
      onLook("calibrating");
      // 2 seconds of looking at the camera sets their level; after 4 seconds without a clear face it uses the usual level.
      if (cal.length >= 10) level = cal.sort((a, b) => a - b)[Math.floor(cal.length / 2)];
      else if (++tries >= 20) level = 0.2;
      return;
    }
    const g = gazeOf(s, level);
    if (counting) counts[g]++;
    onLook(g);
  }, 200);
  return {
    calm: () => level,
    count(on: boolean) { counting = on; },
    shares(): Record<Gaze, number> | null {
      const n = counts.camera + counts.screen + counts.away;
      return n < 10 ? null : { camera: counts.camera / n, screen: counts.screen / n, away: counts.away / n };
    },
    stop() { clearInterval(t); stream.getTracks().forEach((x) => x.stop()); video.srcObject = null; },
  };
}
