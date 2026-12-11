import type { NewsNote } from "../news";

export default {
  kind: "New",
  title: "Help after you get an offer",
  body: "Mark an application Offer in Tracker and Remy walks you through what comes next: your deadline and how to ask for more time, relocation and housing (with a message to copy), rental scams to avoid, your first-day paperwork, how to turn the internship into a return offer, and taxes. Tick each step as you go.",
  owners: true,
  to: "/progress?tab=tracker",
} satisfies NewsNote;
