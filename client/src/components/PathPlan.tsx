// My Path, one plan (Dec 4 preview): the "Research every part of Remy" thread's structure (This semester with dated
// steps, Jobs your major leads to with "Sounds like me / Not for me", Learn on the way, Later) in the polish-pass look:
// rows instead of boxes inside boxes, one main action, the path hue (gold) for this page, no peach.
// Data: road files (shared/roads.ts), BLS via /api/careers, recruiting windows (shared/seasons.ts recruitingFor).
import { useMemo, useState, type ReactNode } from "react";
import { Award, Bookmark, Briefcase, Check, ChevronDown, Compass, FilePlus, FileText, GraduationCap, MessageCircle, Search, ThumbsDown, ThumbsUp, Users, Wrench } from "lucide-react";
import { ROADS, roadFor, starterCertsFor, YEARS, yearNumber, planYear, NOT_IN_SCHOOL } from "@shared/roads";
import { recruitingFor } from "@shared/seasons";
import { shortJob, skillProof } from "@shared/words";
import { certsToAdd, heldText, holdsCert } from "@shared/certs";
import { ALL_PATHS } from "@shared/types";
import type { PathFeel, PathPicks, ResumeDoc, Task } from "@shared/types";
import { api, rid, useOwnersOnly, useStore } from "../lib/store";
import { go } from "../lib/router";
import { PageHead, RemyNext, Spinner } from "./common";
import { useAccess, useCanGo } from "./ComingSoon";
import { DatedPlan } from "./DatedPlan";
import { datedPlan } from "@shared/datedPlan";
import { intlPlan } from "@shared/intl";
import { IntlGuide, useVisaMode } from "./Intl";
import { programPlan, programsFor } from "@shared/programs";
import { ProgramsCard } from "./Programs";
import { money, useFieldData } from "./DailyPath";
import { PathWheel, type TreeNode, type WheelCluster, type WheelNode } from "./PathWheel";
import { PathVersionMap, usePathVersion, VersionSwitch } from "./PathVersions";
import { PathNew } from "./PathNew";
import { PathCircle } from "./PathCircle";
import { PathRoad } from "./PathRoad";

