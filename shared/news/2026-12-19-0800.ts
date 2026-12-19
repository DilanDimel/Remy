import type { NewsNote } from "../news";

export default {
  kind: "New",
  owners: true,
  title: "Three new looks for My Path to try",
  body: "The version switch on My Path has three more: Itinerary (from you to the job, then Now, Next and Later), Trail (one rising line with every date as a stop) and Board (one column per term). Each fits one screen on a laptop and has its own phone layout.",
} satisfies NewsNote;
