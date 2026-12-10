# Job coverage baseline by field x region (Dec 10)

Dilan: coverage must grow for every major, industry and location, not DFW finance. `server/jobs/coverage.ts` counts the
catalog's student-level postings by setup field x US census region (plus Remote / unknown) and by state; owners read it at
`/api/admin/openings?coverage=1`. Used as the before number for Phase 2 (new Workday/Oracle/iCIMS/SmartRecruiters boards).
Owners-only admin data; nothing students see changes.
