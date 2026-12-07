# Every button on every tab, and phones (Dec 7)

Dilan (Dec 7, 3:30 AM CT), after My Path turned out half dead for students: "who knows what else might be broken, on every tab... check it", then "do deep research on every phone layout possible, because website is broken on phone".

How it was checked: a local copy of the site (in-memory database, 8,161 real openings, release switches copied from remyai.org) with 6 test students (Finance junior, Nursing sophomore, Undecided freshman with no resume, Psychology senior, CS sophomore with no resume, Studio Art junior) and 1 owner, desktop 1440x900 and phone 390x844. A robot clicks every control on every page on a fresh load, records what it did (went somewhere, opened something, saved, changed the page, nothing), console and API errors, and for anything with a picked or on/off state reloads and checks the choice is still there. A second robot screenshots every page on 16 sizes (280 px folded phone to iPad, landscape, dark, 130% text, Instagram/TikTok in-app heights) and lists anything past the screen edge.

Batch 1 fixes (everyone, both views; website only, no native/ change):
- `index.css`: 14 `repeat(auto-fit|auto-fill, minmax(Npx, 1fr))` grids now use `minmax(min(Npx, 100%), 1fr)` so they shrink below N on narrow phones (Home's lists were 12 px past the edge at 320 px).
- `index.css`: Calendar week strip wraps under 340 px; My Path "When?" row uses `auto` columns (2 under 340 px); Remy's next-step buttons wrap; About/Privacy header wraps under 300 px.
- `index.css` + `main.tsx`: `--keyboard` from `visualViewport` lifts Remy's phone chat panel above the on-screen keyboard (iOS Safari and Chrome 108+ only shrink the visual viewport); `text-size-adjust: 100%` stops iPhone landscape text inflation.
- `Home.tsx` (non-simple layout): "View more" on To-Dos had `href=""` while the Tracker is locked, so it reloaded the page; hidden then. The To-Dos/Events/Opportunities pick is remembered (`useDraft("homeTab")`).
- `Calendar.tsx`: "Paste an interview invite" only shows when the Tracker is open (it led students to the locked page).

Batch 2 fixes (everyone, both views; website only):
- `index.css`: Resume "More" menu (`.r1-more-list`, `right: 0` from a mid-row button) opened 14 px off the left edge on every phone; under 690 px it is a fixed sheet above the tab bar.
- `index.css`: sideways phones (coarse pointer, under 500 px tall, 600+ wide): the Dec 4 tab bar grid (`grid-auto-flow: column`) overrode the Nov 28 left rail and squeezed the five tabs to 13 px wide; the rail stacks again and Remy's face drops to the bottom corner.
- `index.css` + `Home.tsx` (`.todo-title`): text-sized buttons (filtered-openings Show/Hide, `.rm-flag`, `.rfp-link`, to-do titles, Source links, `.mp-check`) get an invisible ~44 px touch area on phones via `::after`; `.rfp-check` rows are 44 px tall on phones.

Batch 3 (everyone, both views; website only): the invisible phone touch area now also covers Home's opening and to-do title buttons (`.item-title`, was 23 px) and My Path certificate links (`.mp-row b > a`, was 20 px).

Final audit numbers: 14 runs (owner + 6 students x desktop 1440 and phone 390), 2,287 control clicks on 17 pages, 0 dead buttons, 0 broken links. 116 choices reset on reload, all view filters by design (Resume lenses 56, Memory chips 36, Opportunities "Only my regions" 12, Calendar day 10, Tracker filter 2). AI buttons answer 503 locally (AI off), not tested end to end.
