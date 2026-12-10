// My Path as a tree (Dec 10, Julio's user-testing idea: "a tree that has branches on how you can improve your path";
// Dilan: "like Yggdrasil"). Roots = what you know (skills, certificates), trunk = this semester's steps, branches = the
// jobs your major leads to. Tapping any part opens it beside the tree (computers) or under it (phones) with the same
// actions the old rows had. Layout only: PathPlan builds the nodes and their panels.
import { useRef, useState, type ReactNode } from "react";
import { PHONE_QUERY, useMedia } from "../hooks/use-mobile";

export type TreeState = "done" | "next" | "open" | "liked" | "pruned";
export type TreeNode = { id: string; label: string; short?: string; sub?: string; state: TreeState; panel: ReactNode };

type Pt = [number, number];
// Two drawings, each at true size: a phone gets its own tree, not the desktop one shrunk to unreadable labels.
const G = {
  desk: { w: 760, h: 604, x: 380, ground: 462, fork: 292, stepY: [432, 380, 328], stepR: 13, tipR: 16, font: 13,
    tips: [[78, 236], [218, 170], [380, 128], [542, 170], [682, 236]] as Pt[], roots: [[130, 522], [285, 548], [475, 548], [630, 522]] as Pt[] },
  phone: { w: 358, h: 520, x: 179, ground: 396, fork: 250, stepY: [368, 320, 272], stepR: 12, tipR: 13, font: 11.5,
    tips: [[38, 190], [108, 138], [179, 106], [250, 138], [320, 190]] as Pt[], roots: [[46, 452], [134, 476], [224, 476], [312, 452]] as Pt[] },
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

export function PathTree({ steps, jobs, roots, grown, total, later, startId }: {
  steps: TreeNode[]; jobs: TreeNode[]; roots: TreeNode[]; grown: number; total: number; later: ReactNode; startId?: string;
}) {
  const phone = useMedia(PHONE_QUERY);
  const g = phone ? G.phone : G.desk;
  const all = [...steps, ...jobs, ...roots];
  const [sel, setSel] = useState(startId || all[0]?.id);
  const panel = useRef<HTMLElement>(null);
  // On a phone the panel sits under the tree, so a tap brings it into view.
  const pick = (id: string) => { setSel(id); if (phone) requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })); };
  const picked = all.find((n) => n.id === sel) || all[0];
  const tips = g.tips.slice(0, jobs.length), rts = g.roots.slice(0, roots.length);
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
  // above: y is where the last line sits, so tip labels stay clear of the branch coming up from below.
  const label = (lines: string[], x: number, y: number, cls: string, anchor: "middle" | "start" = "middle", sub?: string, above = false) => (
    <text className={"pt-label " + cls} x={x} y={above ? y - (lines.length - 1 + (sub ? 1.05 : 0)) * g.font * 1.25 : y} textAnchor={anchor} fontSize={g.font} aria-hidden="true">
      {lines.map((l, i) => <tspan key={i} x={x} dy={i ? g.font * 1.25 : 0}>{l}</tspan>)}
      {sub && <tspan className="pt-sub" x={x} dy={g.font * 1.3}>{sub}</tspan>}
    </text>
  );
  const branch = ([tx, ty]: Pt) => `M${g.x} ${g.fork}C${g.x} ${g.fork - 50} ${tx} ${ty + (g.fork - ty) * 0.55} ${tx} ${ty}`;
  const root = ([tx, ty]: Pt) => `M${g.x} ${g.ground}C${g.x} ${g.ground + 40} ${tx} ${ty - 50} ${tx} ${ty}`;

  return (
    <section className="card pt" aria-labelledby="pt-title" data-testid="path-tree">
      <div className="pt-head">
        <div><h2 id="pt-title">Your tree</h2><p className="mp-lead">Roots are what you know, the trunk is this semester, the branches are jobs your major leads to. Tap any part.</p></div>
        <div className="pt-grown" data-testid="text-tree-grown"><b>{grown} of {total}</b> grown<span aria-hidden="true"><i style={{ width: `${(grown / Math.max(1, total)) * 100}%` }} /></span></div>
      </div>
      <div className="pt-body">
        <svg className="pt-svg" viewBox={`0 0 ${g.w} ${g.h}`} role="group" aria-label="Your path as a tree">
          {!phone && <g className="pt-zone" aria-hidden="true">
            <text x={8} y={24}>BRANCHES · JOBS</text><text x={8} y={g.fork + 60}>TRUNK · THIS SEMESTER</text><text x={8} y={g.ground + 30}>ROOTS · WHAT YOU KNOW</text>
          </g>}
          <line className="pt-ground" x1={phone ? 10 : 150} x2={g.w - (phone ? 10 : 40)} y1={g.ground} y2={g.ground} />
          {rts.map((p, i) => <path key={i} className={`pt-root is-${roots[i].state}`} d={root(p)} pathLength={1} style={{ "--i": i } as React.CSSProperties} />)}
          {tips.map((p, i) => <path key={i} className={`pt-branch is-${jobs[i].state}`} d={branch(p)} pathLength={1} style={{ "--i": i } as React.CSSProperties} />)}
          {tips.map(([tx, ty], i) => jobs[i].state === "liked" && <g key={"l" + i} className="pt-leaves" aria-hidden="true">
            {[-1, 1].map((s) => <ellipse key={s} cx={tx + s * (g.tipR + 9)} cy={ty + 6} rx={9} ry={4.5} transform={`rotate(${s * 28} ${tx + s * (g.tipR + 9)} ${ty + 6})`} />)}
          </g>)}
          <path className="pt-trunk" d={`M${g.x - 9} ${g.ground}L${g.x - 5} ${g.fork}L${g.x + 5} ${g.fork}L${g.x + 9} ${g.ground}Z`} />
          {steps.map((n, i) => node(n, [g.x, g.stepY[i]], g.stepR, "step", i))}
          {steps.map((n, i) => label([n.short || n.label], g.x + g.stepR + 12, g.stepY[i] + g.font * 0.35, "pt-step-l is-" + n.state, "start", phone ? undefined : n.sub))}
          {tips.map((p, i) => node(jobs[i], p, g.tipR, "job", i + 3))}
          {tips.map(([tx, ty], i) => label(wrap(jobs[i].short || jobs[i].label, phone ? 11 : 20, phone ? 3 : 2), tx, ty - g.tipR - (jobs[i].state === "liked" ? 14 : 10), "is-" + jobs[i].state, "middle", phone ? undefined : jobs[i].sub, true))}
          {rts.map((p, i) => node(roots[i], p, phone ? 9 : 10, "root", i + 8))}
          {rts.map(([tx, ty], i) => label(wrap(roots[i].short || roots[i].label, phone ? 12 : 18, phone ? 3 : 2), tx, ty + (phone ? 22 : 26), "is-" + roots[i].state))}
        </svg>
        <aside ref={panel} key={picked?.id} className="pt-panel" aria-live="polite" data-testid="tree-panel">{picked?.panel}</aside>
      </div>
      <div className="pt-legend" aria-hidden="true">
        <span><i className="lg-done" />Done</span><span><i className="lg-next" />Do next</span><span><i className="lg-open" />Not yet</span><span><i className="lg-pruned" />Not for me</span>
      </div>
      <div className="pt-later" data-testid="tree-later">{later}</div>
    </section>
  );
}
