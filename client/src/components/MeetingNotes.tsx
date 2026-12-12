// Meeting notes into Tracker (owners first, Dec 10, shared/meetingNotes.ts): Remy reads notes from a connected notes app,
// a voice memo, a recording made here or pasted text, and shows what he found for the student to approve line by line.
// Also each person's history for Community. Nothing is saved until the student says so, and nothing is sent for them.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, AudioLines, CalendarDays, Check, FileText, Link2, Lock, Mail, Mic, NotebookPen, Pause, Play, Plus, ShieldCheck, Square, Trash2, Upload, Users } from "lucide-react";
import type { Contact } from "@shared/types";
import { applyRead, historyOf, matchContact, NOTE_TOOLS, openPromises, personStats, type InboxMeeting, type MeetingRead, type Picks, type Touch } from "@shared/meetingNotes";
import { monthDay } from "@shared/experienceLog";
import { api, rid, useStore } from "../lib/store";
import { replaceRoute, useRoute } from "../lib/router";
import { Modal, Spinner } from "./common";
import { OrgLogo } from "./OrgLogo";
import { useAccess } from "./ComingSoon";

export const useMeetingsOpen = () => useAccess()("meetings") === "open";
type Source = { key: string; label: string; what: string; how: "mcp" | "hook"; connected: boolean; checkedAt: string };
type State = { sources: Source[]; inbox: InboxMeeting[]; voice: boolean; links: boolean; loaded: boolean; reading?: string; read?: MeetingRead & { inboxId?: string }; error?: string; sheet?: "connect" | "paste" | "record" };

