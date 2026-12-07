// My Path, one plan (Dec 4 preview): the "Research every part of Remy" thread's structure (This semester with dated
// steps, Jobs your major leads to with "Sounds like me / Not for me", Learn on the way, Later) in the polish-pass look:
// rows instead of boxes inside boxes, one main action, the path hue (gold) for this page, no peach.
// Data: road files (shared/roads.ts), BLS via /api/careers, recruiting windows (shared/seasons.ts recruitingFor).
import { useMemo } from "react";
import { Award, Check, ChevronDown, Compass, FilePlus, Search, ThumbsDown, ThumbsUp } from "lucide-react";
import { ROADS, roadFor, starterCertsFor, YEARS, yearNumber } from "@shared/roads";
import { recruitingFor } from "@shared/seasons";
import { skillProof } from "@shared/words";
import { certsToAdd, heldText, holdsCert } from "@shared/certs";
import type { PathFeel, PathPicks, ResumeDoc, Task } from "@shared/types";
import { api, rid, useStore } from "../lib/store";
import { go } from "../lib/router";
import { PageHead, RemyNext, Spinner } from "./common";
import { useCanGo } from "./ComingSoon";
import { money, useFieldData } from "./DailyPath";

const short = (s: string) => s.split(/[;(]| — /)[0].trim();
const dayOf = (add: number) => { const d = new Date(); d.setDate(d.getDate() + add); return d.toISOString().slice(0, 10); };
/** "Tech and IT" → "tech and IT": lower-case for the middle of a sentence, but keep acronyms (IT, CRNA, NP). */
export const midSentence = (s: string) => s.replace(/\b[A-Z][a-z]+\b/g, (w) => w.toLowerCase());
/** Outside Remy, opens in a new tab (LinkedIn search, job simulations). */
const openOut = (url: string) => window.open(url, "_blank", "noopener,noreferrer");

export function PathPlan() {
  const { ws, save, run, setWs } = useStore();
  const canGo = useCanGo();
  const w = ws!, p = w.profile;
  // Every choice on this page is saved (Dec 7, Julio: "My Path didn't work at all": the field menu, "Sounds like me",
  // "Not for me" and "Not now" only lived in the page and were gone after a reload).
  const picks: PathPicks = w.pathPicks || {};
  const savePicks = (next: PathPicks) => save("pathPicks", { ...picks, ...next });
  const mine = roadFor(p.major, p.path) || roadFor([p.targetRoles, p.interests].join(" "), p.path);
  const key = picks.field === "none" ? "" : ROADS.some((r) => r.key === picks.field) ? picks.field! : mine?.key || "";
  const setKey = (k: string) => run(() => savePicks({ field: k }));
  const road = ROADS.find((r) => r.key === key);
  // A major Remy has no road for (psychology, biology, art…) still gets its jobs, steps and season; "Not sure yet"
  // is for students with no major yet or who chose it (it used to catch every unmapped major).
  const unsure = !road && (picks.field === "none" || !p.major.trim());
  const { careers } = useFieldData(road && road.key !== mine?.key ? road.label : "");
  const year = Math.min(5, Math.max(1, yearNumber(p.classYear) || 1));
  const about = [p.major, p.minors, p.targetRoles].join(" ");
  const resumeText = JSON.stringify(w.resume || "").toLowerCase();
  const task = (title: string) => w.tasks.find((t) => t.title.toLowerCase() === title.toLowerCase());
  const add = (title: string, why: string, category: Task["category"], due = "") => run(() => save("tasks", [{ id: rid("t"), title, why, due, category, done: false, source: "Added from My Path" }, ...w.tasks.filter((t) => t.title !== title)]), due ? "On your calendar" : "Added to your to-dos");
  const toggle = (title: string, why: string) => { const t = task(title); return t ? save("tasks", w.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x))) : run(() => save("tasks", [{ id: rid("t"), title, why, due: "", category: "Prepare", done: true, source: "Added from My Path" }, ...w.tasks]), "Done"); };
  const liked = picks.liked || [], passed = picks.passed || [], skip = picks.skipped || [];
  const skipStep = (title: string) => savePicks({ skipped: [...skip.filter((t) => t !== title), title] });
  // "Sounds like me" also adds the job to the roles Remy searches; "Not for me" takes it out again.
  const rate = (title: string, v: "yes" | "no") => run(async () => {
    const on = (v === "yes" ? liked : passed).includes(title);
    const roles = p.targetRoles.split(/,\s*/).filter(Boolean), has = roles.some((r) => r.toLowerCase() === title.toLowerCase());
    if (v === "yes" && !on && !has) await save("profile", { ...p, targetRoles: [...roles, title].join(", ") });
    if ((v === "no" && !on) || (v === "yes" && on)) if (has) await save("profile", { ...p, targetRoles: roles.filter((r) => r.toLowerCase() !== title.toLowerCase()).join(", ") });
    return savePicks({ liked: v === "yes" ? (on ? liked.filter((t) => t !== title) : [...liked, title]) : liked.filter((t) => t !== title), passed: v === "no" ? (on ? passed.filter((t) => t !== title) : [...passed, title]) : passed.filter((t) => t !== title) });
  }, v === "yes" ? (liked.includes(title) ? "Taken off your list" : `Remy will look for ${title} openings too`) : passed.includes(title) ? "Back on your list" : "Got it. Remy won't search for it");

  const field = road?.label || p.major.trim() || "your field";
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
  // Certificates for the student's own field come before the ones anyone can take (a CS major was offered Excel first).
  const cert = useMemo(() => starterCertsFor(road, about).sort((a, b) => +!a.fields - +!b.fields).find((c) => !holdsCert(c.name, held) && !skillProof(c.name, [resumeText])), [road, about, held, resumeText]);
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
  // The road's name and the student's own major both count ("Tech and IT" alone matched no season, so CS majors lost step 1).
  const rec = recruitingFor([road?.label, about].filter(Boolean).join(" "), year);
  const later = (road?.steps || []).filter((s) => s.year > year).slice(0, 4);

  // This semester: three steps a student can do and date, never a bare fact.
  const steps: { title: string; why: string; act?: { label: string; run: () => void } }[] = [];
  if (rec && year <= 4) steps.push({ title: rec.open ? `Save 3 ${rec.label.toLowerCase()} internships and apply to 1` : `Get ready for ${rec.label.toLowerCase()} internships in ${rec.opens}`, why: rec.forYear ? `${rec.forYear.split(". ")[0].replace(/\.$/, "")}.` : `They usually open ${rec.window}, ${rec.ahead}.`, act: { label: rec.open ? "See open internships" : "Polish your resume", run: () => go(rec.open ? "/opportunities?kind=jobs" : "/resume?tab=base") } });
  // Community is still locked for students, so "Find someone" opens a LinkedIn people search for their school and field.
  const people = canGo("/community") ? { label: "Find someone", run: () => go("/community") } : { label: "Find on LinkedIn", run: () => openOut(`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent([p.school.split(/[(·,]/)[0].trim(), road?.label || p.major].filter(Boolean).join(" "))}`) };
  steps.push({ title: `Talk to one person who works in ${road || p.major.trim() ? midSentence(field) : "a field you like"}`, why: "A 20-minute chat is the fastest way to learn what the work is really like. Start warm: an upperclassman in your major.", act: people });
  steps.push(w.resume
    ? { title: "Save 2 openings you'd apply to next summer", why: "Saving them puts their deadlines on your Calendar, so nothing sneaks up on you.", act: { label: "See openings", run: () => go("/opportunities") } }
    : { title: "Add your resume", why: "Remy checks every opening against it and shows you what to fix first.", act: { label: "Add resume", run: () => go("/resume") } });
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
          <select value={unsure ? "none" : key} onChange={(e) => setKey(e.target.value)} data-testid="select-path-field">
            {!mine && p.major.trim() && <option value="">{p.major.trim()}</option>}
            <option value="none">Not sure yet</option>
            {ROADS.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
          </select><ChevronDown />
        </label>
        {p.location && <button className="chip chip-plain" onClick={() => go("/accounts?tab=profile")}>{p.location} <ChevronDown /></button>}
      </>} />

      {!unsure && next?.act && <RemyNext title={next.title} why={next.why} label={next.act.label} onDo={next.act.run} onNotNow={() => skipStep(next.title)} />}

      {unsure ? <NotSure year={year} picks={picks} savePicks={savePicks} setField={setKey} task={task} toggle={toggle} /> : (<>
        <section className="card mp-card" aria-labelledby="mp-now">
          <div className="mp-ch"><h2 id="mp-now">This semester</h2><span className="mp-meta">{doneCount} of {shown.length} done</span></div>
          <p className="mp-lead">Steps most {midSentence(field)} {YEARS[year].toLowerCase()}s take now. Pick when you'll do each one.</p>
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
                    <button className="btn btn-ghost btn-sm quiet" onClick={() => skipStep(s.title)} data-testid="button-path-skip">Not for me</button>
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
                    <button className={"btn btn-ghost btn-sm" + (liked.includes(o.title) ? " on" : "")} aria-pressed={liked.includes(o.title)} onClick={() => rate(o.title, "yes")} data-testid="button-path-like"><ThumbsUp /> Sounds like me</button>
                    <button className={"btn btn-ghost btn-sm" + (passed.includes(o.title) ? " off" : "")} aria-pressed={passed.includes(o.title)} onClick={() => rate(o.title, "no")} data-testid="button-path-unlike"><ThumbsDown /> Not for me</button>
                  </div>
                </div>
              </li>
            ))}</ul>
          )}
          <button className="mp-find" onClick={() => go("/path?tab=explore")} data-testid="button-path-whatis"><Search /> Heard of a job but not sure what it is? e.g. FP&amp;A, actuary</button>
        </section>

        <div className="mp-two">
          <section className="card mp-card" aria-labelledby="mp-learn">
            <div className="mp-ch"><h2 id="mp-learn">Learn on the way</h2>{skills.length > 0 && <span className="mp-meta">{skills.filter((s) => s.has).length} of {skills.length} on your resume</span>}</div>
            <p className="mp-lead">What {midSentence(field)} internships ask for. One at a time.</p>
            <ul className="mp-rows">
              {skills.map((s) => { const t = task(`Learn: ${s.name}`), done = s.has || !!t?.done; return (
                <li key={s.name} className={"mp-row" + (done ? " done" : "")}>
                  {/* The circle works like the ones above: tap it once you've learned it (Dec 7: it looked tappable and wasn't). */}
                  {s.has ? <span className="mp-check done" aria-hidden="true"><Check /></span>
                    : <button className={"mp-check" + (done ? " done" : "")} onClick={() => toggle(`Learn: ${s.name}`, "Postings in your field ask for it")} aria-label={done ? `Mark ${s.name} not learned` : `Mark ${s.name} learned`} data-testid="button-path-skill-done">{done && <Check />}</button>}
                  <div><b>{s.name}</b><span className="mp-why">{s.has ? "Already on your resume" : t?.done ? "Learned. Add it to your resume's skills when you're ready." : "Postings for these jobs often ask for it. Not on your resume yet."}</span></div>
                  {!s.has && !t && <div className="mp-act"><button className="btn btn-secondary btn-sm" onClick={() => add(`Learn: ${s.name}`, "Postings in your field ask for it", "Prepare")} data-testid="button-path-skill">Add step</button></div>}
                </li>); })}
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
            <div className="mp-ch"><h2 id="mp-later">Later</h2><span className="mp-meta">What most {midSentence(field)} students do next</span></div>
            <div className="mp-later">{later.map((s, i) => (
              <div key={s.what} className={i === 0 ? "now" : ""}><b>{YEARS[s.year]}</b><small>{short(s.what)}</small></div>
            ))}{!later.length && <div><b>After college</b><small>Your first full-time role</small></div>}</div>
          </section>
        </div>
      </>)}
    </div>
  );
}

