# Build the combined proposal (hub thread, Dec 12)

Dilan, Dec 12 4:51 PM UTC: "build it all ... make sure everything build is only in owners view, and everything we done before this proposal, make sure its on student view", plus a Google-Docs-like history view of the site.

- shared/features.ts: one owners-only key per proposal feature (brief, knows, arbiter, events, circle, watch, chat, keeppass, everyone, setup2, push, outcomes, emails2). Each thread gates its work with `accessOf(releases, key, owner)` (server) or the same check on `config.features` (client and app). Do not use `useOwnerView()` as a gate (true for every student).
- Migration 037 releases `alumnihub`, the last pre-proposal feature still owners-only. Still held by Dilan's own word: `interview` (locked until he tests), `app` (Demetre), talk-to-Remy mic (tied to Interview).
- Who builds what: /mnt/project-files/systems-deep-dive/OWNERS.md.
