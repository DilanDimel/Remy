// My Path, three new directions for Dilan to pick from (Dec 19 site test: "I see the vision, but it looks plain", "I don't
// want people to keep scrolling", "words with nothing behind them"). Owners only, behind the version switch:
//   E · Itinerary: from you to the job, like a ticket, then Now / Next / Later.
//   F · Trail: one rising trail from today to the job, every date a stop on it.
//   G · Board: one column per term.
// Each fits one screen, puts the next step, the dates and the jobs in one picture, and uses real words and numbers
// instead of small icon circles. Everything comes from the student's real plan (same data as the live map).
import { useState, type CSSProperties, type ReactNode } from "react";
import { ArrowRight, CalendarPlus, Check, Flag, GraduationCap } from "lucide-react";
import { planDay, type PlanItem } from "@shared/datedPlan";
import type { Task } from "@shared/types";
import { go } from "../lib/router";
import { useYears } from "../lib/store";
import { PHONE_QUERY, useMedia } from "../hooks/use-mobile";
import type { WheelCluster, WheelNode } from "./PathWheel";

export type NewVersion = "E" | "F" | "G";
type Step = { title: string; short?: string; why: string; act?: { label: string; run: () => void } };
type Job = { title: string; wage?: number | null; change?: number | null; openings?: number | null; education?: string };
type Later = { year: number; what: string; optional?: boolean };
type Props = {
  v: NewVersion; who: { initial: string; year: string; field: string; school: string; grad: string };
  steps: Step[]; next?: Step; dates: PlanItem[]; later: Later[]; jobs: Job[]; skills: { name: string; has: boolean }[];
  core: WheelNode[]; clusters: WheelCluster[];
  task: (title: string) => Task | undefined; add: (title: string, why: string, category: Task["category"], due: string) => unknown; toggle: (title: string, why: string) => void;
};