// One small store shared by the Log column and its rail (both show parts of the same notes).
let st: State = { sources: [], inbox: [], voice: false, links: false, loaded: false };
const subs = new Set<() => void>();
const set = (p: Partial<State>) => { st = { ...st, ...p }; subs.forEach((f) => f()); };
const useNotes = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => st);
let pulled = false;
async function load() {
  const r = await api<Omit<State, "loaded">>("GET", "/api/meetings").catch(() => null);
  if (r) set({ ...r, loaded: true });
  if (!pulled && r?.sources.some((s) => s.connected && s.how === "mcp")) {
    pulled = true;
    const p = await api<{ inbox: InboxMeeting[] }>("POST", "/api/meetings/pull").catch(() => null);
    if (p) set({ inbox: p.inbox });
  }
}
const iso = (d: Date) => d.toLocaleDateString("en-CA");
const ago = (on: string) => { const t = iso(new Date()); return on === t ? "today" : on === iso(new Date(Date.now() - 864e5)) ? "yesterday" : monthDay(on); };
const mins = (m?: number) => (!m ? "" : m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60 ? `${m % 60}m` : ""}`.trim());

async function readText(body: Record<string, unknown>, label: string) {
  set({ reading: label, error: undefined, read: undefined, sheet: undefined });
  try { const r = await api<{ read: MeetingRead }>("POST", "/api/meetings/read", body); set({ reading: undefined, read: { ...r.read, inboxId: body.inboxId as string | undefined } }); }
  catch (e: any) { set({ reading: undefined, error: e?.message || "Remy couldn't read those notes." }); }
}
async function readAudio(file: Blob, name: string, meta: { title: string; on: string; recorded?: boolean }) {
  set({ reading: meta.recorded ? "your recording" : "your voice memo", error: undefined, read: undefined, sheet: undefined });
  const f = new FormData();
  f.set("file", file, name); f.set("title", meta.title); f.set("on", meta.on); if (meta.recorded) f.set("recorded", "1");
  try { const r = await api<{ read: MeetingRead }>("POST", "/api/meetings/transcribe", f); set({ reading: undefined, read: r.read }); }
  catch (e: any) { set({ reading: undefined, error: e?.message || "Remy couldn't hear that recording." }); }
}

/** A recent event on the student's calendar, to name the notes after (the Log asks about the same one). */
function useRecentEvent() {
  const { ws } = useStore();
  const today = iso(new Date());
  return (ws?.calendar || []).filter((c) => c.date <= today && c.date >= iso(new Date(Date.now() - 2 * 864e5)) && (c.kind === "Event" || c.kind === "Interview")).sort((a, b) => b.date.localeCompare(a.date))[0];
}

/** The main column of the Log tab: what Remy found, or the meeting he's reading. */
export function MeetingNotes({ onLogged }: { onLogged: (id: string) => void }) {
  const s = useNotes();
  const { toast } = useStore();
  const { query } = useRoute();
  useEffect(() => { load(); }, []);
  // Back from signing in to a notes app.
  useEffect(() => {
    const n = query.get("notes");
    if (!n) return;
    toast(n === "connected" ? "Connected. Remy looks for new notes each time you open Tracker." : n === "cancelled" ? "Not connected. You can try again any time." : "That didn't connect. Try again in a minute.", n === "failed");
    replaceRoute("/progress?tab=log");
    if (n === "connected") { pulled = false; load(); }
  }, [query.get("notes")]);
  // The newest meeting waiting in the inbox is read as soon as the student is here, so the card says what's in it.
  const next = s.inbox[0];
  useEffect(() => { if (next && !s.read && !s.reading && !s.error) readText({ inboxId: next.id }, `your ${s.sources.find((x) => x.key === next.source)?.label || ""} notes`.replace("  ", " ")); }, [next?.id]);
  return (
    <>
      {s.reading && <section className="mn-card mn-found" data-testid="notes-reading"><span className="mn-src"><i /> Reading {s.reading}</span><div className="row"><Spinner /><span className="small muted">Finding the people, companies and next steps. This takes a few seconds{s.reading.includes("voice") || s.reading.includes("recording") ? " (a long recording, up to a minute)" : ""}.</span></div></section>}
      {s.error && <section className="mn-card" data-testid="notes-error"><p className="small" style={{ margin: 0 }}>{s.error}</p><div className="mn-acts"><button className="btn btn-ghost btn-sm" onClick={() => set({ error: undefined })} data-testid="button-notes-error-ok">OK</button></div></section>}
      {s.read && <Found r={s.read} more={s.inbox.length - (s.read.inboxId ? 1 : 0)} onLogged={onLogged} />}
      {s.sheet === "connect" && <ConnectSheet />}
      {s.sheet === "paste" && <PasteSheet />}
      {s.sheet === "record" && <RecordSheet />}
    </>
  );
}

/** The Connect sheet on its own, for setup's "Connect your tools" row (Dec 12): opens at once, calls onClose when shut. */
/** The notes apps the student has connected, for Account → Connected sources. */
export function useNotesOn() {
  const s = useNotes();
  useEffect(() => { if (!s.loaded) load(); }, []);
  return { loaded: s.loaded, on: s.sources.filter((x) => x.connected).map((x) => x.label) };
}

export function NotesConnect({ onClose }: { onClose: () => void }) {
  const s = useNotes();
  const opened = useRef(false);
  useEffect(() => { load(); set({ sheet: "connect" }); }, []);
  useEffect(() => { if (s.sheet === "connect") opened.current = true; else if (opened.current) onClose(); }, [s.sheet]);
  return s.sheet === "connect" ? <ConnectSheet /> : null;
}

/** "I read your notes from …": the counts, then every line to approve. */
function Found({ r, more, onLogged }: { r: MeetingRead & { inboxId?: string }; more: number; onLogged: (id: string) => void }) {
  const { ws, save, run, toast } = useStore();
  const w = ws!;
  const [open, setOpen] = useState(false);
  const orgs = new Set(r.people.map((p) => p.org).filter(Boolean)).size;
  const [people, setPeople] = useState<Picks["people"]>(() => r.people.map((p) => matchContact(p, w.contacts)?.id || "new"));
  const [steps, setSteps] = useState(() => r.steps.map(() => true));
  const [logOn, setLogOn] = useState(!!r.log);
  const [logText, setLogText] = useState(r.log);
  const [busy, setBusy] = useState(false);
  const kept = people.filter((p) => p !== "skip").length + steps.filter(Boolean).length + (logOn && logText.trim() ? 1 : 0);
  const total = r.people.length + r.steps.length + (r.log ? 1 : 0);
  const done = async () => { if (r.inboxId) { const x = await api<{ inbox: InboxMeeting[] }>("POST", `/api/meetings/inbox/${r.inboxId}/dismiss`).catch(() => null); set({ read: undefined, inbox: x?.inbox || st.inbox.filter((i) => i.id !== r.inboxId) }); } else set({ read: undefined }); };
  const keep = async () => {
    setBusy(true);
    const out = applyRead({ contacts: w.contacts, tasks: w.tasks, log: w.log || [] }, r, { people, steps, log: logOn, logText }, rid);
    const ok = (await run(() => save("contacts", out.contacts))) !== undefined && (await run(() => save("tasks", out.tasks))) !== undefined && (await run(() => save("log", out.log))) !== undefined;
    setBusy(false);
    if (!ok) return;
    toast(`Saved ${out.saved} line${out.saved === 1 ? "" : "s"} from your notes.`);
    if (out.log[0] && out.log[0] !== (w.log || [])[0]) onLogged(out.log[0].id);
    await done();
  };
  const top = r.steps.find((x) => x.due) || r.steps[0];
  return (
    <section className="mn-card mn-found" data-testid="notes-found">
      <span className="mn-src"><i /> From {r.source.toLowerCase().startsWith("your") ? r.source.replace(/^Your/, "your") : r.source} · {ago(r.on)}</span>
      <h2>I read your notes from <b>{r.title}</b>.</h2>
      <div className="mn-count"><div><b>{r.people.length}</b><span>{r.people.length === 1 ? "person" : "people"}</span></div><div><b>{orgs}</b><span>{orgs === 1 ? "company" : "companies"}</span></div><div><b>{r.steps.length}</b><span>next step{r.steps.length === 1 ? "" : "s"}</span></div><div><b>{mins(r.minutes) || "–"}</b><span>long</span></div></div>
      {!open && top && <p className="mn-quote"><b>Biggest one:</b> {top.title}{top.due ? `, by ${monthDay(top.due)}` : ""}.</p>}
      {!open && <div className="mn-acts"><button className="btn btn-primary btn-sm" onClick={() => setOpen(true)} data-testid="button-notes-review">Review what I found <ArrowRight size={14} /></button><button className="btn btn-ghost btn-sm" onClick={() => set({ read: undefined })} data-testid="button-notes-later">Not now</button><span className="xs muted">Nothing is saved until you OK it.{more > 0 ? ` ${more} more meeting${more === 1 ? "" : "s"} waiting.` : ""}</span></div>}
      {open && (
        <div className="mn-review">
          {r.people.length > 0 && <div className="mn-sec"><span className="op-kick"><Users size={13} /> People you met</span>
            {r.people.map((p, i) => { const known = w.contacts.find((c) => c.id === people[i]); const on = people[i] !== "skip"; return (
              <div key={i} className={"mn-item" + (on ? "" : " off")}>
                <Tick on={on} onClick={() => setPeople((a) => a.map((x, j) => (j === i ? (on ? "skip" : matchContact(p, w.contacts)?.id || "new") : x)))} label={`Keep ${p.name}`} testid="button-notes-person" />
                <span className="mn-item-txt"><b>{p.name}{p.title || p.org ? ` · ${[p.title, p.org].filter(Boolean).join(", ")}` : ""}</b>
                  <small>{known ? `Already in Community. Adds this talk to ${known.name.split(" ")[0]}'s history.` : "New. Saves to Community with where and when you met."}{p.topics.length ? ` Talked about: ${p.topics.slice(0, 3).join("; ")}.` : ""}</small>
                  {p.quote && <span className="mn-ev">"{p.quote}"</span>}</span>
                <span className={"chip " + (known ? "chip-live" : "chip-fox")}>{known ? "Known" : "New"}</span>
              </div>); })}
          </div>}
          {r.steps.length > 0 && <div className="mn-sec"><span className="op-kick"><CalendarDays size={13} /> Next steps, as to-dos</span>
            {r.steps.map((x, i) => (
              <div key={i} className={"mn-item" + (steps[i] ? "" : " off")}>
                <Tick on={steps[i]} onClick={() => setSteps((a) => a.map((v, j) => (j === i ? !v : v)))} label={`Keep ${x.title}`} testid="button-notes-step" />
                <span className="mn-item-txt"><b>{x.title}</b><small>{x.due ? `Due ${monthDay(x.due)}` : "No date said"} · goes on your to-dos</small>{x.quote && <span className="mn-ev">"{x.quote}"</span>}</span>
              </div>))}
          </div>}
          {r.log && <div className="mn-sec"><span className="op-kick"><NotebookPen size={13} /> Log entry</span>
            <div className={"mn-item" + (logOn ? "" : " off")}>
              <Tick on={logOn} onClick={() => setLogOn(!logOn)} label="Keep the Log entry" testid="button-notes-log" />
              <span className="mn-item-txt"><textarea className="input mn-logtext" value={logText} onChange={(e) => setLogText(e.target.value)} rows={2} aria-label="Log entry" data-testid="input-notes-log" /><small>Edit it in your own words. It goes in your Log on {monthDay(r.on)}.</small></span>
            </div>
          </div>}
          {!total && <p className="small muted">I didn't find people or next steps in these notes. That's fine: nothing to save.</p>}
          <div className="mn-skip"><ShieldCheck size={15} /><span><b>{r.leftOut ? `Left out on purpose: ${r.leftOut} part${r.leftOut === 1 ? "" : "s"}` : "Only career lines"}</b>{r.leftOut ? " that weren't about your career or were personal details about someone." : "."} Remy keeps only what you save here; the notes themselves aren't stored.</span></div>
          <div className="mn-foot"><span className="xs muted">Every quote is copied from your notes. Tap a line to leave it out.</span>
            <div className="mn-acts"><button className="btn btn-ghost btn-sm" onClick={done} disabled={busy} data-testid="button-notes-skip">Skip all</button><button className="btn btn-primary btn-sm" onClick={keep} disabled={busy || !kept} data-testid="button-notes-save"><Check size={14} /> Save {kept} of {total}</button></div></div>
        </div>
      )}
    </section>
  );
}
const Tick = ({ on, onClick, label, testid }: { on: boolean; onClick: () => void; label: string; testid: string }) => (
  <button className={"mn-check" + (on ? " on" : "")} onClick={onClick} aria-pressed={on} aria-label={label} data-testid={testid}>{on && <Check size={13} />}</button>
);

