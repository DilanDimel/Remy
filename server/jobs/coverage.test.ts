import test from "node:test";
import assert from "node:assert/strict";
import { coverage, fieldsOf, regionOf, stateOf } from "./coverage";
import { studentTitle } from "./sources";

test("coverage: state and region from any US location", () => {
  assert.equal(stateOf("Columbus, OH"), "OH");
  assert.equal(stateOf("Austin, Texas, United States"), "TX");
  assert.equal(stateOf("Washington, DC"), "DC");
  assert.equal(stateOf("Washington, District of Columbia"), "DC");
  assert.equal(stateOf("Seattle, WA 98101"), "WA");
  assert.equal(stateOf("Remote - US"), "Remote");
  assert.equal(stateOf("London, United Kingdom"), "");
  assert.equal(regionOf("Des Moines, IA"), "Midwest");
  assert.equal(regionOf("Toronto, ON"), "Unknown or outside US");
});

test("coverage: field x region counts, every field", () => {
  const c = coverage([
    { title: "Nursing Student Extern", location: "Omaha, NE" },
    { title: "Software Engineering Intern", location: "San Jose, CA" },
    { title: "Yard Hand", location: "Boston, MA" },
  ]);
  assert.equal(c.postings, 3);
  assert.equal(c.byRegion.Midwest, 1);
  assert.equal(c.byField.Other.Northeast, 1);
  assert.deepEqual(c.untagged.titles, ["Yard Hand"]);
  assert.ok(c.untagged.words.some(([w]) => w === "yard"));
  assert.equal(c.byField.nursing.Midwest, 1);
  assert.equal(c.byField.software.West, 1);
});

test("fieldsOf: title, then duties, then every major's part-time list, else Other", () => {
  assert.deepEqual(fieldsOf({ title: "Ramp Agent (Part-Time)", text: "" }), ["aviation"]);
  assert.deepEqual(fieldsOf({ title: "Child Welfare Internship", text: "" }), ["social work"]);
  assert.ok(fieldsOf({ title: "Summer Intern 2027", text: "You will teach in our classroom." }).includes("education"));
  assert.deepEqual(fieldsOf({ title: "Part-Time Cashier", text: "" }), ["any major (part-time)"]);
  assert.deepEqual(fieldsOf({ title: "Intern", text: "" }), ["any major (general)"]);
  assert.deepEqual(fieldsOf({ title: "Yard Hand", text: "" }), ["Other"]);
  const c = coverage([{ title: "Intern", location: "Austin, TX", text: "Teach in our classroom." }, { title: "Teaching Intern", location: "Austin, TX" }]);
  assert.equal(c.viaDuties, 1);
});

test("studentTitle: licensed doctors, faculty and office heads aren't student roles, even part-time", () => {
  for (const t of ["Part-Time Dentist", "Physician   Part Time Or Prn", "Part-Time Lecturer - Management", "Post Doctoral Fellow", "Director of Student Affairs", "Part-Time Florence Chiropractor"]) assert.equal(studentTitle(t), false, t);
  for (const t of ["Physician Assistant Student Intern", "Student Lead - Rec Center", "Assistant Superintendent (New Grad 2027)", "Part-Time Cashier"]) assert.equal(studentTitle(t), true, t);
});

test("coverage: test postings aren't counted, and each source is", () => {
  const c = coverage([{ title: "[TEST] Launch Test Job", location: "Austin, TX" }, { title: "Test Job for Discovery", location: "Austin, TX" }, { title: "Summer Work Crew", location: "Austin, TX", ats: "usajobs" }]);
  assert.equal(c.postings, 1);
  assert.deepEqual(c.bySource, { usajobs: 1 });
  assert.deepEqual(Object.keys(c.byField), ["any major (part-time)"]);
});

test("coverage: the last untagged titles find their field (Dec 11)", () => {
  const f = (title: string) => fieldsOf({ title, text: "" } as any);
  assert.ok(f("Campus Minister - Tempe").includes("humanities"));
  assert.ok(f("UNIVERSITY RELATIONS SPECIALIST").includes("human resources"));
  assert.ok(f("eCommerce Lister - Campus").includes("marketing"));
  assert.ok(f("E-Discovery Administrator").includes("legal"));
  assert.ok(f("Summer Intervention Specialist").includes("education"));
  assert.deepEqual(f("Temp Summer Worker - Buildings and Grounds $10"), ["any major (part-time)"]);
});

test("coverage: school staff reinstatement postings aren't jobs", async () => {
  const { junkTitle } = await import("./sources");
  assert.equal(junkTitle("Merrill Middle Reinstatements - Summer"), true);
});
