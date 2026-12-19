// My Path versions (Dec 11, Dilan: "Keep the current one on website, and add multiple different versions we made, so we
// can switch between, and Julio can show"). Owners only: a switch above the map flips between the live map and the four
// mockup directions (A labelled map, B road, C your year, D rings), drawn from the student's real plan. Tap any circle
// for the same panel the live map opens. Students only ever see the live map.
import { useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { CalendarPlus, Check } from "lucide-react";
import { planDay, type PlanItem } from "@shared/datedPlan";
import type { Task } from "@shared/types";
import { go } from "../lib/router";
import { PHONE_QUERY, useMedia } from "../hooks/use-mobile";
import type { WheelCluster, WheelNode } from "./PathWheel";

export const PATH_VERSIONS = [["live", "Live map"], ["A", "A · Labelled"], ["B", "B · Road"], ["C", "C · Your year"], ["D", "D · Rings"], ["E", "E · Itinerary"], ["F", "F · Trail"], ["G", "G · Board"]] as const;
export type PathVersion = (typeof PATH_VERSIONS)[number][0];
const KEY = "remy-path-version";
export function usePathVersion() {
  const [v, setV] = useState<PathVersion>(() => { try { const s = localStorage.getItem(KEY); return PATH_VERSIONS.some(([k]) => k === s) ? (s as PathVersion) : "live"; } catch { return "live"; } });
  return [v, (n: PathVersion) => { setV(n); try { localStorage.setItem(KEY, n); } catch { /* private mode */ } }] as const;
}
/** Everyone gets the live map and the three new directions (Dilan, Dec 19: "push everything to the students view so
 *  students can try it"); owners also keep the four older mockups A to D. */
export function VersionSwitch({ v, set, all }: { v: PathVersion; set: (v: PathVersion) => void; all?: boolean }) {
  return (
    <div className="pv-switch" role="group" aria-label="My Path version" data-testid="path-version-switch">
      <span className="xs muted">Try a version</span>
      {PATH_VERSIONS.filter(([k]) => all || !"ABCD".includes(k)).map(([k, l]) => <button key={k} className={"chip" + (v === k ? " chip-on" : " chip-plain")} aria-pressed={v === k} onClick={() => set(k)} data-testid={`button-path-version-${k}`}>{l}</button>)}
    </div>
  );
}

const ICONS: Record<string, [string, Record<string, string>][]> = {"briefcase":[["path",{"d":"M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"}],["rect",{"width":"20","height":"14","x":"2","y":"6","rx":"2"}]],"message-circle":[["path",{"d":"M7.9 20A9 9 0 1 0 4 16.1L2 22Z"}]],"file-text":[["path",{"d":"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"}],["path",{"d":"M14 2v4a2 2 0 0 0 2 2h4"}],["path",{"d":"M10 9H8"}],["path",{"d":"M16 13H8"}],["path",{"d":"M16 17H8"}]],"wrench":[["path",{"d":"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"}]],"award":[["path",{"d":"m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"}],["circle",{"cx":"12","cy":"8","r":"6"}]],"users":[["path",{"d":"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"}],["circle",{"cx":"9","cy":"7","r":"4"}],["path",{"d":"M22 21v-2a4 4 0 0 0-3-3.87"}],["path",{"d":"M16 3.13a4 4 0 0 1 0 7.75"}]],"bookmark":[["path",{"d":"m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"}]],"graduation-cap":[["path",{"d":"M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"}],["path",{"d":"M22 10v6"}],["path",{"d":"M6 12.5V16a6 3 0 0 0 12 0v-3.5"}]],"calendar-days":[["path",{"d":"M8 2v4"}],["path",{"d":"M16 2v4"}],["rect",{"width":"18","height":"18","x":"3","y":"4","rx":"2"}],["path",{"d":"M3 10h18"}],["path",{"d":"M8 14h.01"}],["path",{"d":"M12 14h.01"}],["path",{"d":"M16 14h.01"}],["path",{"d":"M8 18h.01"}],["path",{"d":"M12 18h.01"}],["path",{"d":"M16 18h.01"}]],"lock":[["rect",{"width":"18","height":"11","x":"3","y":"11","rx":"2","ry":"2"}],["path",{"d":"M7 11V7a5 5 0 0 1 10 0v4"}]],"calendar":[["path",{"d":"M8 2v4"}],["path",{"d":"M16 2v4"}],["rect",{"width":"18","height":"18","x":"3","y":"4","rx":"2"}],["path",{"d":"M3 10h18"}]]};

type St = WheelNode["state"];
type Item = { id: string; name: string; kind: string; ic: string; col: string; st: St };
type Job = { id: string; t: string; pay: string; col: string; st: St };
type Data = { steps: Item[]; mid: Item[]; jobs: Job[]; more: number; year: string; field: string };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const wrap = (s: string, max: number, lines = 2) => { const o: string[] = []; for (const w of s.split(/\s+/).map((x) => (x.length > max ? x.slice(0, max - 1) + "…" : x))) { const l = o[o.length - 1]; if (l && (l + " " + w).length <= max) o[o.length - 1] = l + " " + w; else o.push(w); } return o.length > lines ? [...o.slice(0, lines - 1), o[lines - 1] + "…"] : o; };
const icon = (n: string, cx: number, cy: number, s: number, col: string) => `<g transform="translate(${cx - s / 2} ${cy - s / 2}) scale(${s / 24})" fill="none" style="stroke:${col}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${(ICONS[n] || ICONS.bookmark).map(([t, a]) => `<${t} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join("")}</g>`;
const T = (lines: string[], x: number, y: number, cls: string, size: number, anchor = "middle") => `<text class="${cls}" x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}">${lines.map((l, i) => `<tspan x="${x}" dy="${i ? size * 1.25 : 0}">${esc(l)}</tspan>`).join("")}</text>`;
const tagT = (text: string, x: number, y: number, col: string, size = 9.5, anchor = "middle") => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" class="pv-tag" style="fill:${col}">${esc(text)}</text>`;
const lit = (st: St) => st === "done" || st === "liked";
function node(it: { id?: string; st: St; ic: string; col?: string; name?: string }, cx: number, cy: number, r: number, diamond = false) {
  const col = it.col || "var(--ink)", st = it.st;
  const fill = lit(st) ? col : st === "next" ? "color-mix(in oklab, var(--fox) 14%, var(--surface))" : "var(--surface)";
  const stroke = st === "next" ? "var(--fox)" : st === "locked" ? "var(--faint)" : col;
  const ic2 = lit(st) ? "var(--surface)" : st === "next" ? "var(--fox)" : st === "locked" ? "var(--faint)" : col;
  const dash = st === "locked" || st === "pruned" ? ' stroke-dasharray="3 3"' : "", sw = st === "next" ? 3.5 : 2.4;
  const shape = diamond ? `<rect x="${cx - r * 0.8}" y="${cy - r * 0.8}" width="${r * 1.6}" height="${r * 1.6}" rx="3" transform="rotate(45 ${cx} ${cy})" style="fill:${fill};stroke:${stroke}" stroke-width="${sw}"${dash}/>`
    : `<circle cx="${cx}" cy="${cy}" r="${r}" style="fill:${fill};stroke:${stroke}" stroke-width="${sw}"${dash}/>`;
  const pulse = st === "next" ? `<circle cx="${cx}" cy="${cy}" r="${r + 7}" fill="none" class="pv-pulse" stroke-width="2"/>` : "";
  const hit = `<circle cx="${cx}" cy="${cy}" r="${r + 10}" fill="transparent"/>`;
  const a = it.id ? ` data-id="${esc(it.id)}" role="button" tabindex="0" aria-label="${esc(it.name || "")}"` : "";
  return `<g class="pv-n${st === "pruned" ? " pruned" : ""}"${a}>${hit}${pulse}${shape}${icon(st === "locked" ? "lock" : it.ic, cx, cy, r * 1.05, ic2)}</g>`;
}
const pill = (x: number, y: number, text: string, bg: string, fg: string, size = 12, anchor = "start") => { const w = text.length * size * 0.6 + 20, x0 = anchor === "middle" ? x - w / 2 : x; return `<rect x="${x0}" y="${y - size - 3}" width="${w}" height="${size + 12}" rx="${(size + 12) / 2}" style="fill:${bg}"/><text x="${x0 + w / 2}" y="${y + 2}" font-size="${size}" text-anchor="middle" style="fill:${fg};font-weight:800">${esc(text)}</text>`; };
function tagBox(cx: number, y: number, lines: string[], o: { kind?: string; kindCol?: string; size?: number; strong?: boolean; fill?: string; stroke?: string } = {}) {
  const { kind = "", kindCol = "var(--muted-text)", size = 11, strong = false, fill = "var(--surface)", stroke = "var(--line)" } = o;
  const w = Math.max(kind.length * 9.5 * 0.68, ...lines.map((l) => l.length * size * 0.58)) + 16, h = (lines.length + (kind ? 1 : 0)) * (size + 3) + 9;
  let s = `<rect x="${cx - w / 2}" y="${y}" width="${w}" height="${h}" rx="8" style="fill:${fill};stroke:${stroke}" stroke-width="1"/>`, ty = y + size + 2;
  if (kind) { s += tagT(kind, cx, ty - 1, kindCol); ty += size + 3; }
  for (const l of lines) { s += `<text x="${cx}" y="${ty}" font-size="${size}" text-anchor="middle" style="fill:var(--ink);font-weight:${strong ? 800 : 650}">${esc(l)}</text>`; ty += size + 3; }
  return s;
}
const hub = (cx: number, cy: number, r: number, d: Data, big: number) => `<circle cx="${cx}" cy="${cy}" r="${r}" style="fill:color-mix(in oklab, var(--fox) 12%, var(--surface));stroke:var(--fox)" stroke-width="2.5"/>` + T(["You"], cx, cy - big * 0.2, "pv-big", big) + T(wrap(d.year, 11, 1).concat(wrap(d.field, 11, 1)), cx, cy + big * 0.7, "pv-mut", big * 0.53);
const zone = (cx: number, cy: number, r: number, col: string, st: St) => `<circle cx="${cx}" cy="${cy}" r="${r}" style="fill:color-mix(in oklab, ${col} ${st === "liked" ? 10 : 5}%, var(--surface));stroke:color-mix(in oklab, ${col} ${st === "liked" ? 90 : 35}%, var(--line))" stroke-width="${st === "liked" ? 2 : 1.5}"${st === "pruned" ? ' stroke-dasharray="4 5"' : ""}/>`;
const jobKind = (j: Job) => (j.st === "liked" ? "YOU KEPT IT" : j.st === "pruned" ? "NOT FOR ME" : "JOB") + (j.pay && j.st !== "pruned" ? " · " + j.pay : "");
type Out = { svg: string; W: number; H: number };