/** The Log tab's rail: notes apps connected, and the ways in without one. */
export function NotesRail() {
  const s = useNotes();
  const file = useRef<HTMLInputElement>(null);
  const ev = useRecentEvent();
  const on = s.sources.filter((x) => x.connected);
  const busy = !!s.reading;
  return (
    <section className="op-card mn-rail" data-testid="notes-rail">
      <div className="mn-h"><h3>Meeting notes</h3><button className="btn btn-ghost btn-sm" onClick={() => set({ sheet: "connect" })} data-testid="button-notes-connect"><Plus size={14} /> Connect</button></div>
      {on.length > 0 ? <ul className="mn-mini">{on.map((x) => <li key={x.key}><ToolIcon k={x.key} label={x.label} /><span><b>{x.label}</b><small>{x.how === "hook" ? "Sends each call when it's ready" : x.checkedAt ? `Checked ${new Date(x.checkedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}` : "Checks when you open Tracker"}</small></span><span className="chip chip-live">On</span></li>)}</ul>
        : <p className="small muted" style={{ margin: 0 }}>Recorded a fair, a coffee chat or a call? I'll read the notes and add the people and next steps here. You OK every line.</p>}
      <div className="mn-ways-mini">
        <button className="btn btn-secondary btn-sm" onClick={() => file.current?.click()} disabled={busy || !s.voice} title={s.voice ? "" : "Voice memos aren't switched on yet"} data-testid="button-notes-upload"><Upload size={14} /> Upload a voice memo</button>
        <button className="btn btn-secondary btn-sm" onClick={() => set({ sheet: "paste" })} disabled={busy} data-testid="button-notes-paste"><FileText size={14} /> Paste notes</button>
        <button className="btn btn-secondary btn-sm" onClick={() => set({ sheet: "record" })} disabled={busy || !s.voice || typeof MediaRecorder === "undefined"} data-testid="button-notes-record"><Mic size={14} /> Record here</button>
      </div>
      <input ref={file} type="file" accept="audio/*,video/mp4,.m4a,.mp3,.wav,.aac,.caf" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) readAudio(f, f.name, { title: ev?.title || "", on: ev?.date || "" }); }} data-testid="input-notes-file" />
    </section>
  );
}

