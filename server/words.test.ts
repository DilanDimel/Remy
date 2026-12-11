// Word families (shared/words.ts), Nov 20: each word's family is remembered so scoring 150+ openings against a long
// resume doesn't freeze the server; words that are also names on every JS object ("constructor") used to crash it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { family, families, shortJob } from "@shared/words";

test("words: 'constructor', 'toString' and friends are plain words, not a crash", () => {
  const f = families("Constructor of homes; toString valueOf hasOwnProperty __proto__");
  assert.ok(f.has("constructor") && f.has("tostr") && f.has("valueof"));
});

test("words: a remembered answer is the same as the first one", () => {
  for (const w of ["Manager", "management", "analyzed", "accounting", "planned", "studies", "led", "x".repeat(60)]) {
    const first = family(w);
    assert.equal(family(w), first, w);
  }
  assert.equal(family("Manager"), "manag");
  assert.equal(family("accounting"), "accountancy");
});

test("words: My Path's short job names fit a map label and keep the job's noun", () => {
  const cases: [string, string][] = [
    ["Financial and investment analysts", "Financial analysts"], ["Accountants and auditors", "Accountants"],
    ["Educational, guidance, and career counselors and advisors", "Career counselors"],
    ["Substance abuse, behavioral disorder, and mental health counselors", "Mental health counselors"],
    ["Licensed practical and licensed vocational nurses", "Licensed practical nurses"], ["Computer occupations, all other", "Other computer jobs"],
    ["Sales and marketing managers", "Sales managers"], ["Physicians and surgeons", "Physicians"], ["Registered nurses", "Registered nurses"],
  ];
  for (const [t, want] of cases) assert.equal(shortJob(t), want, t);
});
