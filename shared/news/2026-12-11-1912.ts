import type { NewsNote } from "../news";

export default {
  kind: "Fixed",
  title: "Fewer false alarms on cover letters",
  body: "Remy's honesty check no longer flags your school when a sentence goes on with \"and I'd\", the company's short name or initials (\"the DSO\", \"Stephens'\"), or sentences that describe the company itself (\"Deloitte is a Big 4 firm\"). Anything you claim about yourself is still checked against your resume.",
  to: "/resume",
} satisfies NewsNote;