// A: the map, labelled (rings for the jobs, dates and programs as circles of their own)
function drawA(d: Data, phone: boolean, cl: WheelCluster[]): Out {
  let s = "";
  const core = [...d.steps, ...d.mid.filter((m) => m.ic === "wrench" || m.kind.startsWith("CERT"))];
  const dated = d.mid.filter((m) => m.ic === "calendar").slice(0, 3), progs = d.mid.filter((m) => m.kind.startsWith("PROGRAM")).slice(0, 3);
  type G = { tag: string; title: string; col: string; hic: string; st: St; job: boolean; id?: string; kids: { id: string; ic: string; a: string; b: string; st: St; col: string }[] };
  const groups: G[] = [];
  if (dated.length) groups.push({ tag: `${dated.length + d.more} DATES`, title: "Coming up", col: "var(--ink)", hic: "calendar-days", st: "open", job: false, kids: dated.map((m) => ({ id: m.id, ic: "calendar", a: m.kind, b: wrap(m.name, 12, 1)[0], st: m.st, col: "var(--ink)" })) });
  cl.forEach((c, i) => { const j = d.jobs[i]; groups.push({ id: j.id, tag: jobKind(j), title: j.t, col: c.gem, hic: "briefcase", st: c.head.state, job: true, kids: c.kids.map((k) => ({ id: k.id, ic: k.id.startsWith("m:") ? "users" : k.id.startsWith("o:") ? "bookmark" : "graduation-cap", a: k.name || "", b: k.cost || "", st: k.state, col: c.gem })) }); });
  if (progs.length) groups.splice(Math.min(4, groups.length), 0, { tag: "PROGRAMS", title: "Early programs", col: "var(--gem-teal)", hic: "award", st: "open", job: false, kids: progs.map((m) => ({ id: m.id, ic: "award", a: wrap(m.name, 11, 1)[0], b: m.kind.replace("PROGRAM · ", "by "), st: m.st, col: "var(--gem-teal)" })) });
  const group = (g: G, cx: number, cy: number) => {
    let o = `<g${g.st === "pruned" ? ' class="pruned"' : ""}>${zone(cx, cy, 106, g.col, g.st)}${tagT(g.tag, cx, cy - 74, g.col)}`;
    g.kids.forEach((_, i) => { const kx = cx + (i - 1) * 54; o += `<path d="M${cx} ${cy - 2} Q ${kx} ${cy - 2} ${kx} ${cy + 16}" fill="none" style="stroke:color-mix(in oklab, ${g.col} 40%, transparent)" stroke-width="2"/>`; });
    o += `<line x1="${cx}" y1="${cy - 40}" x2="${cx}" y2="${cy - 2}" style="stroke:color-mix(in oklab, ${g.col} 40%, transparent)" stroke-width="2"/>`;
    o += node({ id: g.id, st: g.st, ic: g.hic, col: g.col, name: g.title }, cx, cy - 46, 19, g.job) + T([g.title], cx, cy - 10, "pv-big", 13);
    g.kids.forEach((k, i) => { const kx = cx + (i - 1) * 54; o += node({ ...k, name: `${k.a} ${k.b}` }, kx, cy + 18, 14) + T([k.a], kx, cy + 46, "pv-ink", 10.5) + T([k.b], kx, cy + 59, "pv-mut", 10); });
    return o + "</g>";
  };
  if (!phone) {
    const W = 1160, hx = 580, hy = 440, disc = 192, orbit = 122;
    s += `<circle cx="${hx}" cy="${hy}" r="${disc}" style="fill:color-mix(in oklab, var(--fox) 5%, var(--surface));stroke:color-mix(in oklab, var(--fox) 40%, var(--line))" stroke-width="1.5"/>`;
    s += tagT("THIS SEMESTER", hx, hy + disc - 14, "var(--fox-deep)", 11);
    s += `<circle cx="${hx}" cy="${hy}" r="${orbit}" fill="none" style="stroke:color-mix(in oklab, var(--ink) 15%, transparent)" stroke-width="1.5" stroke-dasharray="2 6"/>`;
    groups.forEach((g, k) => { const a = (-90 + (k * 360) / groups.length) * Math.PI / 180; s += group(g, hx + 432 * Math.cos(a), hy + 318 * Math.sin(a)); });
    core.forEach((n, i) => { const a = (-90 + (i * 360) / core.length) * Math.PI / 180, x = hx + orbit * Math.cos(a), y = hy + orbit * Math.sin(a); s += node(n, x, y, 18) + T(wrap(n.name, 13), x, y + 32, "pv-ink", 11); });
    s += hub(hx, hy, 50, d, 20);
    return { svg: s, W, H: 880 };
  }
  const W = 340, hx = 170, hy = 200, disc = 152, orbit = 96;
  s += `<circle cx="${hx}" cy="${hy}" r="${disc}" style="fill:color-mix(in oklab, var(--fox) 5%, var(--surface));stroke:color-mix(in oklab, var(--fox) 40%, var(--line))" stroke-width="1.5"/>`;
  s += tagT("THIS SEMESTER", hx, hy + disc - 10, "var(--fox-deep)", 9.5);
  core.forEach((n, i) => { const a = (-90 + (i * 360) / core.length) * Math.PI / 180, x = hx + orbit * Math.cos(a), y = hy + orbit * Math.sin(a); s += node(n, x, y, 15) + T(wrap(n.name, 11), x, y + 27, "pv-ink", 9.5); });
  s += hub(hx, hy, 40, d, 16);
  let y = hy + disc + 20;
  for (const g of groups) {
    s += `<g${g.st === "pruned" ? ' class="pruned"' : ""}><rect x="2" y="${y}" width="${W - 4}" height="112" rx="18" style="fill:color-mix(in oklab, ${g.col} ${g.st === "liked" ? 10 : 5}%, var(--surface));stroke:color-mix(in oklab, ${g.col} ${g.st === "liked" ? 90 : 35}%, var(--line))" stroke-width="1.5"/>`;
    s += node({ id: g.id, st: g.st, ic: g.hic, col: g.col, name: g.title }, 40, y + 44, 17, g.job) + tagT(g.tag, 68, y + 34, g.col, 9, "start") + T([g.title], 68, y + 52, "pv-big", 14, "start");
    g.kids.forEach((k, i) => { const kx = 92 + i * 92, ky = y + 84; s += node({ ...k, name: `${k.a} ${k.b}` }, kx - 24, ky, 12) + T([k.a], kx - 7, ky - 2, "pv-ink", 9.5, "start") + T([k.b], kx - 7, ky + 10, "pv-mut", 9, "start"); });
    s += "</g>"; y += 124;
  }
  return { svg: s, W, H: y };
}

