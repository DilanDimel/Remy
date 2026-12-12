import { test } from "node:test";
import assert from "node:assert/strict";
import { readIndex, siteHistory, clearHistoryCache } from "./siteHistory";

test("history index: keeps well-formed versions newest first, drops bad paths", () => {
  const v = readIndex([
    { id: "old", date: "2026-10-18T18:00:00Z", pr: 1, label: "First", pages: { home: { desk: "v/old/home-desk.jpg" } } },
    { id: "new", date: "2026-12-12T17:00:00Z", sha: "abc", pr: null, label: "Now", pages: { home: { desk: "v/new/home-desk.jpg", phone: "../../etc/passwd" }, "Bad Key": { desk: "v/new/x-desk.jpg" } } },
    { id: "nodate", date: "soon", pages: {} },
    "junk",
  ]);
  assert.deepEqual(v.map((x) => x.id), ["new", "old"]);
  assert.deepEqual(v[0].pages, { home: { desk: "v/new/home-desk.jpg", phone: undefined } });
  assert.equal(readIndex({ not: "a list" }).length, 0);
});

test("history: versions from the branch and merged PRs only, cached", async () => {
  clearHistoryCache();
  let calls = 0;
  const get = (async (url: string) => {
    calls++;
    if (url.endsWith("index.json")) return new Response(JSON.stringify([{ id: "a", date: "2026-12-12T17:00:00Z", pages: { home: { desk: "v/a/home-desk.jpg" } } }]));
    return new Response(JSON.stringify([{ number: 9, title: "Fix", merged_at: "2026-12-12T16:00:00Z", html_url: "https://github.com/x/9", user: { login: "d" } }, { number: 8, title: "Closed", merged_at: null }]));
  }) as typeof fetch;
  const h = await siteHistory(get, 1000);
  assert.equal(h.versions.length, 1);
  assert.deepEqual(h.changes.map((c) => c.pr), [9]);
  await siteHistory(get, 2000);
  assert.equal(calls, 2, "second call within 10 minutes is cached");
});
