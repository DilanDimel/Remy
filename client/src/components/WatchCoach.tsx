// Interview that watches (Dec 12, owners-only behind `watch`, proposal §4.2): clear consent first, then on-device voice
// checks (pace, fillers, pauses, pitch against the student's own usual) and an opt-in camera eye-contact coach (camera,
// screen or away), and after each answer its shape (Situation, Task, Action, Result, each with their own words) before any
// delivery note. Mic and camera never leave the device; shared/watch.ts and client/src/lib/watch.ts hold the logic.
import { useEffect, useRef, useState } from "react";
import { Camera, Mic } from "lucide-react";
import { isStoryKind, starTags, STAR_LABEL, STAR_PARTS } from "@shared/star";
import { deliveryLines, type Gaze } from "@shared/watch";
import { speechFeedback } from "@shared/speech";
import { useAccess } from "./ComingSoon";
import { useMedia } from "../hooks/use-mobile";
import { forgetWatch, saveWatchResult, setWatchPrefs, startGaze, voiceMeter, watchPrefs, watchResult, type WatchPrefs } from "../lib/watch";

export const useWatchOn = () => useAccess()("watch") === "open";
const canMeter = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

/** Asked once per device, before the first watched question; "Change" brings it back. */
export function WatchConsent({ onDone }: { onDone: (p: WatchPrefs) => void }) {
  const phone = useMedia("(max-width: 690px)");
  const old = watchPrefs();
  const [voice, setVoice] = useState(old ? old.voice : true);
  const [camera, setCamera] = useState(old ? old.camera : false); // opt-in everywhere, never on by default
  const done = (p: WatchPrefs) => { setWatchPrefs({ ...p, calm: old?.calm }); onDone(p); };
  return (
    <section className="ivc-card ivw-consent" data-testid="watch-consent">
      <span className="ivc-kick">New · practice checks</span>
      <h2 className="ivc-h2">Want me to listen to how it sounds, and watch where you look?</h2>
      <p className="small" style={{ margin: 0 }}>Everything is measured here on your {phone ? "phone" : "computer"}. Your voice and video are never recorded, uploaded or shown to anyone, and I don't read your face, mood or looks. Only your answer's words go to Remy, like always.</p>
      <label className="ivw-opt" data-testid="watch-opt-voice">
        <input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} data-testid="checkbox-watch-voice" />
        <span><b className="ivw-t"><Mic size={15} aria-hidden="true" /> Voice checks</b><small>Pace, filler words, long pauses, and how much your voice moves compared with your own usual.</small></span>
      </label>
      <label className="ivw-opt" data-testid="watch-opt-camera">
        <input type="checkbox" checked={camera} onChange={(e) => setCamera(e.target.checked)} data-testid="checkbox-watch-camera" />
        <span><b className="ivw-t"><Camera size={15} aria-hidden="true" /> Eye contact</b><small>Camera, screen or away. A small face model runs on this {phone ? "phone" : "computer"} (about 15 MB once).</small></span>
      </label>
      <p className="xs muted" style={{ margin: 0 }}>Answering out loud still uses your browser's own speech-to-text, as before. Change this anytime.</p>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn btn-primary" onClick={() => done({ voice, camera })} data-testid="button-watch-start">{voice || camera ? "Start with these checks" : "Start without checks"}</button>
        <button className="btn btn-ghost" onClick={() => done({ voice: false, camera: false })} data-testid="button-watch-skip">Not now</button>
        {old && <button className="btn btn-ghost" onClick={() => { forgetWatch(); done({ voice: false, camera: false }); }} data-testid="button-watch-forget">Forget my numbers</button>}
      </div>
    </section>
  );
}

const LOOK: Record<Gaze | "calibrating", string> = { camera: "Looking at the camera", screen: "Looking at the screen", away: "Looking away", calibrating: "Look at your camera for a second…" };

