// My Path as a tree (Dec 10, Julio's user-testing idea: "a tree that has branches on how you can improve your path";
// Dilan: "like Yggdrasil"). Drawn as a real tree, not a diagram (Dilan, Dec 10: "does not look like a tree"): a tapered
// bark trunk, limbs into a leafy crown, roots in the soil. Roots = what you know (skills, certificates), trunk = this
// semester's steps, limbs = the jobs your major leads to. Tapping any part opens it beside the tree (computers) or under
// it (phones) with the same actions the old rows had. Layout only: PathPlan builds the nodes and their panels.
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { PHONE_QUERY, useMedia } from "../hooks/use-mobile";

export type TreeState = "done" | "next" | "open" | "liked" | "pruned" | "locked";
export type TreeNode = { id: string; label: string; short?: string; sub?: string; state: TreeState; panel: ReactNode };

type Pt = [number, number];
// Two drawings, each at true size: a phone gets its own tree, not the desktop one shrunk to unreadable labels.
const G = {
  desk: { w: 760, h: 660, x: 380, ground: 452, fork: 262, base: 74, neck: 34, stepY: [418, 364, 310], stepR: 13, tipR: 17, font: 13, limb: 15, crownR: 82,
    tips: [[96, 222], [222, 120], [380, 70], [538, 120], [664, 222]] as Pt[], roots: [[120, 560], [272, 596], [488, 596], [640, 560]] as Pt[] },
  phone: { w: 358, h: 600, x: 179, ground: 410, fork: 250, base: 46, neck: 22, stepY: [380, 332, 284], stepR: 11, tipR: 13, font: 11.5, limb: 9, crownR: 46,
    tips: [[44, 206], [108, 132], [179, 92], [250, 132], [314, 206]] as Pt[], roots: [[46, 488], [134, 516], [224, 516], [312, 488]] as Pt[] },
};

/** Words for a label of `max` characters a line, at most `lines` lines (the last one ends in "…" if cut). */
function wrap(s: string, max: number, lines = 2) {
  const out: string[] = [];
  for (const w of s.split(/\s+/)) {
    const last = out[out.length - 1];
    if (last && (last + " " + w).length <= max) out[out.length - 1] = last + " " + w; else out.push(w);
  }
  return out.length > lines ? [...out.slice(0, lines - 1), out[lines - 1] + "…"] : out;
}

/** A tapered limb along a cubic curve: w0 wide at the start, w1 at the end, so it looks grown, not stroked. */
function limb(p0: Pt, p1: Pt, p2: Pt, p3: Pt, w0: number, w1: number) {
  const n = 22, left: string[] = [], right: string[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
    const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
    const dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]);
    const dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]);
    const len = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2;
    left.push(`${(x - (dy / len) * w).toFixed(1)} ${(y + (dx / len) * w).toFixed(1)}`);
    right.unshift(`${(x + (dy / len) * w).toFixed(1)} ${(y - (dx / len) * w).toFixed(1)}`);
  }
  return `M${left.join("L")}L${right.join("L")}Z`;
}

/** A leaf clump around a point: a few overlapping circles, the same every render. */
const clump = ([x, y]: Pt, r: number) => [[0, 0, 1], [-0.62, 0.18, 0.72], [0.62, 0.18, 0.72], [-0.3, -0.5, 0.7], [0.32, -0.48, 0.68], [0, 0.42, 0.66]]
  .map(([dx, dy, k]) => [x + dx * r, y + dy * r, k * r] as const);

