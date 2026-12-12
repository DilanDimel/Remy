// My Path circle (Dec 12, Julio's idea, owners-only behind the `circle` switch): "a circle and it's just you … around it
// all the jobs you might get with your major. Click one and that job goes into the middle and shows everything connected
// to it: certification, skills, and how to get it. Then you can click back and pick another." Two levels, never more:
// you plus the jobs, then one job plus what it takes (shared/pathCircle.ts, which the app uses too). Back is a button,
// the browser's back and Escape. A ring on wide screens; on phones the middle sits on top with a 2-column grid under it.
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Award, Briefcase, Check, GraduationCap, ThumbsDown, ThumbsUp, Users, Wrench } from "lucide-react";
import { circleTiles, type CircleTile } from "@shared/pathCircle";
import type { Road } from "@shared/roads";
import { shortJob } from "@shared/words";
import type { Task } from "@shared/types";
import { api } from "../lib/store";
import { go } from "../lib/router";
import type { Occ } from "./DailyPath";

type Duties = { duties: string[]; dutiesSource: { url: string } | null };
const ICON = { duty: Briefcase, cert: Award, skill: Wrench, degree: GraduationCap };
const KICK = { duty: "What you'd do", cert: "A certificate that fits this job", skill: "A skill these postings ask for", degree: "The degree people start with" };
const payOf = (w: number | null) => (w ? `$${Math.round(w / 1000)}K a year` : "Pay not listed");
/** Spots around the middle, as % of the ring box: the first straight up, the rest evenly spaced clockwise. */
const spot = (i: number, n: number) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return { x: 50 + 37 * Math.cos(a), y: 50 + 39 * Math.sin(a) }; };

