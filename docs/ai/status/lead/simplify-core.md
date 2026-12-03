Simplify Remy from team feedback (Dec 3, thread "Simplify Remy from team feedback"). Built from Julio's user testing (Dec 1 and Dec 3) and his 90-Day Pilot paper.

First PR, two bug fixes for everyone (students and owners, website and app):
- Awards flagged "Starts weak": `issues()` in `shared/markup.ts` now finds the line's section and returns no flags for a list section (`isListSection` in `shared/bullets.ts` now also covers achievements, scholarships, recognition, distinctions). Award-looking lines anywhere (`AWARD` in `shared/bullets.ts`) aren't weak starts in `issues()`, `reviewResume` and `atsScore`. The Review tab and the Resume steps no longer gate the list-section rule to owners (`listLike: true`).
- Degree lost at setup: an AI-reworded degree line ("Bachelor of Science in …" from "B.S. …") was marked unverified, so `fromResume` dropped the major and matching fell back to other words. `majorInFile` (`server/resume/resume.ts`) keeps the major when its own words are in the file.
- native/: one line in `native/src/app/(tabs)/resume.tsx` passes the resume to `issues()` so the app gets the same section rule. Read demetre.md first; no overlap with his claims (app scope is ours since Nov 26).

Next: the simplify proposal and mockups (waiting on Dilan's approval before any redesign build).

Dec 3, approved (Dilan, 11:58 AM CT): build the simplify plan in owner view only, fixes included, behind a new feature key `simple` in `shared/features.ts` (owners; flip in Admin → Feature releases). `useOwnerView()` is true for students now (redesign released), so simplify code checks `useAccess()("simple") === "open"` (website) or `useAccess` from `native/src/lib/session` (app).

Step 1 PR: setup degree check + Jobs "Searching for" chips.
- `shared/searchFor.ts`: `searchFor(ws)` chips, `degreeLine(doc)`, `needsMajor(ws)`; tests in `server/searchFor.test.ts`.
- Website: `client/src/pages/Onboarding.tsx` (DegreeCheck card in Review; "Looks right" waits for a major on the four-year path), `client/src/pages/Opportunities.tsx` (SearchFor row), styles in `client/src/index.css`.
- native/: `native/src/components/setup/Review.tsx` gets the same degree card and the same "Looks right" rule (read demetre.md first; app scope is ours since Nov 26, no overlap with his claims).
Next steps: five-place menu + quiet Remy + Extras, tracker table, recruiting windows, People rows. Then the Dec 1 Granola landing/terms feedback (public page, Dilan's OK before visitors see it).
