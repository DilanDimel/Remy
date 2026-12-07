import express from 'express';
import type { Express } from 'express';
import fs from "node:fs";
import path from "node:path";

// Every page the app routes (client/src/App.tsx); anything else gets a 404 status.
export const PAGES = /^\/(|path|resume|opportunities|interview|community|calendar|progress|accounts|admin|signin|welcome|about|careers|policies|privacy|terms)\/?$/;

/** Vite's /assets files have a content hash in their name, so browsers can keep them a year; everything else
 * (index.html, icons, manifest) is re-checked each visit so a deploy shows up at once. */
export const cacheFor = (file: string) =>
  /[\\/]assets[\\/]/.test(file) ? "public, max-age=31536000, immutable" : "no-cache";

const FRESH = { etag: false, lastModified: false };

export function serveStatic(app: Express, distPath = path.resolve(__dirname, "public")) {
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  // express.static skips dot-folders, so /.well-known (security.txt) gets its own mount.
  app.use("/.well-known", express.static(path.resolve(distPath, ".well-known"), FRESH));
  // No Last-Modified or ETag: the build stamps every file 1980-01-01 and ETags come from size + date, so a browser
  // re-checking index.html after a deploy was told "not modified" and kept the old version until Ctrl+Shift+R (Dec 7).
  // Without them every visit gets the current page (4 KB); hashed /assets files are cached for a year anyway.
  app.use(express.static(distPath, { ...FRESH, setHeaders: (res, file) => res.setHeader("Cache-Control", cacheFor(file)) }));

  // The page is read once (a deploy is a new server) and sent with an ETag of its content, so a re-check after a deploy
  // gets the new page; sendFile's ETag came from the file's size and its 1980 build date and could stay "not modified".
  const index = fs.readFileSync(path.resolve(distPath, "index.html"));
  // Remy's own pages get the app; anything else is a real 404 (search engines and link checkers can tell),
  // still showing the app so a mistyped link lands somewhere useful. Missing files and API paths get a plain 404.
  app.use("/{*path}", (req, res) => {
    const where = req.originalUrl.split(/[?#]/)[0]; // req.path is relative to this mount, so always "/"
    res.setHeader("Cache-Control", "no-cache");
    if (PAGES.test(where)) return res.type("html").send(index);
    if (where.startsWith("/api/")) return res.status(404).json({ message: "Not found." });
    if (/\.[a-z0-9]{2,5}$/i.test(where)) return res.status(404).type("text/plain").send("Not found");
    res.status(404).type("html").send(index);
  });
}
