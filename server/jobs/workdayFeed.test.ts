import test from "node:test";
import assert from "node:assert/strict";
import { boardKey, pick, readWorkdayFile, refreshWorkday, toRaw, type Light } from "./workdayFeed";
import { catalogTick, orCatalogCopy, partOf, PARTS, resetCatalog, type CatalogBoard } from "./catalog";
import type { Raw } from "./sources";

const url = (tenant: string, site: string, job = "Intern_R1") => `https://${tenant}.wd5.myworkdayjobs.com/${site}/job/Dallas-TX/${job}`;
const row = (o: Partial<Light>): Light => ({ url: url("acme", "Careers"), title: "Finance Intern", location: "Dallas, TX", country_iso: "US", is_stale: false, posted_at: "2026-12-01T00:00:00+00:00", ...o });

test("boardKey: the catalog's tenant|wdN|site, lowercased; locale paths and other links", () => {
  assert.equal(boardKey("https://WSU.wd5.myworkdayjobs.com/WSU_Jobs/job/Pullman-WA/Student-Assistant_R1"), "wsu|wd5|wsu_jobs");
  assert.equal(boardKey("https://rtx.wd5.myworkdayjobs.com/en-US/RTX/job/Tucson/Intern_01"), "rtx|wd5|rtx");
  assert.equal(boardKey("https://boards.greenhouse.io/acme/jobs/1"), null);
  assert.equal(boardKey(""), null);
});

test("pick: open US student-level postings only; every board is noted, even with nothing for students", () => {
  const boards: Record<string, Raw[]> = {};
  const rows = [
    row({}),
    row({ title: "Senior Director, Finance" }),
    row({ title: "Accounting Intern", is_stale: true }),
    row({ title: "Engineering Intern", country_iso: "DE", location: "Munich" }),
    row({ title: "Data Co-op", country_iso: null, location: "Austin, TX" }),
    row({ url: url("other", "Jobs"), title: "Plant Manager" }),
    row({ title: "URGENT HIRING intern work from home" }),
  ];
  assert.deepEqual(pick(rows, boards).map((h) => h.i), [0, 4]);
  assert.deepEqual(Object.keys(boards).sort(), ["acme|wd5|careers", "other|wd5|jobs"]);
});

test("pick: at most 60 per board, counting what earlier groups kept", () => {
  const boards: Record<string, Raw[]> = { "acme|wd5|careers": Array.from({ length: 55 }, () => toRaw(row({}), "")) };
  assert.equal(pick(Array.from({ length: 20 }, () => row({})), boards).length, 5);
});

test("toRaw: plain text kept, HTML read as text, trimmed; dates as days", () => {
  const r = toRaw(row({ application_deadline: "2027-01-15T00:00:00Z" }), "<p>Join our <b>finance</b> team.</p>" + "x".repeat(5000));
  assert.match(r.text, /^Join our finance team\./);
  assert.ok(r.text.length <= 2500);
  assert.equal(r.posted, "2026-12-01");
  assert.equal(r.deadline, "2027-01-15");
});

test("readWorkdayFile: descriptions are read only for groups with a posting to keep", async () => {
  const groups = [[row({}), row({ title: "VP Sales" })], [row({ url: url("b", "Jobs"), title: "Director" })], [row({ url: url("c", "Jobs"), title: "Summer Analyst Intern" })]];
  const reads: string[] = [];
  const starts = [0, 2, 3];
  const read = async (columns: string[], start: number) => {
    const g = starts.findIndex((x, k) => start >= x && (k === starts.length - 1 || start < starts[k + 1]));
    reads.push(`${columns[0]}@${g}`);
    return columns[0] === "description" ? groups[g].map((_, i) => ({ description: `Posting ${g}.${i}` })) : (groups[g] as Record<string, unknown>[]);
  };
  const boards = await readWorkdayFile(read, [2, 1, 1]);
  assert.deepEqual(reads, ["url@0", "description@0", "url@1", "url@2", "description@2"]);
  assert.deepEqual(boards["acme|wd5|careers"].map((r) => r.text), ["Posting 0.0"]);
  assert.deepEqual(boards["b|wd5|jobs"], []);
  assert.equal(boards["c|wd5|jobs"][0].title, "Summer Analyst Intern");
});

