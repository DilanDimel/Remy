App screens for three Dec 12 proposal switches (owners first), devices/app thread. Web sides: pages/Brief.tsx, pages/Knows.tsx, components/KeepRound.tsx.
- `native/src/app/brief.tsx` (`brief`): GET /api/brief cards (at most three, Why line, action through `go()`, Not now → `settings.briefLater` for 3 days) and the week's message budget.
- `native/src/app/knows.tsx` (`knows`): GET /api/knows facts with Change (opens the page) or Forget (AI memory), and "What happened lately".
- Both open from Account rows when their switch is open, and `go("/brief" | "/knows")` opens them (brief cards and pushes can link there).
- Jobs tab (`keeppass`): after a Pass, the undo bar asks "Why pass on X?" with the website's six reasons (PUT /api/jobs/:id/interest with `reason`).
- Fix in shared/knows.ts (website too): no class year read "You're an in Finance at …"; now "Left college. Your field: Finance, School". Calendar facts show "Sun, Dec 13" instead of 2026-12-13, and source "Calendar" instead of "manual".
