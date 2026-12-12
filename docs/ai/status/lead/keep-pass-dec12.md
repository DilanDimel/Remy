# Keep or Pass round, field tags, rechecks (Dec 12)

Combined proposal #15 and job items 2 and 3 (Dilan Dec 12: "build it all", owners-only).
- `client/src/components/KeepRound.tsx` + `shared/keepRound.ts`: Jobs gets a "Keep or Pass" card; `?round=1` shows up to 10 unrated openings one at a time (fit, skills you have and miss, alumni or contacts there, the employer's checks this month, why), arrow keys / swipe, "why" chips on Pass (reason saved via PUT /api/jobs/:id/interest). Gated by `keeppass` (useAccess), never useOwnerView.
- `server/jobs/openings.ts`: tagsOf reads the catalog's `job.fields` (blank industry 31% -> fills 131 of 131 blank rows in a live sample of 500); a page check no longer wipes an industry; `recheckOpenings` re-checks the shared table (60 a run, 5 per site) after the students' rechecks.
- `server/routes.ts` backgroundRechecks: also checks openings students are shown (found in 14 days, never checked), after saved ones; `pageCheck` shared by both.
- `server/jobs/sources.ts` junkTitle: "No experience? No problem", "Beginner friendly", remote/entry-level "| Start ASAP" spam.
