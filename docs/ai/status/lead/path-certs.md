# My Path knows the student's certificates (Dec 6)

Dilan: "Learn on the way" suggested the Google Project Management Certificate while his LinkedIn lists "Fundamentals of Agile Project Management".

Root cause: PathPlan only checked the resume text for the exact certificate name, and DailyPath (game view) checked nothing. LinkedIn certifications (`ws.linkedin.text`) and approved facts were never read.

Fix: `shared/certs.ts` reads the LinkedIn PDF's Certifications list (wrapped lines joined), counts certificates that teach the same thing (Agile/Scrum/PMP/CAPM cover the Google PM certificate), and lists LinkedIn certificates missing from the resume. My Path shows those first with "Add to resume" (one bullet in the resume's Certifications section through PUT /api/resume/doc). Everyone, both views. Tests: `server/certs.test.ts`. No native/ change (website only).
