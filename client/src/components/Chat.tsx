// Community chat (Dec 12, combined proposal §4.3, owners-only feature "chat"). One inbox for both sides: the student on
// Community, the alum on their alumni page. Requests first, the scam shield on every message, Report and Block in every
// conversation, an 18+ gate for students, and no "Seen". Server: server/alumni/chat.ts. Shield: shared/scamShield.ts.
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Ban, Flag, Lock, Send, ShieldAlert } from "lucide-react";
import type { ChatInbox, ChatMessage, ChatThread } from "@shared/types";
import { CHAT, REPORT_WHY, requestProblem, shieldOf } from "@shared/scamShield";
import { api, fmtDate } from "../lib/store";
import { Modal, Spinner } from "./common";
import { FitTextarea } from "./FitTextarea";

export type Conv = { thread: ChatThread; messages: ChatMessage[] };
export interface ChatApi {
  inbox: () => Promise<ChatInbox>;
  open: (id: string) => Promise<Conv>;
  send: (id: string, body: string) => Promise<Conv>;
  block: (id: string, on: boolean) => Promise<Conv>;
  report: (id: string, why: string, note: string, messageId: string, block: boolean) => Promise<Conv>;
  decline?: (id: string) => Promise<Conv>;
  age?: (adult: boolean) => Promise<ChatInbox>;
}
export const SAFETY_EMAIL = "hello@remyai.org";

/** The student's side, signed in. */
export const studentChat: ChatApi = {
  inbox: () => api<ChatInbox>("GET", "/api/chat"),
  open: (id) => api<Conv>("GET", `/api/chat/${id}`),
  send: (id, body) => api<Conv>("POST", `/api/chat/${id}/send`, { body }),
  block: (id, on) => api<Conv>("POST", `/api/chat/${id}/block`, { on }),
  report: (id, why, note, messageId, block) => api<Conv>("POST", `/api/chat/${id}/report`, { why, note, messageId, block }),
  age: (adult) => api<ChatInbox>("POST", "/api/chat/age", { adult }),
};
/** The alum's side, with their page key. */
export const alumChat = (key: string): ChatApi => ({
  inbox: () => api<ChatInbox>("POST", "/api/alumni/me/chat", { key }),
  open: (id) => api<Conv>("POST", "/api/alumni/me/chat/open", { key, id }),
  send: (id, body) => api<Conv>("POST", "/api/alumni/me/chat/send", { key, id, body }),
  block: (id, on) => api<Conv>("POST", "/api/alumni/me/chat/block", { key, id, on }),
  report: (id, why, note, messageId, block) => api<Conv>("POST", "/api/alumni/me/chat/report", { key, id, why, note, messageId, block }),
  decline: (id) => api<Conv>("POST", "/api/alumni/me/chat/decline", { key, id }),
});

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
const when = (at: string) => { const d = new Date(at); return Date.now() - d.getTime() < 864e5 ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : fmtDate(at.slice(0, 10)); };
const replyLine = (t: ChatThread) => t.replyDays == null ? "" : `usually replies in about ${t.replyDays} day${t.replyDays === 1 ? "" : "s"}`;

/** What the live check says while typing: the request rule first, then the scam shield. */
function typingNote(text: string, request: boolean): { block: string; warn: string } {
  const t = text.trim();
  if (!t) return { block: "", warn: "" };
  if (t.length > CHAT.max) return { block: `Keep it under ${CHAT.max} characters.`, warn: "" };
  if (request) { const r = requestProblem(t); if (r) return { block: r, warn: "" }; }
  const s = shieldOf(t);
  return { block: "", warn: s.level === "stop" ? `${s.flags[0].say} If you send it, Remy hides it from them and the team checks it.` : s.flags[0]?.say || "" };
}

/** The 18+ question, asked once. Under 18 can't chat yet (a lawyer looks at it first); email asks still work. */
function AgeGate({ adult, onSay }: { adult: boolean | null; onSay: (adult: boolean) => void }) {
  if (adult === false) return (
    <div className="ch-gate" data-testid="chat-under18">
      <Lock size={18} aria-hidden="true" />
      <div><b>Chat is for students 18 and older for now.</b><p>We're having a lawyer check how to keep chat safe for younger students first. You can still ask an alum a question by email from the People tab.</p>
        <button className="btn btn-ghost btn-sm" onClick={() => onSay(true)} data-testid="button-chat-age-fix">I'm actually 18 or older</button></div>
    </div>
  );
  return (
    <div className="ch-gate" data-testid="chat-age-gate">
      <Lock size={18} aria-hidden="true" />
      <div><b>One question before you chat: are you 18 or older?</b><p>Chat is open to students 18 and older for now. Your answer only decides whether chat is open for you.</p>
        <div className="row"><button className="btn btn-primary btn-sm" onClick={() => onSay(true)} data-testid="button-chat-adult">I'm 18 or older</button>
          <button className="btn btn-ghost btn-sm" onClick={() => onSay(false)} data-testid="button-chat-minor">I'm under 18</button></div></div>
    </div>
  );
}

