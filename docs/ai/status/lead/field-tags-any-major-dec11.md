# Untagged jobs 12.9% -> near 0 (Dec 11)

Dilan: "12.9% is still too big". From the 500-title untagged sample on prod:
- fit.ts FIELDS title words added across 18 fields (ramp agent, child welfare, payroll, deputy, structural, dairy...).
- fit.ts `ANY_MAJOR`: everyday jobs (cashier, lifeguard, custodian, ambassador) count for every field when the student wants part-time/campus work (fieldMatch).
- sources.ts SENIOR: licensed doctors, faculty, postdocs, "Director of Student X" aren't student titles.
- catalog.ts keep() drops junkTitle (German "(m/w/d)" listings got into the catalog).
- coverage.ts `fieldsOf` mirrors fieldMatch (title, then duties, then any major); `viaDuties` counts duty-only tags.
Sample: 316 of 500 placed or dropped by title alone; the rest are generic ("Intern") and go by duties on prod.