/** The app's own icon (favicon service, like employer logos), its initials until it loads or when there's none. */
const ToolIcon = ({ k, label }: { k: string; label: string }) => <OrgLogo company={label} url={NOTE_TOOLS.find((t) => t.key === k)?.site} className="mn-mono" text={label.slice(0, 2)} />;

function ConnectSheet() {
  const s = useNotes();
  const { toast } = useStore();
  const [fathom, setFathom] = useState(false);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState("");
  const close = () => set({ sheet: undefined });
  const off = async (k: string) => { setBusy(k); const r = await api<Pick<State, "sources" | "inbox">>("DELETE", `/api/meetings/sources/${k}`).catch((e) => { toast(e.message, true); return null; }); setBusy(""); if (r) set(r); };
  const addFathom = async () => { setBusy("fathom"); const r = await api<Pick<State, "sources">>("POST", "/api/meetings/fathom", { apiKey: key }).catch((e) => { toast(e.message, true); return null; }); setBusy(""); if (r) { set(r); setFathom(false); setKey(""); toast("Fathom is on. Your next call shows up here when it's ready."); } };
  return (
    <Modal title="Connect your notes" onClose={close} wide>
      <div className="mn-sheet">
        <p className="small" style={{ margin: 0 }}>After a fair, a coffee chat or a call, I read the notes and add the people, companies and next steps to your Tracker. You sign in on the app's own page; Remy never sees your password.</p>
        <div className="mn-srcs">
          {s.sources.map((x) => (
            <div key={x.key} className={"mn-s" + (x.connected ? " on" : "")}>
              <ToolIcon k={x.key} label={x.label} /><span className="mn-s-txt"><b>{x.label}{x.connected && <span className="chip chip-live" style={{ marginLeft: 8 }}>Connected</span>}</b><small>{x.what}</small></span>
              {x.connected ? <button className="btn btn-ghost btn-sm" onClick={() => off(x.key)} disabled={busy === x.key} data-testid={`button-notes-off-${x.key}`}><Trash2 size={14} /> Disconnect</button>
                : x.how === "mcp" ? <a className={"btn btn-secondary btn-sm" + (s.links ? "" : " disabled")} href={s.links ? `/api/meetings/connect/${x.key}` : undefined} aria-disabled={!s.links} data-testid={`button-notes-on-${x.key}`}><Link2 size={14} /> Connect</a>
                : fathom ? <div className="mn-fathom"><input className="input" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Fathom API key" aria-label="Fathom API key" data-testid="input-notes-fathom" /><button className="btn btn-primary btn-sm" onClick={addFathom} disabled={busy === "fathom" || key.trim().length < 10} data-testid="button-notes-fathom-save">Turn on</button><small className="xs muted">Fathom → Settings → API Access → Generate. Remy uses it once to set up the link and doesn't keep it.</small></div>
                : <button className="btn btn-secondary btn-sm" onClick={() => setFathom(true)} data-testid="button-notes-on-fathom"><Link2 size={14} /> Connect</button>}
            </div>
          ))}
        </div>
        <div className="mn-promise">
          <div><Lock size={15} /><span><b>Only what you approve</b>Remy shows every line first and saves only what you keep.</span></div>
          <div><ShieldCheck size={15} /><span><b>Notes aren't kept</b>Notes Remy pulls in are deleted once you review them, or after 14 days.</span></div>
          <div><Trash2 size={15} /><span><b>Disconnect anytime</b>One tap removes access and every note Remy pulled in.</span></div>
        </div>
      </div>
    </Modal>
  );
}

