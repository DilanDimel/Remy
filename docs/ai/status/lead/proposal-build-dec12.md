# Build the combined proposal (hub thread, Dec 12)

Dilan, Dec 12 4:51 PM UTC: "build it all ... make sure everything build is only in owners view, and everything we done before this proposal, make sure its on student view", plus a Google-Docs-like history view of the site.

- shared/features.ts: one owners-only key per proposal feature (brief, knows, arbiter, events, circle, watch, chat, keeppass, everyone, setup2, push, outcomes, emails2). Each thread gates its work with `accessOf(releases, key, owner)` (server) or the same check on `config.features` (client and app). Do not use `useOwnerView()` as a gate (true for every student).
- Migration 037 releases `alumnihub`, the last pre-proposal feature still owners-only. Still held by Dilan's own word: `interview` (locked until he tests), `app` (Demetre), talk-to-Remy mic (tied to Interview).
- Who builds what: /mnt/project-files/systems-deep-dive/OWNERS.md.
- History view (hub): Admin → History (client/src/components/SiteHistory.tsx, server/platform/siteHistory.ts, /api/admin/history). Pictures come from .github/workflows/site-history.yml (15 min after merges, sample biology student, 8 pages x computer/phone, JPEG) saved on the public `site-history` branch; script/site-history-seed holds the 7 hand-made versions Oct 18 to Dec 8 and is copied in on the first run.
- Event graph + What Remy knows (hub): migration 039 student_events (deleted with the account, in the data export), server/platform/events.ts logEvent (sign-ins today; the arbiter adds sends and outcomes), shared/knows.ts timeline() and knownFacts(), GET /api/knows (keys `knows`, `events`), client/src/pages/Knows.tsx at /knows (profile menu + phone More sheet when open).
