Smooth clicks (Dec 10, Dilan: clicking through "feels like a slide deck"). For everyone, both views, website only (no native/ change).
- `lib/motion.ts`: startMotion now runs for students too (was owners only); new `glide()` eases in (opacity + 6px rise, 220 ms, small stagger; lite = fade only 120 ms; still = off) any element a click/Enter/Space adds in the next 700 ms, and fades words that change in place. Skips elements with their own CSS animation and anything under `[data-no-glide]`.
- `lib/router.ts` go(): full tier + View Transitions support = old screen fades out over the new (`html.route-vt`, index.css Motion block; normal blend + old on top, since the default plus-lighter washed both out). Lite/still switch at once.
- index.css Motion block: press scale on buttons/tabs/seg/nav, colour easing on small controls, `.modal` rise, phone sheets slide up, `details[open]` fade.
- App.tsx: idle prefetch of the lazy pages (Calendar, Accounts, Progress, Interview, Community), not on Data saver.
Recordings: /mnt/project-files/smooth-clicks-dec10/.
