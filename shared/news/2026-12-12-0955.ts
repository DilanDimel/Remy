import type { NewsNote } from "../news";

export default {
  kind: "Fixed",
  title: "Sign-in codes still arrive after a spam click",
  body: "If you once marked a Remy email as spam, our mail service would refuse your address for good, so sign-in codes stopped arriving. Now Remy notices, sends your codes another way, and stops its automatic emails to you, as you asked. Match emails also wait a day when another Remy email just went out, so you never get a pile at once.",
} satisfies NewsNote;