/** No major yet, or "Not sure yet": try three directions (real, free job simulations), say how each felt, and after
 *  two Remy points to fields to plan for. Everything is saved (Dec 7: "Try it" and the feelings did nothing). */
const DIRS = [
  { k: "data", hue: "--hue-jobs", t: "Working with data", s: "Analyst, research, audit", d: "BCG data job simulation, free, 1 to 2 hours", url: "https://www.theforage.com/simulations/bcg/data-for-decision-makers-tod0", roads: ["bis", "finance", "accounting"] },
  { k: "people", hue: "--hue-cal", t: "Helping people decide", s: "Advising, HR, sales", d: "GE Aerospace HR job simulation, free, self-paced", url: "https://www.theforage.com/simulations/ge-aerospace/human-resources-8hl7", roads: ["hr", "sales", "counseling"] },
  { k: "build", hue: "--hue-int", t: "Building things", s: "Product, design, IT", d: "Product management job simulation, free, self-paced", url: "https://www.theforage.com/simulations/forage/product-management-5c7c-fg-acad", roads: ["tech", "management", "entrepreneurship"] },
] as const;
const FEELS: PathFeel[] = ["Energized", "Fine", "Drained"];

function NotSure({ year, picks, savePicks, setField, task, toggle }: { year: number; picks: PathPicks; savePicks: (p: PathPicks) => Promise<unknown>; setField: (k: string) => void; task: (t: string) => Task | undefined; toggle: (title: string, why: string) => unknown }) {
  const tried = picks.tried || {};
  const felt = DIRS.filter((d) => tried[d.k]);
  const good = DIRS.filter((d) => tried[d.k] === "Energized" || tried[d.k] === "Fine").sort((a, b) => +(tried[a.k] !== "Energized") - +(tried[b.k] !== "Energized"));
  const next = [0, 1, 2].flatMap((i) => good.map((d) => d.roads[i])).map((k) => ROADS.find((r) => r.key === k)!).filter(Boolean).slice(0, 3);
  const tryIt = (d: (typeof DIRS)[number]) => { openOut(d.url); if (!(d.k in tried)) savePicks({ tried: { ...tried, [d.k]: "" } }); };
  const ask = "Ask one upperclassman how they chose", askWhy = "A 10-minute chat is enough. Ask what they wish they'd known as a " + YEARS[year].toLowerCase() + ".";
  const triedOne = Object.keys(tried).length > 0;
  return (<>
    <section className="card mp-card" aria-labelledby="mp-try">
      <div className="mp-ch"><h2 id="mp-try">Try 3 directions before you pick one</h2><span className="mp-meta">Free, at your own pace</span></div>
      <p className="mp-lead">Lots of {YEARS[year].toLowerCase()}s aren't sure yet. Trying the work tells you more than any quiz.</p>
      <ul className="mp-rows">{DIRS.map((d, i) => (
        <li key={d.k} className="mp-row mp-dir" data-testid={`row-path-try-${d.k}`}>
          <span className="mp-tile sm" style={{ "--h": `var(${d.hue})` } as React.CSSProperties} aria-hidden="true"><Compass /></span>
          <div><b>{d.t}</b><span className="mp-why">{d.s} · {d.d}</span>
            {d.k in tried && <div className="mp-when"><span>How did it feel?</span>
              <span className="mp-seg" role="group" aria-label={`How did ${d.t.toLowerCase()} feel?`}>{FEELS.map((f) => <button key={f} className={tried[d.k] === f ? "on" : ""} aria-pressed={tried[d.k] === f} onClick={() => savePicks({ tried: { ...tried, [d.k]: tried[d.k] === f ? "" : f } })} data-testid={`button-path-feel-${d.k}-${f.toLowerCase()}`}>{f}</button>)}</span>
            </div>}
          </div>
          <div className="mp-act"><button className={"btn btn-sm " + (i === 0 && !triedOne ? "btn-primary" : "btn-secondary")} onClick={() => tryIt(d)} data-testid="button-path-try">{d.k in tried ? "Open again" : "Try it"}</button></div>
        </li>
      ))}</ul>
      <div className="mp-feel" data-testid="path-try-next">{felt.length < 2
        ? <><b>After you try one,</b> say how it felt. After two, Remy points out fields to look at next.</>
        : next.length ? <><b>Look at next:</b>{next.map((r) => <button key={r.key} className="btn btn-secondary btn-sm" onClick={() => setField(r.key)} data-testid="button-path-pick-field">{r.label}</button>)}</>
        : <><b>None felt right yet?</b> That's useful too. Try the third one, or pick any field in the menu above.</>}
      </div>
    </section>
    <section className="card mp-card" aria-labelledby="mp-now2">
      <div className="mp-ch"><h2 id="mp-now2">This semester</h2><span className="mp-meta">{+triedOne + +!!task(ask)?.done} of 2 done</span></div>
      <ol className="mp-rows">
        <li className={"mp-row" + (triedOne ? " done" : "")}><span className={"mp-check" + (triedOne ? " done" : "")} aria-hidden="true">{triedOne && <Check />}</span><div><b>Try one direction above</b><span className="mp-why">{triedOne ? "Done. Say how it felt so Remy can point you somewhere." : "Pick the one that sounds least boring. It's free and you can stop anytime."}</span></div></li>
        <li className={"mp-row" + (task(ask)?.done ? " done" : "")}><button className={"mp-check" + (task(ask)?.done ? " done" : "")} onClick={() => toggle(ask, askWhy)} aria-label={task(ask)?.done ? `Mark "${ask}" not done` : `Mark "${ask}" done`} data-testid="button-path-ask-done">{task(ask)?.done && <Check />}</button><div><b>{ask}</b><span className="mp-why">{askWhy}</span></div></li>
      </ol>
    </section>
  </>);
}
