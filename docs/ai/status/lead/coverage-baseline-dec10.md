# Job coverage baseline by field x region (Dec 10)

Dilan: coverage must grow for every major, industry and location, not DFW finance. `server/jobs/coverage.ts` counts the
catalog's student-level postings by setup field x US census region (plus Remote / unknown) and by state; owners read it at
`/api/admin/openings?coverage=1`. Used as the before number for Phase 2 (new Workday/Oracle/iCIMS/SmartRecruiters boards).
Owners-only admin data; nothing students see changes.

Setup places (follow-up PR): `regionOptions(location, school)` no longer offers Texas places to a student whose location
is outside the US or whose school is outside Texas (Texas stays the default only when nothing points elsewhere).
The app's Preferences.tsx gets the location part through shared code; passing school there is left to Demetre (native/).

Phase 2 step 2 (Dec 11): the coverage meter now counts with the student matcher (fit.ts FIELD_TITLES, multi-field), not
industryOf. Live sample of 500 jobs the old meter left untagged: 337 already matched a student field; title words added
for real misses (LPN/LVN/CNA, ultrasound, ophthalmic, dietitian, bartender/server/barista/host/housekeeping, retail/key
holder, administrative/receptionist/purchasing/buyer, AI/robotics/automation, attorney, teller) -> 400/500. Physician,
dentist, chiropractor left out on purpose (licensed jobs, not student jobs).
