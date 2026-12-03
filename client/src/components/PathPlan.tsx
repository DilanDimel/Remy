// My Path, organized (Dilan, Dec 3, second try: "everything is everywhere… as soon as I click on it, I should know what
// I'm looking at"). One question per block, in the order a student asks them:
//   1. What do I do this semester?   three moves for their year, from the season, the road and the skills
//   2. What jobs does this lead to?  roles with pay, openings and growth (not tied to a year: anyone can look)
//   3. What should I learn?          skills postings ask for, ticked when they're on the resume; certifications worth it
//   4. Where am I in college?        milestones only, by year, with "You are here"
// Data: road files (shared/roads.ts), BLS via /api/careers and /api/future, the season table (shared/seasons.ts).
import { useMemo, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { ROADS, roadFor, starterCertsFor, YEARS, yearNumber } from "@shared/roads";
import { recruitingFor, seasonFor } from "@shared/seasons";
import type { Task } from "@shared/types";
import { rid, useStore } from "../lib/store";
import { go } from "../lib/router";
import { Spinner } from "./common";
import { money, useFieldData } from "./DailyPath";

const short = (s: string) => s.split(/[;(]| — /)[0].trim();

export function PathPlan() {
  const { ws, save, run } = useStore();
  const w = ws!, p = w.profile;
  const mine = roadFor(p.major, p.path) || roadFor([p.targetRoles, p.interests].join(" "), p.path);
  const [key, setKey] = useState(mine?.key || "");
  const road = ROADS.find((r) => r.key === key);
  const { careers } = useFieldData(road && road.key !== mine?.key ? road.label : "");
  const year = Math.min(5, Math.max(1, yearNumber(p.classYear) || 1));
  const about = [p.major, p.minors, p.targetRoles].join(" ");
  const resumeText = JSON.stringify(w.resume || "").toLowerCase();
  const onResume = (k: string) => resumeText.includes(k.toLowerCase());
  const task = (title: string) => w.tasks.find((t) => t.title.toLowerCase() === title.toLowerCase());
  const add = (title: string, why: string, category: Task["category"]) => run(() => save("tasks", [{ id: rid("t"), title, why, due: "", category, done: false, source: "Added from My Path" }, ...w.tasks]), "Added to your to-dos");

  const roles = careers?.[0]?.jobs || [];
  const skills = useMemo(() => {
    const list = road?.skills?.length ? road.skills : road && /financ|account|business|econ|market|manag/i.test(road.key + road.label) ? ["Microsoft Excel", "Excel financial models", "PowerPoint"] : [];
    return list.slice(0, 6).map((k) => ({ name: k, has: onResume(k) }));
  }, [road, resumeText]);
  const certs = useMemo(() => [
    ...starterCertsFor(road, about).map((c) => ({ ...c, now: true })),
    ...(road?.credentials || []).filter((c) => !/^No license needed/.test(c.name)).map((c) => ({ ...c, now: false })),
  ].filter((c, i, all) => all.findIndex((x) => x.name === c.name) === i).slice(0, 3), [road, about]);
  const season = seasonFor(road?.label || about);

  // This semester: the season first (time-boxed), then this year's milestone, then a skill they don't show yet.
  const moves: { title: string; why: string; act: { label: string; run: () => void } | null; done?: boolean }[] = [];
  // Newer windows from the recruiting study say what the season means for this year; the older table covers the rest.
  const rec = recruitingFor(road?.label || about, year);
  if (rec && year <= 4) moves.push({ title: rec.open ? `${rec.label} internships are recruiting now` : `${rec.label} internships open in ${rec.opens}`, why: `${rec.forYear ? `${rec.forYear} ` : ""}Usually ${rec.window}, ${rec.ahead}.`, act: { label: rec.open ? "See openings" : "Get ready", run: () => go(rec.open ? "/opportunities?kind=jobs" : "/resume?tab=base") } });
  else if (season && year <= 4) moves.push({ title: season.open ? `${season.label} internship season is open` : `${season.label} internships open in ${season.opens}`, why: `${season.window}. ${season.note}`, act: { label: "See openings", run: () => go("/opportunities?kind=jobs") } });
  const step = road?.steps.find((s) => s.year === year) || road?.steps.find((s) => s.year > year);
  if (step) { const t = task(step.what); moves.push({ title: short(step.what), why: step.year === year ? `Usually ${YEARS[year].toLowerCase()} year` : `Coming up in ${YEARS[step.year].toLowerCase()} year`, done: !!t?.done, act: t ? null : { label: "Add to to-dos", run: () => add(step.what, "From My Path", "Prepare") } }); }
  const gap = skills.find((s) => !s.has);
  if (gap) { const t = task(`Learn: ${gap.name}`); moves.push({ title: `Learn ${gap.name}`, why: "Entry-level postings in your field ask for it, and it isn't on your resume yet", done: !!t?.done, act: t ? null : { label: "Add to to-dos", run: () => add(`Learn: ${gap.name}`, "Postings in your field ask for it", "Prepare") } }); }

  return (
    <div className="stack pp" data-testid="path-plan">
      <div className="page-head">
        <div>
          <h1>My Path</h1>
          <p><b>{road?.label || "Pick your field"}{year ? ` · ${YEARS[year]}` : ""}.</b> What to do this semester, where your major leads, and what to learn on the way.</p>
        </div>
        <label className="pp-field small"><span className="muted">Field</span>
          <select className="select" value={key} onChange={(e) => setKey(e.target.value)} data-testid="select-path-field">
            {!mine && <option value="">Pick a field</option>}
            {ROADS.map((r) => <option key={r.key} value={r.key}>{r.label}{r.key === mine?.key ? " (yours)" : ""}</option>)}
          </select>
        </label>
      </div>

      <section className="card pp-now" aria-labelledby="pp-now">
        <div className="pp-head"><h2 id="pp-now">This semester</h2><span className="muted small">{moves.filter((m) => m.done).length} of {moves.length} done</span></div>
        <ol className="pp-moves">
          {moves.map((m, i) => (
            <li key={i} className={m.done ? "done" : ""}>
              <span className="pp-num" aria-hidden="true">{m.done ? <Check size={14} /> : i + 1}</span>
              <div><b>{m.title}</b><span className="muted small">{m.why}</span></div>
              {m.act ? <button className="btn btn-secondary btn-sm" onClick={m.act.run} data-testid="button-path-move">{m.act.label}</button> : !m.done && <span className="muted small">On your to-dos</span>}
            </li>
          ))}
        </ol>
      </section>

      <div className="pp-grid">
        <section className="card pp-card" aria-labelledby="pp-jobs">
          <div className="pp-head"><h2 id="pp-jobs">Jobs your major leads to</h2><span className="muted small">US numbers, BLS</span></div>
          {!careers ? <div className="row"><Spinner /> <span className="muted small">Loading jobs…</span></div> : (
            <table className="pp-table">
              <thead><tr><th>Job</th><th>Median pay</th><th>Openings a year</th><th>Growth to 2035</th><th aria-label="Openings" /></tr></thead>
              <tbody>{roles.slice(0, 6).map((o) => (
                <tr key={o.soc}>
                  <td className="tt-strong">{o.title}</td>
                  <td>{o.wage ? money(o.wage) : "–"}</td>
                  <td>{o.openings ? Math.round(o.openings * 1000).toLocaleString("en-US") : "–"}</td>
                  <td className={o.change > 0 ? "pp-up" : "muted"}>{o.change > 0 ? "+" : ""}{o.change}%</td>
                  <td className="tt-act"><button className="btn btn-ghost btn-sm" onClick={() => go(`/opportunities?q=${encodeURIComponent(o.title.replace(/s$/, ""))}`)} data-testid="button-path-openings">Openings <ArrowRight size={13} /></button></td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </section>

        <div className="stack">
          <section className="card pp-card" aria-labelledby="pp-skills">
            <div className="pp-head"><h2 id="pp-skills">Skills postings ask for</h2><span className="muted small">{skills.filter((s) => s.has).length} of {skills.length} on your resume</span></div>
            <ul className="pp-list">{skills.map((s) => (
              <li key={s.name}>{s.has ? <span className="pp-have"><Check size={13} /></span> : <span className="pp-need" />}<span>{s.name}</span>
                {!s.has && !task(`Learn: ${s.name}`) && <button className="btn btn-ghost btn-sm" onClick={() => add(`Learn: ${s.name}`, "Postings in your field ask for it", "Prepare")} data-testid="button-path-skill">Add</button>}</li>
            ))}</ul>
          </section>
          <section className="card pp-card" aria-labelledby="pp-certs">
            <div className="pp-head"><h2 id="pp-certs">Certifications</h2></div>
            <ul className="pp-list">{certs.map((c) => (
              <li key={c.name}><span className={c.now ? "pp-tag now" : "pp-tag"}>{c.now ? "Now" : "Later"}</span><span><a href={c.source} target="_blank" rel="noreferrer">{c.name}</a><span className="muted small pp-sub">{c.now ? c.when : short(c.when)}</span></span></li>
            ))}</ul>
          </section>
        </div>
      </div>

      <section className="card pp-card" aria-labelledby="pp-years">
        <div className="pp-head"><h2 id="pp-years">Your years</h2><span className="muted small">Milestones most {road?.label.toLowerCase() || ""} students hit</span></div>
        <div className="pp-years">
          {[1, 2, 3, 4, 5].map((y) => (
            <div key={y} className={"pp-year" + (y === year ? " here" : y < year ? " past" : "")}>
              <div className="pp-year-h"><b>{YEARS[y]}</b>{y === year && <span className="pp-here">You are here</span>}</div>
              <ul>{(road?.steps.filter((s) => s.year === y) || []).map((s) => <li key={s.what}>{short(s.what)}</li>)}</ul>
              {!(road?.steps.some((s) => s.year === y)) && <span className="muted small">Nothing set this year</span>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
