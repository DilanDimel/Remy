// Hours and AI cost from PR descriptions, and matching a person to a teammate. Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { prNumbers, memberFor, ghJson } from "./contrib";

test("reads Hours and AI cost from a PR description; placeholders are 0", () => {
  assert.deepEqual(prNumbers("## Who\n- Hours: 2.5\n- AI cost: $0.80"), { hours: 2.5, cost: 0.8 });
  assert.deepEqual(prNumbers("- Hours: <your own hands-on time>\n- AI cost: <optional>"), { hours: 0, cost: 0 });
  assert.equal(prNumbers("Hours: 40").hours, 16);
  assert.deepEqual(prNumbers(""), { hours: 0, cost: 0 });
});

test("matches a person to exactly one teammate by first name", () => {
  const members = [{ email: "j@x.org", name: "Julio Renovato" }, { email: "d@x.org", name: "Dilan" }, { email: "a@x.org", name: "Ashton W" }, { email: "a2@x.org", name: "Ashton K" }];
  assert.equal(memberFor("Julio", members)?.email, "j@x.org");
  assert.equal(memberFor("dilan", members)?.email, "d@x.org");
  assert.equal(memberFor("Ashton", members), undefined); // two Ashtons: don't guess
  assert.equal(memberFor("Demetre", members), undefined);
});

test("a GitHub rate limit is named RateLimit (retried quietly); other refusals are not", async () => {
  const real = globalThis.fetch;
  const reply = (status: number, h: Record<string, string>) => { globalThis.fetch = (async () => new Response("{}", { status, headers: h })) as any; };
  try {
    reply(403, { "x-ratelimit-remaining": "0" });
    await assert.rejects(ghJson("https://api.github.com/x"), { name: "RateLimit", message: "GitHub 403" });
    reply(403, { "retry-after": "60" });
    await assert.rejects(ghJson("https://api.github.com/x"), { name: "RateLimit" });
    reply(403, { "x-ratelimit-remaining": "40" });
    await assert.rejects(ghJson("https://api.github.com/x"), { name: "Error", message: "GitHub 403" });
    reply(200, {});
    assert.deepEqual(await ghJson("https://api.github.com/x"), {});
  } finally { globalThis.fetch = real; }
});
