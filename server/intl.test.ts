import { test } from "node:test";
import assert from "node:assert/strict";
import { orgKey, sponsorHistory } from "./intl/sponsors";
import { INTL_GUIDE, intlPlan, needsVisaHelp } from "@shared/intl";
import { AUTH_OPTS } from "@shared/workAuth";

test("employer names match the DOL list the way postings write them", () => {
  for (const [posting, want] of [["Google", /google/i], ["JPMorgan Chase & Co.", /jpmorgan/i], ["Walmart", /wal-?mart/i], ["Amazon", /amazon/i], ["Mayo Clinic", /mayo/i], ["Microsoft Corporation", /microsoft/i], ["Tesla", /tesla/i], ["The University of Texas at Arlington", /arlington/i]] as const)
    assert.match(sponsorHistory(posting)?.name || "none", want, posting);
  assert.equal(sponsorHistory("Joe's Pizza Kitchen"), null);
  assert.equal(sponsorHistory(""), null);
  assert.equal(sponsorHistory("Inc."), null);
  assert.equal(orgKey("JPMorgan Chase & Co."), "jpmorgan chase");
  const g = sponsorHistory("Google")!;
  assert.ok(g.filings > 1000 && g.lastYear >= 2025 && g.firstYear >= 2010);
});

test("only F-1 students get visa help", () => {
  assert.deepEqual(AUTH_OPTS.map(needsVisaHelp), [false, false, true, true, false]);
  for (const a of [AUTH_OPTS[0], AUTH_OPTS[1], AUTH_OPTS[4], ""]) assert.deepEqual(intlPlan({ workAuth: a, year: 2, now: new Date(2026, 11, 11) }), []);
});

test("visa dates: CPT each summer after the first year, then OPT and H-1B", () => {
  const now = new Date(2026, 11, 11);
  const first = intlPlan({ workAuth: "Will need visa sponsorship", year: 1, graduation: "May 2030", now });
  assert.match(first.find((i) => i.id === "intl:cpt:2027")!.title, /Ask your DSO/);
  assert.match(first.find((i) => i.id === "intl:cpt:2028")!.title, /Get CPT approved/);
  assert.equal(first.find((i) => i.id === "intl:opt")?.by, "2030-02-15");
  const opt = intlPlan({ workAuth: "F-1 / OPT now", year: 4, graduation: "May 2027", now });
  assert.ok(!opt.some((i) => i.id.startsWith("intl:cpt")));
  assert.deepEqual(opt.map((i) => i.id).sort(), ["intl:h1b", "intl:opt"]);
  assert.ok([...first, ...opt].every((i) => /DSO/.test(i.why) && i.source));
  assert.ok(INTL_GUIDE.every((g) => g.source.startsWith("https://")));
  assert.match(INTL_GUIDE.find((g) => g.id === "question")!.body, /Answer Yes/);
});
