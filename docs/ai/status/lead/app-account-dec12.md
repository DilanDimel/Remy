# App: account + setup catch-up (Dec 12, thread "Make Remy look right on every device and app")

Ports website PR #835 to `native/` (read `docs/ai/status/demetre.md` first; no overlap with his files):
- `components/ProfileFields.tsx` (new): profile lines edit in place and save one at a time (Save / keyboard Done / Cancel; choices save on tap). Used by `app/profile.tsx` (all groups, no more one Save bar) and `app/account.tsx` (school, major, year, roles).
- `components/ProfilePhoto.tsx` (new): photo or Google picture or initials; Add/Change photo with the phone's square crop, Remove. Same `/api/profile/photo` routes.
- Setup: goal saves on tap, skipped questions don't count as answered, field-neutral placeholders, section counts include Skills, previews use `fitsSoFar` (events out, "Nothing near you yet"), header titles on Preferences.
- Memory rows and Remy's "True for you?" items show the answer with "You answered: question" (`splitQA`).
- Sources: school email only where it unlocks something. `lib/pick.ts`: the web preview's pickers work.
