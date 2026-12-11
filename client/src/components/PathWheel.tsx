// My Path as an RPG ability map (Dec 11, Julio's user test: "like the ability trees videogames normally use, specially
// RPG videogames … but focused on the jobs"; Dilan: "Same"). The structure of an RPG ability tree, none of a game's art:
// you sit in a hub ringed by this semester's steps and your skills; every job your major leads to is its own cluster,
// headed by a diamond. "Sounds like me" on the diamond unlocks that job's steps, each showing what it costs (time).
// Everyone sees it since Dec 11 (it replaced the Dec 10 tree). PathPlan builds every node and its panel.
import { useState, type ReactNode } from "react";
import { Lock, type LucideIcon } from "lucide-react";
import { PHONE_QUERY, useMedia } from "../hooks/use-mobile";

export type TreeState = "done" | "next" | "open" | "liked" | "pruned" | "locked";
export type TreeNode = { id: string; label: string; short?: string; sub?: string; state: TreeState; panel: ReactNode };
export type WheelNode = TreeNode & { icon: LucideIcon; name?: string; cost?: string };
export type WheelCluster = { head: WheelNode; kids: WheelNode[]; gem: string };

type Pt = [number, number];
// Two drawings at true size: a phone gets a hub with the jobs stacked under it, not the wheel shrunk to dots.
const G = {
  desk: { w: 1000, h: 850, hub: [500, 428] as Pt, ring: 178, orbit: 120, core: 46, cr: 108, node: 17, head: 19, font: 12,
    kid: [[-58, 6], [58, 6], [0, 56]] as Pt[], headY: -62,
    spots: [-90, -18, 54, 126, 198].map((a) => [500 + 372 * Math.cos((a * Math.PI) / 180), 428 + 305 * Math.sin((a * Math.PI) / 180)] as Pt) },
  phone: { w: 360, h: 1020, hub: [180, 172] as Pt, ring: 152, orbit: 98, core: 40, cr: 86, node: 14, head: 16, font: 10.5,
    kid: [[-46, 6], [46, 6], [0, 42]] as Pt[], headY: -52,
    spots: [[92, 430], [268, 430], [92, 650], [268, 650], [180, 870]] as Pt[] },
};

/** "Financial analysts" → ["Financial", "analysts"] lines of at most `max` characters, `lines` lines at most. */
function wrap(s: string, max: number, lines = 2) {
  const out: string[] = [];
  for (const w of s.split(/\s+/)) {
    const last = out[out.length - 1];
    if (last && (last + " " + w).length <= max) out[out.length - 1] = last + " " + w; else out.push(w);
  }
  return out.length > lines ? [...out.slice(0, lines - 1), out[lines - 1] + "…"] : out;
}

