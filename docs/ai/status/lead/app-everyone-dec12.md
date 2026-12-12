App side of "Where are you right now?" (Dec 12 proposal, key `everyone`, owners first), devices/app thread. Web side was #862.
- `native/src/components/setup/Goal.tsx`: `WhereNow` when `everyone` is open (six cards, two-/four-year chips, `KINDS_OF_WORK` chips saved on tap, degree-first switch → `profile.degreeFirst`); each tap saves on top of the last tap's profile (a ref), so fast taps don't save over each other. Otherwise the old goal screen.
- Setup Preferences: kinds-of-work options and no major needed for `NO_DEGREE_PATHS`; Review skips the degree check for them.
- Jobs tab: "No degree needed" / "Degree required" chip (`shared/degree.ts`), no-degree jobs first when `degreeFirst` is "yes".
- For students too (fixes): `ProfileFields` names `graduated`/`some-college` via `ALL_PATHS`; My Path and the Path tab use `planYear()` (no more "First-year" for someone not in school), with their path as the label, "Right now" instead of "This semester", and no "upperclassman" lines after college. Dated plan says "N coming up" instead of "until graduation" (web DatedPlan too).
Shots: /mnt/project-files/devices-dec12/app-everyone/.
