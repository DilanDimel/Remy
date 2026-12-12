import { useT } from "../lib/i18n";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ApplyLink } from "../components/ApplyLink";
import { SeasonCard } from "../components/SeasonCard";
import { ApplyNudge } from "../components/ApplyNudge";
import { MissionBoard } from "../components/Game";
import { ArrowRight, ArrowUpRight, Brain, Briefcase, CalendarCheck, Sun, Check, ChevronDown, ChevronUp, Compass, FileText, Flame, ListChecks, MapPin, Mic } from "lucide-react";
import type { CalItem, Job, Task, Workspace } from "@shared/types";
import { api, daysUntil, fmtDate, rid, useDraft, useOwnerView, useOwnersOnly, useStore } from "../lib/store";
import { useMedia } from "../hooks/use-mobile";
import { openRemy } from "../lib/tailorChat";
import { CAREER_QUEST_ON } from "@shared/game";
import { useCompleting } from "../lib/completing";
import { go } from "../lib/router";
import { kindLabel, shortPlace, useJobs } from "../lib/jobs";
import { DueChip, Empty, Remy, RemyNext, StatusChip } from "../components/common";
import { firstName } from "@shared/names";
import { gettingStarted } from "@shared/progress";
import { many, remyLine } from "@shared/homeLine";
import { nextAction } from "@shared/nextAction";
import { dailyStreak, dayKey, streakDays, weekDots } from "@shared/daily";
import { OrgLogo } from "../components/OrgLogo";
import { LogCapture } from "../components/ExperienceLog";
import { BriefStrip } from "./Brief";
import { useAccess, useCanGo, useSimple } from "../components/ComingSoon";
import { useUsualWait } from "../components/Outcomes";
import { greetingFor } from "@shared/greeting";
import { openingRanker } from "@shared/order";

type Tab = "todos" | "events" | "opps";

// A big faint drawing in the corner of the "one thing" card, picked from where the button goes.
const nextArt = (link: string, interview: boolean) => interview || link.startsWith("/interview") ? Mic : link.startsWith("/resume") ? FileText : link.startsWith("/opportunities") ? Briefcase : link.startsWith("/path") ? Compass : link.startsWith("/calendar") ? CalendarCheck : ListChecks;

// A rough time for the one thing, so it feels small (owners).
const etaFor = (link: string, interview: boolean) => interview ? "about 15 min" : link === "/resume?tab=base" ? "about 4 min · unlocks Tailor" : link.startsWith("/resume?tab=tailor") ? "about 5 min" : link.startsWith("/interview") ? "about 10 min" : link.startsWith("/opportunities") ? "about 2 min" : "";

const greeting = () => greetingFor(new Date().getHours());