function PasteSheet() {
  const ev = useRecentEvent();
  const [text, setText] = useState("");
  const [title, setTitle] = useState(ev?.title || "");
  const [on, setOn] = useState(ev?.date || iso(new Date()));
  return (
    <Modal title="Paste your notes" onClose={() => set({ sheet: undefined })}>
      <div className="mn-sheet">
        <label className="field"><span className="small">What was it?</span><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="TCU Spring Career Fair" data-testid="input-notes-title" /></label>
        <label className="field"><span className="small">When</span><input className="input" type="date" value={on} max={iso(new Date())} onChange={(e) => setOn(e.target.value)} data-testid="input-notes-date" /></label>
        <label className="field"><span className="small">Your notes, or a transcript from any app</span><textarea className="input" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="Met Marcus Lee, analyst at JPMorgan Dallas. Sophomore insight day apps close Jan 15, use his name…" data-testid="input-notes-text" /></label>
        <div className="mn-acts" style={{ justifyContent: "flex-end" }}><button className="btn btn-primary" onClick={() => readText({ text, title, on }, "your notes")} disabled={text.trim().length < 40} data-testid="button-notes-read">Read them</button></div>
        <span className="xs muted">{text.trim().length < 40 ? "A few lines is enough." : "Remy reads them and shows what he found. Nothing is saved yet."}</span>
      </div>
    </Modal>
  );
}

