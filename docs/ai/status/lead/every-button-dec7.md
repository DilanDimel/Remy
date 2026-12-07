# Every button on every tab, and phones (Dec 7)

Dilan (Dec 7, 3:30 AM CT), after My Path turned out half dead for students: "who knows what else might be broken, on every tab... check it", then "do deep research on every phone layout possible, because website is broken on phone".

How it was checked: a local copy of the site (in-memory database, 8,161 real openings, release switches copied from remyai.org) with 6 test students (Finance junior, Nursing sophomore, Undecided freshman with no resume, Psychology senior, CS sophomore with no resume, Studio Art junior) and 1 owner, desktop 1440x900 and phone 390x844. A robot clicks every control on every page on a fresh load, records what it did (went somewhere, opened something, saved, changed the page, nothing), console and API errors, and for anything with a picked or on/off state reloads and checks the choice is still there. A second robot screenshots every page on 16 sizes (280 px folded phone to iPad, landscape, dark, 130% text, Instagram/TikTok in-app heights) and lists anything past the screen edge.

Batch 1 fixes (everyone, both views; website only, no native/ change):
- `index.css`: 14 `repeat(auto-fit|auto-fill, minmax(Npx, 1fr))` grids now use `minmax(min(Npx, 100%), 1fr)` so they shrink below N on narrow phones (Home's lists were 12 px past the edge at 320 px).
- `index.css`: Calendar week strip wraps under 340 px; My Path "When?" row uses `auto` columns (2 under 340 px); Remy's next-step buttons wrap; About/Privacy header wraps under 300 px.
- `index.css` + `main.tsx`: `--keyboard` from `visualViewport` lifts Remy's phone chat panel above the on-screen keyboard (iOS Safari and Chrome 108+ only shrink the visual viewport); `text-size-adjust: 100%` stops iPhone landscape text inflation.
- `Home.tsx` (non-simple layout): "View more" on To-Dos had `href=""` while the Tracker is locked, so it reloaded the page; hidden then. The To-Dos/Events/Opportunities pick is remembered (`useDraft("homeTab")`).
- `Calendar.tsx`: "Paste an interview invite" only shows when the Tracker is open (it led students to the locked page).
