import type { NewsNote } from "../news";

export default {
  kind: "New",
  owners: true,
  title: "Ask Remy if it still fits on one page",
  body: "Ask Remy in chat \"will two more bullets fit?\" or \"does anything look off?\" and he answers from what he measured on your own PDF: how full the page is, how many lines still fit, and which lines don't match the rest.",
} satisfies NewsNote;