/** Record here: the consent step first (Dilan's ask included people who never agreed to be recorded), then the recorder. */
function RecordSheet() {
  const ev = useRecentEvent();
  const [ok, setOk] = useState(false);
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [paused, setPaused] = useState(false);
  const [secs, setSecs] = useState(0);
  const [err, setErr] = useState("");
  const parts = useRef<Blob[]>([]);
  useEffect(() => { if (!rec || paused) return; const t = setInterval(() => setSecs((x) => x + 1), 1000); return () => clearInterval(t); }, [rec, paused]);
  useEffect(() => () => rec?.stream.getTracks().forEach((t) => t.stop()), [rec]);
  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ["audio/webm", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported?.(t)) || "";
      const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      parts.current = [];
      r.ondataavailable = (e) => e.data.size && parts.current.push(e.data);
      r.start(5000); setRec(r); setSecs(0);
    } catch { setErr("Remy can't use the microphone. Allow it in your browser, or record with your phone's voice memo app and upload it."); }
  };
  const stop = () => {
    if (!rec) return;
    rec.onstop = () => { const b = new Blob(parts.current, { type: rec.mimeType || "audio/webm" }); rec.stream.getTracks().forEach((t) => t.stop()); readAudio(b, rec.mimeType.includes("mp4") ? "recording.m4a" : "recording.webm", { title: ev?.title || "", on: iso(new Date()), recorded: true }); };
    rec.stop();
  };
  const close = () => { rec?.stream.getTracks().forEach((t) => t.stop()); set({ sheet: undefined }); };
  if (!rec) return (
    <Modal title="Before you record" onClose={close}>
      <div className="mn-sheet">
        <div className="mn-say"><span className="xs muted">Say this first. It takes two seconds.</span><q>Mind if I record so I don't miss anything? It's just for my notes.</q></div>
        <div className="mn-skip"><ShieldCheck size={15} /><span>Texas lets you record a talk you're part of, but about 11 states (like California, Florida and Illinois) need everyone's OK, and most people just like being asked. If they say no, paste your notes after instead.</span></div>
        <label className="row small" style={{ gap: 8 }}><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} data-testid="input-notes-consent" /> They said yes, or I'm only recording myself</label>
        {err && <p className="small" style={{ margin: 0, color: "var(--error)" }}>{err}</p>}
        <div className="mn-acts" style={{ justifyContent: "flex-end" }}><button className="btn btn-ghost" onClick={() => set({ sheet: "paste" })} data-testid="button-notes-type-instead">Type notes instead</button><button className="btn btn-primary" onClick={start} disabled={!ok} data-testid="button-notes-start"><Mic size={16} /> Start recording</button></div>
      </div>
    </Modal>
  );
  return (
    <Modal title="Recording" onClose={close}>
      <div className="mn-rec">
        <span className="mn-src"><i /> Recording{ev ? ` · ${ev.title}` : ""}</span>
        <span className="mn-dot"><AudioLines size={40} /></span>
        <span className="mn-time" aria-live="off">{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}</span>
        <p className="small muted" style={{ margin: 0, maxWidth: 340 }}>Keep Remy open on screen. On iPhone a locked screen stops a web recording, so for a long fair use Voice Memos and upload it after.</p>
        <div className="mn-acts" style={{ justifyContent: "center" }}>
          <button className="btn btn-primary" onClick={stop} disabled={secs < 2} data-testid="button-notes-stop"><Square size={15} /> Stop and read it</button>
          <button className="btn btn-ghost" onClick={() => { if (paused) rec.resume(); else rec.pause(); setPaused(!paused); }} data-testid="button-notes-pause">{paused ? <><Play size={15} /> Resume</> : <><Pause size={15} /> Pause</>}</button>
        </div>
        <span className="xs muted">The audio is deleted once it's read. Up to 2 hours.</span>
      </div>
    </Modal>
  );
}