// B: a road you walk: You, Now, Coming up, Where it leads (phone: top to bottom)
const road = (d: string, w = 26) => `<path d="${d}" fill="none" style="stroke:var(--line)" stroke-width="${w + 4}" stroke-linecap="round"/><path d="${d}" fill="none" style="stroke:var(--surface)" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" fill="none" style="stroke:color-mix(in oklab, var(--ink) 18%, transparent)" stroke-width="2" stroke-dasharray="6 8"/>`;
const head = (x: number, y: number, n: number, t: string, sub: string) => `<circle cx="${x + 11}" cy="${y - 5}" r="11" style="fill:${n === 1 ? "var(--fox)" : "var(--ink)"}"/><text x="${x + 11}" y="${y - 1}" font-size="12" text-anchor="middle" style="fill:var(--surface);font-weight:800">${n}</text>` + T([t], x + 28, y, "pv-big", 14, "start") + (sub ? T([sub], x + 28, y + 16, "pv-mut", 11, "start") : "");
const jobLine = (j: Job) => (j.st === "liked" ? `${j.pay} · you kept it` : j.st === "pruned" ? "Not for me" : j.pay ? `${j.pay} median pay` : "");
const branch = (j: Job, path: string, w: number) => `<path d="${path}" fill="none" style="stroke:${j.st === "pruned" ? "var(--line)" : `color-mix(in oklab, ${j.col} ${j.st === "liked" ? 100 : 45}%, var(--line))`}" stroke-width="${j.st === "liked" ? w * 2 : w}"${j.st === "pruned" ? ' stroke-dasharray="4 6"' : ""} stroke-linecap="round"/>`;
function drawB(d: Data, phone: boolean): Out {
  let s = "";
  const skills = d.mid.filter((m) => m.ic === "wrench" || m.kind.startsWith("CERT")).slice(0, 4), ev = d.mid.filter((m) => m.ic === "calendar" || m.kind.startsWith("PROGRAM")).slice(0, 5);
  const evName = (m: Item) => m.kind.startsWith("PROGRAM") ? m.kind.replace("PROGRAM · ", "") : m.kind;
  if (!phone) {
    const W = 1160, H = 600, ry = 330;
    s += `<rect x="236" y="20" width="270" height="${H - 40}" rx="16" style="fill:color-mix(in oklab, var(--fox) 5%, transparent)"/>`;
    s += head(30, 48, 1, "You", `${d.year}, ${d.field}`) + head(250, 48, 2, "Now", "This semester") + head(540, 48, 3, "Coming up", "Dates and programs") + head(900, 48, 4, "Where it leads", "Jobs it leads to");
    s += road(`M70 ${ry} C 150 ${ry} 200 250 290 250 S 400 ${ry + 80} 460 ${ry} S 540 ${ry - 10} 600 ${ry} L 860 ${ry}`);
    d.jobs.forEach((j, i) => { const y = ry + (i - (d.jobs.length - 1) / 2) * 92; s += branch(j, `M860 ${ry} C 920 ${ry} 920 ${y} 975 ${y}`, 4);
      s += `<g${j.st === "pruned" ? ' class="pruned"' : ""}>${node({ ...j, ic: "briefcase", name: j.t }, 995, y, 20, true)}${T([j.t], 1026, y - 2, "pv-big", 13, "start")}${T([jobLine(j)], 1026, y + 14, "pv-mut", 11, "start")}</g>`; });
    s += `<circle cx="70" cy="${ry}" r="40" style="fill:color-mix(in oklab, var(--fox) 12%, var(--surface));stroke:var(--fox)" stroke-width="2.5"/>` + T(["You"], 70, ry + 6, "pv-big", 18);
    const at: [number, number, number][] = [[290, 250, -1], [375, 318, 1], [460, ry, -1]];
    d.steps.forEach((n, i) => { const [x, y, up] = at[i]; s += node(n, x, y, 19) + T(wrap(n.name, 14), x, up < 0 ? y - 44 : y + 36, "pv-ink", 11.5); if (n.st === "next") s += pill(x - 50, up < 0 ? y - 80 : y - 44, "Start here", "var(--fox)", "var(--white)", 12); });
    s += tagT("SKILLS AND CERTIFICATES ON THE WAY", 250, 450, "var(--muted-text)", 9.5, "start");
    skills.forEach((k, i) => { const x = 262 + (i % 2) * 120, y = 478 + Math.floor(i / 2) * 44; s += node(k, x, y, 13) + T(wrap(k.name, 12), x + 20, y + (wrap(k.name, 12).length > 1 ? -2 : 4), "pv-ink", 11, "start"); });
    let last = "";
    ev.forEach((m, i) => { const x = 560 + i * 70, side = i % 2 ? -1 : 1, mo = m.kind.replace("PROGRAM · ", "").split(" ")[0];
      if (mo !== last) { s += tagT(mo, x, ry - 104, "var(--faint)", 10); last = mo; }
      s += node(m, x, ry, 14); const y0 = side > 0 ? ry + 34 : ry - 76; s += tagT(evName(m), x, y0, m.col, 10) + T(wrap(m.name, 13), x, y0 + 14, "pv-ink", 10.5); });
    if (d.more) s += T([`+ ${d.more} more dates and programs`], 700, ry + 120, "pv-mut", 11);
    return { svg: s, W, H };
  }
  const W = 340, x0 = 60;
  let y = 30;
  s += head(4, y, 1, "You", `${d.year}, ${d.field}`); y += 40;
  const top = y + 20; s += `<circle cx="${x0}" cy="${top}" r="30" style="fill:color-mix(in oklab, var(--fox) 12%, var(--surface));stroke:var(--fox)" stroke-width="2.5"/>` + T(["You"], x0, y + 25, "pv-big", 15); y += 80;
  s += head(4, y, 2, "Now", "This semester"); y += 34;
  const stepY = d.steps.map((_, i) => y + 22 + i * 62); y += 22 + d.steps.length * 62 - 20;
  s += tagT("SKILLS AND CERTIFICATES", 4, y + 10, "var(--muted-text)", 9, "start"); const skY = y + 34; y += 34 + 2 * 40 + 10;
  s += head(4, y, 3, "Coming up", "Dates and programs"); y += 34;
  const evY = ev.map((_, i) => y + 22 + i * 54); y += 22 + ev.length * 54 - 10;
  if (d.more) s += T([`+ ${d.more} more dates and programs`], x0 + 30, y, "pv-mut", 10.5, "start"); y += 34;
  s += head(4, y, 4, "Where it leads", "Jobs it leads to"); y += 30;
  const end = y + 10, jY = d.jobs.map((_, i) => y + 30 + i * 58); y += 30 + d.jobs.length * 58;
  s = road(`M${x0} ${top} L ${x0} ${end}`, 20) + s;
  d.jobs.forEach((j, i) => { const yy = jY[i]; s += branch(j, `M${x0} ${end} C ${x0} ${yy} ${x0} ${yy} ${x0 + 60} ${yy}`, 3) + `<g${j.st === "pruned" ? ' class="pruned"' : ""}>${node({ ...j, ic: "briefcase", name: j.t }, x0 + 76, yy, 16, true)}${T([j.t], x0 + 102, yy - 2, "pv-big", 12.5, "start")}${T([jobLine(j)], x0 + 102, yy + 13, "pv-mut", 10.5, "start")}</g>`; });
  d.steps.forEach((n, i) => { s += node(n, x0, stepY[i], 17) + T(wrap(n.name, 24), x0 + 30, stepY[i] + 4, "pv-ink", 12, "start"); if (n.st === "next") s += pill(x0 + 30, stepY[i] - 22, "Start here", "var(--fox)", "var(--white)", 10); });
  skills.forEach((k, i) => { const x = 96 + (i % 2) * 120, yy = skY + Math.floor(i / 2) * 40; s += node(k, x, yy, 12) + T(wrap(k.name, 12), x + 19, yy + (wrap(k.name, 12).length > 1 ? -2 : 4), "pv-ink", 11, "start"); });
  ev.forEach((m, i) => { s += node(m, x0, evY[i], 14) + tagT(evName(m), x0 + 30, evY[i] - 4, m.col, 9.5, "start") + T(wrap(m.name, 26, 1), x0 + 30, evY[i] + 11, "pv-ink", 12, "start"); });
  return { svg: s, W, H: y + 4 };
}

