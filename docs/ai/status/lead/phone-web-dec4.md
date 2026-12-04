# Phone website made for a phone (Dec 4, 2026)

Dilan (overnight, Dec 4): research how phone browser sites should be built, then redesign Remy's phone website. Website only; `native/` untouched (Demetre's).

Research: /mnt/project-files/phone-web-dec4/research/ (YouTube transcripts + M3, Apple HIG, NN/g, Hoober, WCAG 2.5.5, web.dev).

What changed (bug fixes and improvements, straight to students and owners):
- `client/index.html` viewport adds `viewport-fit=cover`; topbar, tab bar, chat panel and signed-out pages pad by `env(safe-area-inset-*)`.
- `client/src/index.css` "Phone website, made for a phone" block at the end:
  - at 690 px and below, the window scrolls instead of `.main`, so the browser bar collapses and pull-to-refresh works. The router already handles both.
  - the tab bar uses equal columns, 54 px items and an M3-style pill behind the active icon.
  - 44 px tap targets.
  - touch devices get a press scale, with tap highlight and long-press callout off.
  - scrolling tab rows fade at the edge and snap.
  - Resume tabs split into equal halves.
  - My Path "When?" row and the Account nudge and photo fixed.
  - the phone hero is tighter (20/18 padding).
  - sheets (More, job) get a grab handle and `overscroll-behavior: contain`.
  - body scroll locks while the chat is open.

Follow-up (Dilan, Dec 4 11:13 AM CT: "I dont like how remy is top and not smiling and why is ask remy on the side when the button is already there... if I scroll down, doesnt it come down with me?"): at ≤690px the topbar `.remy-dock` is fixed bottom right above the tab bar (56px face, no "Ask Remy" pill), and the dock face uses mood="happy" everywhere.
