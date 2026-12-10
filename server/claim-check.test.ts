import { test } from "node:test";
import assert from "node:assert/strict";
import { isRequestNotAnswer, newClaimWords } from "../shared/words";

test("a request typed during Remy's questions is not an answer", () => {
  assert.ok(isRequestNotAnswer("Add a bullet that I analyzed interest rate swaps in Power BI at my work study job"));
  assert.ok(isRequestNotAnswer("can you make my summary shorter"));
  assert.ok(isRequestNotAnswer("put Tableau on my resume"));
  assert.ok(!isRequestNotAnswer("Hands-on financial modeling and data analysis"));
  assert.ok(!isRequestNotAnswer("I met their recruiter at the TCU career fair"));
  assert.ok(isRequestNotAnswer("oh also put that I speak Mandarin"));
  assert.ok(isRequestNotAnswer("agrega que tengo licencia de enfermería"));
  assert.ok(!isRequestNotAnswer("Put together the weekly schedule for 14 aides"));
});

test("new claim words: only what the student hasn't shown", () => {
  const resume = "Work Study Student, TCU College of Education. Filed records and answered phones. Skills: Excel, Alteryx";
  assert.deepEqual(newClaimWords("Analyzed interest rate swaps in Power BI", resume), ["interest", "rate", "swaps", "Power", "Power BI", "BI"]);
  // other fields: a nursing resume can't gain a cert or a figure it never showed
  const rn = "Student Nurse, Baylor Scott & White. Took vitals for 12 patients per shift. BLS certified.";
  assert.ok(newClaimWords("Took vitals for 12 patients per shift as a Charge Nurse, ACLS certified", rn).includes("ACLS"));
  assert.ok(newClaimWords("Took vitals for 30 patients per shift", rn).includes("30"));
  assert.deepEqual(newClaimWords("Took vitals for 12 patients per shift, BLS certified", rn), []);
  assert.deepEqual(newClaimWords("Filed student records in Excel", resume), []);
  // said earlier in the chat: no longer new
  assert.deepEqual(newClaimWords("Analyzed interest rate swaps in Power BI", resume + " I built Power BI dashboards on interest rate swaps"), []);
});

test("LinkedIn copy text keeps only the resume's words", async () => {
  const { resumeSide } = await import("../shared/remyAsks");
  assert.equal(resumeSide("your resume says: UNO Club – TCU; your LinkedIn profile calls it TCU UNO League"), "UNO Club – TCU");
  assert.equal(resumeSide("your resume says: NABA, TCU chapter"), "NABA, TCU chapter");
});