// C: your year, a ring of the next 12 months around you, every date on its month, jobs outside
function drawC(d: Data, phone: boolean, dates: PlanItem[]): Out {
  let s = "";
  const W = phone ? 340 : 1160, H = phone ? 640 : 860, hx = W / 2, hy = phone ? 250 : 430, R = phone ? 132 : 250, band = phone ? 24 : 34;
  const now = new Date(), m0 = now.getMonth();
  const MO = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const ang = (m: number) => (-90 + m * 30) * Math.PI / 180;
  const arc = (a0: number, a1: number, r: number) => `M ${hx + r * Math.cos(a0)} ${hy + r * Math.sin(a0)} A ${r} ${r} 0 0 1 ${hx + r * Math.cos(a1)} ${hy + r * Math.sin(a1)}`;
  if (!phone) d.jobs.forEach((j, i) => { const a = ([20, 65, 110, 155, 188][i] ?? 200) * Math.PI / 180, x = hx + 455 * Math.cos(a), y = hy + 345 * Math.sin(a), ex = hx + (R + band / 2) * Math.cos(a), ey = hy + (R + band / 2) * Math.sin(a);
    s += `<line x1="${ex}" y1="${ey}" x2="${x}" y2="${y}" style="stroke:${j.st === "pruned" ? "var(--line)" : `color-mix(in oklab, ${j.col} ${j.st === "liked" ? 100 : 45}%, var(--line))`}" stroke-width="${j.st === "liked" ? 5 : 2.5}" stroke-dasharray="${j.st === "pruned" ? "4 6" : "1 7"}" stroke-linecap="round"/>`;
    s += `<g${j.st === "pruned" ? ' class="pruned"' : ""}>${zone(x, y, 70, j.col, j.st)}${tagT("JOB", x, y - 38, j.col)}${node({ ...j, ic: "briefcase", name: j.t }, x, y - 8, 19, true)}${T(wrap(j.t, 14), x, y + 28, "pv-big", 12)}${T([j.st === "pruned" ? "Not for me" : j.pay], x, y + (wrap(j.t, 14).length > 1 ? 58 : 44), "pv-mut", 10.5)}</g>`; });
  s += `<circle cx="${hx}" cy="${hy}" r="${R}" fill="none" style="stroke:var(--line)" stroke-width="${band + 2}"/><circle cx="${hx}" cy="${hy}" r="${R}" fill="none" style="stroke:var(--surface)" stroke-width="${band}"/>`;
  s += `<path d="${arc(ang(0), ang(3), R)}" fill="none" style="stroke:color-mix(in oklab, var(--fox) 12%, var(--surface))" stroke-width="${band}"/>`;
  for (let i = 0; i < 12; i++) { const a0 = ang(i), am = ang(i + 0.5);
    s += `<line x1="${hx + (R - band / 2) * Math.cos(a0)}" y1="${hy + (R - band / 2) * Math.sin(a0)}" x2="${hx + (R + band / 2) * Math.cos(a0)}" y2="${hy + (R + band / 2) * Math.sin(a0)}" style="stroke:var(--line)" stroke-width="1.5"/>`;
    s += tagT(MO[(m0 + i) % 12], hx + R * Math.cos(am), hy + R * Math.sin(am) + 3.5, i < 3 ? "var(--fox-deep)" : "var(--faint)", phone ? 8 : 9.5); }
  s += pill(hx, hy - R - band / 2 - 12, "NOW", "var(--fox)", "var(--white)", phone ? 9 : 10, "middle");
  const ev = d.mid.filter((m) => m.ic === "calendar" || m.kind.startsWith("PROGRAM")).slice(0, phone ? 4 : 6);
  ev.forEach((m, i) => { const it = dates.find((x) => x.id === m.id.slice(2)); if (!it) return;
    const dt = new Date(it.by + "T12:00"), mm = (dt.getFullYear() - now.getFullYear()) * 12 + dt.getMonth() - m0 + (dt.getDate() - 1) / 31, a = ang(Math.max(0.05, mm)), x = hx + R * Math.cos(a), y = hy + R * Math.sin(a);
    const right = Math.cos(a) >= 0, lx = phone ? (right ? W - 4 : 4) : hx + (right ? 1 : -1) * (R + 90 + (i % 2) * 40), ly = phone ? 40 + i * 0 : hy - R - 40 + i * 52;
    const py = phone ? (y < hy ? 22 + i * 30 : H - 140 + i * 30) : ly, anchor = right ? "end" : "start";
    s += `<line x1="${x}" y1="${y}" x2="${phone ? (right ? W - 90 : 90) : lx}" y2="${py + 4}" style="stroke:color-mix(in oklab, ${m.col} 35%, transparent)" stroke-width="1.5"/>` + node(m, x, y, phone ? 10 : 13);
    s += tagT(m.kind, lx, py, m.col, phone ? 8.5 : 10, phone ? anchor : right ? "start" : "end") + T(wrap(m.name, phone ? 16 : 24, 1), lx, py + (phone ? 11 : 14), "pv-ink", phone ? 9.5 : 11, phone ? anchor : right ? "start" : "end"); });
  const core = phone ? d.steps : [...d.steps, ...d.mid.filter((m) => m.ic === "wrench" || m.kind.startsWith("CERT"))], orbit = phone ? 78 : 140;
  s += `<circle cx="${hx}" cy="${hy}" r="${R - band / 2 - (phone ? 6 : 34)}" style="fill:color-mix(in oklab, var(--fox) 4%, var(--surface))"/>`;
  core.forEach((n, i) => { const a = (-90 + (i * 360) / core.length) * Math.PI / 180, x = hx + orbit * Math.cos(a), y = hy + orbit * Math.sin(a); s += node(n, x, y, phone ? 14 : 17) + T(wrap(n.name, 13), x, y + (phone ? 25 : 31), "pv-ink", phone ? 9 : 10.5); });
  s += hub(hx, hy, phone ? 36 : 50, d, phone ? 15 : 20);
  if (phone) { let y = hy + R + band + 40; s += tagT("JOBS IT LEADS TO", 4, y, "var(--muted-text)", 9, "start"); y += 26;
    d.jobs.forEach((j) => { s += `<g${j.st === "pruned" ? ' class="pruned"' : ""}>${node({ ...j, ic: "briefcase", name: j.t }, 22, y, 14, true)}${T([j.t], 46, y - 1, "pv-big", 12, "start")}${T([jobLine(j)], 46, y + 13, "pv-mut", 10, "start")}</g>`; y += 46; });
    return { svg: s, W, H: y }; }
  return { svg: s, W, H };
}

