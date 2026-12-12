import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Award, BadgeCheck, Briefcase, CalendarDays, Check, Clock, FileText, GraduationCap, HandHeart, Lightbulb, Mic, NotebookPen, Square, Sparkles, Star, Trash2, UserPlus, Users } from "lucide-react";
import type { Contact, Workspace } from "@shared/types";
import { KIND_LABEL, addLogLine, answer, thankYouTask, draftLine, fmtHours, linkLog, monthDay, nextQuestions, readLog, readiness, seasonNumbers, type Chip, type LogEntry, type LogKind, type LogQuestion } from "@shared/experienceLog";
import { api, rid, useStore } from "../lib/store";
import { go } from "../lib/router";
import { canListen, useVoice } from "../lib/voice";
import { FitTextarea } from "./FitTextarea";
import { MeetingNotes, NotesRail, useMeetingsOpen } from "./MeetingNotes";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const ICON: Record<LogKind, typeof Star> = { service: HandHeart, event: CalendarDays, person: Users, project: Lightbulb, role: Star, award: Award, class: GraduationCap, work: Briefcase, other: NotebookPen };
/** Starters for a student who isn't sure what counts (both sides: "I don't know what to write"). */
const STARTERS: [string, string][] = [
  ["Volunteered", "Volunteered at "], ["Went to an event", "Went to "], ["Met someone", "Met "], ["Worked on a project", "Worked on "], ["Got a role or award", "Got "],
];

function ctxOf(w: Workspace) {
  const saved = new Set(w.savedJobIds);
  return { log: w.log || [], resume: w.resume?.doc, contacts: w.contacts, calendar: w.calendar, savedCompanies: [...new Set(w.jobs.filter((j) => saved.has(j.id)).map((j) => j.company))], targetRoles: w.profile.targetRoles };
}

/** The one box: say what you did, in one sentence or out loud. Shared by the Log page and Home. */
export function LogCapture({ onLogged, compact }: { onLogged?: (e: LogEntry) => void; compact?: boolean }) {
  const { ws, save, run, toast } = useStore();
  const w = ws!;
  const [text, setText] = useState("");
  const [base, setBase] = useState("");
  const voice = useVoice((t) => setText([base, t].filter(Boolean).join(" ")), (t) => setText([base, t].filter(Boolean).join(" ")), (m) => toast(m, true));
  const today = iso(new Date());
  // Something on the calendar that ended in the last two days and isn't logged yet: Remy asks about it by name.
  const asked = useMemo(() => {
    const logged = (w.log || []).map((e) => e.text.toLowerCase());
    return [...w.calendar].filter((c) => c.date < today && c.date >= iso(new Date(Date.now() - 2 * 864e5)) && (c.kind === "Event" || c.kind === "Interview") && !logged.some((t) => t.includes(c.title.toLowerCase())))
      .sort((a, b) => b.date.localeCompare(a.date))[0];
  }, [w.calendar, w.log, today]);
  const submit = () => run(async () => {
    const e = readLog(text, today, rid("lg"));
    await save("log", [e, ...(w.log || [])]);
    const t = thankYouTask(e);
    if (t) await save("tasks", [...w.tasks, t]);
    setText(""); onLogged?.(e);
  });
  const mic = canListen && <button type="button" className={"btn btn-sm " + (voice.on ? "btn-primary remy-listening" : "btn-ghost")} onClick={() => { if (!voice.on) setBase(text); voice.toggle(); }} aria-pressed={voice.on} aria-label={voice.on ? "Stop listening" : "Say it"} data-testid="button-log-mic">{voice.on ? <Square size={14} /> : <Mic size={14} />} <span className="lg-say">{voice.on ? "Listening…" : "Say it"}</span></button>;
  // Home (Dilan, Dec 12): one line in the greeting, like a quick-capture bar, not a big empty box.
  if (compact) return (
    <section className="lg-bar" data-testid="log-capture">
      <span className="lg-bar-ic" aria-hidden><NotebookPen size={16} /></span>
      <FitTextarea className="textarea" rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && text.trim().length >= 6) { e.preventDefault(); submit(); } }} maxLength={2000}
        placeholder={asked ? `How did ${asked.title} go? Who you met, what you learned` : "What did you do today? A shift, an event, someone you met…"} aria-label={asked ? `How did ${asked.title} go?` : "What did you do today?"} data-testid="input-log" />
      {mic}
      <button className="btn btn-primary btn-sm" onClick={submit} disabled={text.trim().length < 6} data-testid="button-log-add">Log it <ArrowRight size={14} /></button>
    </section>
  );
  return (
    <section className="lg-capture" data-testid="log-capture">
      <div className="lg-capture-head">
        <h2>{asked ? <>How did <b>{asked.title}</b> go?</> : "What did you do today?"}</h2>
        <span className="small muted">{asked ? `It was on your calendar ${asked.date === iso(new Date(Date.now() - 864e5)) ? "yesterday" : monthDay(asked.date)}.` : "One sentence is enough. Volunteering, an event, someone you met, a project, a shift."}</span>
      </div>
      <div className="lg-box">
        <FitTextarea className="textarea" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder={asked ? `Who you met, what you learned, anything` : "e.g. Volunteered at the food bank for 3 hours with my chapter"} aria-label="What you did" data-testid="input-log" />
        <div className="lg-box-row">
          {mic}
          <button className="btn btn-primary btn-sm" onClick={submit} disabled={text.trim().length < 6} data-testid="button-log-add">Log it <ArrowRight size={14} /></button>
        </div>
      </div>
      {!text && <div className="lg-starters" data-testid="log-starters"><span className="xs muted">Not sure what counts? Start with</span>
        {STARTERS.map(([l, s]) => <button key={l} className="chip chip-plain" onClick={() => setText(s)} data-testid={`chip-log-start-${l.split(" ")[0].toLowerCase()}`}>{l}</button>)}</div>}
    </section>
  );
}