/** "First year", "Sophomore year"… from the student's own year names (a two-year college has no junior year). */
const longYears = (ys: readonly string[]) => ys.map((y) => y === "First-year" ? "First year" : /^(Sophomore|Junior|Senior)$/.test(y) ? y + " year" : y);
const money = (n?: number | null) => (n ? `$${Math.round(n / 1000)}K` : "");
const shortJob = (t: string) => t.replace(/,? except .*/i, "").replace(/^(\w+) and \w+ (\w+)$/, "$1 $2").replace(/,? and .*/i, "").replace(/s$/, "");
const term = (iso: string) => { const [y, m] = iso.split("-").map(Number); return `${m <= 5 ? "Spring" : m <= 8 ? "Summer" : "Fall"} ${y}`; };
const tidy = (it: PlanItem) => (it.kind === "program" ? it.title.split(": ").slice(1).join(": ") || it.title : it.title.replace(/^Apply to your first /, "Apply to "));
const cut = (s: string) => s.split(/[;(]| — /)[0].trim();

/** One row everywhere: a date or a tick, the words, and (when open) why plus its actions. */
function Row({ when, title, done, open, onOpen, tone, children }: { when?: string; title: string; done?: boolean; open?: boolean; onOpen?: () => void; tone?: string; children?: ReactNode }) {
  return (
    <li className={"pn-row" + (open ? " open" : "") + (done ? " done" : "")} style={tone ? ({ "--k": tone } as CSSProperties) : undefined}>
      <button type="button" onClick={onOpen} aria-expanded={!!open} data-testid="button-pn-row">
        <span className="pn-when">{done ? <Check aria-hidden="true" /> : when}</span><b>{title}</b>
      </button>
      {open && children && <div className="pn-more">{children}</div>}
    </li>
  );
}

export function PathNew({ v, who, steps, next, dates, later, jobs, skills, core, clusters, task, add, toggle }: Props) {
  const YEAR = longYears(useYears());
  const phone = useMedia(PHONE_QUERY);
  const today = new Date().toISOString().slice(0, 10);
  const soon = dates.filter((d) => d.by >= today).sort((a, b) => a.by.localeCompare(b.by));
  const liked = clusters.findIndex((c) => c.head.state === "liked");
  const [dest, setDest] = useState(liked < 0 ? 0 : liked);
  const [open, setOpen] = useState<string>(next ? "s:" + next.title : "");
  const [seg, setSeg] = useState(0);
  const job = jobs[dest], gem = clusters[dest]?.gem || "var(--fox)";
  const all = [...core, ...clusters.flatMap((c) => [c.head, ...c.kids])];
  const won = all.filter((n) => n.state === "done" || n.state === "liked").length, pct = Math.round((won / Math.max(1, all.length)) * 100);
  const isDone = (t: string) => !!task(t)?.done;
  const flip = (id: string) => setOpen(open === id ? "" : id);

  const stepMore = (s: Step) => <>
    <p>{s.why}</p>
    <div className="pn-acts">
      {s.act && !isDone(s.title) && <button className={"btn btn-sm " + (s === next ? "btn-primary" : "btn-secondary")} onClick={s.act.run} data-testid="button-pn-act">{s.act.label} <ArrowRight /></button>}
      <button className="btn btn-ghost btn-sm" onClick={() => toggle(s.title, s.why)} data-testid="button-pn-done"><Check /> {isDone(s.title) ? "Mark not done" : "Mark done"}</button>
    </div></>;
  const dateMore = (it: PlanItem) => { const t = task(it.title); return <>
    <p>{it.why}{it.sure === false && " Last year's dates: check the site."}</p>
    <div className="pn-acts">
      {it.link && <button className="btn btn-secondary btn-sm" onClick={() => go(it.link!)} data-testid="button-pn-go">{it.link.startsWith("/opportunities") ? "See openings" : "Open"} <ArrowRight /></button>}
      {t?.due ? <span className="dp-on"><Check /> On your calendar</span> : <button className="btn btn-ghost btn-sm" onClick={() => add(it.title, it.why, it.kind === "step" ? "Prepare" : "Apply", it.by)} data-testid="button-pn-add"><CalendarPlus /> Add to calendar</button>}
    </div></>; };
  const hue = (it: PlanItem) => (it.kind === "program" ? "var(--gem-violet)" : it.kind === "summer" ? "var(--gem-teal)" : it.kind === "season" ? "var(--gem-blue)" : "var(--gem-gold)");

  const nowRows = steps.map((s, i) => <Row key={s.title} when={String(i + 1)} title={s.title} done={isDone(s.title)} open={open === "s:" + s.title} onOpen={() => flip("s:" + s.title)} tone="var(--fox)">{stepMore(s)}</Row>);
  const dateRows = (list: PlanItem[]) => list.map((it) => <Row key={it.id} when={planDay(it.by)} title={tidy(it)} done={isDone(it.title)} open={open === it.id} onOpen={() => flip(it.id)} tone={hue(it)}>{dateMore(it)}</Row>);
  const laterRows = later.map((s) => <Row key={s.what} when={YEAR[s.year].replace(" year", "")} title={cut(s.what) + (s.optional ? " (optional)" : "")} />);
  const skillRow = !!skills.length && <div className="pn-skills" aria-label="Skills these jobs ask for">{skills.map((s) => <span key={s.name} className={s.has ? "has" : ""}>{s.has ? <Check aria-hidden="true" /> : <i aria-hidden="true" />}{s.name.replace(/^Microsoft /, "")}</span>)}</div>;
  const destPick = (
    <div className="pn-dests" role="group" aria-label="Where it leads">
      {jobs.map((j, i) => <button key={j.title} type="button" aria-pressed={i === dest} onClick={() => setDest(i)} style={{ "--k": clusters[i]?.gem } as CSSProperties} data-testid="button-pn-dest"><i aria-hidden="true" />{shortJob(j.title)}<small>{money(j.wage)}</small></button>)}
    </div>
  );
  const facts = job && (
    <div className="pn-facts">
      <div><b>{money(job.wage) || "?"}</b><small>median pay a year</small></div>
      <div><b>{job.change ? `${job.change > 0 ? "+" : ""}${job.change}%` : "Flat"}</b><small>jobs by 2035</small></div>
      <div><b>{job.openings ? Math.round(job.openings * 1000).toLocaleString("en-US") : "?"}</b><small>openings a year</small></div>
    </div>
  );
  const jobActs = job && (
    <div className="pn-acts">
      <button className="btn btn-secondary btn-sm" onClick={() => go(`/opportunities?role=${encodeURIComponent(job.title)}`)} data-testid="button-pn-openings">See {shortJob(job.title).toLowerCase()} openings <ArrowRight /></button>
    </div>
  );

  // ── E · Itinerary ─────────────────────────────────────────────────────────────────────────────────────────────────
  if (v === "E") {
    const cols: [string, string, ReactNode][] = [
      ["Now", "this month", <><ol className="pn-list">{nowRows}</ol>{skillRow}</>],
      ["Next", soon[0] ? term(soon[0].by).toLowerCase() : "coming up", <ol className="pn-list">{dateRows(soon.slice(0, phone ? 5 : 6))}</ol>],
      ["Later", `to ${who.grad || "graduation"}`, <ol className="pn-list">{laterRows}<Row when={who.grad.split(" ")[0] || "Then"} title={`Graduate, start as ${/^[aeiou]/i.test(shortJob(job?.title || "")) ? "an" : "a"} ${shortJob(job?.title || "new hire").toLowerCase()}`} tone={gem} /></ol>],
    ];
    return (
      <section className="pn pn-e" style={{ "--gem": gem } as CSSProperties} data-testid="path-new-E">
        <div className="pn-ticket">
          <div className="pn-end"><small>From</small><b>{who.year}, {who.field}</b><span>{who.school}{who.grad && ` · class of ${who.grad}`}</span></div>
          <div className="pn-track" role="img" aria-label={`${won} of ${all.length} steps done`}>
            <span className="pn-you" style={{ left: `${Math.max(4, pct)}%` }}>{who.initial}</span>
            <i style={{ width: `${Math.max(4, pct)}%` }} />
            <small><b>{won}</b> of {all.length} steps done</small>
          </div>
          <div className="pn-end pn-to"><small>To</small><b>{job ? shortJob(job.title) : "Your first job"}</b>{facts}</div>
          {destPick}
        </div>
        {phone
          ? <div className="pn-cols one"><div className="pn-seg" role="tablist">{cols.map(([h, s], i) => <button key={h} role="tab" aria-selected={seg === i} onClick={() => setSeg(i)} data-testid="tab-pn-seg">{h}<small>{s}</small></button>)}</div><div className="pn-col">{cols[seg][2]}</div></div>
          : <div className="pn-cols">{cols.map(([h, s, body]) => <div key={h} className="pn-col"><h3>{h} <small>{s}</small></h3>{body}</div>)}</div>}
      </section>
    );
  }

  // ── G · Board ─────────────────────────────────────────────────────────────────────────────────────────────────────
  if (v === "G") {
    const terms = [...new Set(soon.map((d) => term(d.by)))].slice(0, 2);
    const cols: [string, ReactNode][] = [
      ["This month", <><ol className="pn-list">{nowRows}</ol>{skillRow}</>],
      ...terms.map((t): [string, ReactNode] => [t, <ol className="pn-list">{dateRows(soon.filter((d) => term(d.by) === t).slice(0, 5))}</ol>]),
      ...[...new Set(later.map((s) => s.year))].slice(0, 2).map((y): [string, ReactNode] => [YEAR[y], <ol className="pn-list">{later.filter((s) => s.year === y).map((s) => <Row key={s.what} title={cut(s.what) + (s.optional ? " (optional)" : "")} />)}</ol>]),
    ];
    return (
      <section className="pn pn-g" style={{ "--gem": gem } as CSSProperties} data-testid="path-new-G">
        <div className="pn-bar">
          <span className="pn-you">{who.initial}</span>
          <div className="pn-bar-t"><b>{who.year} to {job ? shortJob(job.title).toLowerCase() : "your first job"}</b><span className="pn-meter"><i style={{ width: `${Math.max(4, pct)}%` }} /></span><small>{won} of {all.length} steps done</small></div>
          {destPick}
        </div>
        <div className="pn-board">
          {cols.map(([h, body], i) => <div key={h} className={"pn-col" + (i === 0 ? " now" : "")}><h3>{h}</h3>{body}</div>)}
          <div className="pn-col pn-goal"><h3>{who.grad || "After college"}</h3><GraduationCap aria-hidden="true" /><b>{job ? shortJob(job.title) : "Your first job"}</b>{facts}{jobActs}</div>
        </div>
      </section>
    );
  }

  // ── F · Trail ─────────────────────────────────────────────────────────────────────────────────────────────────────
  type Stop = { id: string; when: string; title: string; band: string; tone: string; done?: boolean; more?: ReactNode };
  const stops: Stop[] = [
    ...soon.slice(0, phone ? 3 : 5).map((it): Stop => ({ id: it.id, when: planDay(it.by), title: tidy(it), band: term(it.by), tone: hue(it), done: isDone(it.title), more: dateMore(it) })),
    ...later.slice(0, phone ? 2 : 3).map((s): Stop => ({ id: "l:" + s.what, when: YEAR[s.year].replace(" year", ""), title: cut(s.what), band: YEAR[s.year], tone: "var(--ink)" })),
  ];
  const sel = stops.find((s) => s.id === open);
  const nowOpen = !sel;
  if (phone) return (
    <section className="pn pn-f phone" style={{ "--gem": gem } as CSSProperties} data-testid="path-new-F">
      <ol className="pn-vtrail">
        <li className="you"><span className="pn-you">{who.initial}</span><div><small>Today · {won} of {all.length} done</small><b>{next ? next.title : "You're caught up for now"}</b>{next && stepMore(next)}</div></li>
        {stops.map((s) => <li key={s.id} style={{ "--k": s.tone } as CSSProperties} className={s.done ? "done" : ""}><span className="pn-dot" /><button type="button" onClick={() => flip(s.id)} aria-expanded={open === s.id}><small>{s.when}</small><b>{s.title}</b></button>{open === s.id && s.more && <div className="pn-more">{s.more}</div>}</li>)}
        <li className="top"><span className="pn-dot"><Flag aria-hidden="true" /></span><div><small>{who.grad || "After college"}</small><b>{job ? shortJob(job.title) : "Your first job"}</b>{facts}</div></li>
      </ol>
      {destPick}
    </section>
  );
  // Desktop: stops sit on one rising line; words go above and below in turn so they never collide.
  const N = stops.length + 2, W = 1000, H = 400;
  const at = (i: number): [number, number] => [70 + (i * (W - 190)) / (N - 1), H - 96 - (i * (H - 210)) / (N - 1) - (i % 2 ? 14 : 0)];
  const pts = Array.from({ length: N }, (_, i) => at(i));
  const line = pts.map(([x, y], i) => { if (!i) return `M${x},${y}`; const [px, py] = pts[i - 1], mx = (px + x) / 2; return `C${mx},${py} ${mx},${y} ${x},${y}`; }).join(" ");
  const bands = stops.reduce<{ name: string; from: number; to: number }[]>((b, s, i) => { const last = b[b.length - 1]; if (last && last.name === s.band) last.to = i + 1; else b.push({ name: s.band, from: i + 1, to: i + 1 }); return b; }, []);
  const pos = (i: number): CSSProperties => ({ left: `${(pts[i][0] / W) * 100}%`, top: `${(pts[i][1] / H) * 100}%` });
  return (
    <section className="pn pn-f" style={{ "--gem": gem } as CSSProperties} data-testid="path-new-F">
      <div className="pn-stage">
        {bands.map((b) => <span key={b.name} className="pn-band" style={{ left: `${((pts[b.from][0] - 52) / W) * 100}%`, width: `${((pts[b.to][0] - pts[b.from][0] + 104) / W) * 100}%` }}>{b.name}</span>)}
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true"><path d={line} className="pn-path" /><path d={`M${pts[0][0]},${pts[0][1]} C${(pts[0][0] + pts[1][0]) / 2},${pts[0][1]} ${(pts[0][0] + pts[1][0]) / 2},${pts[1][1]} ${pts[1][0]},${pts[1][1]}`} className="pn-path walked" style={{ strokeDasharray: `${pct} ${100 - pct}` }} pathLength={100} /></svg>
        <button type="button" className={"pn-stop you" + (nowOpen ? " sel" : "")} style={pos(0)} onClick={() => setOpen("")} data-testid="button-pn-you"><span className="pn-you">{who.initial}</span><small>Today</small><b>{who.year}</b></button>
        {stops.map((s, i) => <button key={s.id} type="button" className={"pn-stop" + ((i + 1) % 2 ? " up" : "") + (open === s.id ? " sel" : "") + (s.done ? " done" : "")} style={{ ...pos(i + 1), "--k": s.tone } as CSSProperties} onClick={() => setOpen(s.id)} aria-pressed={open === s.id} data-testid="button-pn-stop"><span className="pn-dot">{s.done && <Check aria-hidden="true" />}</span><small>{s.when}</small><b>{s.title}</b></button>)}
        <div className="pn-summit" style={pos(N - 1)}><span className="pn-dot"><Flag aria-hidden="true" /></span><small>{who.grad || "After college"}</small><b>{job ? shortJob(job.title) : "Your first job"}</b><span>{job && `${money(job.wage)} median pay`}</span></div>
      </div>
      <div className="pn-under">
        <div className="pn-detail" aria-live="polite">
          {sel ? <><span className="pn-kick" style={{ color: sel.tone }}>{sel.band} · {sel.when}</span><h3>{sel.title}</h3>{sel.more || <p>A step for later. It moves onto your trail with a date when its year comes.</p>}</>
            : next ? <><span className="pn-kick">Your next step · {won} of {all.length} done</span><h3>{next.title}</h3>{stepMore(next)}</>
            : <><span className="pn-kick">Today</span><h3>You're caught up for now</h3><p>Tap any stop on the trail to see what it takes.</p></>}
        </div>
        <div className="pn-where"><span className="pn-kick">Where it leads</span>{destPick}{facts}</div>
      </div>
    </section>
  );
}
