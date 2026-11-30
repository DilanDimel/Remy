// Node's fetch keeps one connection pool per origin in its global dispatcher and never drops an idle one. The
// employer catalog reads tens of thousands of different hosts a day, so pools piled up at about 22 KB each: 310 MB
// alive in the live heap profile (Nov 30) and a climb to DigitalOcean's 80% memory alert within a day of each deploy.
// Swapping in a fresh dispatcher and closing the old one frees them all (1,500 hosts: 34 MB → 0.3 MB). close() is
// graceful: requests already running on the old one finish first. Uses Node's own Agent class, so no extra package.
const KEY = Symbol.for("undici.globalDispatcher.1");

export function recycleFetchPools(): boolean {
  const old = (globalThis as any)[KEY];
  if (!old?.close || typeof old.constructor !== "function") return false; // no fetch made yet
  (globalThis as any)[KEY] = new old.constructor();
  old.close().catch(() => {});
  return true;
}