/** Remy's read of one entry: what he understood, what it links to, whether it's resume-ready, and his questions. */
function RemyRead({ e, head = true, onChange }: { e: LogEntry; head?: boolean; onChange: (e: LogEntry) => void }) {
  const { ws, save, run, setWs } = useStore();
  const w = ws!;
  const l = linkLog(e, ctxOf(w));
  const r = head ? readiness(e, l) : { state: "log" as const, why: `Counted in your ${e.org} total. The newest visit carries the resume suggestion.` };
  const qs = nextQuestions(e);
  const d = draftLine(e, l);
  const [typing, setTyping] = useState<{ q: string; chip: Chip } | null>(null);
  const [typed, setTyped] = useState("");
  const [line, setLine] = useState<string | null>(null);
  // The line goes on the real resume (PUT /api/resume/doc, like Path's certificates); no resume yet sends them to make one.
  const addIt = () => (w.resume ? run(async () => {
    setWs(await api("PUT", "/api/resume/doc", { doc: addLogLine(w.resume!.doc, e, l, line ?? d.line), base: w.resume!.editedAt || w.resume!.uploadedAt }));
    onChange({ ...e, resume: "added" });
  }, `Added to ${d.where} on your resume`) : go("/resume"));
  const pick = (q: LogQuestion, c: Chip) => (c.type ? (setTyping({ q: q.id, chip: c }), setTyped("")) : onChange(answer(e, q.id, c)));
  const addContact = (i: number) => run(async () => {
    const p = e.people![i];
    const c: Contact = { id: rid("ct"), name: p.name, title: p.title || "", org: p.org || "", email: e.answers?.reach?.v.includes("@") ? e.answers.reach.v : "", why: e.answers?.talked?.v || "", tags: ["From your log"], label: "Student provided", met: e.org || "", metOn: e.at };
    await save("contacts", [c, ...w.contacts]);
    onChange({ ...e, contactId: c.id });
  });
  const facts: [typeof Star, string][] = [[ICON[e.kind], KIND_LABEL[e.kind]], ...(e.org ? [[BadgeCheck, e.org]] as [typeof Star, string][] : []), [CalendarDays, e.at === iso(new Date()) ? "Today" : monthDay(e.at)], ...(e.hours ? [[Clock, fmtHours(e.hours)]] as [typeof Star, string][] : []), ...(e.count ? [[Sparkles, e.count]] as [typeof Star, string][] : []),
    // What the student told Remy, shown back so they can see the line uses exactly that.
    ...Object.entries(e.answers || {}).filter(([q, x]) => x.v && q !== "hours" && x.sure !== "unknown" && x.sure !== "na").map(([, x]) => [Check, x.sure === "about" ? `about ${x.v}` : x.v] as [typeof Star, string])];
  return (
    <div className="lg-read" data-testid="log-read">
      <div className="lg-said">“{e.text}”</div>
      <div className="lg-facts" data-testid="log-facts">{facts.map(([I, t], i) => <span key={i} className="lg-fact"><I size={13} />{t}</span>)}</div>
      <ul className="lg-links" data-testid="log-links">
        {l.thread.length > 1 && <li><b>{ordinal(l.thread.length)} time at {e.org}.</b> {l.hours ? `${fmtHours(l.hours)} since ${monthDay(l.since)}.` : `Since ${monthDay(l.since)}.`}</li>}
        {l.onResume && <li>Already on your resume under <b>{l.onResume.section}</b>{l.onResume.role ? ` as ${l.onResume.role}` : ""}.</li>}
        {l.calendar && <li>Matches <b>{l.calendar.title}</b> on your calendar.</li>}
        {l.company && <li>You saved an opening at <b>{l.company}</b>. This counts when you apply there.</li>}
        {l.skills.length > 0 && <li>Shows <b>{l.skills.join(", ")}</b>, from the skills employers ask for most (NACE).</li>}
      </ul>
      {(e.people || []).map((p, i) => (
        <div key={i} className="lg-person" data-testid="log-person">
          <span className="lg-avatar">{p.name.split(" ").map((x) => x[0]).join("")}</span>
          <span className="lg-person-txt"><b>{p.name}</b><small>{[p.title, p.org].filter(Boolean).join(" at ") || "Add where they work later"}</small></span>
          {e.contactId || l.knownPeople.includes(p.name) ? <span className="chip chip-live"><Check size={12} /> In Community</span>
            : <button className="btn btn-secondary btn-sm" onClick={() => addContact(i)} data-testid="button-log-add-contact"><UserPlus size={14} /> Save to Community</button>}
        </div>
      ))}
      {e.kind === "person" && <p className="lg-next small" data-testid="log-followup"><Clock size={13} /> Sending {e.people?.[0]?.name.split(" ")[0] || "them"} a thank-you is in your To-dos{w.tasks.find((t) => t.id === `t-${e.id}`) ? ` for ${monthDay(w.tasks.find((t) => t.id === `t-${e.id}`)!.due)}` : ""}. Nothing is sent for you.</p>}
      {qs.length > 0 && <div className="lg-qs" data-testid="log-questions">
        {qs.map((q) => (
          <div key={q.id} className="lg-q" data-testid={`log-q-${q.id}`}>
            <b>{q.q}</b><small>{q.why}</small>
            <div className="lg-chips">{q.chips.map((c) => <button key={c.label} className={"chip " + (c.sure === "unknown" || c.sure === "na" ? "chip-plain lg-chip-soft" : "chip-plain")} onClick={() => pick(q, c)} data-testid={`chip-log-${q.id}-${c.sure}`}>{c.label}</button>)}</div>
            {typing?.q === q.id && <div className="lg-type"><input className="input" autoFocus value={typed} onChange={(x) => setTyped(x.target.value)} placeholder={typing.chip.sure === "about" ? "Your best guess" : "Type it"} data-testid="input-log-answer" />
              <button className="btn btn-primary btn-sm" disabled={!typed.trim()} onClick={() => { onChange(answer(e, q.id, typing.chip, typed)); setTyping(null); }} data-testid="button-log-answer">Add</button></div>}
          </div>
        ))}
      </div>}
      {e.kind !== "person" && <div className={"lg-verdict " + r.state} data-testid="log-verdict">
        {r.state === "ready" ? <>
          <span className="lg-verdict-kick"><FileText size={14} /> That might be good to add to your resume</span>
          <small>{r.why}</small>
          {e.resume === "added" ? <p className="small"><Check size={13} /> Added to <b>{d.where}</b>. You can change it any time on Resume.</p> : e.resume === "dismissed" ? <p className="small muted">Kept in your log only.</p> : <>
            <div className="lg-compare" data-testid="log-compare">
              <div><span className="xs muted">What you said</span><p>{e.text}</p></div>
              <div><span className="xs muted">{l.onResume ? `New line for ${d.where}` : `New entry in ${d.where}`}</span>
                {d.entry && <b className="small">{[d.entry.role, d.entry.org].filter(Boolean).join(", ")} <span className="muted">· {d.entry.dates}</span></b>}
                <FitTextarea className="textarea" value={line ?? d.line} onChange={(x) => setLine(x.target.value)} aria-label="Resume line" data-testid="input-log-line" /></div>
            </div>
            <span className="xs muted">Only your words and the numbers you gave. Nothing is added until you press Add.</span>
            <div className="row"><button className="btn btn-primary btn-sm" onClick={addIt} disabled={!(line ?? d.line).trim()} data-testid="button-log-resume-add">Add to my resume</button>
              <button className="btn btn-ghost btn-sm" onClick={() => onChange({ ...e, resume: "dismissed" })} data-testid="button-log-resume-no">Keep it in my log</button></div>
          </>}
        </> : r.state === "growing" ? <>
          <span className="lg-verdict-kick"><Clock size={14} /> Not on your resume yet: {r.left}</span>
          <small>{r.why} I'll tell you the moment it's ready.</small>
        </> : <><span className="lg-verdict-kick"><NotebookPen size={14} /> Kept in your log</span><small>{r.why}</small></>}
      </div>}
    </div>
  );
}
/** Only the newest entry at a place speaks for it; older visits are counted in its total. */
const headOf = (e: LogEntry, log: LogEntry[]) => !e.org || !log.some((x) => x.id !== e.id && x.org?.toLowerCase() === e.org!.toLowerCase() && (x.at > e.at || (x.at === e.at && x.createdAt > e.createdAt)));
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

