// /interview and /careers were served with a 404 status (Nov 23 PM review): every routed page must be in PAGES.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PAGES, cacheFor } from "./static";

test("static: every app page gets a 200, unknown paths don't", () => {
  for (const p of ["/", "/interview", "/careers", "/calendar/", "/accounts", "/about"]) assert.ok(PAGES.test(p), p);
  for (const p of ["/nope", "/interviews", "/api/x"]) assert.ok(!PAGES.test(p), p);
});

test("static: hashed /assets are cached for a year, pages are re-checked", () => {
  assert.match(cacheFor("/app/dist/public/assets/index-NmdM_nsx.js"), /immutable/);
  assert.match(cacheFor("C:\\app\\public\\assets\\x.css"), /immutable/);
  for (const f of ["/app/dist/public/index.html", "/app/dist/public/favicon.svg"]) assert.equal(cacheFor(f), "no-cache");
});

// Dec 7: school web filters rated remyai.org from its no-JavaScript HTML (13 words) and found no security contact.
test("static: filter crawlers get real text and a security.txt that hasn't expired", async () => {
  const fs = await import("node:fs");
  const html = fs.readFileSync("client/index.html", "utf8");
  const plain = (html.match(/<noscript>(<main[\s\S]*?)<\/noscript>/)?.[1] ?? "").replace(/<[^>]+>/g, " ");
  assert.ok(plain.split(/\s+/).filter(Boolean).length > 60, "noscript summary too short");
  assert.match(html, /<noscript><style>#splash\{display:none!important\}/, "loading screen must hide without JavaScript");
  const sec = fs.readFileSync("client/public/.well-known/security.txt", "utf8");
  assert.match(sec, /^Contact: mailto:/m);
  const expires = Date.parse(sec.match(/^Expires: (.+)$/m)?.[1] ?? "");
  assert.ok(expires > Date.now() + 30 * 864e5, "security.txt Expires is past or within 30 days: renew it");
});