export function PathWheel({ core, clusters, field, year, later }: {
  core: WheelNode[]; clusters: WheelCluster[]; field: string; year: string; later: ReactNode;
}) {
  const phone = useMedia(PHONE_QUERY);
  const g = phone ? G.phone : G.desk;
  const all = [...core, ...clusters.flatMap((c) => [c.head, ...c.kids])];
  const [sel, setSel] = useState<string>();
  const picked = all.find((n) => n.id === sel);
  // Below 1180px the panel sits under the map, so a tap brings it into view.
  const pick = (id: string) => { setSel(id); if (matchMedia("(max-width: 1180px)").matches) requestAnimationFrame(() => document.querySelector(".pw aside.pt-panel")?.scrollIntoView({ behavior: "smooth", block: "nearest" })); };
  const won = all.filter((n) => n.state === "done" || n.state === "liked").length;
  const F = g.font, lh = F * 1.25;

  const label = (lines: string[], x: number, y: number, cls: string, size = F) => (
    <text className={cls} x={x} y={y} textAnchor="middle" fontSize={size} aria-hidden="true">
      {lines.map((l, i) => <tspan key={i} x={x} dy={i ? size * 1.25 : 0}>{l}</tspan>)}
    </text>
  );
  const node = (n: WheelNode, [cx, cy]: Pt, r: number, kind: string, i: number, diamond = false) => {
    const Icon = n.state === "locked" ? Lock : n.icon, s = r * 1.05;
    return (
      <g key={n.id} className={`pw-node pw-${kind} is-${n.state}` + (n.id === picked?.id ? " sel" : "")} style={{ "--i": i } as React.CSSProperties}
        role="button" tabIndex={0} aria-pressed={n.id === picked?.id} aria-label={`${n.label}${n.sub ? `, ${n.sub}` : ""}`}
        onClick={() => pick(n.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pick(n.id))} data-testid={`wheel-${kind}`}>
        <circle className="pw-hit" cx={cx} cy={cy} r={r + 10} />
        {n.state === "next" && <circle className="pw-pulse" cx={cx} cy={cy} r={r + 7} />}
        {diamond ? <rect className="pw-dot" x={cx - r * 0.8} y={cy - r * 0.8} width={r * 1.6} height={r * 1.6} rx={3} transform={`rotate(45 ${cx} ${cy})`} />
          : <circle className="pw-dot" cx={cx} cy={cy} r={r} />}
        <Icon className="pw-ico" x={cx - s / 2} y={cy - s / 2} width={s} height={s} strokeWidth={2.2} aria-hidden="true" />
      </g>
    );
  };

  // How to read the map: beside it on wide screens, above it when the panel drops under the map (it used to sit under
  // a 1,000px map on phones, so students met the map before the key). Remy's next step above the map is the one action.
  const guide = <>
    <span className="pt-kick">How your map works</span>
    <ul className="pt-guide pw-guide">
      <li><i className="g-hub" /><div><b>The middle is you:</b> this semester's {core.filter((n) => n.id.startsWith("s:")).length} steps and the skills jobs ask for.</div></li>
      <li><i className="g-job" /><div><b>Each ring is a job.</b> Tap its diamond and say "Sounds like me" to unlock its steps.</div></li>
      <li><i className="g-cost" /><div><b>The small print is the cost:</b> how long a step takes, or what the job needs.</div></li>
    </ul>
    <div className="pt-key pw-key" aria-label="What the circles mean"><span><i className="lg-done" />Done</span><span><i className="lg-next" />Do next</span><span><i className="lg-open" />Ready</span><span><i className="lg-locked" />Locked</span></div>
  </>;
  const [hx, hy] = g.hub;
  const at = (i: number, n: number): Pt => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [hx + g.orbit * Math.cos(a), hy + g.orbit * Math.sin(a)]; };
  const spots = g.spots.slice(0, clusters.length);

  return (
    <section className="card pt pw" aria-labelledby="pw-title" data-testid="path-wheel">
      <div className="pt-head">
        <div><h2 id="pw-title">Your path map</h2><p className="mp-lead">You're in the middle. Each ring is a job {field} leads to. Tap anything to see what it takes.</p></div>
        <div className="pw-points" data-testid="text-wheel-points" title="Steps done, skills you have and jobs you kept"><i aria-hidden="true" /><span>Done</span><b>{won}<small> of {all.length}</small></b></div>
      </div>
      <div className="pt-body">
        <div className="pt-panel pw-top" data-testid="wheel-guide-top">{guide}</div>
        <div className="pw-stage" data-no-glide>
          <svg className="pw-svg" viewBox={`0 0 ${g.w} ${g.h}`} role="group" aria-label="Your path as an ability map">
            <g className="pw-links" aria-hidden="true">
              {!phone && spots.map(([x, y], i) => { const d = Math.hypot(x - hx, y - hy), ux = (x - hx) / d, uy = (y - hy) / d;
                return <line key={i} className={"is-" + clusters[i].head.state} style={{ "--g": clusters[i].gem } as React.CSSProperties} x1={hx + ux * g.ring} y1={hy + uy * g.ring} x2={x - ux * g.cr} y2={y - uy * g.cr} />; })}
            </g>
            <circle className="pw-ring" cx={hx} cy={hy} r={g.ring} aria-hidden="true" />
            <circle className="pw-ring pw-ring-in" cx={hx} cy={hy} r={g.orbit} aria-hidden="true" />
            <circle className="pw-core" cx={hx} cy={hy} r={g.core} aria-hidden="true" />
            {label(["You"], hx, hy - 3, "pw-you", F * 1.45)}
            {label(wrap(`${year} · ${field}`, phone ? 14 : 16, 3).length > 2 ? wrap(field, phone ? 14 : 16, 2) : wrap(`${year} · ${field}`, phone ? 14 : 16, 2), hx, hy + F + 4, "pw-sub", F * 0.85)}
            {core.map((n, i) => { const [x, y] = at(i, core.length); return node(n, [x, y], g.node, n.id.startsWith("s:") ? "step" : "root", i); })}
            {core.map((n, i) => { const [x, y] = at(i, core.length);
              return <g key={"l" + n.id}>{label(wrap(n.name || n.short || n.label, 14, 3), x, y + g.node + F + 2, "pw-name")}</g>; })}
            {clusters.map((c, ci) => { const [cx, cy0] = spots[ci];
              // A long job name takes a second line on a phone, and the cluster's steps move down to make room.
              const title = wrap(c.head.short || c.head.label, phone ? 20 : 24, 2), dy = (title.length - 1) * lh * 0.95, cy = cy0 + dy / 2;
              const hy0 = cy0 + g.headY, kid = (ki: number): Pt => [cx + g.kid[ki][0], cy + g.kid[ki][1]];
              return (
                <g key={c.head.id} className={"pw-cluster is-" + c.head.state} style={{ "--g": c.gem } as React.CSSProperties}>
                  <circle className="pw-zone" cx={cx} cy={cy0} r={g.cr} aria-hidden="true" />
                  {c.kids.map((k, ki) => <line key={ki} className="pw-wire" x1={cx} y1={hy0} x2={kid(ki)[0]} y2={kid(ki)[1]} aria-hidden="true" />)}
                  {node(c.head, [cx, hy0], g.head, "job", 7 + ci * 4, true)}
                  {label(title, cx, hy0 + g.head + F + 5, "pw-title", phone ? F * 0.95 : F * 1.05)}
                  {c.kids.map((k, ki) => node(k, kid(ki), g.node, "step-job", 8 + ci * 4 + ki))}
                  {c.kids.map((k, ki) => <g key={"l" + k.id}>{label([k.name || k.short || k.label, k.cost || ""].filter(Boolean), kid(ki)[0], kid(ki)[1] + g.node + F + 2, "pw-name")}</g>)}
                </g>
              ); })}
          </svg>
        </div>
        <aside key={picked?.id || "guide"} className={"pt-panel" + (picked ? "" : " pw-side")} aria-live="polite" data-testid="wheel-panel">
          {picked ? <>{picked.panel}<button className="pt-back" onClick={() => setSel(undefined)} data-testid="button-wheel-guide">Close</button></> : guide}
        </aside>
      </div>
      <div className="pt-later" data-testid="wheel-later">{later}</div>
    </section>
  );
}
