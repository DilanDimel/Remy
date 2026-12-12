// Site history (Dec 12, Dilan: "a way to go back in history like doc, to see how it looked like and what changed").
// Takes one picture of each main page, as a sample student sees it, on a computer and a phone, from a server already
// running at BASE. .github/workflows/site-history.yml runs it on main and keeps the pictures on the site-history branch.
// Usage: BASE=http://127.0.0.1:5077 OUT=/tmp/shots node script/site-shots.mjs   (needs `playwright` installed)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"); // require, so NODE_PATH finds a global install too

const BASE = process.env.BASE || "http://127.0.0.1:5077";
const OUT = process.env.OUT || "/tmp/site-shots";
export const PAGES = [
  ["landing", "Homepage", "/"], ["home", "Home", "/"], ["path", "My Path", "/path"], ["resume", "Resume", "/resume"],
  ["jobs", "Opportunities", "/opportunities"], ["tracker", "Tracker", "/progress"], ["community", "Community", "/community"],
  ["calendar", "Calendar", "/calendar"],
];
const SIZES = [["desk", { width: 1440, height: 900 }, false], ["phone", { width: 390, height: 844 }, true]];

async function student() {
  const r = await fetch(BASE + "/api/auth/guest", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  const sid = (r.headers.get("set-cookie") || "").match(/__Host-or_sid=([^;]+)/)?.[1];
  if (!sid) throw new Error("no session from /api/auth/guest: " + r.status);
  const h = { Cookie: "__Host-or_sid=" + sid, "Content-Type": "application/json" };
  const put = (section, value) => fetch(BASE + "/api/ws/" + section, { method: "PUT", headers: h, body: JSON.stringify({ value }) });
  for (const version of ["2026-12-04", "2026-12-04-open"]) await fetch(BASE + "/api/beta/agree", { method: "POST", headers: h, body: JSON.stringify({ version }) });
  const ws = (await (await fetch(BASE + "/api/me", { headers: h })).json()).workspace || {};
  // A made-up biology student (never a real person): the same sample every day, so pictures compare.
  await put("profile", { ...(ws.profile || {}), name: "Maya Patel", preferredName: "Maya", school: "Texas Christian University", major: "Biology", classYear: "Sophomore", location: "Fort Worth, TX" });
  await put("settings", { ...(ws.settings || {}), beta2Seen: true, tour: "done", ownerView: false });
  await put("onboarding", { ...(ws.onboarding || {}), done: true });
  return sid;
}

const sid = await student();
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch();
for (const [size, viewport, mobile] of SIZES) {
  for (const [key, , path] of PAGES) {
    const c = await b.newContext({ viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, reducedMotion: "reduce" });
    if (key !== "landing") await c.addCookies([{ name: "__Host-or_sid", value: sid, domain: new URL(BASE).hostname, path: "/", secure: true, httpOnly: true, sameSite: "Lax" }]);
    const p = await c.newPage();
    await p.goto(BASE + path, { waitUntil: "load" }).catch(() => {});
    await p.waitForTimeout(4000);
    await p.screenshot({ path: `${OUT}/${key}-${size}.jpg`, type: "jpeg", quality: 60 });
    await c.close();
  }
}
await b.close();
console.log("site-shots: %d pictures in %s", PAGES.length * SIZES.length, OUT);
