import type { NewsNote } from "../news";

export default {
  kind: "Fixed",
  title: "The Alumni view is a preview now",
  body: "Switching to the Alumni view no longer asks you to sign up as an alum. It shows an alum's page with sample data, so you can try every button. Nothing is saved.",
  owners: true,
  to: "/alumni?as=owner",
} satisfies NewsNote;
