// Adds one version to the site-history branch checkout (see script/site-shots.mjs and .github/workflows/site-history.yml).
// Usage: node script/site-history-add.mjs <branch dir> <shots dir> <sha> <ISO date> [label]
// index.json is newest first: [{ id, date, sha, pr, label, pages: { home: { desk, phone }, ... } }]. Paths are relative to
// the branch root. The first run also copies the hand-made versions in script/site-history-seed (Oct 18 to Dec 8).
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const [dir, shots, sha, date, label = ""] = process.argv.slice(2);
if (!dir || !shots || !sha || !date) throw new Error("usage: site-history-add.mjs <branch dir> <shots dir> <sha> <date> [label]");
const indexPath = join(dir, "index.json");
const index = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, "utf8")) : [];

/** Copies every <page>-<desk|phone>.jpg in `from` into v/<id>/ and returns the pages map. */
function addPictures(id, from) {
  mkdirSync(join(dir, "v", id), { recursive: true });
  const pages = {};
  for (const f of readdirSync(from).filter((f) => /^[a-z]+-(desk|phone)\.jpg$/.test(f)).sort()) {
    const [page, size] = f.replace(".jpg", "").split("-");
    copyFileSync(join(from, f), join(dir, "v", id, f));
    (pages[page] ||= {})[size] = `v/${id}/${f}`;
  }
  return pages;
}

const seedDir = join(dirname(fileURLToPath(import.meta.url)), "site-history-seed");
if (existsSync(join(seedDir, "seed.json"))) {
  for (const s of JSON.parse(readFileSync(join(seedDir, "seed.json"), "utf8"))) {
    if (index.some((v) => v.id === s.id)) continue;
    index.push({ id: s.id, date: s.date, sha: "", pr: s.pr, label: s.label, pages: addPictures(s.id, join(seedDir, s.id)) });
  }
}

// One version per run; the workflow waits 15 minutes after a merge so a burst of merges makes one version.
const id = `${date.slice(0, 10)}-${date.slice(11, 13)}${date.slice(14, 16)}-${sha.slice(0, 7)}`;
if (!index.some((v) => v.id === id)) index.push({ id, date, sha, pr: Number(label.match(/\(#(\d+)\)\s*$/)?.[1]) || null, label: label.replace(/\s*\(#\d+\)\s*$/, ""), pages: addPictures(id, shots) });
index.sort((a, b) => (a.date < b.date ? 1 : -1));
writeFileSync(indexPath, JSON.stringify(index, null, 1) + "\n");
console.log("site-history: %d versions", index.length);
