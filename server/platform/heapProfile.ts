// Where the server's memory is going (owners only, Admin API): V8's sampling heap profiler runs from startup and
// samples about one allocation per MB, keeping only samples whose objects are still alive. So the report names the
// code that allocated what the heap holds now, which is what finds a slow leak (Nov 29: heap 501 MB at 4 hours,
// 1,227 MB at 17 hours, while the caches in memoryLine stayed at 30 MB). Overhead is a few percent at most.
import { Session } from "node:inspector/promises";

type Node = { callFrame: { functionName: string; url: string; lineNumber: number; columnNumber: number }; selfSize: number; children: Node[] };
let session: Session | null = null;

export async function startHeapSampling() {
  if (session) return;
  const s = new Session();
  s.connect();
  await s.post("HeapProfiler.enable");
  await s.post("HeapProfiler.startSampling", { samplingInterval: 1 << 20 });
  session = s;
}

const frame = (n: Node) => {
  const url = n.callFrame.url.replace(/^.*\/(node_modules\/[^/]+|dist|server)\//, "$1/");
  // The build is minified: the column (mapped with a source map of the same commit) says which function this is.
  return `${n.callFrame.functionName || "(anonymous)"} ${url}:${n.callFrame.lineNumber + 1}:${n.callFrame.columnNumber + 1}`;
};

/** The live sampled heap by allocating stack (innermost 6 frames), biggest first, in MB. */
export function summarize(root: Node, top = 40) {
  const byStack = new Map<string, number>();
  const walk = (n: Node, path: string[]) => {
    const here = n.callFrame.functionName === "(root)" ? path : [...path, frame(n)];
    if (n.selfSize) { const k = here.slice(-6).reverse().join(" < "); byStack.set(k, (byStack.get(k) || 0) + n.selfSize); }
    for (const c of n.children) walk(c, here);
  };
  walk(root, []);
  const total = [...byStack.values()].reduce((a, b) => a + b, 0);
  return {
    sampledMb: Math.round(total / 1048576),
    stacks: [...byStack].sort((a, b) => b[1] - a[1]).slice(0, top).map(([stack, bytes]) => ({ mb: Math.round(bytes / 104857.6) / 10, stack })),
  };
}

export async function heapReport() {
  if (!session) return { running: false as const };
  const { profile } = (await session.post("HeapProfiler.getSamplingProfile")) as { profile: { head: Node } };
  return { running: true as const, ...summarize(profile.head) };
}