// D: rings read from the middle out: 1 this semester, 2 get ready, 3 jobs; every label on its own tag
function drawD(d: Data, phone: boolean): Out {
  let s = "";
  const W = phone ? 340 : 1160, cx = W / 2, cy = phone ? 168 : 492, r1 = phone ? 164 : 192, r2 = 348, r3 = 484, sR = phone ? 98 : 120, mR = 270, f = phone ? 10 : 11;
  const band = (r: number, pct: number) => `<circle cx="${cx}" cy="${cy}" r="${r}" style="fill:color-mix(in oklab, var(--fox) ${pct}%, var(--surface));stroke:var(--line)" stroke-width="1.5"/>`;
  const bandLabel = (r: number, text: string, id: string, size: number) => `<path id="${id}" d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none"/><text font-size="${size}" class="pv-band"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${esc(text)}</textPath></text>`;
  if (!phone) s += band(r3, 0) + band(r2, 3) + bandLabel(r3 - 22, "3 · JOBS IT LEADS TO", "pvb3", 11.5) + bandLabel(r2 - 22, "2 · GET READY", "pvb2", 11.5);
  s += band(r1, 8) + bandLabel(r1 - (phone ? 16 : 22), "1 · THIS SEMESTER", "pvb1", phone ? 9.5 : 11.5);
  const mid = d.mid.slice(0, 9);
  if (!phone) mid.forEach((m, i) => { const a = (-60 + (i * 300) / Math.max(1, mid.length - 1)) * Math.PI / 180, x = cx + mR * Math.cos(a), y = cy + mR * Math.sin(a); s += node(m, x, y, 18) + tagBox(x, y + 23, wrap(m.name, 16), { kind: m.kind, kindCol: m.col, size: f }); });
  d.steps.forEach((n, i) => { const a = ([180, 0, 90][i] ?? 90) * Math.PI / 180, x = cx + sR * Math.cos(a), y = cy + sR * Math.sin(a) - (i < 2 ? 14 : 0), nr = phone ? 15 : 18;
    s += node(n, x, y, nr + 1) + `<circle cx="${x + nr * 0.8}" cy="${y - nr * 0.8}" r="${phone ? 6.5 : 8}" style="fill:${n.st === "next" ? "var(--fox)" : "var(--ink)"}"/><text x="${x + nr * 0.8}" y="${y - nr * 0.8 + 3.5}" font-size="${phone ? 8.5 : 10}" text-anchor="middle" style="fill:var(--white);font-weight:800">${i + 1}</text>`;
    s += tagBox(x, y + nr + 6, wrap(n.name, phone ? 13 : 16), n.st === "next" ? { kind: "START HERE", kindCol: "var(--fox-deep)", size: f, stroke: "var(--fox)", fill: "color-mix(in oklab, var(--fox) 8%, var(--surface))" } : { size: f }); });
  s += `<circle cx="${cx}" cy="${cy}" r="${phone ? 36 : 50}" style="fill:var(--surface);stroke:var(--fox)" stroke-width="2.5"/>` + T(["You"], cx, cy - (phone ? 2 : 4), "pv-big", phone ? 14 : 19) + T([d.year, d.field].map((x) => wrap(x, 11, 1)[0]), cx, cy + (phone ? 9 : 13), "pv-mut", phone ? 8 : 10.5);
  const job = (x: number, y: number, j: Job, sc = 1) => `<g${j.st === "pruned" ? ' class="pruned"' : ""}>${node({ ...j, ic: "briefcase", name: j.t }, x, y, 21 * sc, true)}${tagBox(x, y + 26 * sc, wrap(j.t, 20, 1), { kind: jobKind(j), kindCol: j.col, size: phone ? 10 : 11.5, strong: true, stroke: j.st === "liked" ? j.col : "var(--line)" })}</g>`;
  if (!phone) { d.jobs.forEach((j, i) => { const a = (-50 + (i * 280) / Math.max(1, d.jobs.length - 1)) * Math.PI / 180; s += job(cx + 418 * Math.cos(a), cy + 418 * Math.sin(a) - 16, j); }); return { svg: s, W, H: cy + r3 + 6 }; }
  const g = cy + r1 + 18, gh = Math.ceil(mid.length / 3) * 84 + 40;
  s += `<rect x="2" y="${g}" width="${W - 4}" height="${gh}" rx="22" style="fill:color-mix(in oklab, var(--fox) 3%, var(--surface));stroke:var(--line)" stroke-width="1.5"/>` + tagT("2 · GET READY", cx, g + 22, "var(--muted-text)", 9.5);
  mid.forEach((m, i) => { const x = 58 + (i % 3) * 112, y = g + 56 + Math.floor(i / 3) * 84; s += node(m, x, y, 14) + tagBox(x, y + 19, wrap(m.name, 16, 1), { kind: m.kind.replace("PROGRAM · ", "PROG · ").replace("CERTIFICATE", "CERT").replace("SKILL · HAVE IT", "SKILL ✓"), kindCol: m.col, size: 9.5 }); });
  const top = g + gh + 14, rows = Math.ceil(d.jobs.length / 2);
  s += `<rect x="2" y="${top}" width="${W - 4}" height="${rows * 86 + 40}" rx="22" style="fill:var(--surface);stroke:var(--line)" stroke-width="1.5"/>` + tagT("3 · JOBS IT LEADS TO", cx, top + 22, "var(--muted-text)", 9.5);
  d.jobs.forEach((j, i) => { const last = i === d.jobs.length - 1 && d.jobs.length % 2 === 1; s += job(last ? cx : [88, 252][i % 2], top + 52 + Math.floor(i / 2) * 86, j, 0.8); });
  return { svg: s, W, H: top + rows * 86 + 46 };
}