const memory = () => {
  const files = new Map<string, unknown>();
  return { files, store: { put: async (k: string, v: unknown) => { files.set(k, structuredClone(v)); }, get: async (k: string) => structuredClone(files.get(k) ?? null), del: async () => {} } };
};

test("refreshWorkday: one file per part, skipped while fresh, a short file keeps the old copy", async () => {
  const { files, store } = memory();
  const two = async () => ({ "a|wd1|x": [toRaw(row({}), "t")], "b|wd1|y": [] });
  const m = await refreshWorkday(store, (k) => (k.startsWith("a") ? 0 : 1), 3, two);
  assert.deepEqual([m?.boards, m?.kept], [2, 1]);
  assert.deepEqual(Object.keys(files.get("catalog/workday-0") as object), ["a|wd1|x"]);
  assert.deepEqual(files.get("catalog/workday-2"), {});
  assert.equal(await refreshWorkday(store, () => 0, 3, two), null); // fresh
  files.set("catalog/workday-meta", { at: "2020-01-01T00:00:00Z", boards: 10, kept: 5 });
  assert.equal(await refreshWorkday(store, () => 0, 3, async () => ({ "a|wd1|x": [] })), null); // 1 of 10 boards: an outage
  assert.deepEqual(Object.keys(files.get("catalog/workday-0") as object), ["a|wd1|x"]);
});

test("catalogTick: a Workday board in the feed is read from it, never from its site; others still read live", async () => {
  resetCatalog();
  const { files, store } = memory();
  const wd: CatalogBoard = { ats: "workday", slug: "RTX|wd5|RTX", company: "RTX" };
  const p = partOf(wd);
  const gh: CatalogBoard = { ats: "greenhouse", slug: Array.from({ length: 500 }, (_, i) => `gh${i}`).find((s) => partOf({ ats: "greenhouse", slug: s, company: "" }) === p)!, company: "Greenhouse Co" };
  // Every other part was read just now, so this tick reads part p.
  const now = new Date().toISOString();
  files.set("catalog/meta", { parts: Object.fromEntries(Array.from({ length: PARTS }, (_, k) => [k, { at: k === p ? "" : now, boards: 0, reached: 0, postings: 0, kept: 0 }])) });
  files.set("catalog/boards", { at: now, boards: [wd, gh] });
  const live: string[] = [];
  const read = async (b: CatalogBoard): Promise<Raw[]> => { live.push(b.slug); return [{ title: "Software Engineering Intern", location: "Austin, TX", url: `https://x/${b.slug}`, text: "Build things." }]; };
  const feed = async () => ({ "rtx|wd5|rtx": [{ title: "Finance Intern", location: "Arlington, VA", url: "https://rtx.wd5.myworkdayjobs.com/RTX/job/1", text: "Budgets." }] });
  const stats = await catalogTick(store, read, async () => {}, async () => [wd, gh], async () => feed());
  assert.ok(stats);
  assert.ok(!live.includes(wd.slug), "the blocked site is not read");
  assert.ok(live.includes(gh.slug));
  const part = files.get(`catalog/part-${p}`) as Raw[];
  const rtx = part.find((r) => r.company === "RTX");
  assert.equal(rtx?.title, "Finance Intern");
  assert.equal(rtx?.board, "rtx|wd5|rtx");
  assert.ok(part.some((r) => r.company === "Greenhouse Co"));
  resetCatalog();
});

test("orCatalogCopy: a Workday site that turns Remy away falls back to the catalog's copy of that board", async () => {
  const copy: Raw[] = [{ title: "Finance Intern", location: "Dallas, TX", url: "u", text: "t", ats: "workday", board: "rtx|wd5|rtx" }, { title: "Other", location: "", url: "v", text: "", ats: "workday", board: "boeing|wd1|ext" }];
  const blocked = async (): Promise<Raw[]> => { throw new Error("HTTP 429 (Cloudflare bot check)"); };
  const read = orCatalogCopy(blocked, async () => copy);
  assert.deepEqual((await read({ ats: "workday", slug: "RTX|wd5|RTX" })).map((r) => r.title), ["Finance Intern"]);
  await assert.rejects(read({ ats: "workday", slug: "nobody|wd1|x" }), /bot check/);
  await assert.rejects(read({ ats: "greenhouse", slug: "rtx" }), /bot check/);
  assert.deepEqual(await orCatalogCopy(async () => [copy[1]], async () => copy)({ ats: "workday", slug: "RTX|wd5|RTX" }), [copy[1]]);
});
