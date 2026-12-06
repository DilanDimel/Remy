// My Path, one plan (Dec 4 preview): the "Research every part of Remy" thread's structure (This semester with dated
// steps, Jobs your major leads to with "Sounds like me / Not for me", Learn on the way, Later) in the polish-pass look:
// rows instead of boxes inside boxes, one main action, the path hue (gold) for this page, no peach.
// Data: road files (shared/roads.ts), BLS via /api/careers, recruiting windows (shared/seasons.ts recruitingFor).
import { useMemo, useState } from "react";
import { Award, Check, ChevronDown, Compass, FilePlus, Search, ThumbsDown, ThumbsUp } from "lucide-react";
import { ROADS, roadFor, starterCertsFor, YEARS, yearNumber } from "@shared/roads";
import { recruitingFor } from "@shared/seasons";
import { skillProof } from "@shared/words";
import { certsToAdd, heldText, holdsCert } from "@shared/certs";
import type { ResumeDoc, Task } from "@shared/types";
import { api, rid, useStore } from "../lib/store";
import { go } from "../lib/router";
import { PageHead, RemyNext, Spinner } from "./common";
import { money, useFieldData } from "./DailyPath";

const short = (s: string) => s.split(/[;(]| — /)[0].trim();
const dayOf = (add: number) => { const d = new Date(); d.setDate(d.getDate() + add); return d.toISOString().slice(0, 10); };

export function PathPlan() {
  const { ws, save, run, setWs } = useStore();
  const w = ws!, p = w.profile;
  const mine = roadFor(p.major, p.path) || roadFor([p.targetRoles, p.interests].join(" "), p.path);
  const [key, setKey] = useState(mine?.key || "");
  const road = ROADS.find((r) => r.key === key);
  const { careers } = useFieldData(road && road.key !== mine?.key ? road.label : "");
  const year = Math.min(5, Math.max(1, yearNumber(p.classYear) || 1));
  const about = [p.major, p.minors, p.targetRoles].join(" ");
  const resumeText = JSON.stringify(w.resume || "").toLowerCase();
  const task = (title: string) => w.tasks.find((t) => t.title.toLowerCase() === title.toLowerCase());
  const add = (title: string, why: string, category: Task["category"], due = "") => run(() => save("tasks", [{ id: rid("t"), title, why, due, category, done: false, source: "Added from My Path" }, ...w.tasks.filter((t) => t.title !== title)]), due ? "On your calendar" : "Added to your to-dos");
  const toggle = (title: string, why: string) => { const t = task(title); return t ? save("tasks", w.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x))) : run(() => save("tasks", [{ id: rid("t"), title, why, due: "", category: "Prepare", done: true, source: "Added from My Path" }, ...w.tasks]), "Done"); };
  // shortcut: "Sounds like me / Not for me" and "Not for me" on a step live in this page's state for the preview; they
  // need a saved field (and Jobs reading it) before this ships.
  const [like, setLike] = useState<Record<string, "yes" | "no">>({});
  const [skip, setSkip] = useState<string[]>([]);

  const field = road?.label || "your field";
  const roles = careers?.[0]?.jobs || [];
  const topPay = Math.max(1, ...roles.slice(0, 5).map((o) => o.wage || 0));
  const skills = useMemo(() => {
    const list = road?.skills?.length ? road.skills : road && /financ|account|business|econ|market|manag/i.test(road.key + road.label) ? ["Microsoft Excel", "PowerPoint"] : [];
    // "MS Excel", "Excel" and "Microsoft Excel" are one skill (Dilan, Dec 4: My Path said Excel wasn't on his resume).
    return list.slice(0, 4).map((k) => ({ name: k, has: !!skillProof(k, [resumeText]) }));
  }, [road, resumeText]);
  // A certification the student already holds, on the resume, LinkedIn or in approved facts, or one that teaches the
  // same thing, isn't suggested (Dilan, Dec 6: Google Project Management while his LinkedIn has Agile Project Management).
  const held = useMemo(() => heldText(w), [w.linkedin, w.memory, w.resume]);
  const cert = useMemo(() => starterCertsFor(road, about).find((c) => !holdsCert(c.name, held) && !skillProof(c.name, [resumeText])), [road, about, held, resumeText]);
  // Ones on LinkedIn but not the resume come first: adding a line beats taking a course.
  const toAdd = useMemo(() => certsToAdd(w).slice(0, 2), [w.linkedin, w.resume, p.name]);
  const addToResume = (name: string) => run(async () => {
    const doc: ResumeDoc = structuredClone(w.resume!.doc);
    const line = { id: rid("b"), text: name, verified: true };
    const sec = doc.sections.find((s) => /certif|licen[cs]e/i.test(s.heading));
    if (sec?.entries.length) sec.entries[sec.entries.length - 1].bullets.push(line);
    else if (sec) sec.entries.push({ id: rid("e"), org: "", role: "", location: "", dates: "", bullets: [line] });
    else doc.sections.push({ id: rid("s"), heading: "Certifications", entries: [{ id: rid("e"), org: "", role: "", location: "", dates: "", bullets: [line] }] });
    setWs(await api("PUT", "/api/resume/doc", { doc, base: w.resume!.editedAt || w.resume!.uploadedAt }));
  }, "Added to your resume's Certifications");
  const rec = recruitingFor(road?.label || about, year);
  const later = (road?.steps || []).filter((s) => s.year > year).slice(0, 4);

  // This semester: three steps a student can do and date, never a bare fact.
  const steps: { title: string; why: string; act?: { label: string; run: () => void } }[] = [];
  if (rec && year <= 4) steps.push({ title: rec.open ? `Save 3 ${rec.label.toLowerCase()} internships and apply to 1` : `Get ready for ${rec.label.toLowerCase()} internships in ${rec.opens}`, why: rec.forYear ? `${rec.forYear.split(". ")[0].replace(/\.$/, "")}.` : `They usually open ${rec.window}, ${rec.ahead}.`, act: { label: rec.open ? "See open internships" : "Polish your resume", run: () => go(rec.open ? "/opportunities?kind=jobs" : "/resume?tab=base") } });
  steps.push({ title: `Talk to one person who works in ${road ? road.label.toLowerCase() : "a field you like"}`, why: "A 20-minute chat is the fastest way to learn what the work is really like. Start warm: an upperclassman in your major.", act: { label: "Find someone", run: () => go("/community") } });
  const mile = road?.steps.find((s) => s.year === year);
  const shown = steps.filter((s) => !skip.includes(s.title)).slice(0, 3);
  const doneCount = shown.filter((s) => task(s.title)?.done).length;
  const next = shown.find((s) => !task(s.title)?.done);

  return (
    <div className="stack mp" data-testid="path-plan">
      <PageHead hue="path" icon={<Compass />} title="My Path" line="Your plan for this semester, the jobs your major leads to, and what comes later." testid="path-head" context={<>
        <span className="small muted" data-testid="path-who">Planning for</span>
        <button className="chip chip-plain" onClick={() => go("/accounts?tab=profile")}>{YEARS[year]} <ChevronDown /></button>
        <label className="chip chip-plain"><span className="sr-only">Field</span>
          <select value={key} onChange={(e) => setKey(e.target.value)} data-testid="select-path-field">
            <option value="">Not sure yet</option>
            {ROADS.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
          </select><ChevronDown />
        </label>
        {p.location && <button className="chip chip-plain" onClick={() => go("/accounts?tab=profile")}>{p.location} <ChevronDown /></button>}
      </>} />

      {road && next?.act && <RemyNext title={next.title} why={next.why} label={next.act.label} onDo={next.act.run} onNotNow={() => setSkip((x) => [...x, next.title])} />}

      {!road ? <NotSure year={year} /> : (<>
        <section className="card mp-card" aria-labelledby="mp-now">
          <div className="mp-ch"><h2 id="mp-now">This semester</h2><span className="mp-meta">{doneCount} of {shown.length} done</span></div>
          <p className="mp-lead">Steps most {field.toLowerCase()} {YEARS[year].toLowerCase()}s take now. Pick when you'll do each one.</p>
          <div className="mp-bar" aria-hidden="true"><i style={{ width: `${(doneCount / Math.max(1, shown.length)) * 100}%` }} /></div>
          <ol className="mp-rows">{shown.map((s) => {
            const t = task(s.title), done = !!t?.done;
            return (
              <li key={s.title} className={"mp-row" + (done ? " done" : "")}>
                <button className={"mp-check" + (done ? " done" : "")} onClick={() => toggle(s.title, s.why)} aria-label={done ? `Mark "${s.title}" not done` : `Mark "${s.title}" done`} data-testid="button-path-done">{done && <Check />}</button>
                <div>
                  <b>{s.title}</b><span className="mp-why">{s.why}</span>
                  {!done && <div className="mp-when">
                    {t?.due ? <span>On your calendar {new Date(t.due + "T12:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</span> : <>
                      <span>When?</span>
                      <button className="btn btn-ghost btn-sm" onClick={() => add(s.title, s.why, "Prepare", dayOf(2))} data-testid="button-path-when">This week</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => add(s.title, s.why, "Prepare", dayOf(9))} data-testid="button-path-when-next">Next week</button>
                    </>}
                    <button className="btn btn-ghost btn-sm quiet" onClick={() => setSkip((x) => [...x, s.title])} data-testid="button-path-skip">Not for me</button>
                  </div>}
                </div>
                {!done && s.act && s !== next && <div className="mp-act"><button className="btn btn-secondary btn-sm" onClick={s.act.run} data-testid="button-path-move">{s.act.label}</button></div>}
              </li>
            );
          })}</ol>
        </section>

        <section className="card mp-card" aria-labelledby="mp-jobs">
          <div className="mp-ch"><h2 id="mp-jobs">Jobs your major leads to</h2><span className="mp-meta">Pay and growth: US Bureau of Labor Statistics</span></div>
          <p className="mp-lead">Tell Remy which sound like you.</p>
          {!careers ? <div className="row" style={{ padding: "14px 0" }}><Spinner /> <span className="muted small">Loading jobs…</span></div> : (
            <ul className="mp-rows">{roles.slice(0, 5).map((o) => (
              <li key={o.soc} className="mp-row mp-job">
                <div><b>{o.title}</b>
                  <span className="mp-facts">{o.wage ? `${money(o.wage)} median` : "Pay not listed"}{o.change ? <> · <span className={o.change > 0 ? "up" : ""}>{o.change > 0 ? "+" : ""}{o.change}%</span> by 2035</> : null}{o.openings ? ` · ${Math.round(o.openings * 1000).toLocaleString("en-US")} openings a year` : ""}</span>
                </div>
                <div className="mp-pay" aria-hidden="true"><span><i style={{ width: `${((o.wage || 0) / topPay) * 100}%` }} /></span></div>
                <div className="mp-act">
                  <button className="btn btn-secondary btn-sm" onClick={() => go(`/opportunities?role=${encodeURIComponent(o.title)}`)} data-testid="button-path-openings">Openings</button>
                  <div className="row mp-like" role="group" aria-label={`Does ${o.title} sound like you?`}>
                    <button className={"btn btn-ghost btn-sm" + (like[o.soc] === "yes" ? " on" : "")} aria-pressed={like[o.soc] === "yes"} onClick={() => setLike((x) => ({ ...x, [o.soc]: "yes" }))} data-testid="button-path-like"><ThumbsUp /> Sounds like me</button>
                    <button className={"btn btn-ghost btn-sm" + (like[o.soc] === "no" ? " off" : "")} aria-pressed={like[o.soc] === "no"} onClick={() => setLike((x) => ({ ...x, [o.soc]: "no" }))} data-testid="button-path-unlike"><ThumbsDown /> Not for me</button>
                  </div>
                </div>
              </li>
            ))}</ul>
          )}
          <button className="mp-find" onClick={() => go("/path?tab=explore")} data-testid="button-path-whatis"><Search /> Heard of a job but not sure what it is? e.g. FP&amp;A, actuary</button>
        </section>

        <div className="mp-two">
          <section className="card mp-card" aria-labelledby="mp-learn">
            <div className="mp-ch"><h2 id="mp-learn">Learn on the way</h2><span className="mp-meta">{skills.filter((s) => s.has).length} of {skills.length} on your resume</span></div>
            <p className="mp-lead">From real {field.toLowerCase()} internship postings. One at a time.</p>
            <ul className="mp-rows">
              {skills.map((s) => (
                <li key={s.name} className={"mp-row" + (s.has ? " done" : "")}>
                  <span className={"mp-check" + (s.has ? " done" : "")} aria-hidden="true">{s.has && <Check />}</span>
                  <div><b>{s.name}</b><span className="mp-why">{s.has ? "Already on your resume" : "Asked for in most postings Remy has. Not on your resume yet."}</span></div>
                  {!s.has && !task(`Learn: ${s.name}`) && <div className="mp-act"><button className="btn btn-secondary btn-sm" onClick={() => add(`Learn: ${s.name}`, "Postings in your field ask for it", "Prepare")} data-testid="button-path-skill">Add step</button></div>}
                </li>
              ))}
              {toAdd.map((c) => (
                <li key={c} className="mp-row" data-testid="row-path-cert-add">
                  <span className="mp-check mp-cert" aria-hidden="true"><Award /></span>
                  <div><b>{c}</b><span className="mp-why">On your LinkedIn, not on your resume yet. You've earned it, so list it.</span></div>
                  <div className="mp-act"><button className="btn btn-secondary btn-sm" onClick={() => addToResume(c)} data-testid="button-path-cert-add"><FilePlus /> Add to resume</button></div>
                </li>
              ))}
              {cert && <li className="mp-row">
                <span className="mp-check mp-cert" aria-hidden="true"><Award /></span>
                <div><b><a href={cert.source} target="_blank" rel="noreferrer">{cert.name}</a></b><span className="mp-why">{cert.when}</span></div>
              </li>}
              {mile && <li className="mp-foot" data-testid="text-path-optional">Optional this year: {mile.what}</li>}
            </ul>
          </section>
          <section className="card mp-card" aria-labelledby="mp-later">
            <div className="mp-ch"><h2 id="mp-later">Later</h2><span className="mp-meta">What most {field.toLowerCase()} students do next</span></div>
            <div className="mp-later">{later.map((s, i) => (
              <div key={s.what} className={i === 0 ? "now" : ""}><b>{YEARS[s.year]}</b><small>{short(s.what)}</small></div>
            ))}{!later.length && <div><b>After college</b><small>Your first full-time role</small></div>}</div>
          </section>
        </div>
      </>)}
    </div>
  );
}

/** No field yet, or "Not sure yet": three directions to try, then a two-step semester. */
function NotSure({ year }: { year: number }) {
  const [tried, setTried] = useState("");
  const dirs = [
    { k: "data", hue: "--hue-jobs", t: "Working with data", s: "Analyst, research, audit", d: "Free 2-hour job simulation from a real employer" },
    { k: "people", hue: "--hue-cal", t: "Helping people decide", s: "Advising, HR, sales", d: "Read one person's path, then a 20-minute task" },
    { k: "build", hue: "--hue-int", t: "Building things", s: "Product, design, IT", d: "Free 3-hour simulation" },
  ];
  return (<>
    <section className="card mp-card" aria-labelledby="mp-try">
      <div className="mp-ch"><h2 id="mp-try">Try 3 directions before you pick one</h2><span className="mp-meta">20 minutes to 3 hours each</span></div>
      <p className="mp-lead">Lots of {YEARS[year].toLowerCase()}s aren't sure yet. Trying the work tells you more than any quiz.</p>
      <ul className="mp-rows">{dirs.map((d, i) => (
        <li key={d.k} className="mp-row mp-dir">
          <span className="mp-tile sm" style={{ "--h": `var(${d.hue})` } as React.CSSProperties} aria-hidden="true"><Compass /></span>
          <div><b>{d.t}</b><span className="mp-why">{d.s} · {d.d}</span></div>
          <div className="mp-act"><button className={"btn btn-sm " + (i === 0 ? "btn-primary" : "btn-secondary")} onClick={() => setTried(d.k)} data-testid="button-path-try">Try it</button></div>
        </li>
      ))}</ul>
      <div className="mp-feel"><b>After you try one:</b> how did that feel?
        <div className="mp-seg" role="group" aria-label="How did that feel?">{["Energized", "Fine", "Drained"].map((f) => <button key={f} disabled={!tried}>{f}</button>)}</div>
        <span>After two tries Remy points out 2 or 3 directions to look at next.</span>
      </div>
    </section>
    <section className="card mp-card" aria-labelledby="mp-now2">
      <div className="mp-ch"><h2 id="mp-now2">This semester</h2><span className="mp-meta">0 of 2 done</span></div>
      <ol className="mp-rows">
        <li className="mp-row"><span className="mp-check" aria-hidden="true" /><div><b>Try one direction above</b><span className="mp-why">Pick a day and Remy puts it on your Calendar.</span></div></li>
        <li className="mp-row"><span className="mp-check" aria-hidden="true" /><div><b>Ask one upperclassman how they chose</b><span className="mp-why">Remy writes a short note you send from your own account.</span></div></li>
      </ol>
    </section>
  </>);
}