const TITLE: Record<"A" | "B" | "C" | "D", [string, string]> = {
  A: ["Your path map", "Start with the orange circle. The middle is you this semester; each circle around you is a job, your dates or programs."],
  B: ["Your path", "Start on the left. Each stop is a step, the dates are when, and the road ends at the jobs it leads to."],
  C: ["Your year", "You're in the middle. The ring is the next 12 months with every date on it; the jobs sit outside."],
  D: ["Your path map", "Read it from the middle out: what to do now, how to get ready, and the jobs it all leads to."],
};
const stepIc = (t: string) => (/internship/i.test(t) ? "briefcase" : /talk|person/i.test(t) ? "message-circle" : /resume/i.test(t) ? "file-text" : "bookmark");
const CAT: Record<PlanItem["kind"], Task["category"]> = { season: "Apply", program: "Apply", step: "Prepare", summer: "Apply", intl: "Prepare", lastmile: "Prepare" };

export function PathVersionMap({ v, core, clusters, dates, field, year, task, add }: {
  v: Exclude<PathVersion, "live" | "E" | "F" | "G">; core: WheelNode[]; clusters: WheelCluster[]; dates: PlanItem[]; field: string; year: string;
  task: (title: string) => Task | undefined; add: (title: string, why: string, category: Task["category"], due: string) => unknown;
}) {
  const phone = useMedia(PHONE_QUERY);
  const [sel, setSel] = useState<string>();
  const today = new Date().toISOString().slice(0, 10), soon = dates.filter((d) => d.by >= today), shown = soon.slice(0, 5);
  const datePanel = (it: PlanItem): ReactNode => { const t = task(it.title); return <>
    <span className="pt-kick">{it.kind === "program" ? "Program" : "Date"} · by {planDay(it.by)}</span><h3>{it.title}</h3><p>{it.why}</p>
    <div className="pt-acts">{it.link && <button className="btn btn-ghost btn-sm" onClick={() => go(it.link!)} data-testid="button-pv-go">{it.link.startsWith("/resume") ? "Open resume" : "See openings"}</button>}
      {t?.due ? <span className="dp-on"><Check /> On your calendar</span> : <button className="btn btn-secondary btn-sm" onClick={() => add(it.title, it.why, CAT[it.kind], it.by)} data-testid="button-pv-add"><CalendarPlus /> Add to calendar</button>}</div>
    {it.source && <a className="pt-src" href={it.source} target="_blank" rel="noreferrer">Source</a>}</> };
  const panels = new Map<string, ReactNode>([...core, ...clusters.flatMap((c) => [c.head, ...c.kids])].map((n) => [n.id, n.panel]));
  shown.forEach((it) => panels.set("d:" + it.id, datePanel(it)));
  const short = (it: PlanItem) => it.kind === "program" ? it.title.split(": ").slice(1).join(": ").replace(/ Program$/, "") || it.title : it.title.replace(/^Apply to your first /, "Apply to ").replace(/ banking and finance/, "");
  const d: Data = {
    year, field, more: Math.max(0, soon.length - shown.length),
    steps: core.filter((n) => n.id.startsWith("s:")).map((n) => ({ id: n.id, name: n.name || n.short || n.label, kind: "", ic: stepIc(n.label), col: "var(--ink)", st: n.state })),
    mid: [...shown.map((it): Item => ({ id: "d:" + it.id, name: short(it), kind: (it.kind === "program" ? "PROGRAM · " : "") + planDay(it.by).toUpperCase(), ic: it.kind === "program" ? "award" : "calendar", col: it.kind === "program" ? "var(--gem-teal)" : "var(--ink)", st: task(it.title)?.done ? "done" : "open" })),
      ...core.filter((n) => !n.id.startsWith("s:")).map((n): Item => ({ id: n.id, name: n.name || n.label, kind: n.id.startsWith("c:") ? "CERTIFICATE" : n.state === "done" ? "SKILL · HAVE IT" : "SKILL", ic: n.id.startsWith("c:") ? "award" : "wrench", col: "var(--ink)", st: n.state }))],
    jobs: clusters.map((c) => ({ id: c.head.id, t: c.head.short || c.head.label, pay: (c.head.sub || "").split(" · ")[0], col: c.gem, st: c.head.state })),
  };
  const out = v === "A" ? drawA(d, phone, clusters) : v === "B" ? drawB(d, phone) : v === "C" ? drawC(d, phone, dates) : drawD(d, phone);
  const pickAt = (e: MouseEvent | KeyboardEvent) => { const id = (e.target as Element).closest("[data-id]")?.getAttribute("data-id"); if (id && panels.has(id)) setSel(id); };
  const picked = sel && panels.get(sel);
  return (
    <section className="card pt pv" aria-labelledby="pv-title" data-testid="path-version-map">
      <div className="pt-head"><div><h2 id="pv-title">{TITLE[v][0]}</h2><p className="mp-lead">{TITLE[v][1]} Tap anything.</p></div></div>
      <div className={"pv-body" + (picked ? " has-panel" : "")}>
        <div className="pv-stage" data-no-glide onClick={pickAt} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickAt(e); } }}>
          <svg viewBox={`0 0 ${out.W} ${out.H}`} role="group" aria-label={TITLE[v][0]} dangerouslySetInnerHTML={{ __html: out.svg }} />
        </div>
        {picked && <aside key={sel} className="pt-panel" aria-live="polite" data-testid="path-version-panel">{picked}<button className="pt-back" onClick={() => setSel(undefined)} data-testid="button-pv-close">Close</button></aside>}
      </div>
    </section>
  );
}
