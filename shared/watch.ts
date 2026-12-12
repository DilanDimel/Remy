// Interview that watches (Dec 12, owners-only behind `watch`): how an answer sounded and where the student looked, all
// measured on their own device. Only the answer's text, its time and filler count go to Remy, as before; these numbers stay
// on the device. Research rules (proposal §4.2): score the answer first, delivery second; never name an emotion; no
// delivery grade, accent, looks or dress; "eye contact" means camera, screen or away, which a webcam can tell apart.

/** One look from the camera: is there a face, head turn (degrees) and how far the eyes look down / sideways (0-1). */
export type GazeSample = { face: boolean; yaw: number; pitch: number; down: number; side: number };
export type Gaze = "camera" | "screen" | "away";

/** `calm`: the student's eyes-down level while looking at the camera (from the 2-second "look at the camera" step). */
export function gazeOf(s: GazeSample, calm = 0.2): Gaze {
  if (!s.face || Math.abs(s.yaw) > 28 || Math.abs(s.pitch) > 25 || s.side > 0.55) return "away";
  // A webcam sits above the screen, so reading the screen shows as the eyes looking down from the camera level.
  return s.down > calm + 0.17 ? "screen" : "camera";
}

/** What one answer sounded like. Shares are 0-1 of the time the camera saw; voice numbers are null without the mic. */
export type Delivery = {
  talkSecs: number; // time with voice, not the stopwatch
  pauses: number; // silences of 2 seconds or more between words
  pitchRange: number | null; // spread of the voice's pitch, in semitones
  loudRange: number | null; // spread of loudness, in dB
  gaze: Record<Gaze, number> | null;
};
export type Baseline = { n: number; pitchRange: number; loudRange: number };

/** Running average of the student's own answers (their normal, not anyone else's). */
export function addToBaseline(b: Baseline | null, d: Delivery): Baseline | null {
  if (d.pitchRange === null || d.loudRange === null) return b;
  const n = Math.min((b?.n || 0) + 1, 10); // the last ~10 answers count most
  const mix = (old: number | undefined, x: number) => (old === undefined ? x : old + (x - old) / n);
  return { n, pitchRange: mix(b?.pitchRange, d.pitchRange), loudRange: mix(b?.loudRange, d.loudRange) };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
/** Plain lines for after the answer: what was measured, compared with the student's own usual. Never a grade. */
export function deliveryLines(d: Delivery, base: Baseline | null, wpm: number | null, fillers: number): string[] {
  const out: string[] = [];
  if (wpm !== null) out.push(`${wpm} words a minute${wpm < 110 ? ", on the slow side. Fine for a hard question; pick it up on the steps you took." : wpm > 175 ? ", on the fast side. Slow down on your result so it lands." : ", an easy pace to follow."}`);
  out.push(fillers ? `${fillers} filler word${fillers === 1 ? "" : "s"} (“um”, “like”). A short pause works better than a filler.` : "No filler words.");
  if (d.pauses) out.push(`${d.pauses} long pause${d.pauses === 1 ? "" : "s"}. A pause before your result is fine; mid-sentence ones read as lost.`);
  if (d.pitchRange !== null) {
    if (!base || base.n < 2) out.push("Your voice range is saved as your own normal. After two more answers I'll tell you how this one compares.");
    else {
      const r = d.pitchRange / base.pitchRange;
      out.push(r < 0.7 ? "Your voice stayed flatter than your usual. Lift it on the result, it's the part they remember." : r > 1.4 ? "More range in your voice than your usual. Good for the story; keep the result steady." : "Your voice moved about as much as your usual.");
    }
  }
  if (d.gaze) {
    const g = d.gaze;
    out.push(`Eye contact: camera ${pct(g.camera)}, screen ${pct(g.screen)}, away ${pct(g.away)}.${g.camera < 0.3 ? " Look at the camera when you say your main point; that's what reads as eye contact." : g.away > 0.35 ? " Looking away to think is normal; come back to the camera for the result." : ""}`);
  }
  return out;
}

/** Summary of per-frame audio: `frames` are [dB, pitch Hz or 0] every `step` seconds. */
export function summarizeVoice(frames: [number, number][], step = 0.1): Pick<Delivery, "talkSecs" | "pauses" | "pitchRange" | "loudRange"> {
  if (!frames.length) return { talkSecs: 0, pauses: 0, pitchRange: null, loudRange: null };
  const sorted = frames.map((f) => f[0]).sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.1)];
  const voiced = frames.map((f) => f[0] > floor + 12);
  const first = voiced.indexOf(true), last = voiced.lastIndexOf(true);
  if (first < 0) return { talkSecs: 0, pauses: 0, pitchRange: null, loudRange: null };
  let pauses = 0, run = 0;
  for (let i = first; i <= last; i++) { if (voiced[i]) { if (run * step >= 2) pauses++; run = 0; } else run++; }
  // 10th to 90th percentile, so a cough or a squeak doesn't count as range.
  const spread = (xs: number[]) => { if (xs.length < 10) return null; xs.sort((a, b) => a - b); return Math.round((xs[Math.floor(xs.length * 0.9)] - xs[Math.floor(xs.length * 0.1)]) * 10) / 10; };
  const semis = frames.filter((f, i) => voiced[i] && f[1] > 0).map((f) => 12 * Math.log2(f[1] / 100));
  const loud = frames.filter((_, i) => voiced[i]).map((f) => f[0]);
  return { talkSecs: Math.round((last - first + 1) * step), pauses, pitchRange: spread(semis), loudRange: spread(loud) };
}