/** Tracker's Log tab (Dilan, Dec 10: the log lives in Tracker, the one place students track everything). */
export function LogTab({ query }: { query?: URLSearchParams }) {
  const { ws, save, run } = useStore();
  const w = ws!;
  // The server accepts any kind string; an unknown one (older data, the app) must not crash Tracker.
  const log = (w.log || []).map((e) => (e.kind in ICON ? e : { ...e, kind: "other" as LogKind }));
  const notesOn = useMeetingsOpen(); // meeting notes, owners first (MeetingNotes.tsx)
  const [open, setOpen] = useState<string>(query?.get("open") || "");
  const today = iso(new Date());
  const term = today.slice(5) >= "08-01" ? `${today.slice(0, 4)}-08-01` : `${today.slice(0, 4)}-01-01`;
  const n = seasonNumbers(log, term);
  const ctx = ctxOf(w);
  const heads = log.filter((e) => headOf(e, log));
  const ready = heads.filter((e) => !e.resume && readiness(e, linkLog(e, ctx)).state === "ready");
  const growing = heads.filter((e) => e.org && readiness(e, linkLog(e, ctx)).state === "growing");
  const followUps = log.filter((e) => e.kind === "person" && e.at >= iso(new Date(Date.now() - 10 * 864e5))).slice(0, 3);
  // A new entry opens with Remy's read and scrolls into view, so the student sees what he understood right away.
  useEffect(() => { if (open) requestAnimationFrame(() => document.querySelector(".lg-item.open")?.scrollIntoView({ behavior: "smooth", block: "start" })); }, [open]);
  const change = (e: LogEntry) => run(() => save("log", log.map((x) => (x.id === e.id ? e : x))));
  const remove = (id: string) => run(() => save("log", log.filter((x) => x.id !== id)));
  const weeks = useMemo(() => {
    const m = new Map<string, LogEntry[]>();
    for (const e of [...log].sort((a, b) => b.at.localeCompare(a.at) || b.createdAt.localeCompare(a.createdAt))) {
      const d = new Date(e.at + "T12:00"); d.setDate(d.getDate() - d.getDay());
      const k = iso(d); m.set(k, [...(m.get(k) || []), e]);
    }
    return [...m];
  }, [log]);
  const weekName = (k: string) => { const now = new Date(today + "T12:00"); now.setDate(now.getDate() - now.getDay()); const s = iso(now); return k === s ? "This week" : k === iso(new Date(now.getTime() - 7 * 864e5)) ? "Last week" : `Week of ${monthDay(k)}`; };
  return (
    <div className="lg" data-testid="page-log">
      <p className="op-say lg-say" data-testid="log-head"><b>{n.entries ? `${n.entries} thing${n.entries === 1 ? "" : "s"} logged this term.` : "Everything you do, in one place."}</b> {ready.length ? `${ready.length} ${ready.length === 1 ? "is" : "are"} ready for your resume.` : "I'll tell you when something is ready for your resume."}</p>
      <div className="lg-grid">
        <div className="stack">
          <LogCapture onLogged={(e) => setOpen(e.id)} />
          {notesOn && <MeetingNotes onLogged={setOpen} />}
          {!log.length && <section className="op-card lg-empty" data-testid="log-empty"><h3>What counts?</h3>
            <p className="small muted">More than you think. A volunteer shift, a club meeting where you ran something, a career fair, a coffee with an alum, a class project you're proud of, a new role. Most students forget these by the time they write a resume. Say it here the day it happens and I'll keep the hours, the names and the dates.</p></section>}
          {weeks.map(([k, items]) => (
            <section key={k} className="lg-week" data-testid="log-week">
              <span className="op-kick">{weekName(k)}</span>
              <ul className="lg-list">{items.map((e) => {
                const I = ICON[e.kind]; const l = linkLog(e, ctx); const head = headOf(e, log); const r = readiness(e, l); const isOpen = open === e.id;
                return (
                  <li key={e.id} className={"lg-item" + (isOpen ? " open" : "")}>
                    <button className="lg-row" onClick={() => setOpen(isOpen ? "" : e.id)} aria-expanded={isOpen} data-testid="button-log-item">
                      <span className="lg-ic" data-kind={e.kind}><I size={16} /></span>
                      <span className="lg-row-txt"><b>{e.text}</b><small>{[new Date(e.at + "T12:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }), e.hours ? fmtHours(e.hours) : "", e.people?.length ? `${e.people.length} ${e.people.length === 1 ? "person" : "people"}` : ""].filter(Boolean).join(" · ")}</small></span>
                      {!head ? <span className="chip chip-plain">In your {e.org} total</span> : e.resume === "added" ? <span className="chip chip-live">On resume</span> : r.state === "ready" ? <span className="chip chip-fox">Ready for resume</span> : r.state === "growing" ? <span className="chip chip-plain">{l.thread.length} of 3 visits</span> : nextQuestions(e).length ? <span className="chip chip-plain">{nextQuestions(e).length} question{nextQuestions(e).length === 1 ? "" : "s"}</span> : null}
                    </button>
                    {isOpen && <><RemyRead e={e} head={head} onChange={change} /><button className="btn btn-ghost btn-sm lg-del" onClick={() => remove(e.id)} data-testid="button-log-delete"><Trash2 size={14} /> Delete</button></>}
                  </li>
                );
              })}</ul>
            </section>
          ))}
        </div>
        <aside className="stack lg-rail">
          {notesOn && <NotesRail />}
          <section className="op-card" data-testid="log-ready"><h3>Ready for your resume</h3>
            {ready.length ? <ul className="lg-mini">{ready.slice(0, 4).map((e) => <li key={e.id}><button onClick={() => setOpen(e.id)} data-testid="button-log-ready"><b>{draftLine(e, linkLog(e, ctx)).line}</b><small>{draftLine(e, linkLog(e, ctx)).where}</small></button></li>)}</ul>
              : <p className="small muted">Nothing yet. Recurring things are ready after 3 visits or 10 hours; a role, award or project right away.</p>}
            {growing.length > 0 && <ul className="lg-mini lg-growing">{growing.slice(0, 3).map((e) => { const l = linkLog(e, ctx); return <li key={e.id}><span><b>{e.org}</b><small>{l.thread.length} of 3 visits · {fmtHours(l.hours)}</small></span><i style={{ "--p": `${Math.min(100, Math.max(l.thread.length / 3, l.hours / 10) * 100)}%` } as React.CSSProperties} /></li>; })}</ul>}
          </section>
          <section className="op-card" data-testid="log-numbers"><h3>This term in numbers</h3>
            <div className="lg-nums"><div><b>{Math.round(n.hours * 4) / 4}</b><span>hours</span></div><div><b>{n.people}</b><span>people met</span></div><div><b>{n.events}</b><span>events</span></div><div><b>{n.places}</b><span>places</span></div></div>
            <p className="xs muted">Totals from what you logged. Scholarship and application forms often ask for these.</p>
          </section>
          {followUps.length > 0 && <section className="op-card" data-testid="log-followups"><h3>Follow up</h3>
            <ul className="lg-mini">{followUps.map((e) => <li key={e.id}><button onClick={() => (e.contactId ? go("/community") : setOpen(e.id))} data-testid="button-log-followup"><b>Thank {e.people?.[0]?.name || "them"}{e.people?.[0]?.org ? ` (${e.people[0].org})` : ""}</b><small>{iso(new Date(new Date(e.at + "T12:00").getTime() + 2 * 864e5)) < today ? "Best sent soon, a late thank-you still counts" : `By ${monthDay(iso(new Date(new Date(e.at + "T12:00").getTime() + 2 * 864e5)))}`}. Opens in your own mail.</small></button></li>)}</ul>
          </section>}
        </aside>
      </div>
    </div>
  );
}
