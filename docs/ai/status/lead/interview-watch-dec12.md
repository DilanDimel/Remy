# Interview that watches (Dec 12)

Thread "Build the interview that watches" (combined proposal §4.2, key `watch`, owners-only).

- Answer shape: `shared/star.ts` tags Situation/Task/Action/Result with the student's own sentence and nudges a missing result or "I". No AI. Checked on the interview lab (10,000 answers: "no result" 241/241 caught, 0 false alarms on 1,148 solid/strong answers) and the 150 persona answers (13/13 caught, 0/68 false).
- On-device checks: `shared/watch.ts` (gaze camera/screen/away, voice summary, plain lines vs the student's own baseline, never a grade or an emotion) and `client/src/lib/watch.ts` (Web Audio meter + pitch, MediaPipe Face Landmarker loaded only when the camera is turned on; numbers kept in localStorage only). UI: `client/src/components/WatchCoach.tsx` (consent, self-view, report) in `MockInterview.tsx` Answer/Take and Interview practice.
- Server: CSP gets `'wasm-unsafe-eval'` and `storage.googleapis.com` (model download); Permissions-Policy `camera=(self)`. `server/ai/voice.ts` deletes each new line from ElevenLabs history (zero retention is Enterprise only).
- App (`native/src/app/interview.tsx`, devices thread told): the shape card in Take; `fromLine()` fixes "From the posting: “Common in … interviews”". Mic/camera checks wait for a native build with the mic.
- Fixed on the way: phone mock room overflow (`.ivc-q` grid column), doubled "From the posting · from the posting".

Before release to students (OWNERS.md "Public pages rule"): the release PR also updates Privacy & Terms in `client/src/pages/Info.tsx` (video and audio stay on the device; only answer text and numbers are saved, on the device; ElevenLabs question audio is deleted after each read).
