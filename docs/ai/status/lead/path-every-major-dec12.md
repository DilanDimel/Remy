# My Path jobs for every major (Dec 12)

- Thread: "Reinvent every Remy system" (hub).
- Files: server/jobs/future.ts (careersFor), server/jobs/future.test.ts, shared/news.
- Found: 585 of 1,948 official majors (30.0%) got an empty My Path job list; 30 more got fewer than 5.
- Fix: when no field matches, use the CIP-to-SOC crosswalk (majorSocs, minus postsecondary teacher codes), top up to six, then add any-major roles. Now 0% empty, 0 thin.
- Both views: students and owners see the same fix.
- Certificates (second PR): a nursing student was offered an Excel cert. `starterCertsFor(road, about, socs)` now reads the kind of work from the student's top jobs (SOC family) and the major's words. Desk certs (Excel, Google Data/PM, Power BI...) only go to desk work or a business side. New: BLS, Red Cross First Aid/CPR/AED, Mental Health First Aid, Adobe Certified Professional, OSHA 10, ServSafe. Over 1,948 majors: 0 with no certificate, 0 hands-on/clinical/teaching majors offered a desk cert first (was 284 obvious misfits). App (native PathPlan) still passes no jobs: devices thread told.
