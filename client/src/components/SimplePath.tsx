// My Path, remade simple (Dilan, Dec 3: "remake it so it's not complicated", not hidden). The same road the game page
// builds (DailyPath buildStops: roles, milestones, skills, certifications, internship season, from BLS, O*NET and the
// sourced road files) as one table by year, like the Tracker table Julio's testers liked. No XP, levels or office; the
// only game left is quiet: how many steps are done, and "you are here" on this year.
import { useMemo, useState } from "react";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { ROADS, roadFor, YEARS, yearNumber } from "@shared/roads";
import type { Task } from "@shared/types";
import { rid, useStore } from "../lib/store";
import { go } from "../lib/router";
import { Spinner } from "./common";
import { buildStops, useFieldData, shortTitle, type Stop } from "./DailyPath";

const TYPE: Partial<Record<Stop["kind"], string>> = { role: "Role", step: "Milestone", skill: "Skill", cert: "Certification", season: "Internship season", forecast: "Your field", semester: "Your semester" };
const taskTitle = (s: Stop) => (s.kind === "skill" ? `Learn: ${s.title}` : s.kind === "cert" ? `Look into: ${s.title}` : s.title);
const category = (s: Stop): Task["category"] => (s.kind === "skill" || s.kind === "cert" ? "Prepare" : "Explore");

export function SimplePath() {
  const { ws, save, run } = useStore();
  const w = ws!, p = w.profile;
  const mine = roadFor(p.major, p.path) || roadFor([p.targetRoles, p.interests].join(" "), p.path);
  const [key, setKey] = useState(mine?.key || "");
  const road = ROADS.find((r) => r.key === key);
  const { careers, future } = useFieldData(road && road.key !== mine?.key ? road.label : "");
  const stops = useMemo(() => buildStops(w, road, careers, future, w.plan).filter((s) => s.kind !== "checkpoint"), [w, road, careers, future]);
  const year = Math.min(5, Math.max(1, yearNumber(p.classYear) || 1));
  const [open, setOpen] = useState<number[]>([year]);
  const done = stops.filter((s) => s.status === "done").length;
  const add = (s: Stop) => run(() => save("tasks", [{ id: rid("t"), title: taskTitle(s), why: s.sub, due: "", category: category(s), done: false, source: "Added from My Path" }, ...w.tasks]), "Added to your to-dos");
  const onList = (s: Stop) => w.tasks.find((t) => t.title.toLowerCase() === taskTitle(s).toLowerCase());
  const years = [1, 2, 3, 4, 5].filter((y) => stops.some((s) => s.year === y));

  return (
    <div className="stack" data-testid="simple-path">
      <div className="page-head">
        <div>
          <h1>My Path</h1>
          <p>{road ? `${road.label}` : "Your field"}{year ? ` · ${YEARS[year]}` : ""}. Your years in one list: what's done, what's now and what comes next.</p>
        </div>
        <label className="sp-field small">
          <span className="muted">Field</span>
          <select className="select" value={key} onChange={(e) => { setKey(e.target.value); setOpen([year]); }} data-testid="select-path-field">
            {!mine && <option value="">Pick a field</option>}
            {ROADS.map((r) => <option key={r.key} value={r.key}>{r.label}{r.key === mine?.key ? " (yours)" : ""}</option>)}
          </select>
        </label>
      </div>
      {stops.length > 0 && <div className="sp-progress" data-testid="path-progress">
        <span><b>{done} of {stops.length}</b> steps done</span>
        <span className="sp-bar" aria-hidden="true"><i style={{ width: `${Math.round((done / stops.length) * 100)}%` }} /></span>
      </div>}
      {!careers ? <div className="card card-pad row"><Spinner /> <span className="muted">Laying out your path…</span></div>
        : !stops.length ? <div className="card card-pad"><p className="muted" style={{ margin: 0 }}>Pick your field above and Remy lays out the roles, skills and milestones for each year.</p></div>
        : <div className="card tt-card">
          <table className="tt sp-table" data-testid="path-table">
            <thead><tr><th>Step</th><th>Type</th><th>Why it matters</th><th aria-label="Status" /></tr></thead>
            {years.map((y) => {
              const rows = stops.filter((s) => s.year === y), shown = open.includes(y);
              const n = rows.filter((s) => s.status === "done").length;
              return (
                <tbody key={y}>
                  <tr className={"sp-year" + (y === year ? " here" : "")}>
                    <td colSpan={4}>
                      <button className="sp-year-btn" aria-expanded={shown} onClick={() => setOpen(shown ? open.filter((x) => x !== y) : [...open, y])} data-testid={`button-path-year-${y}`}>
                        {shown ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        <b>{YEARS[y]}</b>{y === year && <span className="sp-here">You are here</span>}
                        <span className="muted">{n} of {rows.length} done</span>
                      </button>
                    </td>
                  </tr>
                  {shown && rows.map((s) => {
                    const t = onList(s);
                    return (
                      <tr key={s.id} className={s.status === "done" ? "sp-done" : ""} data-testid="row-path">
                        <td data-label="Step" className="tt-strong">{shortTitle(s)}</td>
                        <td data-label="Type" className="muted">{TYPE[s.kind] || ""}</td>
                        <td data-label="Why it matters" className="muted">{s.cred?.why || s.sub}{s.source && <> · <a href={s.source} target="_blank" rel="noreferrer">Source</a></>}</td>
                        <td className="tt-act">
                          {s.status === "done" ? <span className="sp-ok"><Check size={14} /> Done</span>
                            : s.kind === "role" ? <button className="btn btn-ghost btn-sm" onClick={() => go(`/opportunities?q=${encodeURIComponent(s.title)}`)} data-testid="button-path-openings">See openings</button>
                            : s.kind === "season" ? <button className="btn btn-ghost btn-sm" onClick={() => go("/opportunities?kind=jobs")} data-testid="button-path-season">See openings</button>
                            : t ? <span className="muted small">On your to-dos</span>
                            : s.kind === "forecast" ? null
                            : <button className="btn btn-ghost btn-sm" onClick={() => add(s)} data-testid="button-path-add">Add to to-dos</button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              );
            })}
          </table>
        </div>}
    </div>
  );
}
