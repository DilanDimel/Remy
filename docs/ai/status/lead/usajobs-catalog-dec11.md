# Federal student jobs in the catalog (Dec 11)

Phase 2 of "Plan how Remy beats Intern Insider" (every field, every region). USAJOBS student and recent-graduate
roles were only searched live near each student, so the catalog and the coverage meter never counted them.
Now `server/data/catalog-boards.tsv` has one `usajobs` board per state plus `Remote`; `readBoard` gives each its share
of one national read (`usajobsState` in `server/jobs/sources.ts`, read at most once an hour, 500 a page).
A role is counted once, in the state of its first place. `stateOf` now reads "District of Columbia" as DC.
Files: server/jobs/{sources,catalog,coverage}.ts, server/data/catalog-boards.tsv, tests beside them.
