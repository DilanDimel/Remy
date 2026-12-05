import type { NewsNote } from "../news";

export default {
  kind: "Fixed",
  title: "Clean format catches pasted-in lines",
  body: "The format check on Resume no longer passes a page with a block in another font or size, a bullet indented differently, or dates written more than one way. It names the lines so you can make them match.",
} satisfies NewsNote;
