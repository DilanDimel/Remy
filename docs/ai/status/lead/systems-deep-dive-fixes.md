# Systems deep dive fixes (Dec 12, Dilan: "how each system works by itself, and can we make it better")

Found while tracing sign-in, feedback, download/delete, background work and AI privacy for the deep dive:
- Google one-tap sign-in (`/api/auth/google`) made a second empty account when the email already had an email-code
  account. Now `accountFor()` (server/platform/db.ts) opens the existing one, same as the redirect sign-in.
- Feedback and Beta Insider answers were deleted at 60 days, read or not. `pruneReports()` keeps them until marked done.
- Download my data left out alumni asks/questions/answers/helper card and meeting-notes connections. Added.
- Background job failures only reached the server log. Now each shows on Admin → Errors (once per job per 6 h).
- Zero-data-retention AI routing is now on unless `OR_AI_PRIVACY=off` (the Privacy page promises it).
Files: server/routes.ts, server/platform/db.ts, server/platform/admin.ts, server/ai/ai.ts and their tests.
