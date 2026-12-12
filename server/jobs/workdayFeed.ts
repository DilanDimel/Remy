// Workday postings from Stapply's free daily dataset (CC0 1.0: storage.stapply.ai, terms at stapply.ai/terms; see
// server/data/SOURCES.md). Dec 12, 2026: most Workday career sites now answer a server with a Cloudflare bot check
// (HTTP 429 with cf-mitigated: challenge), so about 190 of the ~225 Workday boards in each catalog part failed, and the 42
// Workday employers added Dec 11 had no openings. Remy doesn't get around that check. It reads the same public postings
// from Stapply's daily file instead: ~1.09M Workday jobs from ~5,200 boards in one ~670 MB Parquet file, read a row group
// at a time (light columns first, descriptions only for the groups with a student-level US posting).
import { asyncBufferFromUrl, parquetMetadataAsync, parquetReadObjects } from "hyparquet";
import { compressors } from "hyparquet-compressors";
import { htmlToText } from "../resume/parse";
import { inUS } from "./fit";
import { junkTitle, studentTitle, type Raw } from "./sources";

const FILE = "https://storage.stapply.ai/jobs/v1/workday/jobs.parquet";
/** Per board, a few more than the catalog keeps (catalog.ts PER_BOARD 50), since keep() checks them again. */
const PER_BOARD = 60;
const TEXT_MAX = 2500; // the catalog's own limit per posting
const WINDOW = 2000; // rows of descriptions read at once
/** Read again when the copy is older than this (Stapply refreshes the file once a day). */
const EVERY = 20 * 60 * 60_000;