function ReportModal({ name, onClose, onSend }: { name: string; onClose: () => void; onSend: (why: string, note: string, block: boolean) => Promise<void> }) {
  const [why, setWhy] = useState<string>(REPORT_WHY[0]);
  const [note, setNote] = useState("");
  const [blockToo, setBlockToo] = useState(true);
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={`Report ${name}`} onClose={onClose}>
      <div className="stack-sm" data-testid="chat-report">
        <p className="small">The Remy team reads this conversation to check what happened. {name} isn't told who reported them.</p>
        <div className="ch-why" role="radiogroup" aria-label="What happened">
          {REPORT_WHY.map((w) => <label key={w} className="row small"><input type="radio" name="ch-why" checked={why === w} onChange={() => setWhy(w)} data-testid={`radio-report-${REPORT_WHY.indexOf(w)}`} /> {w}</label>)}
        </div>
        <label className="field"><span>Anything to add? (optional)</span><textarea className="textarea" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} data-testid="input-report-note" /></label>
        <label className="row small"><input type="checkbox" checked={blockToo} onChange={(e) => setBlockToo(e.target.checked)} data-testid="check-report-block" /> Also block {name}</label>
        <p className="xs muted">In danger or being threatened? Contact local police first. Questions about safety: <a href={`mailto:${SAFETY_EMAIL}`}>{SAFETY_EMAIL}</a>.</p>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="btn btn-primary" disabled={busy} onClick={async () => { setBusy(true); try { await onSend(why, note, blockToo); } finally { setBusy(false); } }} data-testid="button-report-send">{busy && <Spinner />} Send report</button>
        </div>
      </div>
    </Modal>
  );
}

function Bubble({ m, onReport }: { m: ChatMessage; onReport: () => void }) {
  const [show, setShow] = useState(false);
  if (m.shield === "stop" && !show) return (
    <div className="ch-held" data-testid="chat-held">
      <ShieldAlert size={16} aria-hidden="true" />
      <div><b>Remy's scam shield hid this message.</b><p>{m.warn[0]}</p>
        <div className="row"><button className="btn btn-ghost btn-sm" onClick={() => setShow(true)} data-testid="button-chat-show-held">Show it anyway</button>
          <button className="btn btn-ghost btn-sm" onClick={onReport} data-testid="button-chat-report-held"><Flag size={14} /> Report</button></div></div>
    </div>
  );
  return (
    <div className={"ch-msg" + (m.mine ? " mine" : "")} data-testid="chat-message">
      <div className="ch-bub">{m.body}</div>
      {m.warn.length > 0 && <div className="ch-warn" data-testid="chat-warn"><ShieldAlert size={13} aria-hidden="true" /> {m.warn[0]}</div>}
      <small>{when(m.at)}</small>
    </div>
  );
}

