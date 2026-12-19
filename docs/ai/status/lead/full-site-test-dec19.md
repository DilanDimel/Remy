# Full real-user test of the live site (Dec 19)

Dilan asked for a heavy test like a new user: homepage top to bottom, sign up with his personal email, setup, every tab, student + owner + alumni view, then a fix proposal with mockups. 101 screens captured, every flow clicked on a fresh account, 0 crashes, 55 findings. Notes and screenshots: `/mnt/project-files/full-test-dec19/` (NOTES.md).

Round 1 fixes (this PR), all straight to students (bug fixes):
- Phone My Path was 530 px wide on a 390 px screen. Cause: `.remy-next` (shared "Remy's next step" row) had no `min-width: 0`, so its one-line why text stretched any grid parent. Fixed in the shared rule, so every page is covered.
- `server/ai/pageGuide.ts` described pages that no longer exist ("the dark card", "Getting started lists five first steps"). Rewritten for today's Home, My Path, Resume, Jobs, Tracker (Calendar, Log), Community and Account; chat prompt also writes dates as "Dec 31" and checks open to-dos before adding one.
- Log: an event or person at your school no longer links to the EDUCATION entry ("Already on your resume").
- `fieldFromMajor`: a double major pre-picks both fields (shared, so the app's setup gets it too).
- Homepage major picker: "No match yet" showed while still typing a major.
- Jobs "Change" opens the roles answer on the profile (`/accounts?tab=profile&edit=<key>`).
- `shortPlace` reads " | " separated locations (Home showed "Bellevue" for a posting that also lists Frisco).
- Tailor tab: with one application it no longer shows twice; an empty change list says the resume already fits.
- Community tabs: People first. Alumni preview sample data is one consistent person (Priya, biology). Owners' setup doesn't ask the kinds of work twice. `/careers` opens on the student's own field. Sophomore finance season line reworded.

native/: nothing edited. Shared changes (`fieldFromMajor`, `experienceLog`, `seasons`) reach the app as they are; the rest is website-only layout or text.

Next: proposal + real-size mockups (My Path first, one-screen pages, one place per thing), then build what Dilan picks.

Round 2 (second PR), owners only: three new My Path directions behind the existing owners' version switch (`PathVersions.tsx`): E Itinerary, F Trail, G Board, all in new `client/src/components/PathNew.tsx` + a `.pn-*` block at the end of `index.css`. Same data as the live map (`PathPlan.tsx` passes steps, dates, later, jobs, skills). Students keep the live map. Not ported to `native/` on purpose: it is a pick-one experiment; the winner gets its own app design after Dilan chooses. Mockups for Home, Jobs and Community are screenshots only (`/mnt/project-files/full-test-dec19/mockups/`), no code yet.

Round 3 (third PR), owners only: "Owners · try a layout" switch (`client/src/components/TryNew.tsx`, localStorage `remy-try-layout`) on Home, Jobs and Community. On = `html.try-new`, and a CSS block at the end of `index.css` restyles Jobs (one row per opening, Keep/Pass/Details as round icons, phone filters behind one button), Home (third column `HomePath`) and Community (link rows with a sub-line). Students never get the class or the switch. Not in `native/`: a pick-one experiment.

Round 3 update (same PR): Dilan, Dec 19 12:48 AM CT, "push everything to the students view so the students can try it out themselves". Both switches are now for every signed-in student: My Path shows Live, E, F, G (owners also keep A to D), and "Try a layout" shows on Home, Jobs and Community. News notes no longer `owners`. No public-page change: it is a layout choice kept on the device, no new data. Not in `native/` yet.
