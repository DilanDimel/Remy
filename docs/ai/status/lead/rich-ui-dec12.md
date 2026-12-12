# Every page looks rich, not plain (Dec 12)

Dilan (Dec 12, 2:44 PM CT) said the pages look plain and out of order, and the My Path dates still sit at the bottom.

PR 1 (both views, it's a redesign):
- `index.css` tail, "Rich pages" block: the `--hue-*` area colors now live on `:root` for everyone. `PageHead` sets `data-hue` and `--h`, which gives each page a hued header band and a solid icon tile, pill tabs in the page hue, colored Tracker number tiles, Account groups and Community contacts.
- Home: the greeting has the date, 3 glance chips, What Remy knows and Today's brief as real buttons, and the log as a one-line quick-capture bar. Coming up merges calendar items with to-dos. Before, Coming up said "Nothing due" even with a deadline 3 days out. Anything already in Today's brief (`BriefStrip onShown`) is left out of Coming up and Openings. The season band is now one line inside Openings for you (`SeasonCard inline`). The BriefStrip corner buttons were removed.
- My Path: `PathRoad.tsx` shows the dates as a colored road inside the map card (`PathCircle strip`, `PathWheel road`). The Dated plan and Programs lists open from the road's last stop.
- Remy's blush is gone (scholar.ts/css, `--sch-cheek`, native `schCheek`, email PNGs).
- Fix: Tracker crashed on a log entry with an unknown kind. `ExperienceLog.tsx` now maps it to "other".
- Calendar merged into Tracker: Tracker's first tab ("calendar"), `/calendar` still routes there (`Progress calendar`), Calendar left the menu and the phone tab bar (Tracker takes it). If Tracker were locked, Calendar keeps its own place (`calOwn` in App.tsx). Default Tracker tab is now Calendar.
- Round 3: Jobs/Resume/My Path/Calendar fallback headers get data-hue; Account settings cards get .ac-h icon tiles; data links hued; Jobs why-fits callout + colored rail stats; fixed square avatar ring and double divider above texts.
