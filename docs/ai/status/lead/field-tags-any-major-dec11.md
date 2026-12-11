# Untagged jobs 12.9% -> near 0 (Dec 11)

Dilan: "12.9% is still too big". From the 500-title untagged sample on prod:
- fit.ts FIELDS title words added across 18 fields (ramp agent, child welfare, payroll, deputy, structural, dairy...).
- fit.ts `ANY_MAJOR`: everyday jobs (cashier, lifeguard, custodian, ambassador) count for every field when the student wants part-time/campus work (fieldMatch).
- sources.ts SENIOR: licensed doctors, faculty, postdocs, "Director of Student X" aren't student titles.
- catalog.ts keep() drops junkTitle (German "(m/w/d)" listings got into the catalog).
- coverage.ts `fieldsOf` mirrors fieldMatch (title, then duties, then any major); `viaDuties` counts duty-only tags.
Sample: 316 of 500 placed or dropped by title alone; the rest are generic ("Intern") and go by duties on prod.

Round 2 (Dilan: "get it to 0%"): live after #798 = 122 of 58,087 untagged (0.21%). fit.ts `GENERAL` + `namesNoField`:
a general internship/application whose title and duties name no field is shown to every major (fieldMatch null) and
counts as "any major (general)"; more field words; junkTitle drops test jobs and Spanish/German store listings;
SENIOR drops telemedicine doctors and SMEs. Both prod samples (122 + 500) now 0 untagged.

Round 3 (Dec 11 02:25 UTC live after #801: Other 4 of 58,087 = 3 test postings + "Summer Work Crew"): the meter now skips junkTitle like every student search, adds bySource (catalog counts per system, to watch USAJOBS fill in), "work crew" is an everyday job.
