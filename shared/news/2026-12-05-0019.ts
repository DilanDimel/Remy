import type { NewsNote } from "../news";

export default {
  kind: "New",
  owners: true,
  title: "Remy checks your page",
  body: "On Resume, Remy measures your own PDF: how full the page is, how many more lines fit before it spills onto page 2, and lines that don't match the rest (another font, a bigger size, an odd indent, dates written two ways), numbered on the page. Remy also looks at the page once per saved version and adds what a recruiter would notice by eye.",
} satisfies NewsNote;
