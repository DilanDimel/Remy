# Dual-screen phones opened flat (Dec 12, thread "Make Remy look right on every device and app")

Website only (`native/` untouched). On `(horizontal-viewport-segments: 2)` (Surface Duo; Chrome's Viewport Segments API):
- Left screen = the phone layout: every CSS phone query with `max-width` >= 540 also lists `(horizontal-viewport-segments: 2)`, and so does `PHONE_QUERY`. Desktop-only `min-width` rules are scoped with `:where(html:not(.spanned))` (zero specificity; `main.tsx` sets `html.spanned`), because the two screens' total width (1,114) would otherwise match them.
- Right screen: Remy's panel (App.tsx opens it there), the opening you tapped on Jobs (the MID split's pane, fixed to the right screen), and every pop-up or sheet (`.modal-back` starts at the right screen).
- Block "Dual-screen phones" in `index.css` places it all from `env(viewport-segment-*)`. Hinge check: 5-9 readable or tappable things on the hinge per page before, 0 on all 18 page views after (owner + student, 9 pages).
- Adding a new desktop-only `@media (min-width: …)` block? Prefix its selectors with `:where(html:not(.spanned))`. A new phone query (`max-width` >= 540)? Add `, (horizontal-viewport-segments: 2)`.
