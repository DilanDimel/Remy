# Lean saves (Dec 4)

- PUT /api/ws/:section?only=changed returns `{ patch }`: the saved section plus every top-level section that differs from what the request loaded (its own side effects, like a saved opening's calendar entry, and anything another tab saved meanwhile). Without the flag (the app, cached older pages) it still returns the whole workspace. `sectionSaver` collects the changed keys (`touched`) while it re-reads the stored row, so there's no extra stringify.
- Website `save()` (client/src/lib/store.tsx) asks for the patch and lays it over the workspace on screen; it still returns a whole workspace to callers. The quiet refresh (/api/me every 15 min, 2 in owner view, and on return) still syncs everything else.
- Why: Dec 4 load test with real-size accounts (~470 KB, 100 saved jobs) showed every save sending the whole account back, plus compressing it. Same mix, 450 busy students: p95 509 → 168 ms, CPU 75 → 64%, RSS 770 → 355 MB. Bends at ~550-600 now (was ~450).
- First save after a cache miss can return extra sections (Postgres jsonb reorders keys, so they look changed). That's still correct, just bigger.
- native/ not changed: the app keeps getting whole workspaces.