/** Community: everything with one person (talks, emails, notes), the numbers, open promises and work facts. */
export function PersonHistory({ c, onClose, onWrite }: { c: Contact; onClose: () => void; onWrite: () => void }) {
  const { ws } = useStore();
  const h = historyOf(c, ws?.log, ws?.outreach);
  const s = personStats(h, iso(new Date()));
  const promises = openPromises(h);
  const worth = [...new Set(h.flatMap((t) => t.worth || []))].slice(0, 5);
  const first = c.name.split(" ")[0];
  const dot = (t: Touch) => (t.kind === "email" ? "m" : t.kind === "note" ? "g" : "");
  const what = (t: Touch) => t.kind === "email" ? "You wrote to " + first : t.kind === "note" ? "In your Log" : `${t.kind === "call" ? "Call" : "Talked"}${t.where ? ` at ${t.where}` : ""}${t.minutes ? ` · ${t.minutes} min` : ""}`;
  return (
    <Modal title={c.name} onClose={onClose} wide>
      <div className="mn-sheet" data-testid="person-history">
        <div className="mn-person"><span className="mn-av" aria-hidden="true">{c.name.split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase()}</span><span><b>{c.name}</b><small>{[c.title, c.org].filter(Boolean).join(" · ") || "Add their title and company on the card"}</small></span>
          <button className="btn btn-primary btn-sm" onClick={onWrite} data-testid="button-history-write"><Mail size={14} /> Write to {first}</button></div>
        <div className="mn-stats">
          <div><b>{s.times}</b><span>time{s.times === 1 ? "" : "s"} in touch</span></div>
          {s.minutes ? <div><b>{s.minutes} min</b><span>talking</span></div> : <div><b>{h.length ? monthDay(h[h.length - 1].on) : "–"}</b><span>first met</span></div>}
          <div><b>{s.lastTalk ? ago(s.lastTalk) : "–"}</b><span>last talked</span></div>
          <div className={s.sinceWrote === undefined || s.sinceWrote > 42 ? "warn" : ""}><b>{s.sinceWrote === undefined ? "Never" : `${s.sinceWrote} day${s.sinceWrote === 1 ? "" : "s"}`}</b><span>{s.sinceWrote === undefined ? "written to yet" : "since you last wrote"}</span></div>
        </div>
        <div className="mn-grid">
          <section className="mn-card"><div className="mn-h"><h3>Everything with {first}</h3><span className="xs muted">From your notes, Log and emails</span></div>
            {h.length ? <ul className="mn-tl">{h.map((t) => (
              <li key={t.id}><span className="d">{monthDay(t.on)}</span><span className="rail"><i className={dot(t)} /></span><div className="b"><b>{what(t)}</b><small>{t.source}</small>
                {(t.topics.length > 0 || (t.promises?.length || 0) > 0) && <ul>{t.topics.map((x, i) => <li key={i}>{x}</li>)}{t.promises?.map((p, i) => <li key={"p" + i}>{p.who === "me" ? "You said you'd " : `${first} said they'd `}{p.text.replace(/^(I'll|I will|will)\s+/i, "").replace(/^./, (x) => x.toLowerCase())}</li>)}</ul>}</div></li>))}</ul>
              : <p className="small muted">Nothing yet. When you meet {first} or write to them, it shows up here.</p>}
          </section>
          <aside className="mn-side">
            <section className="mn-card"><h3>Open promises</h3>{promises.length ? <div className="mn-open">{promises.map((p, i) => <div key={i}><span><b>{p.text}</b><small>{p.who === "me" ? "You" : first} said it {ago(p.on)}</small></span></div>)}</div> : <p className="small muted" style={{ margin: 0 }}>None open.</p>}</section>
            <section className="mn-card"><h3>Worth remembering</h3>{worth.length ? <ul className="mn-worth">{worth.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="small muted" style={{ margin: 0 }}>Work facts from your notes show up here.</p>}<span className="xs muted">Only work facts. Remy never saves personal details people share.</span></section>
          </aside>
        </div>
      </div>
    </Modal>
  );
}
