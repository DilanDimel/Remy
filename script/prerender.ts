// Renders the public pages to HTML after the client build (client/src/prerender.tsx) and saves them to
// dist/prerender.json, which server/static.ts sends to signed-out visitors and crawlers. The pages touch browser
// globals while loading, so a bare-minimum window stands in for one.
import { build } from "vite";
import { writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

export async function prerender() {
  const out = path.resolve("dist/prerender-build");
  await build({ logLevel: "warn", build: { ssr: "src/prerender.tsx", outDir: out, emptyOutDir: true, rollupOptions: { output: { entryFileNames: "prerender.mjs" } } } });
  const noop = () => {};
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k), clear: () => m.clear(), key: () => null, length: 0 }; };
  const el = (): any => ({ style: {}, dataset: {}, classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, setAttribute: noop, getAttribute: () => null, appendChild: noop, addEventListener: noop, removeEventListener: noop });
  const g = globalThis as any;
  Object.assign(g, {
    window: g, location: new URL("https://remyai.org/"), addEventListener: noop, removeEventListener: noop,
    localStorage: mem(), sessionStorage: mem(), requestAnimationFrame: noop, history: { pushState: noop, replaceState: noop, state: null },
    matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop, addListener: noop, removeListener: noop }),
    document: { documentElement: el(), body: el(), head: el(), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: el, addEventListener: noop, removeEventListener: noop, cookie: "", visibilityState: "visible" },
  });
  const m = await import(pathToFileURL(path.join(out, "prerender.mjs")).href);
  const pages: Record<string, string> = {};
  const warn = console.error; console.error = () => {}; // React's "useLayoutEffect does nothing on the server": expected
  try {
    for (const p of Object.keys(m.PRERENDERED)) { g.location = new URL("https://remyai.org" + p); pages[p] = m.render(p); }
  } finally { console.error = warn; }
  await writeFile("dist/prerender.json", JSON.stringify(pages));
  await rm(out, { recursive: true, force: true });
  console.log("prerendered", Object.entries(pages).map(([p, h]) => `${p} ${h.length}b`).join(", "));
}
