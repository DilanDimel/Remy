# App: Account and setup options A to F (Dec 12)

Thread "Make Remy look right on every device and app". The app side of `setup2` (website side: PR #862), owners-only behind the same key. Read docs/ai/status/demetre.md first; native/ edits only.

- A (Look picker): not in the app, nothing to port.
- B + C: native/src/app/sources.tsx: one row per source (Resume, LinkedIn, Google Calendar, School email) with the same state pill (Off / Added / Connected / Verified / Needs a look), each opening in place; LinkedIn opens a numbered guide (Open my LinkedIn profile, Save to PDF, upload or paste). GoogleCalendarCard takes an optional onChange.
- D: native/src/app/account.tsx: "N facts, M in your own words." line in Remy's memory.
- E: components/setup/Questions.tsx: same Say title header as the other steps.
- F: app/terms.tsx: centered Remy + display title like sign-in.
- Students: unchanged (screens checked in student view).
