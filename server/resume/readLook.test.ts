import { test } from "node:test";
import assert from "node:assert/strict";
import { applyOrder } from "./readLook";

test("Remy's look only reorders the file's own lines (Dec 6)", () => {
  const lines = ["Jordan Lee", "EDUCATION\tTexas Christian University", "Intern, Acme\tMay 2024 - Aug 2024", "Built a model", "SKILLS", "Excel"];
  // a sidebar read after the main column, a margin heading split from its content
  assert.deepEqual(applyOrder(lines, [1, "2:1", "2:2", 3, 4, 5, 6]), ["Jordan Lee", "EDUCATION", "Texas Christian University", "Intern, Acme\tMay 2024 - Aug 2024", "Built a model", "SKILLS", "Excel"]);
  assert.deepEqual(applyOrder(lines, [1, 5, 6, 2, 3, 4]), ["Jordan Lee", "SKILLS", "Excel", "EDUCATION\tTexas Christian University", "Intern, Acme\tMay 2024 - Aug 2024", "Built a model"]);
  // a job never loses its own date: the split is ignored and the line kept whole where it first appears
  assert.deepEqual(applyOrder(lines, [1, 2, "3:1", 4, "3:2", 5, 6]), null); // same as the file's order, so nothing changes
  assert.deepEqual(applyOrder(lines, [1, 5, 6, 2, "3:2", 4, "3:1"]), ["Jordan Lee", "SKILLS", "Excel", "EDUCATION\tTexas Christian University", "Intern, Acme\tMay 2024 - Aug 2024", "Built a model"]);
  // a two-row margin heading joins back into one heading; a label inside Skills stays on its line
  const nu = ["Pat Doe", "RELEVANT\tAlumni Office, Evanston, IL", "EXPERIENCE\tClerical Aide, Oct. 2021 - Present", "Filed records", "SKILLS\tComputer\tExcel"];
  assert.deepEqual(applyOrder(nu, [1, "2:1", "2:2", "3:1", "3:2", 4, "5:1", "5:2", "5:3"]), ["Pat Doe", "RELEVANT EXPERIENCE", "Alumni Office, Evanston, IL", "Clerical Aide, Oct. 2021 - Present", "Filed records", "SKILLS", "Computer\tExcel"]);
  assert.equal(applyOrder(["a", "b", "c", "d", "e", "f", "g", "Computer\tExcel"], [1, 2, 3, 4, 5, 6, 7, "8:1", "8:2"]), null);
  // anything that would drop, repeat or invent a line is refused
  assert.equal(applyOrder(lines, [1, 2, 3, 4, 5]), null);
  assert.equal(applyOrder(lines, [1, 1, 2, 3, 4, 5, 6]), null);
  assert.equal(applyOrder(lines, [1, 2, 3, 4, 5, 6, 7]), null);
  assert.equal(applyOrder(lines, [1, "2:1", 3, 4, 5, 6]), null); // half a split line
  assert.equal(applyOrder(lines, ["Excel", 1]), null);
  assert.equal(applyOrder(lines, []), null);
});
