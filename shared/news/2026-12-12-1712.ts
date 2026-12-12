import type { NewsNote } from "../news";

export default {
  kind: "New",
  owners: true,
  title: "Go back in the site's history",
  body: "Admin has a History tab, like a document's version history. Pick any saved version, back to the first \"Offer Ready\" site on Oct 18, to see each main page as a student saw it on a computer or a phone, compare it side by side with the version before, and read what changed in between. A new version is saved after merges to main.",
} satisfies NewsNote;
