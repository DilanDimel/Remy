import express from 'express';
import type { Express, Request } from 'express';
import fs from "node:fs";
import path from "node:path";

// Every page the app routes (client/src/App.tsx); anything else gets a 404 status.
export const PAGES = /^\/(|path|resume|opportunities|interview|community|calendar|progress|accounts|admin|signin|welcome|about|careers|policies|privacy|terms|guides\/(finance-internships-sophomores|first-resume-no-experience))\/?$/;

/** Vite's /assets files have a content hash in their name, so browsers can keep them a year; everything else
 * (index.html, icons, manifest) is re-checked each visit so a deploy shows up at once. */
export const cacheFor = (file: string) =>
  /[\\/]assets[\\/]/.test(file) ? "public, max-age=31536000, immutable" : "no-cache";

const FRESH = { etag: false, lastModified: false };

// Search engines and AI crawlers read <head> without running the app, so every public page needs its own title,
// description and canonical link; otherwise /about and /policies look like copies of the homepage (Dec 7 SEO audit).
const SITE = "https://remyai.org";
const POLICIES = { path: "/policies", title: "Privacy and terms · Remy", description: "How Remy, the AI career coach for college students from RemyAI LLC, handles your data, and the terms for using it during beta." };
export const HEADS: Record<string, { path: string; title: string; description: string }> = {
  "/about": { path: "/about", title: "About Remy · RemyAI", description: "Remy is an AI career coach for college students, made by RemyAI LLC: what Remy does, how it keeps your resume honest, and who builds it. Free during beta." },
  "/policies": POLICIES, "/privacy": POLICIES, "/terms": POLICIES,
  // Student guides (client/src/pages/Guides.tsx).
  "/guides/finance-internships-sophomores": { path: "/guides/finance-internships-sophomores", title: "Finance internships for sophomores: what opens when · Remy", description: "Sophomore finance programs, insight days and summer 2028 analyst deadlines still ahead this winter, and what banks screen for. Sourced and dated." },
  "/guides/first-resume-no-experience": { path: "/guides/first-resume-no-experience", title: "Your first college resume with no work experience · Remy", description: "What university career centers tell first- and second-year students to put on a one-page resume before their first job or internship." },
};

/** The homepage's index.html with this page's title, description, og tags and canonical link swapped in. */
export function headFor(html: string, where: string) {
  const h = HEADS[where.replace(/(.)\/$/, "$1")];
  if (!h) return html;
  const set = (re: RegExp, v: string) => (html = html.replace(re, (_m, a: string) => a + v));
  set(/(<title>)[^<]*/, h.title);
  set(/(<meta name="description" content=")[^"]*/, h.description);
  set(/(<meta property="og:title" content=")[^"]*/, h.title);
  set(/(<meta property="og:url" content=")[^"]*/, SITE + h.path);
  set(/(<link rel="canonical" href=")[^"]*/, SITE + h.path);
  return html;
}

/** The page with the prerendered public page (script/prerender.ts) placed before the app's empty #root, where
 * crawlers that don't run JavaScript can read it; lib/splash.ts removes it once the app has drawn the same page. */
export const withPrerender = (html: string, body?: string) =>
  body ? html.replace('<div id="root">', `<div id="pre">${body}</div><div id="root">`) : html;

/** Which prerendered page a path shows (/privacy and /terms are the policies page). */
const preKey = (where: string) => (/^\/(privacy|terms)$/.test(where) ? "/policies" : where);

/** prerender: whether this request gets the prerendered page (signed out, and the mode it was rendered for). */
export function serveStatic(app: Express, distPath = path.resolve(__dirname, "public"), prerender: (req: Request) => boolean | Promise<boolean> = () => false) {
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  // www.remyai.org served the same site, so Google indexed both hosts and split the ranking (Search Console, Dec 7).
  // Page loads move to the one address; API calls are left alone so a POST is never turned into a GET.
  app.use((req, res, next) => {
    if (/^www\./i.test(req.headers.host || "") && (req.method === "GET" || req.method === "HEAD") && !req.path.startsWith("/api/"))
      return res.redirect(301, SITE + req.originalUrl);
    next();
  });
  // Browsers, Bing and feed readers still ask for /favicon.ico; the PNG is the same icon.
  app.get("/favicon.ico", (_req, res) => res.redirect(301, "/favicon.png?v=head"));
  // express.static skips dot-folders, so /.well-known (security.txt) gets its own mount.
  app.use("/.well-known", express.static(path.resolve(distPath, ".well-known"), FRESH));
  // No Last-Modified or ETag: the build stamps every file 1980-01-01 and ETags come from size + date, so a browser
  // re-checking index.html after a deploy was told "not modified" and kept the old version until Ctrl+Shift+R (Dec 7).
  // Without them every visit gets the current page (4 KB); hashed /assets files are cached for a year anyway.
  // index: false so "/" reaches the page handler below and can get its prerendered homepage.
  app.use(express.static(distPath, { ...FRESH, index: false, setHeaders: (res, file) => res.setHeader("Cache-Control", cacheFor(file)) }));

  // The page is read once (a deploy is a new server) and sent with an ETag of its content, so a re-check after a deploy
  // gets the new page; sendFile's ETag came from the file's size and its 1980 build date and could stay "not modified".
  const index = fs.readFileSync(path.resolve(distPath, "index.html"), "utf8");
  const pages = new Map(Object.keys(HEADS).map((p) => [p, headFor(index, p)]));
  const preFile = path.resolve(distPath, "..", "prerender.json");
  const pre: Record<string, string> = fs.existsSync(preFile) ? JSON.parse(fs.readFileSync(preFile, "utf8")) : {};
  // Remy's own pages get the app; anything else is a real 404 (search engines and link checkers can tell),
  // still showing the app so a mistyped link lands somewhere useful. Missing files and API paths get a plain 404.
  app.use("/{*path}", async (req, res) => {
    const where = req.originalUrl.split(/[?#]/)[0]; // req.path is relative to this mount, so always "/"
    res.setHeader("Cache-Control", "no-cache");
    if (PAGES.test(where)) {
      const page = where.replace(/(.)\/$/, "$1"), html = pages.get(page) ?? index, body = pre[preKey(page)];
      res.setHeader("Vary", "Cookie"); // signed in and signed out get different pages
      const show = body ? await Promise.resolve().then(() => prerender(req)).catch(() => false) : false; // a DB hiccup must not break the page
      return res.type("html").send(show ? withPrerender(html, body) : html);
    }
    if (where.startsWith("/api/")) return res.status(404).json({ message: "Not found." });
    if (/\.[a-z0-9]{2,5}$/i.test(where)) return res.status(404).type("text/plain").send("Not found");
    res.status(404).type("html").send(index);
  });
}
