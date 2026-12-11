import type { NewsNote } from "../news";

export default {
  kind: "New",
  title: "Ask one question, Remy finds who should answer it",
  body: "In Community, write one question about recruiting, a job or your classes. Remy helps you sharpen it as you type, then sends it to the 3 alumni who fit it best. If nobody answers in 3 days, it goes to the next person. Older students in your field can answer too, and you can turn that on for yourself. Answers come back right here. Only your first name, year and major go with it.",
  owners: true,
  to: "/community",
} satisfies NewsNote;
