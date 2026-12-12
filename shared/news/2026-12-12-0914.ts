import type { NewsNote } from "../news";

export default {
  kind: "Fixed",
  title: "One account per email, and a fuller data download",
  body: "If you signed up with an emailed code and later tapped Continue with Google, Remy could open a new, empty account. Now Google opens the account you already have. Download my data also now includes your alumni questions and answers and which notes apps you connected.",
  to: "/accounts?tab=data",
} satisfies NewsNote;