/** The inbox and one open conversation. On phones the list and the conversation take turns full width. */
export function ChatInboxView({ side, chat, startWith, onUnread }: { side: "student" | "alum"; chat: ChatApi; startWith?: Conv | null; onUnread?: (n: number) => void }) {
  const [box, setBox] = useState<ChatInbox | null>(null);
  const [conv, setConv] = useState<Conv | null>(startWith || null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [reporting, setReporting] = useState<{ messageId: string } | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const load = () => chat.inbox().then((b) => { setBox(b); onUnread?.(b.threads.reduce((n, t) => n + t.unread, 0)); }, (e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  useEffect(() => { if (startWith) setConv(startWith); }, [startWith?.thread.id]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [conv?.messages.length]);
  const act = async (k: string, fn: () => Promise<Conv>) => {
    setBusy(k); setErr("");
    try { setConv(await fn()); load(); return true; } catch (e: any) { setErr(e.message); return false; } finally { setBusy(""); }
  };
  if (!box) return <div className="row"><Spinner /></div>;
  if (side === "student" && box.adult !== true) return <AgeGate adult={box.adult} onSay={async (adult) => { try { setBox(await chat.age!(adult)); } catch (e: any) { setErr(e.message); } }} />;
  const t = conv?.thread;
  const note = t ? typingNote(text, side === "student" && t.request) : { block: "", warn: "" };
  const send = async () => { if (t && (await act("send", () => chat.send(t.id, text.trim())))) setText(""); };
  return (
    <div className={"ch-box" + (t ? " has-sel" : "")} data-testid="chat-inbox">
      <div className="ch-list" role="list" aria-label="Conversations">
        {box.threads.length ? box.threads.map((x) => (
          <button key={x.id} role="listitem" className={"ch-row" + (t?.id === x.id ? " on" : "")} onClick={() => act("open", () => chat.open(x.id))} data-testid="chat-thread">
            <span className="ch-av" aria-hidden="true">{initials(x.name)}</span>
            <span className="ch-row-main"><b>{x.name}{x.unread > 0 && <span className="alh-dot" aria-label={`${x.unread} new`}>{x.unread}</span>}</b>
              <small>{x.line}</small>
              <span className={"ch-last" + (x.unread ? " new" : "")}>{x.request ? (side === "alum" ? "Request: " : "Request sent: ") : ""}{x.last ? `${x.last.mine && !x.request ? "You: " : ""}${x.last.body}` : ""}</span></span>
          </button>
        )) : <p className="small muted ch-none">{side === "student" ? "No messages yet. Message an alum from their card on the People tab." : "No messages yet. When a student from your school writes to you, it shows up here."}</p>}
      </div>
      <div className="ch-thread">
        {!t ? <div className="ch-pick small muted">{box.threads.length ? "Pick a conversation." : ""}</div> : <>
          <div className="ch-head">
            <button className="icon-btn ch-back" onClick={() => setConv(null)} aria-label="Back to messages" data-testid="button-chat-back"><ArrowLeft size={18} /></button>
            <span className="ch-av" aria-hidden="true">{initials(t.name)}</span>
            <div className="ch-head-main"><b>{t.name}</b><small>{[t.line, side === "student" ? replyLine(t) || "most alumni reply within a few days" : ""].filter(Boolean).join(" · ")}</small></div>
            <span className="ch-only" title="Nobody else sees this chat unless someone reports it."><Lock size={12} aria-hidden="true" /> Only you two</span>
          </div>
          {side === "alum" && t.request && !t.blocked && (
            <div className="ch-ask" data-testid="chat-request">
              <span className="small"><b>{t.name} wants to chat.</b> Reply to accept, or say no. They only learn you can't chat right now.</span>
              <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => act("decline", () => chat.decline!(t.id))} data-testid="button-chat-decline">{busy === "decline" && <Spinner />} Say no</button>
            </div>
          )}
          <div className="ch-msgs" aria-live="polite">
            {conv!.messages.map((m) => <Bubble key={m.id} m={m} onReport={() => setReporting({ messageId: m.id })} />)}
            <div ref={end} />
          </div>
          {err && <div className="notice notice-warn small" role="alert">{err}</div>}
          {t.why ? <div className="ch-closed small muted" data-testid="chat-closed">{t.why}</div> : <>
            {(note.block || note.warn) && <div className={"ch-note small" + (note.block ? " block" : "")} data-testid="chat-typing-note"><ShieldAlert size={14} aria-hidden="true" /> {note.block || note.warn}</div>}
            <div className="ch-compose">
              <FitTextarea className="textarea" rows={1} value={text} maxLength={CHAT.max + 50} placeholder="Write a message" aria-label="Write a message"
                onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (text.trim() && !note.block && !busy) send(); } }} data-testid="input-chat-message" />
              <button className="btn btn-primary ch-send" disabled={!text.trim() || !!note.block || !!busy} onClick={send} aria-label="Send" data-testid="button-chat-send">{busy === "send" ? <Spinner /> : <Send size={16} />}</button>
            </div>
          </>}
          <div className="ch-foot">
            <button className="btn btn-ghost btn-sm" onClick={() => setReporting({ messageId: "" })} data-testid="button-chat-report"><Flag size={14} /> Report</button>
            <button className="btn btn-ghost btn-sm" disabled={!!busy || t.blocked === "them"} onClick={() => act("block", () => chat.block(t.id, t.blocked !== "me"))} data-testid="button-chat-block"><Ban size={14} /> {t.blocked === "me" ? "Unblock" : "Block"}</button>
            <span className="xs muted">Safety question? <a href={`mailto:${SAFETY_EMAIL}`}>{SAFETY_EMAIL}</a></span>
          </div>
        </>}
      </div>
      {reporting && t && <ReportModal name={t.name} onClose={() => setReporting(null)} onSend={async (why, n, b) => { if (await act("report", () => chat.report(t.id, why, n, reporting.messageId, b))) setReporting(null); }} />}
    </div>
  );
}

