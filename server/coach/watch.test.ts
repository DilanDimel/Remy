import { test } from "node:test";
import assert from "node:assert/strict";
import { addToBaseline, deliveryLines, gazeOf, summarizeVoice, type Delivery } from "@shared/watch";

test("gaze: camera, screen (eyes down from the camera level) or away; never anything about the face itself", () => {
  const look = { face: true, yaw: 2, pitch: 3, down: 0.18, side: 0.1 };
  assert.equal(gazeOf(look, 0.18), "camera");
  assert.equal(gazeOf({ ...look, down: 0.5 }, 0.18), "screen");
  assert.equal(gazeOf({ ...look, yaw: 40 }, 0.18), "away");
  assert.equal(gazeOf({ ...look, side: 0.7 }, 0.18), "away");
  assert.equal(gazeOf({ ...look, face: false }), "away");
  // Someone whose eyes sit lower when looking at the camera isn't called "screen" after the look-at-the-camera step.
  assert.equal(gazeOf({ ...look, down: 0.42 }, 0.4), "camera");
});

test("voice: talk time from first to last word, 2-second pauses, pitch spread in semitones", () => {
  const f: [number, number][] = [];
  for (let i = 0; i < 10; i++) f.push([-70, 0]); // silence before speaking
  for (let i = 0; i < 30; i++) f.push([-30, 100 * 2 ** ((i % 6) / 12)]); // 3 s talking, 0-5 semitones
  for (let i = 0; i < 25; i++) f.push([-70, 0]); // a 2.5 s pause
  for (let i = 0; i < 30; i++) f.push([-28, 120]);
  const v = summarizeVoice(f);
  assert.equal(v.talkSecs, 9); // 3 + 2.5 + 3, rounded
  assert.equal(v.pauses, 1);
  assert.ok(v.pitchRange! >= 2.5 && v.pitchRange! <= 5, String(v.pitchRange));
  assert.deepEqual(summarizeVoice([]), { talkSecs: 0, pauses: 0, pitchRange: null, loudRange: null });
});

test("delivery lines compare with the student's own baseline, and only after a few answers", () => {
  const d: Delivery = { talkSecs: 60, pauses: 0, pitchRange: 4, loudRange: 10, gaze: { camera: 0.2, screen: 0.7, away: 0.1 } };
  let b = addToBaseline(null, d);
  const first = deliveryLines(d, b, 140, 0);
  assert.ok(first.some((l) => /your own normal/.test(l)));
  assert.ok(first.some((l) => /camera 20%, screen 70%, away 10%\. Look at the camera/.test(l)));
  b = addToBaseline(addToBaseline(b, { ...d, pitchRange: 8 }), { ...d, pitchRange: 8 });
  assert.ok(deliveryLines({ ...d, pitchRange: 2 }, b, 140, 2).some((l) => /flatter than your usual/.test(l)));
  // Nothing is graded and nothing names a feeling.
  for (const l of deliveryLines(d, b, 200, 3)) assert.doesNotMatch(l, /\b(score|grade|nervous|confident|anxious|happy|sad|\d+\/\d+)\b/i);
});
