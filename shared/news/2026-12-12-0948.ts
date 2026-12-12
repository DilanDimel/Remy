import type { NewsNote } from "../news";

export default {
  kind: "Improved",
  title: "Edit your profile in place, and crop your photo",
  body: "In Account → Profile, tap a line to change just that line, right where it is. A new photo now opens a crop box so you can drag and zoom before it saves. Setup reads more clearly too: one style of heading on every step, your goal shows up right away, skipped questions aren't counted as answered, and you can connect a meeting notes app from setup or Connected sources.",
  to: "/accounts?tab=profile",
} satisfies NewsNote;
