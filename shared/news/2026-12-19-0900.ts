import type { NewsNote } from "../news";

export default {
  kind: "New",
  owners: true,
  title: "Try the new layout on Home, Jobs and Community",
  body: "A switch at the top of Home, Jobs and Community flips each page between today's layout and the proposed one. Jobs shows one row per opening with one main button, Home gets a Your path column, and the Community links say what they do. Your choice stays on your device.",
} satisfies NewsNote;
