Simplify Remy from team feedback (Dec 3, thread "Simplify Remy from team feedback"). Built from Julio's user testing (Dec 1 and Dec 3) and his 90-Day Pilot paper.

First PR, two bug fixes for everyone (students and owners, website and app):
- Awards flagged "Starts weak": `issues()` in `shared/markup.ts` now finds the line's section and returns no flags for a list section (`isListSection` in `shared/bullets.ts` now also covers achievements, scholarships, recognition, distinctions). Award-looking lines anywhere (`AWARD` in `shared/bullets.ts`) aren't weak starts in `issues()`, `reviewResume` and `atsScore`. The Review tab and the Resume steps no longer gate the list-section rule to owners (`listLike: true`).
- Degree lost at setup: an AI-reworded degree line ("Bachelor of Science in …" from "B.S. …") was marked unverified, so `fromResume` dropped the major and matching fell back to other words. `majorInFile` (`server/resume/resume.ts`) keeps the major when its own words are in the file.
- native/: one line in `native/src/app/(tabs)/resume.tsx` passes the resume to `issues()` so the app gets the same section rule. Read demetre.md first; no overlap with his claims (app scope is ours since Nov 26).

Next: the simplify proposal and mockups (waiting on Dilan's approval before any redesign build).
