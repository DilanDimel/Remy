// A Map that drops its oldest entries once it holds too many or too many bytes. The server's per-student caches
// (workspaces in db.ts, openings in studentJobs.ts) used to cap only the count, and a few hundred multi-MB workspaces
// let the heap climb past DigitalOcean's 80% memory alert (Nov 28). Bytes are the JSON length of what's kept; parsed
// objects take several times that in memory (~5x for job postings), so a budget of B holds roughly 5B of heap.

export const jsonBytes = (v: unknown) => JSON.stringify(v)?.length ?? 0;

export class SizedCache<V> {
  private m = new Map<string, { v: V; bytes: number }>();
  bytes = 0;
  constructor(readonly maxEntries: number, readonly maxBytes: number) {}
  get size() { return this.m.size; }
  has(k: string) { return this.m.has(k); }
  get(k: string) { return this.m.get(k)?.v; }
  delete(k: string) {
    const e = this.m.get(k);
    if (e) { this.bytes -= e.bytes; this.m.delete(k); }
  }
  /** Newest last; anything bigger than the whole budget isn't kept (it's read again next time). */
  set(k: string, v: V, bytes = jsonBytes(v)) {
    this.delete(k);
    if (bytes > this.maxBytes) return;
    this.m.set(k, { v, bytes });
    this.bytes += bytes;
    while (this.m.size > this.maxEntries || this.bytes > this.maxBytes) this.delete(this.m.keys().next().value!);
  }
}
