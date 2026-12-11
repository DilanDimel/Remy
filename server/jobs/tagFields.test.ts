import test from "node:test";
import assert from "node:assert/strict";
import type { Job, Workspace } from "@shared/types";
import { coverage, fieldsOf } from "./coverage";
import { fieldMatch } from "./fit";
import type { Raw } from "./sources";
import { ANY_GENERAL, classifyPrompt, classifyReply, tagUntagged, type Classify } from "./tagFields";

const raw = (title: string, text = ""): Raw => ({ title, location: "Austin, TX", url: `https://x.test/${encodeURIComponent(title)}`, text });
// Titles from every corner of the catalog: ones the word rules place, and odd ones they can't.
const TITLES = [
  "Software Engineer Intern", "Nursing Extern", "Part-Time Cashier", "Summer Intern 2027", "Economist (Recent Graduate)",
  "Yard Hand", "Zamboni Operator", "Bat Kid (Seasonal)", "Sommelier Trainee", "Ambassador Cohort 2027", "Fellow, Class of 2027",
  "Ranch Hand - Summer", "Deckhand Trainee", "Senior Director, Global Strategy", "Mascot Performer", "Gaffer Apprentice", "Crossing Guard", "Bingo Caller",
];
const answers: Record<string, string[] | "any" | "drop"> = { "Bat Kid (Seasonal)": ["sports"], "Mascot Performer": ["entertainment", "sports"], "Bingo Caller": "drop" };
const stub: Classify = async (o) => o.map((x) => answers[x.title] ?? "any");

test("tagFields: every opening leaves tagged, the AI only sees what the rules miss, non-student jobs are dropped", async () => {
  const seen: string[] = [];
  const out = await tagUntagged(TITLES.map((t) => raw(t)), async (o) => { seen.push(...o.map((x) => x.title)); return stub(o); });
  assert.ok(!seen.includes("Software Engineer Intern") && !seen.includes("Part-Time Cashier") && !seen.includes("Economist (Recent Graduate)"));
  assert.deepEqual(seen.sort(), ["Bat Kid (Seasonal)", "Bingo Caller", "Crossing Guard", "Mascot Performer", "Yard Hand"]);
  assert.ok(!out.some((r) => r.title === "Bingo Caller"));
  for (const r of out) assert.notEqual(fieldsOf(r)[0], "Other", r.title);
  assert.equal(coverage(out).byField.Other, undefined);
  assert.deepEqual(fieldsOf(out.find((r) => r.title === "Mascot Performer")!), ["entertainment", "sports"]);
  assert.deepEqual(fieldsOf(out.find((r) => r.title === "Yard Hand")!), [ANY_GENERAL]);
});

test("tagFields: when the AI fails, nothing is left untagged (shown to every major)", async () => {
  const out = await tagUntagged(TITLES.map((t) => raw(t)), async () => { throw new Error("AI down"); });
  assert.equal(out.length, TITLES.length);
  for (const r of out) assert.notEqual(fieldsOf(r)[0], "Other", r.title);
});

test("tagFields: made-up fields, missing rows and junk replies become 'any', never untagged", () => {
  assert.deepEqual(classifyReply({ tags: [{ i: 0, fields: ["finance", "astrology"] }, { i: 1, fields: ["astrology"] }, { i: 9, fields: "drop" }, { i: 2, fields: "drop" }] }, 4), [["finance"], "any", "drop", "any"]);
  assert.deepEqual(classifyReply("nonsense", 2), ["any", "any"]);
  assert.match(classifyPrompt([{ title: "Yard Hand", duties: "" }]).system, /finance/);
});

test("tagFields: a tag set at ingest decides who sees the opening", () => {
  const student = (major: string) => ({ profile: { major, classYear: "", graduation: "", regions: "", opportunityTypes: "" }, resume: undefined } as unknown as Workspace);
  const job = (title: string, fields?: string[]) => ({ kind: "internship", title, location: "Austin, TX", format: "", eligibility: [], requirements: [], label: "Live", fields } as unknown as Job);
  assert.equal(fieldMatch(student("Sport Management"), job("Bat Kid", ["sports"])), true);
  assert.equal(fieldMatch(student("Accounting"), job("Bat Kid", ["sports"])), false);
  assert.equal(fieldMatch(student("Accounting"), job("Yard Hand", [ANY_GENERAL])), null);
  assert.equal(fieldMatch(student("Accounting"), job("Yard Hand")), false);
});
