// /interview and /careers were served with a 404 status (Nov 23 PM review): every routed page must be in PAGES.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PAGES, cacheFor, serveStatic } from "./static";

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

// Dec 7 (Dilan: new changes only showed after Ctrl+Shift+R): the build stamps files 1980-01-01, so a browser re-checking
// index.html with If-Modified-Since was told 304 and kept the old version. Pages must come back whole every time.
test("static: pages are never answered 'not modified', so a deploy shows on a normal reload", async () => {
  const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path");
  const express = (await import("express")).default;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "remy-static-"));
  fs.mkdirSync(path.join(dir, "assets"));
  fs.writeFileSync(path.join(dir, "index.html"), "<p>new</p>");
  fs.writeFileSync(path.join(dir, "assets", "a-1.js"), "1");
  const old = new Date("1980-01-01T00:00:01Z");
  fs.utimesSync(path.join(dir, "index.html"), old, old);
  const app = express();
  serveStatic(app, dir);
  const server = app.listen(0);
  const port = (server.address() as { port: number }).port;
  try {
    for (const p of ["/", "/path", "/index.html"]) {
      const r = await fetch(`http://127.0.0.1:${port}${p}`, { headers: { "If-Modified-Since": new Date().toUTCString(), "If-None-Match": 'W/"a-49773873e8"' } });
      assert.equal(r.status, 200, p);
      assert.equal(r.headers.get("last-modified"), null, p);
      assert.equal(r.headers.get("cache-control"), "no-cache", p);
      assert.equal(await r.text(), "<p>new</p>", p);
    }
    const a = await fetch(`http://127.0.0.1:${port}/assets/a-1.js`);
    assert.match(a.headers.get("cache-control") || "", /immutable/);
  } finally { server.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});
