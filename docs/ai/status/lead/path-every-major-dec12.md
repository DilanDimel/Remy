# My Path jobs for every major (Dec 12)

- Thread: "Reinvent every Remy system" (hub).
- Files: server/jobs/future.ts (careersFor), server/jobs/future.test.ts, shared/news.
- Found: 585 of 1,948 official majors (30.0%) got an empty My Path job list; 30 more got fewer than 5.
- Fix: when no field matches, use the CIP-to-SOC crosswalk (majorSocs, minus postsecondary teacher codes), top up to six, then add any-major roles. Now 0% empty, 0 thin.
- Both views: students and owners see the same fix.
- Certificates (second PR): a nursing student was offered an Excel cert. `starterCertsFor(road, about, socs)` now reads the kind of work from the student's top jobs (SOC family) and the major's words. Desk certs (Excel, Google Data/PM, Power BI...) only go to desk work or a business side. New: BLS, Red Cross First Aid/CPR/AED, Mental Health First Aid, Adobe Certified Professional, OSHA 10, ServSafe. Over 1,948 majors: 0 with no certificate, 0 hands-on/clinical/teaching majors offered a desk cert first (was 284 obvious misfits). App (native PathPlan) still passes no jobs: devices thread told.

## Dec 12 (later): lab and research jobs
- New `science` work family (SOC 19) in `shared/roads.ts` and a CITI Program Human Subjects Research certificate.
- Of 86 majors whose jobs are mostly science, 77 got a desk certificate (Excel/Google) first; now 0. 276 majors now see CITI. 0 majors without a certificate.
- Found while building Julio's My Path circle preview (a biology student was shown Excel for "Medical scientists").
