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

Round 4 (PR after #897), students and owners: the same "Try a layout" switch (`html.try-new`) now covers every page. `TryNewSwitch` takes `quiet` for public pages and setup (shown only on a device that already used the switch).
- Tracker (`Progress.tsx`): New = four tabs, To-dos first and the default; Email updates sits under Applications.
- Resume (`Resume.tsx` AppEditor): New = Approve bar on top of the last step, checks folded (`.tn-fold`), and a draft with no changes opens on the letter.
- Account: CSS only, the pencil button covers the row (tap a row to edit). Alumni: messages move under "Questions for you"; the join page gets three example tiles (`.tn-how`). Setup: optional accounts folded on laptops too. Homepage: six place cards, one button in the bottom bar. Signed-out pages use the app's font under New.
- Fixes for everyone: sign-in and alumni code screens survive a refresh (`sentCode` in `Welcome.tsx`, sessionStorage, 10 minutes); setup "Where to look" stays on its second half after a refresh; the resume builder no longer requires a college and class year from people not in school (`yearOptions(path)`), and says what is missing; a notice that opens a page clears the floating face (Jobs "Rough matches" button sat under it); setup's first openings say they are from anywhere until places are picked.
- Tested this round: "Explore for now" and "Build my resume" setup paths on fresh local accounts, 9 Admin tabs on laptop and phone (0 errors, 0 overflow), dark mode on Home, Jobs, Tracker, Account, My Path F, Apply links (10 of 10 https, new tab).
- Left as is, by design: `regionOptions("", "")` offers Texas places when nothing is known (Dec 10 decision, beta campus is TCU); health roads cite Texas licensing steps for students anywhere (content project, raised with Dilan).

native/: nothing edited. The switches are a website try-out; the app's builder has no college-required rule.

Round 5, nationwide (Dilan's Dec 10 rule "build for everyone"; supersedes the two "left as is" lines above), students and owners:
- `shared/regions.ts`: `regionOptions("", "")` returns only Remote and Anywhere (Texas chips need a Texas school or place); new `stateOf(location, school)`.
- `shared/roads.ts`: `roadIn(road, state, school)`, `roadForStudent(p)`, `roadByKey(key, p)`, `texan(p)`. In Texas the road is unchanged. Elsewhere a step uses its `elsewhere` wording when it has one (nursing NCLEX and permit, pre-med, pre-dental, pre-vet, MLS, law), and every other Texas rule gets "(Texas's rule; Ohio's may differ)"; credentials that describe Texas get one closing sentence. Steps with `tx: true` are Texas rules whose text doesn't say Texas. Nothing about another state's rules is invented: researching each state's licensing with sources is the follow-up. TCU's own programs ("At TCU…", "TCU offers…") only show for TCU students.
- Every profile-based caller uses `roadForStudent` / `roadByKey` (Path.tsx, DailyPath, PathPlan, PathBoard, TryNew, competitions, conferences). Footers and the Ask Remy page guide say whose rules they are.
- `server/jobs/conferences.ts`: "Texas ones first" is now "ones in or near {state} first"; cache key gets `|State` outside Texas.
- `server/routes.ts`: `todayFor(ws)` = the student's own date (settings.timeZone) in request handlers; batch sweeps and owner visit counts stay Central.
- Small: recording note says "Most states", TCU removed from placeholders and one AI example, alumni card no longer starts with TCU as the school.
- native/: one line in `native/src/components/PathPlan.tsx` (`roadForStudent`, `roadByKey`, same shared functions) so the app's plan matches; nothing else in native/ touched. `Preferences.tsx` already calls `regionOptions` and gets the new default.

Round 6, students and owners: (1) `shared/roads-states.ts`: `NATIONWIDE` (31 step wordings from each field's national body, with its page) and `BOARDS` (where to find your state's board, by road). `roadIn` uses them outside Texas, so 0 of 50 steps still read "(Texas's rule…)"; that marker stays only as the fallback for a future step with no nationwide wording. "your state" becomes the student's state. Not written: each state's own hours and fees (the linked national pages list them by state). (2) Two-year colleges: `yearsFor(path)` in `shared/roads.ts` and `useYears()` in `client/src/lib/store.tsx`; every My Path component reads year names from them, so a community-college student sees "Year 3 / Year 4 (after you transfer)" instead of Junior / Senior. native/: one line in `native/src/components/PathPlan.tsx` (`yearsFor(p.path)` for later steps).
