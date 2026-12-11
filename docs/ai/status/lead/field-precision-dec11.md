# Field precision from real feeds (Dec 11)

Thread: Plan how Remy beats Intern Insider (Phase 2, more real jobs).

Ran fieldMatch for 30 majors over 322 real postings from 400 Greenhouse/Lever/Ashby/Workable boards and fixed every unrelated match:
- fit.ts FIELDS: loose title words tightened (entertainment talent/performance, finance closing/analyst/business, humanities writ, software data/unity/technical/testing/security, design, HR talent/people/culture, operations program/planning/facilities, healthcare therap/care/lab/pt, sustainability field/park/food, sports sport/coach/ticket, education/educational, communications social/writer, real estate analyst, aviation maintenance, technician who "mechanic").
- dutyFields: only the fields a posting's duties lean on most (>= 60% of the top count, at most 5).
- otherDiscipline: engineering majors see their own discipline and close ones only.
- NEEDS_MAJOR: vet, nursing, geology, robotics/vision, trading, biology, chemistry titles need a matching major.
- NEAR and the duties fallback skip ANY_MAJOR titles; sources.ts SENIOR drops licensed therapists, pharmacists, optometrists, audiologists, NPs.
- Dec 11 (later): last 37 untagged live titles tagged (ministry, intervention, university relations, e-commerce, e-discovery, ag); reinstatement notices junk; student boards drop provost/dean/director titles.
