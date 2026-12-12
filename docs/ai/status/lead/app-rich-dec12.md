# App: rich pages port of web #877 (Dec 12)

Thread "Make Remy look right on every device and app". Read docs/ai/status/demetre.md first (native/ is Demetre's).

- Tracker is a tab in Calendar's old spot. The route stays `/calendar` (`app/(tabs)/calendar.tsx`, default `TrackerTab`), Calendar is its first tab, then Applications, Log (when `log` is open), Email updates, To-dos (Hours when `log` is closed). `?tab=` picks one. The old `app/tracker.tsx` sheet redirects there; `TrackerBody`, `EmailBody`, `HoursBody` and `Todos` are exported for it. You no longer lists Tracker.
- Home: the greeting band holds the date, three counts (dates this week, new openings, applications in play), What Remy knows / Today's brief (owners, by key), and a one-line "What did you do today?" bar (`LogCapture bar`). Coming up merges calendar items for 21 days with to-dos; Openings has the season line; ApplyNudge moved under them.
- `PageHead` takes `area` and draws a band tinted with the area hue and a solid icon tile (every tab passes one). Resume's hue is ruby, like the web.
- My Path: `PathRoadNative` (components/PathDates.tsx) sits in the path card: one stop per day in its kind's hue; the last stop opens the full date and program lists.
- LogNative: an unknown log kind shows as "other".
- Blush: the app's fox (scholarSvg.ts) never painted cheeks; `schCheek` was unused.