export function PathTree({ steps, jobs, roots, grown, total, later, nextId }: {
  steps: TreeNode[]; jobs: TreeNode[]; roots: TreeNode[]; grown: number; total: number; later: ReactNode; nextId?: string;
}) {
  const phone = useMedia(PHONE_QUERY);
  const g = phone ? G.phone : G.desk;
  const all = [...steps, ...jobs, ...roots];
  // Nothing picked = the "how your tree works" guide, so a first visit explains the picture before any detail.
  const [sel, setSel] = useState<string>();
  const panel = useRef<HTMLElement>(null), svg = useRef<SVGSVGElement>(null);
  // On a phone the panel sits under the tree, so a tap brings it into view.
  const pick = (id: string) => { setSel(id); if (phone) requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })); };
  const picked = all.find((n) => n.id === sel);
  const next = all.find((n) => n.id === nextId);
  // Tags are sized to their real text after layout (an estimate cut words off on phones), then kept inside the drawing.
  useLayoutEffect(() => {
    const box = svg.current; if (!box) return;
    box.querySelectorAll<SVGGElement>(".pt-tag").forEach((t) => {
      const r = t.querySelector("rect")!, txt = t.querySelector("text")!, start = txt.getAttribute("text-anchor") === "start";
      const x0 = +(txt.dataset.x || txt.getAttribute("x")!); txt.dataset.x = String(x0);
      const w = Math.max(...[...txt.querySelectorAll("tspan")].map((s) => s.getComputedTextLength())) + 20;
      const want = start ? x0 - 10 : x0 - w / 2, left = Math.min(Math.max(want, 4), g.w - w - 4), x = x0 + left - want;
      r.setAttribute("x", String(left)); r.setAttribute("width", String(w));
      [txt, ...txt.querySelectorAll("tspan")].forEach((e) => e.setAttribute("x", String(x)));
    });
  });
  const tips = g.tips.slice(0, jobs.length), rts = g.roots.slice(0, roots.length);
  const F = g.font, lh = F * 1.3;

  const node = (n: TreeNode, [cx, cy]: Pt, r: number, kind: string, i: number) => (
    <g key={n.id} className={`pt-node pt-n-${kind} is-${n.state}` + (n.id === picked?.id ? " sel" : "")} style={{ "--i": i } as React.CSSProperties}
      role="button" tabIndex={0} aria-pressed={n.id === picked?.id} aria-label={`${n.label}${n.sub ? `, ${n.sub}` : ""}`}
      onClick={() => pick(n.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pick(n.id))} data-testid={`tree-${kind}`}>
      <circle className="pt-hit" cx={cx} cy={cy} r={r + 12} />
      {n.state === "next" && <circle className="pt-pulse" cx={cx} cy={cy} r={r + 6} />}
      <circle className="pt-dot" cx={cx} cy={cy} r={r} />
      {(n.state === "done" || n.state === "liked") && <path className="pt-tick" d={`M${cx - r * 0.4} ${cy}l${r * 0.28} ${r * 0.3} ${r * 0.52}-${r * 0.6}`} />}
    </g>
  );
  // A label is a small paper tag (opaque, so it reads over bark and leaves). x is its centre, or its left edge with start.
  const tag = (lines: string[], x: number, y: number, state: TreeState, sub?: string, start = false, key?: string) => {
    const wid = Math.max(...lines.map((l) => l.length), sub ? sub.length * 0.92 : 0) * F * 0.52 + 18;
    const hi = (lines.length + (sub ? 1 : 0)) * lh + 10, left = start ? x : x - wid / 2;
    const tx = start ? left + 10 : x;
    return (
      <g key={key} className={"pt-tag is-" + state} aria-hidden="true">
        <rect x={left} y={y} width={wid} height={hi} rx={8} />
        <text x={tx} y={y + 4 + F} textAnchor={start ? "start" : "middle"} fontSize={F}>
          {lines.map((l, i) => <tspan key={i} x={tx} dy={i ? lh : 0}>{l}</tspan>)}
          {sub && <tspan className="pt-sub" x={tx} dy={lh}>{sub}</tspan>}
        </text>
      </g>
    );
  };
  const limbTo = ([tx, ty]: Pt, i: number) => {
    const side = Math.sign(tx - g.x), spread = side * g.neck * 0.3;
    return limb([g.x + spread, g.fork + 6], [g.x + spread, g.fork - (g.fork - ty) * 0.35], [tx - side * Math.abs(tx - g.x) * 0.15, ty + (g.fork - ty) * 0.45], [tx, ty], i === 2 ? g.neck * 0.8 : g.limb, g.limb * 0.35);
  };
  const rootTo = ([tx, ty]: Pt) => {
    const side = Math.sign(tx - g.x) || 1;
    return limb([g.x + side * g.base * 0.25, g.ground - 6], [g.x + side * g.base * 0.6, g.ground + (ty - g.ground) * 0.35], [tx - side * 30, ty - (ty - g.ground) * 0.45], [tx, ty], g.limb * 1.2, 2);
  };
  // Crown: one leafy cloud behind every limb (smaller where a job was pruned), then a denser clump on each job you kept.
  const crown = tips.flatMap(([tx, ty], i) => clump([tx, ty + g.crownR * 0.15], jobs[i].state === "pruned" ? g.crownR * 0.55 : g.crownR));
  const mid = tips[1]?.[1] ?? g.fork, top = tips[2]?.[1] ?? g.fork;
  const fill = ([[g.x - g.crownR * 1.2, mid + g.crownR * 0.6], [g.x + g.crownR * 1.2, mid + g.crownR * 0.6], [g.x, top + g.crownR]] as Pt[]).flatMap((p) => clump(p, g.crownR * 0.8));
  const trunkD = `M${g.x - g.base / 2} ${g.ground + 4}C${g.x - g.base * 0.32} ${g.ground - 40} ${g.x - g.neck * 0.7} ${g.fork + 70} ${g.x - g.neck / 2} ${g.fork}`
    + `L${g.x + g.neck / 2} ${g.fork}C${g.x + g.neck * 0.7} ${g.fork + 70} ${g.x + g.base * 0.32} ${g.ground - 40} ${g.x + g.base / 2} ${g.ground + 4}Z`;
  const barkD = `M${g.x - g.base * 0.12} ${g.ground - 8}C${g.x - g.neck * 0.2} ${g.ground - 70} ${g.x - g.neck * 0.25} ${g.fork + 60} ${g.x - g.neck * 0.1} ${g.fork + 14}`
    + `M${g.x + g.base * 0.2} ${g.ground - 14}C${g.x + g.neck * 0.3} ${g.ground - 60} ${g.x + g.neck * 0.2} ${g.fork + 90} ${g.x + g.neck * 0.15} ${g.fork + 40}`;

  return (
    <section className="card pt" aria-labelledby="pt-title" data-testid="path-tree">
      <div className="pt-head">
        <div><h2 id="pt-title">Your tree</h2><p className="mp-lead">Your whole path in one picture. Tap any part to see what to do.</p></div>
        <div className="pt-grown" data-testid="text-tree-grown" title="Steps done, skills you have and jobs you kept all grow your tree"><b>{grown} of {total}</b> parts grown<span aria-hidden="true"><i style={{ width: `${(grown / Math.max(1, total)) * 100}%` }} /></span></div>
      </div>
      <div className="pt-body">
        <svg ref={svg} className="pt-svg" viewBox={`0 0 ${g.w} ${g.h}`} role="group" aria-label="Your path as a tree">
          <rect className="pt-soil" x={0} y={g.ground} width={g.w} height={g.h - g.ground} rx={14} aria-hidden="true" />
          <g className="pt-crown" aria-hidden="true">{[...crown, ...fill].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}</g>
          {rts.map((p, i) => <path key={i} className={`pt-root is-${roots[i].state}`} d={rootTo(p)} style={{ "--i": i } as React.CSSProperties} />)}
          {tips.map((p, i) => <path key={i} className={`pt-limb is-${jobs[i].state}`} d={limbTo(p, i)} style={{ "--i": i } as React.CSSProperties} />)}
          <path className="pt-trunk" d={trunkD} />
          <path className="pt-bark" d={barkD} aria-hidden="true" />
          <g className="pt-kept" aria-hidden="true">
            {tips.flatMap(([tx, ty], i) => jobs[i].state === "liked" ? clump([tx, ty], g.crownR * 0.5).map(([x, y, r], k) => <circle key={i + "-" + k} cx={x} cy={y} r={r} />) : [])}
          </g>
          {steps.map((n, i) => node(n, [g.x, g.stepY[i]], g.stepR, "step", i))}
          {steps.map((n, i) => tag(phone ? wrap(n.short || n.label, 19, 2) : [n.short || n.label], g.x + g.neck / 2 + 16, g.stepY[i] - (phone ? (wrap(n.short || n.label, 19, 2).length * lh) / 2 + 5 : lh + 5), n.state, phone ? undefined : n.sub, true, n.id))}
          {tips.map((p, i) => node(jobs[i], p, g.tipR, "job", i + 3))}
          {tips.map(([tx, ty], i) => tag(wrap(jobs[i].short || jobs[i].label, phone ? 12 : 20, phone ? 3 : 2), tx, ty + g.tipR + 6, jobs[i].state, phone ? undefined : jobs[i].sub, false, jobs[i].id))}
          {rts.map((p, i) => node(roots[i], p, phone ? 9 : 11, "root", i + 8))}
          {rts.map(([tx, ty], i) => tag(wrap(roots[i].short || roots[i].label, phone ? 12 : 22, phone ? 3 : 2), tx, ty + (phone ? 13 : 16), roots[i].state, undefined, false, roots[i].id))}
          <g className="pt-zone" aria-hidden="true">
            <text x={phone ? 10 : 14} y={phone ? 18 : 24}>{phone ? "BRANCHES · JOBS" : "BRANCHES · JOBS YOUR MAJOR LEADS TO"}</text>
            <text x={g.x - g.base / 2 - (phone ? 10 : 18)} y={g.stepY[1] + 4} textAnchor="end">{phone ? "TRUNK · THIS TERM" : "TRUNK · THIS SEMESTER"}</text>
            <text x={phone ? 10 : 14} y={g.ground + (phone ? 18 : 26)}>{phone ? "ROOTS · SKILLS" : "ROOTS · WHAT YOU KNOW"}</text>
          </g>
        </svg>
        <aside ref={panel} key={picked?.id || "guide"} className="pt-panel" aria-live="polite" data-testid="tree-panel">
          {picked ? <>{picked.panel}<button className="pt-back" onClick={() => setSel(undefined)} data-testid="button-tree-guide">How your tree works</button></> : <>
            <span className="pt-kick">How your tree works</span>
            <h3>It grows as you do</h3>
            <ul className="pt-guide">
              <li><i className="g-branch" /><div><b>Branches are jobs</b> your major leads to. Say "Sounds like me" and the branch leafs out. "Not for me" prunes it.</div></li>
              <li><i className="g-trunk" /><div><b>The trunk is this semester:</b> {steps.length} steps, bottom to top. The one marked Do next comes first.</div></li>
              <li><i className="g-root" /><div><b>Roots are what you know:</b> skills and certificates jobs ask for. Strong roots help every branch.</div></li>
            </ul>
            <div className="pt-key" aria-label="What the circles mean"><span><i className="lg-done" />Done</span><span><i className="lg-next" />Do next</span><span><i className="lg-open" />Not yet</span><span><i className="lg-pruned" />Not for me</span></div>
            {next && <div className="pt-acts"><button className="btn btn-primary btn-sm" onClick={() => pick(next.id)} data-testid="button-tree-start">Start with: {next.short || next.label}</button></div>}
          </>}
        </aside>
      </div>
      <div className="pt-later" data-testid="tree-later">{later}</div>
    </section>
  );
}
