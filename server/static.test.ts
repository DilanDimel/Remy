// /interview and /careers were served with a 404 status (Nov 23 PM review): every routed page must be in PAGES.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PAGES, cacheFor, headFor, serveStatic } from "./static";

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

// Dec 7 SEO audit: robots.txt blocked /assets, so Google couldn't run the page; /about and /policies had the homepage's
// title and no canonical; www.remyai.org was indexed beside remyai.org.
test("static: search engines can draw public pages and each has its own head", async () => {
  const fs = await import("node:fs");
  const robots = fs.readFileSync("client/public/robots.txt", "utf8");
  for (const p of ["/assets/", "/about", "/policies", "/llms.txt", "/og.png"]) assert.match(robots, new RegExp(`^Allow: ${p.replace(/[.]/g, "\\.")}`, "m"), p);
  const html = fs.readFileSync("client/index.html", "utf8");
  assert.match(html, /<link rel="canonical" href="https:\/\/remyai\.org\/"\/>/);
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? "{}");
  assert.ok(ld["@graph"].some((n: { "@type": string }) => n["@type"] === "Organization"));
  const about = headFor(html, "/about/");
  assert.match(about, /<title>About Remy · RemyAI<\/title>/);
  assert.match(about, /<link rel="canonical" href="https:\/\/remyai\.org\/about"\/>/);
  assert.match(about, /og:url" content="https:\/\/remyai\.org\/about"/);
  assert.match(headFor(html, "/terms"), /canonical" href="https:\/\/remyai\.org\/policies"/);
  assert.equal(headFor(html, "/path"), html);
  for (const f of ["client/public/llms.txt", "client/index.html"]) assert.doesNotMatch(fs.readFileSync(f, "utf8").replace(/free during beta/gi, ""), /\bfree\b/i, f);
});

test("static: www page loads move to remyai.org, API calls don't", async () => {
  const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path");
  const express = (await import("express")).default;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "remy-www-"));
  fs.writeFileSync(path.join(dir, "index.html"), "<title>x</title>");
  const app = express();
  serveStatic(app, dir);
  const server = app.listen(0);
  const port = (server.address() as { port: number }).port;
  // fetch can't set Host, so ask with node:http.
  const http = await import("node:http");
  const ask = (method: string, p: string) => new Promise<{ status?: number; location?: string }>((ok, bad) =>
    http.request({ port, path: p, method, headers: { host: "www.remyai.org" } }, (r) => { r.resume(); ok({ status: r.statusCode, location: r.headers.location }); }).on("error", bad).end());
  try {
    assert.deepEqual(await ask("GET", "/about?x=1"), { status: 301, location: "https://remyai.org/about?x=1" });
    assert.equal((await ask("POST", "/api/x")).status, 404);
    const fav = await fetch(`http://127.0.0.1:${port}/favicon.ico`, { redirect: "manual" });
    assert.equal(fav.status, 301);
    assert.equal((await fetch(`http://127.0.0.1:${port}/about`)).status, 200);
  } finally { server.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});

// Dec 7: AI crawlers don't run JavaScript, so signed-out visitors get the public pages as HTML (script/prerender.ts);
// signed-in students keep the plain page, and the app swaps the copy out when it draws (lib/splash.ts).
test("static: signed-out visitors get the prerendered page, others the plain one", async () => {
  const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path");
  const express = (await import("express")).default;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "remy-pre-")), dir = path.join(root, "public");
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, "index.html"), '<title>x</title><link rel="canonical" href="https://remyai.org/"/><div id="root"></div>');
  fs.writeFileSync(path.join(root, "prerender.json"), JSON.stringify({ "/": "<h1>Find the jobs</h1>", "/policies": "<h1>Privacy</h1>" }));
  const app = express();
  serveStatic(app, dir, (req) => !/sid=/.test(req.headers.cookie || ""));
  const server = app.listen(0);
  const base = `http://127.0.0.1:${(server.address() as any).port}`;
  try {
    const home = await fetch(base + "/");
    assert.equal(home.headers.get("vary"), "Cookie");
    assert.match(await home.text(), /<div id="pre"><h1>Find the jobs<\/h1><\/div><div id="root">/);
    assert.match(await (await fetch(base + "/terms")).text(), /<div id="pre"><h1>Privacy<\/h1>/);
    assert.doesNotMatch(await (await fetch(base + "/", { headers: { cookie: "sid=1" } })).text(), /id="pre"/);
    assert.doesNotMatch(await (await fetch(base + "/resume")).text(), /id="pre"/);
  } finally { server.close(); }
});

// Dec 7: student guides (client/src/pages/Guides.tsx) are real pages with their own head, and say price only one way.
test("static: student guides are routed, titled and worded right", async () => {
  const fs = await import("node:fs");
  const GUIDE_PATHS = ["/guides/finance-internships-sophomores", "/guides/first-resume-no-experience"];
  for (const p of GUIDE_PATHS) {
    assert.ok(PAGES.test(p), p);
    assert.match(headFor('<title>x</title><link rel="canonical" href="https://remyai.org/"/>', p), new RegExp(`canonical" href="https://remyai.org${p}"`));
  }
  const src = fs.readFileSync("client/src/pages/Guides.tsx", "utf8");
  for (const p of GUIDE_PATHS) assert.ok(src.includes(`"${p}"`), `Guides.tsx is missing ${p}`);
  assert.doesNotMatch(src.replace(/free during beta/gi, ""), /\bfree\b/i);
  assert.ok(fs.readFileSync("client/public/sitemap.xml", "utf8").includes("/guides/first-resume-no-experience"));
});
