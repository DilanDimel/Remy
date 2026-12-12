# App side of the combined proposal (Dec 12, devices thread)

Dilan approved building the whole proposal owners-only (Dec 12). Each switch's web side is built by its own thread; this thread builds the native screen once the web side lands, gated by `useAccess()(key) === "open"` (owners in owner view until released). Push is in app-push-dec12.md.

- circle: `native/src/components/PathCircle.tsx` in My Path, in place of the jobs list when open. You card, then the 6 jobs in a 2-column grid; tapping one brings it to the top with `circleTiles()` (shared/pathCircle.ts, same tiles and "Learn:/Earn:" plan steps as the web), a page sheet with how to get it, Add to my plan / I've done it, Sounds like me / Not for me / See openings / Talk to a …, Back to you, and Android back. Students keep the list.
