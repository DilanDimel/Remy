# My Path works for everyone (Dec 7)

Julio (user testing, Dec 7 1:21 AM): "I was trying to use My Path and it didn't work at all."

Root cause: the Dec 4 My Path (`client/src/components/PathPlan.tsx`) went to students while still a preview. "Sounds like me / Not for me", "Not now", the field menu and "Not for me" on steps lived in page state; "Find someone" opened locked Community; "Heard of a job" linked to `/path?tab=explore`, which the plan ignored; every major with no road (psychology, biology, art, undecided) fell into "Not sure yet", whose "Try it", feeling buttons and checklist did nothing. Also: `recruitingFor("Tech and IT")` matched no season (CS lost step 1), 17 of 57 roads had no skills ("0 of 0"), and certificates for anyone came before the field's own.

Fix: new workspace section `pathPicks` (field, liked, passed, skipped, tried with feeling; zod shape in `server/routes.ts`), "Sounds like me" adds the title to target roles and "Not for me" removes it; LinkedIn people search while Community is locked; `/path?tab=explore` shows the job explorer; only no-major or chosen "Not sure yet" gets the try-3 view, with real free Forage simulations and a "Look at next" pick after two; skill circles are tappable; `ROAD_SKILLS` in `shared/roads.ts` (O*NET-sourced) fills the 17 roads; recruiting reads road + major. Everyone, both views (fix, not a new feature). Website only, no native/ change. Tests: `server/pathPlan.test.ts`.

## Dec 7, part 2: My Path testers (New vs Before)
Julio asked for two My Path views for beta testers only; Dilan picked owner switch + invite link and the cleaned Before.
- `server/platform/testers.ts`: site_settings 'testers' {on, off, code}. Tester = beta-form applicant or Beta Insider or added (owner/link), unless switched off. `/api/me` adds `me.tester`.
- Routes: POST /api/testers/join|start|answer, GET/POST /api/admin/testers. Workspace section `pathTest` (first, view, seen, secs, notNow, answer).
- Client: `PathCompare.tsx` (bar, timer, one-time question), `PathBoard clean` (no XP/streaks/office), Testers card in Admin → Students.
- Non-testers see nothing new. No migration.
