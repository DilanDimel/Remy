import type { NewsNote } from "../news";

export default {
  kind: "New",
  title: "Help for international students",
  body: "If you told Remy you're on F-1 or will need visa sponsorship, each job now shows whether the employer has filed for H-1B visas before, and Jobs has a \"Sponsored visas before\" filter. My Path adds your CPT, OPT and H-1B dates and a short guide, including how to answer \"Will you need sponsorship?\" honestly.",
  owners: true,
  to: "/path",
} satisfies NewsNote;
