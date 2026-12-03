// Run with `npm test`. Owner-view job details text (Dec 3): links, real eligibility rules, merged quotes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { eligibilityRules, postingField, postingUrl, quotesBySentence } from "@shared/postingText";

test("a Learn more URL is a link, not a fact row", () => {
  const f = postingField("Learn more: www.opensesame.com/about")!;
  assert.equal(postingUrl(f[1]), "https://www.opensesame.com/about");
  assert.equal(postingUrl("https://x.com/a."), "https://x.com/a");
  assert.equal(postingUrl("2026-11-24"), null);
  assert.equal(postingUrl("Remote, United States"), null);
});

test("eligibility keeps real rules and drops marketing", () => {
  const kept = eligibilityRules([
    "Learn more: www.opensesame.com/about Internship Overview OpenSesame seeks passionate, driven students and new graduates who already use AI to build and solve problems to join our paid summer internship program.",
    "Candidates must be graduating between December 2027 and June 2028.",
    "Currently enrolled in a bachelor&#39;s degree program in Finance or Accounting.",
    "Must be authorized to work in the United States without sponsorship.",
    "Minimum 3.0 GPA.",
    "We love working with recent graduates and career changers.",
  ]);
  assert.deepEqual(kept.length, 4);
  assert.ok(!kept.some((k) => /OpenSesame seeks|career changers/.test(k)));
  assert.ok(kept.some((k) => k.includes("bachelor's")));
});

test("the same sentence quoted for two skills shows once", () => {
  const s = "In this immersive program, you'll join the Accounting and Finance team.";
  const g = quotesBySentence([{ keyword: "accounting", quote: s }, { keyword: "leadership", quote: "Lead a project." }, { keyword: "finance", quote: s }]);
  assert.equal(g.length, 2);
  assert.deepEqual(g[0].keywords, ["accounting", "finance"]);
});