/** A posting's board in the catalog's form, lowercased: https://wsu.wd5.myworkdayjobs.com/WSU_Jobs/job/... → "wsu|wd5|wsu_jobs". */
export function boardKey(url: string): string | null {
  const m = /^https:\/\/([^./]+)\.(wd\d+)\.myworkdayjobs\.com\/(?:[a-z]{2}-[A-Z]{2}\/)?([^/?#]+)\/job\//.exec(url || "");
  return m ? `${m[1]}|${m[2]}|${m[3]}`.toLowerCase() : null;
}

export type Light = { url?: string | null; title?: string | null; location?: string | null; country_iso?: string | null; is_stale?: boolean | null; posted_at?: string | null; application_deadline?: string | null };
/** The rows of one group worth keeping: open, in the US, a student-level title. Every board seen is noted in `boards`,
 *  so the catalog knows Stapply has it even when it has nothing for students. */
export function pick(rows: Light[], boards: Record<string, Raw[]>): { i: number; key: string }[] {
  const out: { i: number; key: string }[] = [];
  const taken = new Map<string, number>();
  rows.forEach((r, i) => {
    const key = boardKey(r.url || "");
    if (!key) return;
    const list = (boards[key] ||= []);
    const title = String(r.title || ""), location = String(r.location || "");
    if (r.is_stale || list.length + (taken.get(key) || 0) >= PER_BOARD) return;
    if (!(r.country_iso === "US" || (!r.country_iso && inUS(location)))) return;
    if (junkTitle(title) || !studentTitle(title)) return;
    out.push({ i, key });
    taken.set(key, (taken.get(key) || 0) + 1);
  });
  return out;
}

const own = (s: string) => Buffer.from(s, "utf8").toString("utf8");
const day = (s?: string | null) => (s ? String(s).slice(0, 10) : undefined);
export const toRaw = (r: Light, description: unknown): Raw => {
  const d = String(description || "");
  return {
    title: String(r.title || ""), location: String(r.location || ""), url: String(r.url || ""),
    // A copy, not a slice: a slice keeps the whole description (often 10,000+ characters) alive behind it.
    text: own((/<[a-z][^>]*>|&#?\w+;/i.test(d) ? htmlToText(d) : d).slice(0, TEXT_MAX)), posted: day(r.posted_at), deadline: day(r.application_deadline),
  };
};

type Read = (columns: string[], rowStart: number, rowEnd: number) => Promise<Record<string, unknown>[]>;
/** Every Workday board in the file, with its student-level US postings (most boards have none). */
export async function readWorkdayFile(read?: Read, groups?: number[]): Promise<Record<string, Raw[]>> {
  if (!read || !groups) {
    const file = await asyncBufferFromUrl({ url: FILE });
    const metadata = await parquetMetadataAsync(file);
    groups = metadata.row_groups.map((g) => Number(g.num_rows));
    // A group's descriptions (~10 MB packed, ~160 MB as text) are fetched once and read a window of rows at a time,
    // so the server never holds a whole group's text: a whole-group read needed ~350 MB of heap (Dec 12 test).
    let held: { from: number; to: number; bytes: ArrayBuffer } | null = null;
    const local = { byteLength: file.byteLength, slice: (s: number, e?: number) => (held && s >= held.from && (e ?? s) <= held.to ? held.bytes.slice(s - held.from, (e ?? s) - held.from) : file.slice(s, e)) };
    const starts = metadata.row_groups.reduce<number[]>((a, g) => [...a, a[a.length - 1] + Number(g.num_rows)], [0]);
    read = async (columns, rowStart, rowEnd) => {
      if (columns[0] === "description") {
        const g = starts.findIndex((x, k) => rowStart >= x && rowStart < starts[k + 1]);
        const c = metadata.row_groups[g]?.columns.find((x) => x.meta_data?.path_in_schema[0] === "description")?.meta_data;
        const from = c ? Number(c.dictionary_page_offset ?? c.data_page_offset) : -1;
        if (c && held?.from !== from) { held = null; const to = from + Number(c.total_compressed_size); held = { from, to, bytes: await file.slice(from, to) }; }
      }
      return parquetReadObjects({ file: columns[0] === "description" ? local : file, metadata, compressors, columns, rowStart, rowEnd }) as Promise<Record<string, unknown>[]>;
    };
  }
  const boards: Record<string, Raw[]> = {};
  let start = 0;
  for (const n of groups) {
    const end = start + n;
    const rows = (await read(["url", "title", "location", "country_iso", "is_stale", "posted_at", "application_deadline"], start, end)) as Light[];
    const hits = pick(rows, boards);
    // Descriptions are most of the file: only the windows of rows holding a posting to keep are read.
    for (let w = 0; w < hits.length;) {
      const from = hits[w].i - (hits[w].i % WINDOW), to = Math.min(n, from + WINDOW);
      const text = await read(["description"], start + from, start + to);
      for (; w < hits.length && hits[w].i < to; w++) boards[hits[w].key].push(toRaw(rows[hits[w].i], text[hits[w].i - from]?.description));
    }
    start = end;
  }
  return boards;
}

type Store = { get: (k: string) => Promise<any>; put: (k: string, v: unknown) => Promise<unknown> };
export type WorkdayMeta = { at: string; boards: number; kept: number };
/** Refreshes the copy kept in R2, one file per catalog part, when it's a day old. Returns the new meta, or null when
 *  the copy was fresh. A file that comes back short (an outage) keeps the old copy. */
export async function refreshWorkday(store: Store, partOfKey: (key: string) => number, parts: number, read = readWorkdayFile): Promise<WorkdayMeta | null> {
  const meta = (await store.get("catalog/workday-meta").catch(() => null)) as WorkdayMeta | null;
  if (meta && Date.now() - Date.parse(meta.at) < EVERY) return null;
  const boards = await read();
  const n = Object.keys(boards).length;
  if (!n || (meta && n < meta.boards / 2)) { console.warn(`workday feed: only ${n} boards, kept the old copy`); return null; }
  const byPart: Record<string, Raw[]>[] = Array.from({ length: parts }, () => ({}));
  for (const [k, v] of Object.entries(boards)) byPart[partOfKey(k)][k] = v;
  for (let p = 0; p < parts; p++) await store.put(`catalog/workday-${p}`, byPart[p]);
  const next = { at: new Date().toISOString(), boards: n, kept: Object.values(boards).reduce((s, v) => s + v.length, 0) };
  await store.put("catalog/workday-meta", next);
  return next;
}