/** The student's first message to an alum: a request, text only, one message until they reply. */
export function StartChat({ name, alumId, onClose, onStarted }: { name: string; alumId: string; onClose: () => void; onStarted: (c: Conv) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const note = typingNote(text, true);
  const first = name.split(" ")[0];
  const go = async () => {
    setBusy(true); setErr("");
    try { onStarted(await api<Conv>("POST", "/api/chat/start", { alumId, body: text.trim() })); } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={`Message ${name}`} onClose={onClose}>
      <div className="stack-sm" data-testid="chat-start">
        <p className="small">Say who you are and ask one thing. {first} sees it as a request: text only, no links, emails or phone numbers, and you can send one message until they reply.</p>
        <FitTextarea className="textarea" rows={4} value={text} maxLength={CHAT.max + 50} onChange={(e) => setText(e.target.value)} placeholder={`Hi ${first}, I'm a sophomore in biology. Could I ask how you got your first lab job?`} aria-label="Your message" data-testid="input-chat-first" />
        {(note.block || note.warn) && <div className={"ch-note small" + (note.block ? " block" : "")}><ShieldAlert size={14} aria-hidden="true" /> {note.block || note.warn}</div>}
        {err && <div className="notice notice-warn small" role="alert">{err}</div>}
        <p className="xs muted">This uses one of {first}'s asks this month, like an email ask. Only you two see the chat unless someone reports it.</p>
        <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn btn-primary" disabled={!text.trim() || !!note.block || busy} onClick={go} data-testid="button-chat-start">{busy ? <Spinner /> : <Send size={16} />} Send request</button></div>
      </div>
    </Modal>
  );
}

/** Sample conversations for the owners' preview of an alum's page: kept in memory, nothing is saved or sent. */
export function sampleChat(): ChatApi {
  const at = (h: number) => new Date(Date.now() - h * 36e5).toISOString();
  const threads: ChatThread[] = [
    { id: "s1", alumId: "", name: "Maya", line: "sophomore, Biology", state: "open", request: false, blocked: "", last: null, unread: 0, replyDays: null, why: "" },
    { id: "s2", alumId: "", name: "Jordan", line: "junior, Nursing", state: "request", request: true, blocked: "", last: null, unread: 1, replyDays: null, why: "" },
  ];
  const msgs: Record<string, ChatMessage[]> = {
    s1: [{ id: "1", mine: false, body: "Hi Priya, I'm a sophomore in biology. Could I ask how you got your first lab job at UT Southwestern?", at: at(30), shield: "ok", warn: [] },
      { id: "2", mine: true, body: "Of course! Mine came from their summer undergraduate research program. Applications open in January, so you're right on time.", at: at(20), shield: "ok", warn: [] }],
    s2: [{ id: "3", mine: false, body: "Hi! I'm a junior in nursing. What was your first year after graduating like?", at: at(3), shield: "ok", warn: [] }],
  };
  const view = (id: string): Conv => {
    const t = threads.find((x) => x.id === id)!;
    const m = msgs[id];
    t.last = m.length ? { body: m[m.length - 1].body, at: m[m.length - 1].at, mine: m[m.length - 1].mine } : null;
    return { thread: { ...t }, messages: [...m] };
  };
  threads.forEach((t) => view(t.id));
  return {
    inbox: async () => ({ adult: true, threads: threads.map((t) => ({ ...t })) }),
    open: async (id) => { threads.find((x) => x.id === id)!.unread = 0; return view(id); },
    send: async (id, body) => { const t = threads.find((x) => x.id === id)!; msgs[id].push({ id: String(Date.now()), mine: true, body, at: new Date().toISOString(), shield: "ok", warn: [] }); t.request = false; t.state = "open"; return view(id); },
    block: async (id, on) => { const t = threads.find((x) => x.id === id)!; t.blocked = on ? "me" : ""; t.why = on ? "You blocked this person. Unblock to write again." : ""; return view(id); },
    report: async (id, _w, _n, _m, b) => { const t = threads.find((x) => x.id === id)!; if (b) { t.blocked = "me"; t.why = "You blocked this person. Unblock to write again."; } return view(id); },
    decline: async (id) => { const t = threads.find((x) => x.id === id)!; t.state = "declined"; t.request = false; t.why = "You said no to this request."; return view(id); },
  };
}