/** Runs inside the answer box: the mic meter while the mic is on, the camera self-view for the whole question. */
export function useWatchRun(on: boolean) {
  const [prefs, setPrefs] = useState<WatchPrefs | null>(() => (on ? watchPrefs() : null));
  const [asking, setAsking] = useState(false);
  const [look, setLook] = useState<Gaze | "calibrating" | null>(null);
  const [camErr, setCamErr] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const meter = useRef(voiceMeter());
  const gaze = useRef<Awaited<ReturnType<typeof startGaze>> | null>(null);
  const live = on && !!prefs && !asking;
  useEffect(() => {
    if (!live || !prefs?.camera || !video.current) return;
    let gone = false;
    startGaze(video.current, prefs.calm, (g) => { if (!gone) setLook(g); }).then((g) => {
      if (gone) return g.stop();
      gaze.current = g;
    }, (e) => setCamErr(e?.name === "NotAllowedError" ? "Camera blocked. Allow it in your browser's site settings, or turn eye contact off." : "The camera couldn't start here, so eye contact is off for this answer."));
    return () => {
      gone = true;
      const calm = gaze.current?.calm();
      if (calm !== undefined && prefs.calm === undefined) setWatchPrefs({ ...prefs, calm }); // the camera level is kept for next time
      gaze.current?.stop(); gaze.current = null;
    };
  }, [live, prefs?.camera]);
  useEffect(() => () => meter.current.stop(), []);
  return {
    asking: on && (!prefs || asking),
    consent: <WatchConsent onDone={(p) => { setPrefs(p); setAsking(false); }} />,
    /** Mic on or off (the answer's own mic button). */
    listening(isOn: boolean) {
      if (!live) return;
      if (isOn && prefs?.voice && canMeter) void meter.current.start().catch(() => {});
      if (!isOn) meter.current.stop();
      gaze.current?.count(isOn);
    },
    /** On send: the numbers stay in this browser under `key`. */
    finish(key: string) {
      if (!live) return;
      meter.current.stop(); gaze.current?.count(false);
      const v = meter.current.summary();
      const shares = gaze.current?.shares() || null;
      if (!prefs?.voice && !shares) return;
      saveWatchResult(key, prefs?.voice ? { ...v, gaze: shares } : { talkSecs: 0, pauses: 0, pitchRange: null, loudRange: null, gaze: shares });
    },
    view: live && (prefs!.voice || prefs!.camera) ? (
      <div className="ivw-bar" data-testid="watch-bar">
        {prefs!.camera && !camErr && <video ref={video} className="ivw-self" muted playsInline aria-label="Your camera, only on this device" data-testid="watch-self-view" />}
        <span className="xs muted" role="status">{camErr || (prefs!.camera ? (look ? LOOK[look] : "Starting your camera…") : "Voice checks on")}{" · "}on this device only</span>
        <button className="btn btn-ghost btn-sm" onClick={() => setAsking(true)} data-testid="button-watch-change">Change</button>
      </div>
    ) : live ? <div className="ivw-bar"><button className="btn btn-ghost btn-sm" onClick={() => setAsking(true)} data-testid="button-watch-change">Turn on practice checks</button></div> : null,
  };
}

/** After an answer: its shape first (with the student's own sentences), then how it sounded and where they looked. */
export function WatchReport({ k, text, kind, secs }: { k: string; text: string; kind: string; secs: number }) {
  const star = isStoryKind(kind) ? starTags(text) : null;
  const saved = watchResult(k);
  const fb = speechFeedback(text, saved?.d.talkSecs || secs || 1);
  const lines = saved ? deliveryLines(saved.d, saved.base, fb.wpm, fb.fillers.length) : [];
  if (!star && !lines.length) return null;
  return (
    <section className="ivc-card" data-testid="watch-report">
      {star && <>
        <p className="ivc-label">Your answer's shape</p>
        <div className="ivw-star">{STAR_PARTS.map((p) => (
          <div key={p} className={"ivw-part" + (star.parts[p] ? "" : " none")} data-testid={`watch-star-${p}`}>
            <b>{STAR_LABEL[p]}</b>
            <span>{star.parts[p] ? `“${star.parts[p]}”` : "Not heard"}</span>
          </div>))}</div>
        {star.nudge && <p className="small ivw-nudge" data-testid="watch-star-nudge">{star.nudge}</p>}
      </>}
      {lines.length > 0 && <>
        <p className="ivc-label" style={{ marginTop: star ? 14 : 0 }}>How it sounded{saved?.d.gaze ? " and where you looked" : ""}</p>
        <ul className="ivw-lines" data-testid="watch-delivery">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
        <p className="xs muted" style={{ margin: "6px 0 0" }}>Measured on this device and kept only here. Your answer's words count far more than any of this.</p>
      </>}
    </section>
  );
}
