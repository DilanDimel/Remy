import type { NewsNote } from "../news";

export default {
  kind: "New",
  title: "Your dates on My Path",
  body: "My Path now lists what to do by when, for your field and year: have your resume ready before your field's internships open, apply in the first weeks, the usual last call, each summer and full-time hiring before graduation. Add any of them to your calendar in one tap.",
  owners: true,
  to: "/path",
} satisfies NewsNote;
