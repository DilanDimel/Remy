import type { NewsNote } from "../news";

export default {
  kind: "New",
  title: "A follow-up date on every application",
  body: "Tracker now gives each application you sent a follow-up date: about a week after applying, a thank-you the day after an interview, and a check-in after that. Remy drafts the note for the person you know there, and it opens in your own mail app. After two notes with no answer, Remy suggests closing it out. Due follow-ups also show on Home and in your weekly email.",
  owners: true,
  to: "/progress?tab=tracker",
} satisfies NewsNote;