export function PathCircle({ strip, jobs, field, year, road, about, has, inCollege, school, liked, passed, rate, task, add, toggle }: { strip?: React.ReactNode;
  jobs: Occ[]; field: string; year: string; road?: Road; about: string; has: (name: string) => boolean; inCollege: boolean; school: string;
  liked: string[]; passed: string[]; rate: (title: string, v: "yes" | "no") => void;
  task: (title: string) => Task | undefined; add: (title: string, why: string, category: Task["category"]) => void; toggle: (title: string, why: string) => void;
}) {
  const [soc, setSoc] = useState<string>();
  const [tile, setTile] = useState<string>();
  const [duties, setDuties] = useState<Record<string, Duties | null>>({});
  const pushed = useRef(false);
  const mid = useRef<HTMLHeadingElement>(null);
  const job = jobs.find((j) => j.soc === soc);

  useEffect(() => {
    if (!soc || soc in duties) return;
    api<Duties>("GET", `/api/occupation/${encodeURIComponent(soc)}`).then((d) => setDuties((m) => ({ ...m, [soc]: d })), () => setDuties((m) => ({ ...m, [soc]: null })));
  }, [soc]);
  // The browser's back button closes the job, like Back to you. One listener for the component's life: the router's own
  // popstate listener re-renders the page mid-event, and a listener swapped during that event never hears it.
  const closeRef = useRef<() => void>(() => {});
  useEffect(() => {
    const on = () => { if (pushed.current) { pushed.current = false; closeRef.current(); } };
    window.addEventListener("popstate", on);
    return () => window.removeEventListener("popstate", on);
  }, []);
  useEffect(() => { if (soc) mid.current?.focus({ preventScroll: true }); }, [soc]);

  const open = (s: string) => {
    setSoc(s); setTile(undefined);
    if (!pushed.current) { history.pushState(history.state, "", location.href); pushed.current = true; }
  };
  function close() {
    const was = soc;
    setSoc(undefined); setTile(undefined);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-circle-job="${was}"]`)?.focus({ preventScroll: true }));
  }
  closeRef.current = close;
  const back = () => (pushed.current ? history.back() : close());
  const onKey = (e: React.KeyboardEvent) => { if (e.key === "Escape" && soc) { e.preventDefault(); back(); } };

  const d = soc ? duties[soc] : undefined;
  const tiles: CircleTile[] = job ? circleTiles(job, { road, about, duties: d?.duties, has, inCollege }) : [];
  const done = (t: CircleTile) => !!t.have || (!!t.step && !!task(t.step)?.done);
  const picked = tiles.find((t) => t.id === tile);
  const kept = job && liked.includes(job.title), set = job && passed.includes(job.title);
  const one = job ? shortJob(job.title).toLowerCase().replace(/s$/, "") : "";

  const items = job
    ? tiles.map((t, i) => { const Icon = done(t) ? Check : ICON[t.kind], p = spot(i, tiles.length);
      return (
        <button key={t.id} className={`mpc-tile k-${t.kind}` + (done(t) ? " done" : "") + (t.id === tile ? " sel" : "")} style={{ "--x": `${p.x}%`, "--y": `${p.y}%`, "--i": i } as React.CSSProperties}
          aria-pressed={t.id === tile} onClick={() => setTile(t.id === tile ? undefined : t.id)} data-testid={`button-circle-${t.kind}`}>
          <Icon aria-hidden="true" /><b>{t.label}</b><small>{done(t) && t.kind !== "skill" ? "Done" : t.sub}</small>
        </button>
      ); })
    : jobs.map((j, i) => { const p = spot(i, jobs.length), k = liked.includes(j.title), no = passed.includes(j.title);
      return (
        <button key={j.soc} className={"mpc-tile mpc-job" + (k ? " kept" : no ? " off" : "")} style={{ "--x": `${p.x}%`, "--y": `${p.y}%`, "--i": i } as React.CSSProperties}
          onClick={() => open(j.soc)} data-circle-job={j.soc} aria-label={`${j.title}, ${payOf(j.wage)}${k ? ", sounds like you" : no ? ", not for you" : ""}. See what it takes.`} data-testid="button-circle-job">
          {k && <Check aria-hidden="true" />}<b>{shortJob(j.title)}</b><small>{no ? "Not for me" : payOf(j.wage)}</small>
        </button>
      ); });

  return (
    <section className={"card mpc" + (job ? " is-open" : "")} aria-labelledby="mpc-title" onKeyDown={onKey} data-testid="path-circle">
      <div className="mpc-head">
        <div>
          <h2 id="mpc-title">{job ? "What it takes" : "You and your jobs"}</h2>
          <p className="mp-lead">{job ? "Everything around the middle is part of getting this job. Tap any to see how to get it." : `You're in the middle. Around you are jobs ${field} leads to. Tap any to look closer.`}</p>
        </div>
        {job && <button className="btn btn-secondary btn-sm" onClick={back} data-testid="button-circle-back"><ArrowLeft /> Back to you</button>}
      </div>
      {!job && strip}
      <div className="mpc-stage">
        <div className="mpc-ring" key={soc || "you"} role="group" aria-label={job ? `${job.title} and what it takes` : "You and the jobs your major leads to"}>
          <svg className="mpc-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {(job ? tiles : jobs).map((_, i, a) => { const p = spot(i, a.length); return <line key={i} x1="50" y1="50" x2={p.x} y2={p.y} />; })}
          </svg>
          <div className="mpc-core" data-testid="circle-middle">
            {job ? <>
              <h3 ref={mid} tabIndex={-1}>{shortJob(job.title)}</h3>
              <span>{payOf(job.wage)}{job.change ? ` · ${job.change > 0 ? "+" : ""}${job.change}% by 2035` : ""}</span>
            </> : <>
              <h3>You</h3>
              <span>{[year, field].filter(Boolean).join(" · ")}</span>
            </>}
          </div>
          {items}
        </div>
      </div>
      {!jobs.length && <p className="mpc-none" data-testid="text-circle-none">Remy is still finding the jobs for {field}. Pick a field in the menu above to look around meanwhile.</p>}
      {job && (
        <div className="mpc-acts mp-like" role="group" aria-label={`Does ${job.title} sound like you?`}>
          <button className={"btn btn-sm " + (kept ? "btn-primary" : "btn-secondary")} aria-pressed={!!kept} onClick={() => rate(job.title, "yes")} data-testid="button-circle-like"><ThumbsUp /> Sounds like me</button>
          <button className={"btn btn-ghost btn-sm" + (set ? " off" : "")} aria-pressed={!!set} onClick={() => rate(job.title, "no")} data-testid="button-circle-unlike"><ThumbsDown /> Not for me</button>
          <button className="btn btn-ghost btn-sm" onClick={() => go(`/opportunities?role=${encodeURIComponent(job.title)}`)} data-testid="button-circle-openings">See openings</button>
          <button className="btn btn-ghost btn-sm" onClick={() => window.open(`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent([shortJob(job.title), school].filter(Boolean).join(" "))}`, "_blank", "noopener,noreferrer")} data-testid="button-circle-meet"><Users /> Talk to {/^[aeiou]/.test(one) ? "an" : "a"} {one}</button>
        </div>
      )}
      {picked && (
        <div className="pt-panel mpc-panel" key={picked.id} data-testid="circle-panel">
          <span className="pt-kick">{KICK[picked.kind]}</span>
          <h3>{picked.title}</h3>
          <p>{picked.how}</p>
          {picked.step && !picked.have && <div className="pt-acts">
            {picked.kind === "cert" && picked.source && <a className="btn btn-secondary btn-sm" href={picked.source} target="_blank" rel="noreferrer" data-testid="link-circle-cert"><Award /> See how to get it</a>}
            {!task(picked.step) && <button className="btn btn-secondary btn-sm" onClick={() => add(picked.step!, `For ${shortJob(job!.title).toLowerCase()}`, "Prepare")} data-testid="button-circle-add">Add to my plan</button>}
            <button className="btn btn-ghost btn-sm" onClick={() => toggle(picked.step!, `For ${shortJob(job!.title).toLowerCase()}`)} data-testid="button-circle-done">{task(picked.step)?.done ? "Mark not done" : <><Check /> I've done it</>}</button>
          </div>}
          {picked.source && picked.kind !== "cert" && <span className="pt-src">Source: {picked.kind === "duty" && d?.dutiesSource ? <a href={d.dutiesSource.url} target="_blank" rel="noreferrer">{picked.source}</a> : picked.source}</span>}
        </div>
      )}
      <p className="sr-only" aria-live="polite">{job ? `${job.title} is in the middle, with ${tiles.length} things it takes. Press Escape or Back to you to pick another job.` : ""}</p>
      <span className="pt-src mpc-src">Jobs and pay: U.S. Bureau of Labor Statistics. What you'd do: O*NET.</span>
    </section>
  );
}