export default function Home() {
  const t = useT();
  const { ws, save, run, setWs } = useStore();
  const ownerView = useOwnerView();
  const { simple, game } = useSimple();
  const w = ws!;
  const { jobs, fits } = useJobs();
  // The picked list (To-Dos, Events, Opportunities) is remembered in this browser, like the other view choices.
  const [savedTab, setSavedTab] = useDraft("homeTab");
  const tab: Tab = (["todos", "events", "opps"] as Tab[]).includes(savedTab as Tab) ? (savedTab as Tab) : "todos";
  const setTab = (k: Tab) => setSavedTab(k === "todos" ? "" : k);
  const [open, setOpen] = useState<string>("");
  // Night Home (one screen): an opened row can sit past its card's bottom, and the card then scrolls; bring the row into view.
  useEffect(() => { if (open) requestAnimationFrame(() => document.querySelector(".home-lists .open")?.scrollIntoView({ block: "nearest" })); }, [open]);
  const name = firstName(w);

  // Since you were last here: the previous visit is kept for this page view; the new one is saved once.
  const [since] = useState(() => w.settings.lastSeenAt || "");
  useEffect(() => { if (!since || Date.now() - Date.parse(since) > 30 * 60_000) save("settings", { lastSeenAt: new Date().toISOString() }).catch(() => {}); }, []);
  const from = since || new Date(Date.now() - 7 * 864e5).toISOString();
  const sinceLabel = since ? (Date.now() - Date.parse(since) < 20 * 3600_000 ? "earlier today" : fmtDate(since)) : "";
  const newJobs = (jobs || []).filter((j) => (j.foundAt || "") > from && !w.hiddenJobIds.includes(j.id) && !fits[j.id]?.excluded && fits[j.id]?.regionMatch !== false).length;
  const updates = w.tracker.filter((t) => t.events.some((e) => e.at > from && !/^Manual/.test(e.source))).length;
  const soon = w.calendar.filter((c) => c.kind === "Deadline" && (daysUntil(c.date) ?? -1) >= 0 && (daysUntil(c.date) ?? 99) <= 7).length;
  const mine = new Set([...w.savedJobIds, ...w.applications.map((a) => a.jobId)]);
  const closedSince = w.jobs.filter((j) => { const c = j.checks?.[0]; return mine.has(j.id) && !!c && c.at > from && (c.result === "closed-signal" || c.httpStatus === 404 || c.httpStatus === 410); }).length;
  const canGo = useCanGo();
  const briefOpen = useAccess()("brief") === "open"; // Today's brief (owners first): replaces the single next-step card
  const logOpen = useAccess()("log") === "open"; // Remy's log (owners first, Dec 10): the box under the next step
  const knowsOpen = useAccess()("knows") === "open";
  const sinceRows: [string, string, string][] = [
    // These open the Openings page with the cards they count first (it shows 10 at a time).
    ...(newJobs ? [[`New openings for you`, String(newJobs), `/opportunities?show=new&since=${encodeURIComponent(from)}`] as [string, string, string]] : []),
    ...(updates && canGo("/progress") ? [[`Application updates`, String(updates), "/progress"] as [string, string, string]] : []),
    // Saved or applied-to openings Remy's background check found closed since the last visit.
    ...(closedSince ? [[`Saved openings that closed`, String(closedSince), `/opportunities?show=closed&since=${encodeURIComponent(from)}`] as [string, string, string]] : []),
    ...(soon ? [[`Deadlines in the next 7 days`, String(soon), "/calendar"] as [string, string, string]] : []),
    ...(w.memory.some((m) => m.status === "suggested") ? [["Facts to approve", String(w.memory.filter((m) => m.status === "suggested").length), "/accounts?tab=memory"] as [string, string, string]] : []),
  ];

  // Interview Tomorrow: an interview in the next two days overrides everything else on Home.
  // Whole calendar days from today (noon to noon, so daylight-saving changes don't shift it).
  const interview = w.calendar.find((c) => { const n = daysUntil(c.date); return c.kind === "Interview" && n !== null && n >= 0 && n <= 2; });
  const addPrep = async () => {
    const who = interview!.title.replace(/^interview( with)?:?\s*/i, "");
    const prep = [
      [`Research ${who}: what they do, recent news, the team`, "Ten minutes of reading gives you a better question to ask at the end."],
      ["Pick two true stories from your resume for this role", "One about a challenge, one about a result. Say what you did, not just the team."],
      ["Test your setup: link, camera, mic, quiet spot", "Or plan your route and arrive 10 minutes early if it's in person."],
    ].filter(([t]) => !w.tasks.some((x) => x.title === t)).map(([title, why]) => ({ id: rid("t"), title, why, due: interview!.date, category: "Prepare" as const, done: false, source: "Interview prep" }));
    if (prep.length) await run(() => save("tasks", [...prep, ...w.tasks]), "Added 3 prep steps to your to-dos");
    if (canGo("/progress")) go("/progress?tab=todos"); // Tracker locked: the steps show in Coming up on Home
  };
  // The rules live in shared/nextAction.ts, so the phone app suggests the same one thing.
  const interviewOpen = canGo("/interview"), trackerOpen = canGo("/progress");
  const followUps = useAccess()("followups") === "open" && trackerOpen; // owners first (Dec 11)
  const usual = useUsualWait(); // outcome graph (owners first, Dec 12): the company's usual wait times the first follow-up
  const next = useMemo(() => nextAction(w, jobs, fits, { ownerView, interviewOpen, trackerOpen, followUps, usual }), [w, jobs, fits, ownerView, interviewOpen, trackerOpen, followUps, usual]);
  // Not now on Remy's next step: hidden on this device until tomorrow, or until the step changes.
  const laterKey = `remy.later.${dayKey()}.${next.title}`;
  const [laterTick, setLaterTick] = useState(0);
  const later = useMemo(() => { try { return !!localStorage.getItem(laterKey); } catch { return false; } }, [laterKey, laterTick]);
  const notNow = () => { try { localStorage.setItem(laterKey, "1"); } catch { /* private window */ } setLaterTick((n) => n + 1); };

  // Steps on a locked page (Interview, Community for students) are left out, so the card can always be finished.
  const starting = gettingStarted(w).filter((x) => canGo(x.link));
  // Redesign stage 2 (owners first): a small celebration when a getting-started step gets done since the last visit.
  const doneNow = starting.filter((x) => x.done).length;
  const [cheer, setCheer] = useState(false);
  useEffect(() => {
    const key = "remy.startDone." + w.profile.email;
    let before = -1;
    try { before = Number(localStorage.getItem(key) ?? -1); localStorage.setItem(key, String(doneNow)); } catch {}
    if (before >= 0 && doneNow > before) { setCheer(true); const t = setTimeout(() => setCheer(false), 3500); return () => clearTimeout(t); }
  }, [doneNow]);
  const { isFading, mark } = useCompleting();
  // Coming up (Dilan, Dec 12): it said "Nothing due this week" with a deadline 3 days out, because it only read to-dos.
  // Calendar entries for the next three weeks sit in the same list, soonest first.
  const dayNow = dayKey();
  const [briefKeys, setBriefKeys] = useState<string[]>([]);
  const inBrief = (id: string) => briefKeys.some((k) => k.split(":")[1] === id);
  const upcoming = w.calendar.filter((c) => c.date >= dayNow && (daysUntil(c.date) ?? 99) <= 21 && !w.tasks.some((x) => x.title === c.title)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const todos = w.tasks.filter((t) => !t.done || isFading(t.id)).sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999")).slice(0, ownerView ? 6 : 3);
  // Only places the student chose (Opportunities can still show the rest).
  // Same rules as the Opportunities page: nothing it hides (not eligible, not in their fields, closed) shows here either.
  const active = (jobs || []).filter((j) => !w.hiddenJobIds.includes(j.id) && !fits[j.id]?.excluded && !fits[j.id]?.closed && fits[j.id]?.regionMatch !== false && (!j.deadline || (daysUntil(j.deadline) ?? 0) >= 0));
  const events = active.filter((j) => j.kind === "event").slice(0, 3);
  // Same order as Jobs and Resume (shared/order.ts): Home, Jobs and Resume each ranked openings their own way (Dec 4).
  const opps = active.filter((j) => j.kind !== "event" && !inBrief(j.id)).sort(openingRanker(w, jobs || [], fits).compare()).slice(0, ownerView ? 6 : 3);
  const toggleTask = (t: Task) => { if (!t.done) mark(t.id); return run(() => api<Workspace>("PATCH", `/api/tasks/${t.id}`, { done: !t.done }).then(setWs)); };
  const moreLink = tab === "todos" ? (trackerOpen ? "/progress?tab=todos" : "")  : tab === "events" ? "/opportunities?kind=event" : "/opportunities?kind=jobs";

  const calRow = (c: CalItem) => {
    const d = new Date(c.date + "T12:00"), n = daysUntil(c.date) ?? 0;
    return (
      <button key={c.id} className="item hm-cal" data-kind={c.kind} onClick={() => go("/calendar")} data-testid="button-home-cal">
        <span className="hm-date"><small>{d.toLocaleDateString(undefined, { weekday: "short" })}</small><b>{d.getDate()}</b></span>
        <span className="item-main"><b className="item-title">{c.title}</b><span className="why">{t(c.kind)}{c.time ? ` · ${new Date(`2000-01-01T${c.time}`).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : ""}</span></span>
        <span className={"chip " + (n <= 3 ? "chip-setup" : "chip-plain")}>{n === 0 ? t("Today") : n === 1 ? t("Tomorrow") : t("{d}d left", { d: n })}</span>
      </button>
    );
  };
  const coming = [...upcoming.filter((c) => !inBrief(c.id)).map((c) => ({ key: c.id, at: c.date, row: calRow(c) })), ...todos.map((x) => ({ key: x.id, at: x.due || "9999", row: todoRow(x) }))].sort((a, b) => a.at.localeCompare(b.at)).slice(0, ownerView ? 6 : 3);
  function todoRow(t: Task) { return (
    <div key={t.id} className={"item todo-row" + (t.done ? " completing" : "") + (open === t.id ? " open" : "")}>
      <button className="check" role="checkbox" aria-checked={t.done} onClick={() => toggleTask(t)} aria-label={`Mark ${t.title} done`} data-testid="checkbox-task">{t.done && <Check size={13} />}</button>
      <div className="item-main">
        <button className="item-title" data-testid="button-todo-title" style={{ textAlign: "left", padding: 0, fontWeight: 700 }} onClick={() => setOpen(open === t.id ? "" : t.id)}>{t.title}</button>
        <div className="why">{t.why}</div>
        {open === t.id && (
          <div className="row" style={{ marginTop: 8 }}>
            <span className="chip chip-plain">{t.category}</span>
            <span className="xs muted">Source: {t.source}</span>
            {t.link && <button className="btn btn-secondary btn-sm" onClick={() => go(t.link!)}>Go <ArrowRight size={14} /></button>}
          </div>
        )}
      </div>
      {t.due && <DueChip due={t.due} done={t.done} />}
      <button className="icon-btn" onClick={() => setOpen(open === t.id ? "" : t.id)} aria-label="Details">{open === t.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</button>
    </div>
  ); }
  // Owners (Nov 23 review): an empty "This week" card was dead space, so it offers today's My Path quests instead.
  const rated = Object.values(w.jobFeedback || {}).filter((f) => f.createdAt && dayKey(new Date(f.createdAt)) === dayKey()).length;
  const noTodos = !game ? (simple && ownerView
    // Polish pass (Dec 4): the shared empty state, one line and one next step.
    ? <div data-testid="home-no-todos" style={{ "--h": "var(--hue-cal)" } as React.CSSProperties}><Empty icon={<CalendarCheck size={20} />} title={t("Nothing due this week")} body={t("Save an opening and its deadline lands here.")} action={<button className="btn btn-secondary btn-sm" onClick={() => go("/opportunities")} data-testid="button-home-find">{t("Find openings")}</button>} /></div>
    : <p className="muted small" style={{ padding: "14px 0" }} data-testid="home-no-todos">{t("No to-dos yet. Save an opening and Remy adds its deadline here, or add your own in Calendar.")}</p>) : !ownerView ? <p className="muted small" style={{ padding: "14px 0" }}>No open to-dos. Your plan in My Path can suggest a few.</p> : (
    <div data-testid="home-quests">
      <p className="muted small" style={{ margin: "10px 0 2px" }}>{t("No to-dos yet. Today's quests from My Path:")}</p>
      {([[t("Keep or pass 3 openings"), `${Math.min(3, rated)}/3`, "/opportunities"], [t("Decode one job"), w.game?.days?.[dayKey()]?.includes("role") ? "1/1" : "0/1", "/path?play=1"]] as const).map(([q, n, link]) => (
        <div key={q} className="item todo-row">
          <div className="item-main"><b>{q}</b><div className="why">{t("{n} today · counts toward your season", { n })}</div></div>
          <button className="btn btn-secondary btn-sm" onClick={() => go(link)} data-testid="button-home-quest">{t("Go")} <ArrowRight size={14} /></button>
        </div>
      ))}
    </div>
  );
  // Desktop lists hold up to six and show only the rows that fit the screen (.home-lists in index.css); phones keep three.
  const more = (i: number, row: ReactNode, key: string) => (i < 3 ? row : <div key={key} className="home-extra">{row}</div>);
  const jobRow = (j: Job, i = 0) => <JobRow key={j.id} j={j} why={fits[j.id]?.why} open={open === j.id} onToggle={() => setOpen(open === j.id ? "" : j.id)} mono={ownerView} matched={fits[j.id]?.matched} top={ownerView && i === 0 && j.kind !== "event"} />;

  return (
    <>
      <CoverGlance w={w} jobs={jobs || []} />
      <div className="page-head hm-hero">
        <div>
          <span className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</span>
          <h1 data-testid="text-greeting">{t(greeting())}{name ? `, ${name}` : ""}.</h1>
          {/* At a glance (Dec 12): three real counts, each a way in. */}
          <div className="hm-glance" data-testid="home-glance">
            <button onClick={() => go("/calendar")} style={{ "--h": "var(--hue-cal)" } as React.CSSProperties} data-testid="button-glance-dates"><CalendarCheck size={15} /><b>{upcoming.filter((c) => (daysUntil(c.date) ?? 99) <= 7).length}</b> {t("dates this week")}</button>
            <button onClick={() => go("/opportunities")} style={{ "--h": "var(--hue-jobs)" } as React.CSSProperties} data-testid="button-glance-new"><Briefcase size={15} /><b>{newJobs}</b> {t("new openings")}</button>
            {trackerOpen && <button onClick={() => go("/progress?tab=applications")} style={{ "--h": "var(--hue-track)" } as React.CSSProperties} data-testid="button-glance-apps"><ListChecks size={15} /><b>{w.tracker.filter((x) => !["Saved", "Rejected", "Withdrawn"].includes(x.status)).length}</b> {t("applications in play")}</button>}
          </div>
          {/* Simpler Remy: one Remy note per page, and on Home that's "your one thing right now" below. */}
          {ownerView && !simple && <p className="remy-line" data-testid="remy-line">{remyLine({ day: dayKey(), hour: new Date().getHours(), interviewSoon: !!interview, cheer, done: doneNow, total: starting.length, newJobs, deadlines: soon, pending: w.applications.filter((a) => a.changes.some((c) => c.status === "pending")).length })}</p>}
        </div>
        {/* Research (Dec 12): page tools as real labelled buttons in the header, not ghost links tucked in a card corner. */}
        {(knowsOpen || briefOpen) && <div className="hm-acts">
          {knowsOpen && <button className="btn btn-secondary btn-sm" onClick={() => go("/accounts?tab=memory")} data-testid="button-home-knows-head"><Brain size={15} /> {t("What Remy knows")}</button>}
          {briefOpen && <button className="btn btn-secondary btn-sm" onClick={() => go("/brief")} data-testid="button-home-brief-head"><Sun size={15} /> {t("Today's brief")}</button>}
        </div>}
        {/* Dilan, Dec 12: a big empty box mid-page looked off. Remy asks in one line, in the greeting, where today starts. */}
        {simple && logOpen && <LogCapture compact onLogged={(e) => go(`/progress?tab=log&open=${e.id}`)} />}
        {ownerView && game && !simple && (() => {
          // Read-only peek at My Path's daily round (#161): the streak, this week's days and today's three cards.
          const g = streakDays(w); // same days as My Path: any real step counts, not only the round's cards
          const st = dailyStreak(g);
          const today = (["openings", "role", "forecast"] as const).every((c) => w.game?.days?.[dayKey()]?.includes(c));
          return (
            <div className={"streak-peek" + (today ? " done" : "")} data-testid="home-streak">
              {/* grey until today's round is done, then it catches fire */}
              <Flame size={22} className="streak-flame" fill={today ? "currentColor" : "none"} aria-label={today ? "Today's round is done" : "Today's round isn't done yet"} data-testid="home-streak-flame" />
              <span className="streak-num">{st.days}</span>
              <span className="streak-lab"><b>{t("day streak")}</b>{st.best > st.days ? t("Best {n}", { n: st.best }) : st.days ? t("Your best yet") : t("Start today")}</span>
              <span className="streak-dots" aria-label="This week of your streak">{weekDots(g, undefined, true).map((d) => <i key={d.key} className={d.status} title={new Date(d.key + "T12:00:00").toLocaleDateString(undefined, { weekday: "long" }) + (d.status === "done" ? ": done" : d.status === "today" ? ": today" : d.status === "future" ? ": coming up" : "")}>{d.label}</i>)}</span>
              <button className={"btn btn-sm " + (today ? "btn-secondary" : "btn-primary")} onClick={() => go(today ? "/path" : "/path?play=1")} data-testid="button-todays-round">{today ? t("Done for today") : t("Today's round")}</button>
            </div>
          );
        })()}
      </div>

      {(() => {
        const nextCard = ownerView && simple && !later ? (
          // One design (Dec 5): Home's next step is the same "Remy's next step" card as every tab; the corner button is Remy's face.
          <RemyNext title={next.title} why={next.why} label={<>{next.cta} <ArrowRight size={16} /></>} onDo={() => (interview ? addPrep() : go(next.link))} onNotNow={notNow}
            count={starting.some((x) => !x.done) ? { n: `${doneNow} of ${starting.length}`, of: t("getting started") } : undefined}
            ids={{ title: "text-next-action", button: "button-next-action", count: "getting-started" }} />
        ) : null;
        // Today's brief replaces the next-step card; with nothing in the brief (a new account), the next step stays.
        return briefOpen ? <BriefStrip empty={nextCard} onShown={setBriefKeys} /> : nextCard;
      })()}
      {/* Remy's log (owners first, Dec 10): the same box as Tracker's Log tab, right on Home. */}
      {ownerView && !simple && (
        // Redesign stage 2 (owners first, Nov 21): Remy himself says the one thing to do now, with one button.
        <section className={"hero2" + (starting.some((x) => !x.done) ? " has-track" : "")} aria-label="Next action" data-testid="hero2">
          {cheer && <div className="burst" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ ["--a" as any]: `${i * 30}deg` }} />)}</div>}
          <div className="hero2-remy"><Remy size={92} mood={cheer ? "happy" : "wave"} /></div>
          <div className="hero2-bubble">
            {/* a small drawing on a tilted sheet, picked from where the button goes */}
            {(() => { const Art = nextArt(next.link, !!interview); return <span className="hero2-art" aria-hidden="true"><Art size={44} strokeWidth={1.75} /><i><Check size={16} strokeWidth={3} /></i></span>; })()}
            <span className="hero2-label">{cheer ? t("Remy: nice, that's done. Next up") : t("Remy says: your one thing right now")}</span>
            <h2 data-testid="text-next-action">{next.title}</h2>
            <p>{next.why}</p>
            <div className="hero2-go">
              <button className="btn btn-primary btn-lg" onClick={() => (interview ? addPrep() : go(next.link))} data-testid="button-next-action">{next.cta} <ArrowRight size={16} /></button>
              {etaFor(next.link, !!interview) && <span className="xs muted">{etaFor(next.link, !!interview)}</span>}
            </div>
          </div>
          {starting.some((x) => !x.done) && (
            <div className="hero2-track" data-testid="getting-started">
              <div className="hero2-track-head"><span>{t("Getting started")}</span><span>{doneNow}/{starting.length}</span></div>
              <ol aria-label={`${doneNow} of ${starting.length} getting-started steps done`}>
                {starting.map((x, i) => { const cur = !x.done && x === starting.find((y) => !y.done); return (
                  <li key={x.label} className={x.done ? "done" : cur ? "cur" : ""}>
                    <span className="ms-box">{x.done ? <Check size={12} strokeWidth={3} /> : i + 1}</span>
                    {x.done ? <span className="ms-text">{x.label}</span> : <button className="ms-text" onClick={() => go(x.link)} data-testid="getting-started-item">{x.label}</button>}
                  </li>
                ); })}
              </ol>
            </div>
          )}
        </section>
      )}
      {!ownerView && <section className="hero" aria-label="Next action">
        <div>
          <span className="eyebrow">Your next step</span>
          <h2 data-testid="text-next-action">{next.title}</h2>
          <p>{next.why}</p>
          <div style={{ marginTop: 16 }}>
            <button className="btn btn-light btn-lg" onClick={() => (interview ? addPrep() : go(next.link))} data-testid="button-next-action">{next.cta} <ArrowRight size={16} /></button>
          </div>
        </div>
        {starting.some((x) => !x.done) ? (
          // Getting started (audit 5C): the first five real steps sit where "This week" goes, until all are done.
          <div className="hero-side" data-testid="getting-started">
            <div className="row-between"><span className="eyebrow">{t("Getting started")}</span><span className="small" style={{ color: "rgba(255,255,255,.75)" }}>{doneNow} of {starting.length}</span></div>
            {starting.map((x) => (
              <button key={x.label} className="row small start-row" style={{ width: "100%", textAlign: "left", gap: 10 }} onClick={() => go(x.link)} data-testid="getting-started-item" aria-label={`${x.label}${x.done ? " (done)" : ""}`}>
                <span className={"start-box" + (x.done ? " done" : "")}>{x.done && <Check size={12} />}</span>
                <span style={x.done ? { color: "rgba(255,255,255,.5)", textDecoration: "line-through" } : { color: "#fff" }}>{x.label}</span>
                {!x.done && <ArrowRight size={13} style={{ marginLeft: "auto", color: "rgba(255,255,255,.5)" }} />}
              </button>
            ))}
            {sinceRows.map(([k, v, link], i) => <button key={k} className="row-between xs" style={{ width: "100%", textAlign: "left", marginTop: i ? 0 : 6, color: "rgba(255,255,255,.65)" }} onClick={() => go(link)}><span>{k}</span><strong style={{ color: "#fff" }}>{v} →</strong></button>)}
          </div>
        ) : (
        <div className={"hero-side" + (sinceRows.length ? "" : " hide-phone")} data-testid="since-last">
            <span className="eyebrow">{since ? `Since ${sinceLabel}` : "This week"}</span>
            {sinceRows.length ? sinceRows.map(([k, v, link]) => (
              <button key={k} className="row-between small" style={{ width: "100%", textAlign: "left" }} onClick={() => go(link)}><span style={{ color: "rgba(255,255,255,.75)" }}>{k}</span><strong style={{ color: "#fff" }}>{v} →</strong></button>
            )) : <span className="small" style={{ color: "rgba(255,255,255,.75)" }}>Nothing new yet. Remy checks employers' sites about once a day, so new openings will show here.</span>}
          </div>
        )}
      </section>}
      {CAREER_QUEST_ON && ownerView && <MissionBoard w={w} />}

      {ownerView ? (
        // Look polish A (owners first, Nov 22): this week's to-dos and the best openings side by side, nothing behind tabs.
        <div className="home-lists" data-testid="home-lists">
          <section aria-labelledby="h-week">
            <div className="home-list-head"><h2 id="h-week"><span className="hm-ic" style={{ "--h": "var(--hue-cal)" } as React.CSSProperties}><CalendarCheck size={16} /></span>{t("Coming up")}</h2>{/* Nov 23 PM review: it listed December to-dos under "This week" */}{trackerOpen && <a href="/progress?tab=todos" className="btn btn-ghost btn-sm">{t("All to-dos")} <ArrowUpRight size={14} /></a>}</div>
            {coming.length ? coming.map((x, i) => more(i, x.row, x.key)) : noTodos}
          </section>
          <section aria-labelledby="h-opps">
            <div className="home-list-head"><h2 id="h-opps"><span className="hm-ic" style={{ "--h": "var(--hue-jobs)" } as React.CSSProperties}><Briefcase size={16} /></span>{t("Openings for you")}</h2><a href="/opportunities?kind=jobs" className="btn btn-ghost btn-sm">{t("See all")} <ArrowUpRight size={14} /></a></div>
            <SeasonCard w={w} inline />
            {opps.length ? opps.map((j, i) => more(i, jobRow(j, i), j.id)) : <p className="muted small" style={{ padding: "14px 0" }}>{jobs ? t("Nothing here yet.") : t("Loading…")}</p>}
            {events.length > 0 && <><h3 className="home-list-sub">{t("Events")}</h3>{events.map(jobRow)}</>}
          </section>
        </div>
      ) : (
      <section className="card card-pad">
        <div className="row-between" style={{ marginBottom: 8 }}>
          <div className="seg" role="group" aria-label="Show">
            {([["todos", t("To-Dos")], ["events", "Events"], ["opps", t("Opportunities")]] as [Tab, string][]).map(([k, l]) => (
              <button key={k} aria-pressed={tab === k} onClick={() => { setTab(k); setOpen(""); }} data-testid={`tab-home-${k}`}>{l}</button>
            ))}
          </div>
          {/* To-Dos have no bigger list while the Tracker is locked, so no link that goes nowhere. */}
          {moreLink && <a href={moreLink} className="btn btn-ghost btn-sm" data-testid="link-view-more">{t("View more")} <ArrowUpRight size={14} /></a>}
        </div>
        {tab === "todos" && (coming.length ? coming.map((x) => x.row) : noTodos)}
        {tab !== "todos" && ((tab === "events" ? events : opps).length ? (tab === "events" ? events : opps).map((j) => (
          jobRow(j)
        )) : <p className="muted small" style={{ padding: "14px 0" }}>{jobs ? t("Nothing here yet.") : t("Loading…")}</p>)}
      </section>
      )}
      {/* Order (Dilan, Dec 12): what's due and what's open come first; logging today sits under them. */}
      <ApplyNudge w={w} />
      {/* The weekly check-in, the day-7 question and "What did you do this week?" were removed (Dilan, Nov 19: boxes
          that ask for effort and give nothing back). Remy asks only when something happened (ApplyNudge: interviews, events). */}
      {!ownerView && <SeasonCard w={w} />}
    </>
  );
}

function JobRow({ j, why, open, onToggle, mono, matched, top }: { j: Job; why?: string; open: boolean; onToggle: () => void; mono?: boolean; matched?: string[]; top?: boolean }) {
  const t = useT();
  const d = daysUntil(j.deadline);
  const due = j.deadline && <span className={"chip " + (d !== null && d <= 7 ? "chip-setup" : "chip-plain")}>{d !== null && d >= 0 ? (d === 0 ? t("Due today") : t("{d}d left", { d })) : fmtDate(j.deadline)}</span>;
  return (
    <div className={"item" + (mono ? " job-card" : "") + (top ? " top" : "")}>
      {mono && <OrgLogo company={j.company} url={j.applyUrl} />}
      <div className="item-main">
        {mono ? <span className="xs muted">{j.company} · {kindLabel[j.kind]}</span> : <div className="row"><span className="xs muted">{j.company} · {kindLabel[j.kind]}</span><StatusChip label={j.label} /></div>}
        <button className="item-title" data-testid="button-opening-title" style={{ textAlign: "left", padding: 0, fontWeight: 700 }} onClick={onToggle}>{j.title}</button>
        {mono ? (
          // Owners: the facts as small tags instead of a sentence (live, city, skills you already show, deadline).
          <div className="job-tags"><StatusChip label={j.label} />{j.location && <span className="chip chip-plain">{shortPlace(j.location.replace(/[,(][^;]*/g, ""))}</span>}{!!matched?.length && <span className="chip chip-plain">{matched[0]}{matched.length > 1 ? ` +${matched.length - 1}` : ""}</span>}{due}</div>
        ) : <div className="why">{why}</div>}
        {open && (
          <div className="stack-sm" style={{ marginTop: 8 }}>
            {mono && why && <span className="small muted">{why}</span>}
            <span className="small row"><MapPin size={14} /> {j.location}</span>
            <span className="small">{j.deadlineText}</span>
            <div className="row">
              <button className="btn btn-primary btn-sm" onClick={() => go(`/opportunities?kind=${j.kind === "event" ? "event" : "jobs"}&id=${j.id}`)}>{t("Details")}</button>
              {j.kind !== "event" && <button className="btn btn-secondary btn-sm" onClick={() => go(`/resume?tab=tailor&job=${j.id}`)}>{t("Tailor resume")}</button>}
              <ApplyLink j={j} className="btn btn-ghost btn-sm" testid="link-apply-home" />
            </div>
          </div>
        )}
      </div>
      {mono ? (
        // Skills from the posting you already show: a real count, not a made-up score.
        !!matched?.length && <span className="job-fit" title={`${many(matched.length, "skill")} from this posting are on your resume`}><b>{matched.length}</b>{matched.length === 1 ? "skill" : "skills"}</span>
      ) : <>{due}<button className="icon-btn" onClick={onToggle} aria-label="Details">{open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</button></>}
    </div>
  );
}

/** Cover screens (Galaxy Z Flip's 360 x 400 outside screen, other short phone screens), brand-new, owners first (Nov 28):
 * one glance at what's next and one tap, before the rest of Home. */
function CoverGlance({ w, jobs }: { w: Workspace; jobs: Job[] }) {
  const t = useT();
  const { game } = useSimple();
  // Both hooks every render: "useMedia(...) && useOwnerView()" skipped one when the screen size changed (React's
  // "order of Hooks" error, phone click-through Dec 5).
  const small = useMedia("(max-width: 760px) and (max-height: 560px)");
  const owner = useOwnerView();
  const on = small && owner;
  if (!on) return null;
  const today = dayKey();
  // The soonest date that matters: a calendar entry or a saved opening's deadline, today or later.
  const next = [
    ...w.calendar.filter((c) => c.date >= today).map((c) => ({ title: c.title, date: c.date, link: "/calendar" })),
    ...jobs.filter((j) => w.savedJobIds.includes(j.id) && j.deadline && j.deadline >= today).map((j) => ({ title: `${j.company}: ${j.title}`, date: j.deadline, link: `/opportunities?id=${j.id}` })),
  ].sort((a, b) => a.date.localeCompare(b.date))[0];
  const roundDone = (["openings", "role", "forecast"] as const).every((c) => w.game?.days?.[today]?.includes(c));
  const d = next ? daysUntil(next.date) : null;
  return (
    <section className="cover-glance" aria-label="At a glance" data-testid="cover-glance">
      {next ? (
        <button className="cg-row" onClick={() => go(next.link)} data-testid="cover-next">
          <CalendarCheck size={20} /><span><small>{d === 0 ? t("Today") : d === 1 ? t("Tomorrow") : fmtDate(next.date)}</small><b>{next.title}</b></span>
        </button>
      ) : <p className="cg-row muted small">{t("Nothing due soon.")}</p>}
      {game && <button className="cg-row" onClick={() => go(roundDone ? "/path" : "/path?play=1")} data-testid="cover-round">
        <Flame size={20} /><span><small>{t("Today's round")}</small><b>{roundDone ? t("Done for today") : t("Three quick cards")}</b></span>
      </button>}
      <button className="btn btn-primary cg-ask" onClick={openRemy} data-testid="cover-ask"><Mic size={18} /> {t("Ask Remy")}</button>
    </section>
  );
}