const short = (s: string) => s.split(/[;(]| — /)[0].trim();
const dayOf = (add: number) => { const d = new Date(); d.setDate(d.getDate() + add); return d.toISOString().slice(0, 10); };
/** "Tech and IT" → "tech and IT": lower-case for the middle of a sentence, but keep acronyms (IT, CRNA, NP). */
export const midSentence = (s: string) => s.replace(/\b[A-Z][a-z]+\b/g, (w) => w.toLowerCase());
/** Outside Remy, opens in a new tab (LinkedIn search, job simulations). */
const openOut = (url: string) => window.open(url, "_blank", "noopener,noreferrer");

// No semesters once out of school.
const nowName = (p: { path?: string }) => NOT_IN_SCHOOL.includes(p.path || "") ? "Right now" : "This semester";

export function PathPlan() {
  const { ws, save, run, setWs } = useStore();
  const canGo = useCanGo();
  // Owners (Dilan, Julio) can flip between the My Path versions we mocked up; students always get the live map.
  const owner = useOwnersOnly();
  const [ver, setVer] = usePathVersion();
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
  const year = planYear(p);
  const about = [p.major, p.minors, p.targetRoles].join(" ");
  // Grad students are year 5 too, but "After college" isn't what they are.
  const yearName = year === 5 && /grad|master|doctor|ph\.?d/i.test(p.classYear) ? "Grad student" : !yearNumber(p.classYear) && NOT_IN_SCHOOL.includes(p.path || "") ? ALL_PATHS.find(([k]) => k === p.path)![1] : YEARS[year];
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
  const cert = useMemo(() => starterCertsFor(road, about, roles.map((o) => o.soc)).find((c) => !holdsCert(c.name, held) && !skillProof(c.name, [resumeText])), [road, about, roles, held, resumeText]);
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
  const planOpen = useAccess()("plan") === "open";
  const visa = useVisaMode();
  const programsOpen = useAccess()("programs") === "open";
  // Julio's circle (Dec 12): owners-only until released in Admin → Feature releases; everyone else keeps the map.
  const circleOn = useAccess()("circle") === "open";
  const programs = useMemo(() => (programsOpen ? programsFor({ about: [road?.label, about, p.interests].filter(Boolean).join(" "), year, workAuth: p.workAuth }) : []), [programsOpen, road, about, p.interests, year, p.workAuth]);
  const dates = useMemo(() => (planOpen ? datedPlan({ field: [road?.label, about].filter(Boolean).join(" "), year, graduation: p.graduation, road, extra: [...(visa ? intlPlan({ workAuth: p.workAuth, year, graduation: p.graduation }) : []), ...programPlan(programs.slice(0, 6))] }) : []), [planOpen, road, about, year, p.graduation, visa, p.workAuth, programs]);

  // This semester: three steps a student can do and date, never a bare fact.
  const steps: { title: string; short?: string; why: string; act?: { label: string; run: () => void } }[] = [];
  if (rec && year <= 4 && !rec.later) steps.push({ short: rec.open ? "Save 3 internships, apply to 1" : `Get ready for ${rec.opens}`, title: rec.open ? `Save 3 ${rec.label.toLowerCase()} internships and apply to 1` : `Get ready for ${rec.label.toLowerCase()} internships in ${rec.opens}`, why: rec.forYear ? `${rec.forYear.split(". ")[0].replace(/\.$/, "")}.` : `They usually open ${rec.window}, ${rec.ahead}.`, act: { label: rec.open ? "See open internships" : "Polish your resume", run: () => go(rec.open ? "/opportunities?kind=jobs" : "/resume?tab=base") } });
  // Community is still locked for students, so "Find someone" opens a LinkedIn people search for their school and field.
  const people = canGo("/community") ? { label: "Find someone", run: () => go("/community") } : { label: "Find on LinkedIn", run: () => openOut(`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent([p.school.split(/[(·,]/)[0].trim(), road?.label || p.major].filter(Boolean).join(" "))}`) };
  steps.push({ short: "Talk to one person in the field", title: `Talk to one person who works in ${road || p.major.trim() ? midSentence(field) : "a field you like"}`, why: "A 20-minute chat is the fastest way to learn what the work is really like. Start warm: " + (year >= 5 ? "someone you already know who does it." : "an upperclassman in your major."), act: people });
  steps.push(w.resume
    ? { short: "Save 2 openings", title: "Save 2 openings you'd apply to next summer", why: "Saving them puts their deadlines on your Calendar, so nothing sneaks up on you.", act: { label: "See openings", run: () => go("/opportunities") } }
    : { short: "Add your resume", title: "Add your resume", why: "Remy checks every opening against it and shows you what to fix first.", act: { label: "Add resume", run: () => go("/resume") } });
  const mile = road?.steps.find((s) => s.year === year);
  const shown = steps.filter((s) => !skip.includes(s.title)).slice(0, 3);
  const doneCount = shown.filter((s) => task(s.title)?.done).length;
  const next = shown.find((s) => !task(s.title)?.done);

  // Every part of the map (Dec 10 tree, Dec 11 ability map; Julio) opens its own panel with the same actions the rows had.
  const when = (s: (typeof steps)[number]) => { const t = task(s.title); return t?.due ? `On your calendar ${new Date(t.due + "T12:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}` : ""; };
  const stepNodes: TreeNode[] = shown.map((s, i) => {
    const t = task(s.title), done = !!t?.done;
    return { id: "s:" + s.title, label: s.title, short: s.short, sub: done ? "Done" : s === next ? "Do next" : when(s) || "Not planned yet", state: done ? "done" : s === next ? "next" : "open", panel: <>
      <span className="pt-kick">The middle · {nowName(p).toLowerCase()}, step {i + 1} of {shown.length}</span>
      <h3>{s.title}</h3><p>{s.why}</p>
      {done ? <div className="pt-acts"><button className="btn btn-secondary btn-sm" onClick={() => toggle(s.title, s.why)} data-testid="button-path-done">Mark not done</button></div> : <>
        <div className="pt-acts">{s.act && <button className={"btn btn-sm " + (s === next ? "btn-primary" : "btn-secondary")} onClick={s.act.run} data-testid="button-path-move">{s.act.label}</button>}
          <button className="btn btn-secondary btn-sm" onClick={() => toggle(s.title, s.why)} data-testid="button-path-done"><Check /> Mark done</button></div>
        <div className="pt-acts">{t?.due ? <span className="lab">{when(s)}</span> : <><span className="lab">When?</span>
          <button className="btn btn-ghost btn-sm" onClick={() => add(s.title, s.why, "Prepare", dayOf(2))} data-testid="button-path-when">This week</button>
          <button className="btn btn-ghost btn-sm" onClick={() => add(s.title, s.why, "Prepare", dayOf(9))} data-testid="button-path-when-next">Next week</button></>}
          <button className="btn btn-ghost btn-sm quiet" onClick={() => skipStep(s.title)} data-testid="button-path-skip">Not for me</button></div>
      </>}
    </> };
  });
  const jobNodes: TreeNode[] = roles.slice(0, 5).map((o) => {
    const yes = liked.includes(o.title), no = passed.includes(o.title);
    return { id: "j:" + o.soc, label: o.title, short: shortJob(o.title), sub: no ? "Not for me" : o.wage ? `${money(o.wage)}${o.change ? ` · ${o.change > 0 ? "+" : ""}${o.change}%` : ""}` : "", state: yes ? "liked" : no ? "pruned" : "open", panel: <>
      <span className="pt-kick">Ring · a job {midSentence(field)} leads to</span>
      <h3>{o.title}</h3>
      <p>{yes ? "Unlocked: its steps are open, and Remy also looks for these openings." : no ? "Set aside. Remy won't search for it. Tap \"Sounds like me\" to unlock it again." : "Does it sound like you? \"Sounds like me\" unlocks its steps, and Remy searches for what you keep."}</p>
      <div className="pt-facts"><div><b>{o.wage ? money(o.wage) : "Not listed"}</b><small>median pay</small></div><div><b>{o.change ? `${o.change > 0 ? "+" : ""}${o.change}%` : "Flat"}</b><small>by 2035</small></div><div><b>{o.openings ? Math.round(o.openings * 1000).toLocaleString("en-US") : "?"}</b><small>jobs a year</small></div></div>
      <div className="pt-acts mp-like" role="group" aria-label={`Does ${o.title} sound like you?`}>
        <button className={"btn btn-sm " + (yes ? "btn-primary" : "btn-secondary")} aria-pressed={yes} onClick={() => rate(o.title, "yes")} data-testid="button-path-like"><ThumbsUp /> Sounds like me</button>
        <button className={"btn btn-ghost btn-sm" + (no ? " off" : "")} aria-pressed={no} onClick={() => rate(o.title, "no")} data-testid="button-path-unlike"><ThumbsDown /> Not for me</button>
        <button className="btn btn-ghost btn-sm" onClick={() => go(`/opportunities?role=${encodeURIComponent(o.title)}`)} data-testid="button-path-openings">See openings</button>
      </div>
      <span className="pt-src">Pay and growth: US Bureau of Labor Statistics</span>
    </> };
  });
  const rootNodes: TreeNode[] = [
    ...skills.slice(0, cert || toAdd.length ? 3 : 4).map((s): TreeNode => { const t = task(`Learn: ${s.name}`), done = s.has || !!t?.done; return { id: "k:" + s.name, label: s.name, short: s.name.replace(/^Microsoft /, ""), state: done ? "done" : "open", panel: <>
      <span className="pt-kick">The middle · a skill {midSentence(field)} internships ask for</span>
      <h3>{s.name}</h3><p>{s.has ? "Already on your resume. It counts toward every job on your map." : t?.done ? "Learned. Add it to your resume's skills when you're ready." : "Postings for these jobs often ask for it, and it isn't on your resume yet. It helps every job on your map."}</p>
      {!s.has && <div className="pt-acts">
        {!t && <button className="btn btn-secondary btn-sm" onClick={() => add(`Learn: ${s.name}`, "Postings in your field ask for it", "Prepare")} data-testid="button-path-skill">Add step</button>}
        <button className="btn btn-ghost btn-sm" onClick={() => toggle(`Learn: ${s.name}`, "Postings in your field ask for it")} data-testid="button-path-skill-done">{t?.done ? "Mark not learned" : "I've learned it"}</button>
      </div>}
    </> }; }),
    ...toAdd.map((c): TreeNode => ({ id: "c:" + c, label: c, state: "open", panel: <>
      <span className="pt-kick">The middle · a certificate you've earned</span>
      <h3>{c}</h3><p>On your LinkedIn, not on your resume yet. You've earned it, so list it.</p>
      <div className="pt-acts"><button className="btn btn-primary btn-sm" onClick={() => addToResume(c)} data-testid="button-path-cert-add"><FilePlus /> Add to resume</button></div>
    </> })),
    ...(cert ? [{ id: "c:" + cert.name, label: cert.name, short: cert.name.split(/[(:]/)[0].trim(), state: "open" as const, panel: <>
      <span className="pt-kick">The middle · a certificate worth getting</span>
      <h3>{cert.name}</h3><p>{cert.when}</p>
      <div className="pt-acts"><a className="btn btn-secondary btn-sm" href={cert.source} target="_blank" rel="noreferrer" data-testid="link-path-cert"><Award /> See how to get it</a></div>
    </> }] : []),
  ].slice(0, 4);
  // The ability map (Dec 11, Julio: "like the ability trees RPG videogames use, focused on the jobs").
  const stepIcon = (t: string) => (/internship/i.test(t) ? Briefcase : /talk|person/i.test(t) ? MessageCircle : /resume/i.test(t) ? FileText : Bookmark);
  const coreNodes: WheelNode[] = [
    ...stepNodes.map((n) => ({ ...n, icon: stepIcon(n.label), name: /internship/i.test(n.label) ? "Internships" : /talk|person/i.test(n.label) ? "Talk to one" : /resume/i.test(n.label) ? "Add resume" : "Save 2 openings" })),
    // "Microsoft Office Specialist: Excel" → "Excel cert", "Electronic health records (like Epic)" → "Electronic health records".
    ...rootNodes.map((n) => { const c = n.id.startsWith("c:"), b = n.label.replace(/\s*\(.*?\)/g, "").replace(/^Microsoft /, "").replace(/ (Professional )?Certificate$/i, "");
      return { ...n, icon: c ? Award : Wrench, name: c && b.includes(":") ? `${b.split(":").pop()!.trim()} cert` : b }; }),
  ];
  // "Financial analysts" → "financial analyst", for "Talk to a financial analyst".
  const one = (t: string) => midSentence(shortJob(t)).replace(/s$/, "");
  const inCollege = year <= 4;
  const clusters: WheelCluster[] = roles.slice(0, 5).map((o, i) => {
    const head = jobNodes[i], kept = head.state === "liked", job = one(o.title), an = /^[aeiou]/.test(job) ? "an" : "a";
    const locked = <><p>Locked. Say "Sounds like me" on {shortJob(o.title).toLowerCase()} to unlock its steps.</p>
      <div className="pt-acts"><button className="btn btn-primary btn-sm" onClick={() => rate(o.title, "yes")} data-testid="button-wheel-unlock"><ThumbsUp /> Sounds like me</button></div></>;
    const step = (key: string, title: string, why: string, act: ReactNode, cost: string, name: string, icon: WheelNode["icon"]): WheelNode => {
      const t = task(title), done = !!t?.done;
      return { id: `${key}:${o.soc}`, label: title, name, cost, icon, sub: done ? "Done" : kept ? cost : "Locked", state: done ? "done" : kept ? "open" : "locked", panel: <>
        <span className="pt-kick">{shortJob(o.title)} · {cost}</span>
        <h3>{title}</h3><p>{why}</p>
        {!kept && !done ? locked : <div className="pt-acts">{!done && act}
          <button className="btn btn-secondary btn-sm" onClick={() => toggle(title, why)} data-testid="button-wheel-done">{done ? "Mark not done" : <><Check /> Mark done</>}</button></div>}
      </> };
    };
    const ed = o.education || "", needsMore = /master|doctor|professional/i.test(ed), edShort = ed.replace(/ degree$/i, "").replace(/ diploma or equivalent$/i, "").replace(/, no degree$/i, "").replace(/^Postsecondary nondegree award$/i, "Certificate") || "Varies";
    const kids: WheelNode[] = [
      step("m", `Talk to ${an} ${job}`, "Twenty minutes with someone who does the job tells you more than any posting. Ask what a normal week looks like and how they got in.",
        <button className="btn btn-primary btn-sm" onClick={() => openOut(`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent([shortJob(o.title), p.school.split(/[(·,]/)[0].trim()].filter(Boolean).join(" "))}`)} data-testid="button-wheel-meet"><Users /> Find one on LinkedIn</button>,
        "20 min", "Meet one", Users),
      step("o", `Save ${an} ${job} opening`, "Saving one puts its deadline on your Calendar, so you see what these postings ask for long before you apply.",
        <button className="btn btn-primary btn-sm" onClick={() => go(`/opportunities?role=${encodeURIComponent(o.title)}`)} data-testid="button-wheel-openings"><Bookmark /> See openings</button>,
        "10 min", "Save one", Bookmark),
      { id: `e:${o.soc}`, label: `Entry: ${ed || "no set degree"}`, name: "Degree", cost: edShort, icon: GraduationCap, sub: edShort,
        state: !needsMore && inCollege ? "done" : kept ? "open" : "locked", panel: <>
          <span className="pt-kick">{shortJob(o.title)} · what it needs</span>
          <h3>{ed || "No set degree"}</h3>
          <p>{needsMore ? "Most people start this job with a degree beyond a bachelor's, so it's a step after college. Ask the person you talk to how they got theirs." : inCollege ? "You're on your way: the degree you're earning is what most people start this job with." : "This is the usual way in."}</p>
          <span className="pt-src">Usual education to start: US Bureau of Labor Statistics</span>
        </> },
    ];
    return { head: { ...head, icon: Briefcase, cost: head.sub }, kids, gem: ["var(--gem-ruby)", "var(--gem-sky)", "var(--gem-green)", "var(--gem-violet)", "var(--gem-gold)"][i] };
  });
  const laterRow = (head: string) => <>
    <b>{head}</b>
    {later.length ? later.map((s) => <span key={s.what}><b>{YEARS[s.year]}</b><span>{short(s.what)}{s.optional ? <em> (optional)</em> : null}</span></span>) : <span><b>After college</b><span>Your first full-time role</span></span>}
  </>;

  const isNew = ver === "E" || ver === "F" || ver === "G";
  const [allDates, setAllDates] = useState(false);
  // The road carries the dates (Dec 12); the full lists open from its last stop instead of sitting below the map.
  const roadEl = planOpen && dates.length ? <PathRoad items={dates} task={task} add={add} onAll={() => { setAllDates(true); requestAnimationFrame(() => document.querySelector("[data-testid=dated-plan]")?.scrollIntoView({ behavior: "smooth", block: "start" })); }} /> : null;
  const listsOn = !roadEl || allDates;
  return (
    <div className="stack mp" data-testid="path-plan">
      <PageHead hue="path" icon={<Compass />} title="My Path" line="Your next step, the jobs your major leads to, and the dates to know." testid="path-head" context={<>
        <span className="small muted" data-testid="path-who">Planning for</span>
        <button className="chip chip-plain" onClick={() => go("/accounts?tab=profile")}>{yearName} <ChevronDown /></button>
        <label className="chip chip-plain"><span className="sr-only">Field</span>
          <select value={unsure ? "none" : key} onChange={(e) => setKey(e.target.value)} data-testid="select-path-field">
            {!mine && p.major.trim() && <option value="">{p.major.trim()}</option>}
            <option value="none">Not sure yet</option>
            {ROADS.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
          </select><ChevronDown />
        </label>
        {p.location && <button className="chip chip-plain" onClick={() => go("/accounts?tab=profile")}>{p.location} <ChevronDown /></button>}
      </>} />

      {!unsure && next?.act && !(owner && isNew) && <RemyNext title={next.title} why={next.why} label={next.act.label} onDo={next.act.run} onNotNow={() => skipStep(next.title)} />}

      {unsure ? <NotSure year={year} now={nowName(p)} picks={picks} savePicks={savePicks} setField={setKey} task={task} toggle={toggle} /> : (<>
        {owner && <VersionSwitch v={ver} set={setVer} />}
        {circleOn && ver === "live"
          ? <PathCircle strip={roadEl} jobs={roles} field={midSentence(field)} year={yearName} road={road} about={about} inCollege={year <= 4} school={p.school.split(/[(·,]/)[0].trim()}
              has={(n) => holdsCert(n, held) || !!skillProof(n, [resumeText])} liked={liked} passed={passed} rate={rate} task={task} add={(t, why, c) => add(t, why, c)} toggle={toggle} />
          : owner && (ver === "E" || ver === "F" || ver === "G")
          ? <PathNew v={ver} who={{ initial: (p.name || "Y").trim()[0].toUpperCase(), year: yearName, field: road?.label || p.major.trim() || "your field", school: p.school.split(/[(·,]/)[0].trim(), grad: p.graduation }}
              steps={shown} next={next} dates={dates} later={later} jobs={roles.slice(0, 5)} skills={skills} core={coreNodes} clusters={clusters} task={task} add={add} toggle={toggle} />
          : owner && ver !== "live"
          ? <PathVersionMap v={ver as "A" | "B" | "C" | "D"} core={coreNodes} clusters={clusters} dates={dates} field={midSentence(field)} year={yearName} task={task} add={add} />
          : <PathWheel road={roadEl} core={coreNodes} clusters={clusters} field={midSentence(field)} year={yearName} later={laterRow("Later years")} />}
        {planOpen && listsOn && !(owner && isNew) && <DatedPlan items={dates} task={task} add={add} />}
        {programsOpen && listsOn && !(owner && isNew) && <ProgramsCard list={programs.filter((g) => !dates.some((d) => d.id === `prog:${g.org}:${g.name}`))} more={dates.some((d) => d.kind === "program")} task={task} add={add} />}
        <IntlGuide />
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

function NotSure({ year, now, picks, savePicks, setField, task, toggle }: { year: number; now: string; picks: PathPicks; savePicks: (p: PathPicks) => Promise<unknown>; setField: (k: string) => void; task: (t: string) => Task | undefined; toggle: (title: string, why: string) => unknown }) {
  const tried = picks.tried || {};
  const felt = DIRS.filter((d) => tried[d.k]);
  const good = DIRS.filter((d) => tried[d.k] === "Energized" || tried[d.k] === "Fine").sort((a, b) => +(tried[a.k] !== "Energized") - +(tried[b.k] !== "Energized"));
  const next = [0, 1, 2].flatMap((i) => good.map((d) => d.roads[i])).map((k) => ROADS.find((r) => r.key === k)!).filter(Boolean).slice(0, 3);
  const tryIt = (d: (typeof DIRS)[number]) => { openOut(d.url); if (!(d.k in tried)) savePicks({ tried: { ...tried, [d.k]: "" } }); };
  // After college (or not in school) there's no upperclassman, and "as a after college" didn't read (Dec 12).
  const ask = year >= 5 ? "Ask one person who does the work how they chose" : "Ask one upperclassman how they chose", askWhy = "A 10-minute chat is enough. Ask what they wish they'd known " + (year >= 5 ? "when they started." : "as a " + YEARS[year].toLowerCase() + ".");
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
      <div className="mp-ch"><h2 id="mp-now2">{now}</h2><span className="mp-meta">{+triedOne + +!!task(ask)?.done} of 2 done</span></div>
      <ol className="mp-rows">
        <li className={"mp-row" + (triedOne ? " done" : "")}><span className={"mp-check" + (triedOne ? " done" : "")} aria-hidden="true">{triedOne && <Check />}</span><div><b>Try one direction above</b><span className="mp-why">{triedOne ? "Done. Say how it felt so Remy can point you somewhere." : "Pick the one that sounds least boring. It's free and you can stop anytime."}</span></div></li>
        <li className={"mp-row" + (task(ask)?.done ? " done" : "")}><button className={"mp-check" + (task(ask)?.done ? " done" : "")} onClick={() => toggle(ask, askWhy)} aria-label={task(ask)?.done ? `Mark "${ask}" not done` : `Mark "${ask}" done`} data-testid="button-path-ask-done">{task(ask)?.done && <Check />}</button><div><b>{ask}</b><span className="mp-why">{askWhy}</span></div></li>
      </ol>
    </section>
  </>);
}
