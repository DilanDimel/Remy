import { useEffect, useState, type ReactNode } from "react";
import { replaceRoute, useRoute } from "../lib/router";
import { StudentHub } from "../components/AlumniHub";
import { GraduationCap, History, Mail, MessageCircle, PenLine, Plus, Send, Sparkles, Trash2, Users } from "lucide-react";
import type { Contact, OutreachDraft, Workspace } from "@shared/types";
import { api, fmtDate, rid, useOwnerView, useStore } from "../lib/store";
import { CopyButton, Empty, Modal, PageHead, RemyNext, Spinner, StatusChip } from "../components/common";
import { startOutreach, useTailorSession } from "../lib/tailorChat";
import { sameOrg, useJobs } from "../lib/jobs";
import { go } from "../lib/router";
import { useAccess } from "../components/ComingSoon";
import { AlumCardView, inviteUrl } from "./Alumni";
import { PersonHistory, useMeetingsOpen } from "../components/MeetingNotes";
import { AskQuestions } from "../components/AlumniQuestions";
import { ALUM_NEXT, type AlumNext, type AlumProfile, type MyAlumAsk } from "@shared/types";
import { ChatInboxView, HelperPicker, StartChat, studentChat, type Conv } from "../components/Chat";
import type { ChatHelper } from "@shared/types";
import { CHAT_TOPIC } from "@shared/scamShield";
import { TryNewSwitch } from "../components/TryNew";


export default function Community() {
  const { ws, save, run, toast } = useStore();
  const w = ws!;
  const owner = useOwnerView(); // tabs redesign (Nov 22), owners first
  const access = useAccess();
  const [adding, setAdding] = useState(false);
  const notesOn = useMeetingsOpen(); // each person's history (meeting notes, owners first)
  const [history, setHistory] = useState<Contact | null>(null);
  const [notNow, setNotNow] = useState("");
  const { jobs } = useJobs();
  const openAt = (org: string) => (jobs || []).filter((j) => org && sameOrg(j.company, org) && !w.hiddenJobIds.includes(j.id));
  // Employers the student saved but knows nobody at: the people worth meeting next.
  const unknownOrgs = [...new Set((jobs || []).filter((j) => w.savedJobIds.includes(j.id)).map((j) => j.company))].filter((c) => !w.contacts.some((p) => sameOrg(p.org, c))).slice(0, 4);
  const today = new Date().toLocaleDateString("en-CA");
  const blank = { name: "", title: "", org: "", email: "", why: "", met: "", metOn: today };
  const [c, setC] = useState(blank);
  // From Home's "Did you meet anyone at …?": open the form with where and when already filled in.
  const { query } = useRoute();
  useEffect(() => {
    const met = query.get("met");
    if (!met) return;
    const at = { met: met.slice(0, 200), metOn: /^\d{4}-\d{2}-\d{2}$/.test(query.get("metOn") || "") ? query.get("metOn")! : today };
    setC({ ...blank, ...at }); setEvent(at); setAdding(true);
    replaceRoute("/community"); // used once: a reload or Back doesn't reopen the form
  }, [query.get("met")]);
  // People met at the same event, one after another: where and when stay filled in for the next one.
  const [event, setEvent] = useState<{ met: string; metOn: string } | null>(null);
  const [thank, setThank] = useState(true);
  const [review, setReview] = useState<OutreachDraft | null>(null);
  // When Remy finishes writing an email, open it for review.
  // Remy's "done" can arrive a render before the workspace with the new draft, so
  // look again when the drafts change, and open each draft only once.
  const convo = useTailorSession();
  const [opened, setOpened] = useState("");
  useEffect(() => {
    if (convo?.kind !== "outreach" || convo.stage !== "done" || !convo.draftId || convo.draftId === opened) return;
    const d = w.outreach.find((x) => x.id === convo.draftId);
    if (d) { setReview(d); setOpened(d.id); }
  }, [convo?.stage, convo?.draftId, w.outreach.length]);
  const draftTo = (c: Contact) => startOutreach(c);
  // Coach mode first: the student writes their own email and Remy comments on it.
  const writeTo = async (c: Contact) => {
    const d: OutreachDraft = { id: rid("o"), contactId: c.id, to: c.email, subject: "", body: "", status: "draft", createdAt: new Date().toISOString() };
    if (await run(() => save("outreach", [...w.outreach, d]))) setReview(d);
  };
  const addContact = async () => {
    // An email is optional, but one that can't be an address would end up in the draft's "To:" line.
    if (c.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) { toast("That email doesn't look right. Fix it or leave it empty.", true); return; }
    const id = rid("c");
    const met = c.met.trim();
    const ok = await run(() => save("contacts", [...w.contacts, { id, ...c, met, metOn: met ? c.metOn : "", tags: [], label: "Student provided" }]), "Contact saved");
    if (!ok) return; // keep the form open so nothing they typed is lost
    // Idea 18: a short thank-you within a day or two is what makes people remember you.
    if (thank && met) {
      // The day after they met, or today if that's already passed (logging a fair from two weeks ago).
      const next = new Date(Date.parse(c.metOn || today) + 864e5).toISOString().slice(0, 10);
      const due = next < today ? today : next;
      await run(() => save("tasks", [{ id: rid("t"), title: `Send ${c.name.trim()} a short thank-you`, why: `You met at ${c.met.trim()}. Two or three sentences: thank them, mention one thing you talked about, and ask to stay in touch.`, due, category: "Connect" as const, done: false, source: "Community", link: "/community" }, ...w.tasks]), "Thank-you reminder added to your to-dos");
    }
    if (event) { setC({ ...blank, ...event }); toast(`Saved. Add another person from ${event.met}, or close.`); return; }
    setAdding(false);
    setC(blank);
    setThank(true);
  };
  // Community chat (owners-only "chat"): Messages and People tabs; Messages opens first once there's a conversation.
  const chatOn = access("chat") === "open";
  const [tab, setTab] = useState<"Messages" | "People">("People");
  const [unread, setUnread] = useState(0);
  const [started, setStarted] = useState<Conv | null>(null);
  const [messaging, setMessaging] = useState<AlumProfile | null>(null);
  // Students a step ahead (helpers who said yes): picked from a list, then the same request as to an alum.
  const [picking, setPicking] = useState(false);
  const [helper, setHelper] = useState<ChatHelper | null>(null);
  useEffect(() => {
    if (!chatOn) return;
    studentChat.inbox().then((b) => { setUnread(b.threads.reduce((n, t) => n + t.unread, 0)); if (b.threads.length) setTab("Messages"); }, () => {});
  }, [chatOn]);
  // Message an alum: their conversation if there is one, the 18+ question if not answered, else a new request.
  const messageAlum = (a: AlumProfile) => studentChat.inbox().then(async (b) => {
    const had = b.threads.find((t) => t.alumId === a.id);
    if (had) { setStarted(await studentChat.open(had.id)); setTab("Messages"); } else if (b.adult === true) setMessaging(a); else setTab("Messages");
  }, () => setTab("Messages"));
  return (
    <>
      <TryNewSwitch />
      <PageHead hue="people" icon={<Users />} title="Community" line={owner ? <CommunityLine contacts={w.contacts} touched={(p) => lastTouch(w, p)} /> : <p>People you've met who can help with your career. Remy asks you a few questions, then writes the email — you approve every word and send it yourself.</p>}
        actions={<div className="row"><button className="btn btn-secondary" onClick={() => setAdding(true)} data-testid="button-add-contact"><Plus size={16} /> Add a contact</button></div>} />
      {chatOn && <ChatTabs tab={tab} setTab={setTab} unread={unread} />}
      {chatOn && tab === "Messages" ? <ChatInboxView side="student" chat={studentChat} startWith={started} onUnread={setUnread}
        top={<div className="ch-start-row"><button className="btn btn-secondary btn-sm" onClick={() => setPicking(true)} data-testid="button-chat-helpers"><MessageCircle size={14} /> Message a student a step ahead</button>
          <button className="btn btn-secondary btn-sm" onClick={() => setTab("People")} data-testid="button-chat-alumni"><GraduationCap size={14} /> Message an alum</button></div>} /> : <>
      {/* Community is everyone who can help, not only alumni (Dilan, Nov 19); alumni matching is one later addition. */}
      {!owner && <div className="notice small" data-testid="community-intro"><GraduationCap size={16} style={{ color: "var(--plum)", marginTop: 2 }} /><div><strong>Anyone who can help counts:</strong> a recruiter from a career fair, a professor, an alum, a classmate, a coworker or a manager. Add them here and Remy reminds you to follow up and helps you write to them. <span className="muted">Coming soon: alumni from your school in your field, once your school shares its alumni list.</span></div></div>}
      {owner && (() => { const n = nudgeFor(w, openAt); return n && n.c.id !== notNow ? (
        <RemyNext testid="community-nudge" title={n.title} why={`${n.why} Remy drafts it; you edit and send it from your own email.`} label={<><Sparkles size={16} /> Draft it for me</>} onDo={() => draftTo(n.c)} onNotNow={() => setNotNow(n.c.id)} ids={{ button: "button-nudge-draft", notNow: "button-nudge-not-now" }} alt={{ label: "Write it myself", run: () => writeTo(n.c), testid: "button-nudge-write" }} />
      ) : null; })()}
      {!owner && unknownOrgs.length > 0 && <div className="notice small" data-testid="people-to-meet"><Sparkles size={16} style={{ color: "var(--fox)", marginTop: 2 }} /><div><strong>Worth meeting next:</strong> you saved or started applying to openings at {unknownOrgs.join(", ")} but don't know anyone there yet. A recruiter you met at a fair, an alum or a TA who interned there is worth adding, and Remy can draft the first message.</div></div>}
      {owner && (() => { const fallback = <Alumni onAdd={() => { setC({ ...blank, why: `${w.profile.school || "School"} alum` }); setAdding(true); }} />; return access("alumni") === "open" ? <SchoolAlumni fallback={fallback} onMessage={chatOn ? messageAlum : undefined} /> : <div className="al-more" data-testid="community-more">{fallback}</div>; })()}
      <h2>{owner ? "People you met" : "Your contacts"}</h2>
      {w.contacts.length ? (
        <div className="grid-3">
          {w.contacts.map((p) => (
            <div key={p.id} className="card card-pad stack-sm" data-testid="card-contact">
              {owner ? <div className="cm-top"><span className="cm-av" aria-hidden="true">{initialsOf(p.name)}</span><strong>{p.name}</strong><StatusChip label={p.label} /></div> : <div className="row-between"><strong>{p.name}</strong><StatusChip label={p.label} /></div>}
              <span className="small muted">{p.title}{p.org ? ` · ${p.org}` : ""}</span>
              {owner && (() => { const d = lastTouch(w, p); return d !== null && <div className="cm-warm" title="Warmth: how recently you were in touch"><i style={{ width: `${d < 7 ? 90 : d < 30 ? 60 : d < 90 ? 35 : 15}%` }} /></div>; })()}
              {p.met && <span className="xs muted" data-testid="contact-met">Met at {p.met}{p.metOn ? ` · ${fmtDate(p.metOn)}` : ""}</span>}
              <p className="small">{p.why}</p>
              {owner && (() => { const g = keepInTouch(w, p, openAt(p.org).length); return (
                <dl className="cm-guide" data-testid="contact-guide"><dt>Next</dt><dd>{g.when}</dd><dt>Talk about</dt><dd>{g.talk}</dd></dl>
              ); })()}
              {openAt(p.org).length > 0 && <button className="xs" style={{ textAlign: "left", color: "var(--fox)", fontWeight: 700, padding: 0 }} onClick={() => go(`/opportunities?kind=all&id=${openAt(p.org)[0].id}`)} data-testid="contact-openings">{openAt(p.org).length} opening{openAt(p.org).length > 1 ? "s" : ""} at {p.org} →</button>}
              <div className="row" style={{ marginTop: "auto" }}>
                <button className="btn btn-primary btn-sm" onClick={() => writeTo(p)} data-testid="button-write-outreach"><PenLine size={14} /> Write an email</button>
                <button className="btn btn-ghost btn-sm" onClick={() => draftTo(p)} data-testid="button-draft-outreach"><Sparkles size={14} /> Draft it for me</button>
                {notesOn && <button className="btn btn-ghost btn-sm" onClick={() => setHistory(p)} data-testid="button-contact-history"><History size={14} /> History</button>}
                <button className="icon-btn" onClick={() => save("contacts", w.contacts.filter((x) => x.id !== p.id))} aria-label="Remove contact"><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
        </div>
      ) : owner ? (
        // Owners (Nov 23 review): half the page was empty. Three kinds of people to start with, each opening the form.
        <div className="cm-starters" data-testid="community-starters">
          {([["Recruiter", "Someone from a career fair", "A two-minute chat counts. Remy reminds you to thank them the next day.", { met: "Career fair" }],
            ["Professor", "A professor in your major", "They know who's hiring and write the references.", { title: "Professor", org: w.profile.school || "" }],
            ["Alum", "An alum in your field", "Alumni answer students from their own school more than anyone else.", { why: "Alum in my field" }]] as const).map(([k, t, why, pre]) => (
            <button key={k} className="cm-starter" onClick={() => { setC({ ...blank, ...pre }); setAdding(true); }} data-testid={`button-starter-${k.toLowerCase()}`}>
              <span className="op-pick-mono cm-face" aria-hidden="true">{k[0]}</span>
              <b>{t}</b>
              <span className="small muted">{why}</span>
              <span className="cm-starter-go"><Plus size={14} /> Add someone like this</span>
            </button>
          ))}
        </div>
      ) : <div className="card"><Empty title="No contacts yet" body="Add someone you've met at a career fair, in class or on LinkedIn." /></div>}
      {w.outreach.length > 0 && (
        <section className="card card-pad stack">
          <h3>Drafts</h3>
          {w.outreach.map((d) => {
            const p = w.contacts.find((x) => x.id === d.contactId);
            return (
              <div key={d.id} className="item">
                <Mail size={18} style={{ color: "var(--plum)", marginTop: 3 }} />
                <div className="item-main"><strong className="small">{d.subject}</strong><div className="why">To {p?.name}{d.to ? ` · ${d.to}` : ""} · {fmtDate(d.createdAt)}</div></div>
                <span className={"chip " + (d.status === "draft" ? "chip-plain" : "chip-live")}>{d.status === "draft" ? "Draft" : d.status === "approved" ? "Approved" : "Opened in your email"}</span>
                <button className="btn btn-secondary btn-sm" onClick={() => setReview(d)} data-testid="button-review-draft">Review</button>
              </div>
            );
          })}
        </section>
      )}

      </>}
      {picking && <HelperPicker onClose={() => setPicking(false)} onPick={(h) => { setPicking(false); setHelper(h); }} onOpen={async (id) => { setPicking(false); setStarted(await studentChat.open(id)); }} />}
      {helper && <StartChat name={helper.name} line={helper.line} helper={helper.key} onClose={() => setHelper(null)} onStarted={(c) => { setHelper(null); setStarted(c); }} />}
      {messaging && <StartChat name={messaging.name} alumId={messaging.id} onClose={() => setMessaging(null)} onStarted={(c) => { setMessaging(null); setStarted(c); setTab("Messages"); }} />}
      {adding && (
        <Modal title="Add a contact" onClose={() => { setAdding(false); if (event) { setEvent(null); setC(blank); } }}>
          <div className="grid-2">
            {(["name", "title", "org", "email"] as const).map((k) => <label key={k} className="field"><span style={{ textTransform: "capitalize" }}>{k === "org" ? "Organization" : k === "email" ? "Email (optional)" : k}</span><input className="input" value={c[k]} onChange={(e) => setC({ ...c, [k]: e.target.value })} data-testid={`input-contact-new-${k}`} /></label>)}
          </div>
          <div className="grid-2">
            <label className="field"><span>Where did you meet? (optional)</span><input className="input" value={c.met} onChange={(e) => setC({ ...c, met: e.target.value })} placeholder="e.g. TCU fall career fair" maxLength={200} data-testid="input-contact-new-met" /></label>
            <label className="field"><span>When</span><input className="input" type="date" value={c.metOn} max={today} onChange={(e) => setC({ ...c, metOn: e.target.value })} data-testid="input-contact-new-meton" /></label>
          </div>
          {c.met.trim() && <label className="row small" style={{ gap: 8 }}><input type="checkbox" checked={thank} onChange={(e) => setThank(e.target.checked)} data-testid="check-thank-you" /> Remind me to send a thank-you</label>}
          <label className="field"><span>Why this person?</span><textarea className="textarea" value={c.why} onChange={(e) => setC({ ...c, why: e.target.value })} placeholder="e.g. Works in M&A; said to reach out about summer roles" /></label>
          {/* Email is optional: people met at a fair often only give a name and a LinkedIn. */}
          <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn btn-primary" disabled={!c.name.trim()} onClick={addContact} data-testid="button-save-contact">Save contact</button></div>
        </Modal>
      )}
      {review && <ReviewModal draft={review} onClose={() => setReview(null)} />}
      {history && <PersonHistory c={history} onClose={() => setHistory(null)} onWrite={() => { const p = history; setHistory(null); writeTo(p); }} />}
    </>
  );
}

function ChatTabs({ tab, setTab, unread }: { tab: "Messages" | "People"; setTab: (t: "Messages" | "People") => void; unread: number }) {
  return <div className="alh-tabs" role="tablist" aria-label="Community">{(["People", "Messages"] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => setTab(t)} data-testid={`tab-community-${t.toLowerCase()}`}>{t}{t === "Messages" && unread > 0 && <span className="alh-dot">{unread}</span>}</button>)}</div>;
}

// Owners (tabs redesign, Nov 22): Remy's line, one nudge, warmth on each person, and where to meet more people.
const initialsOf = (name: string) => name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase() || "•";
/** Days since the student was last in touch with this person (met them or wrote to them), or null if unknown. */
function lastTouch(w: Workspace, p: Contact): number | null {
  const dates = [p.metOn || "", ...w.outreach.filter((o) => o.contactId === p.id).map((o) => o.createdAt.slice(0, 10)), ...(p.history || []).map((t) => t.on)].filter(Boolean).sort();
  const last = dates[dates.length - 1];
  return last ? Math.max(0, Math.floor((Date.now() - Date.parse(last + "T12:00")) / 864e5)) : null;
}

function CommunityLine({ contacts, touched }: { contacts: Contact[]; touched: (p: Contact) => number | null }) {
  if (!contacts.length) return <p className="op-say"><b>Start with one person.</b> A recruiter from a fair, a professor or an alum: Remy helps you write to them.</p>;
  const warm = contacts.map((p) => ({ p, d: touched(p) })).filter((x) => x.d !== null).sort((a, b) => a.d! - b.d!)[0];
  return (
    <p className="op-say" data-testid="community-line">
      <b>{contacts.length} {contacts.length === 1 ? "person" : "people"} can help you.</b>
      {warm ? ` You were last in touch with ${warm.p.name.split(" ")[0]}${warm.d! < 1 ? " today" : ` ${warm.d} day${warm.d === 1 ? "" : "s"} ago`}, so start there.` : ""}
    </p>
  );
}

/** One person worth writing to now: someone met recently with no email yet, else someone at a company with open roles. */
function nudgeFor(w: Workspace, openAt: (org: string) => unknown[]): { c: Contact; title: string; why: string } | null {
  const unwritten = w.contacts.filter((p) => !w.outreach.some((o) => o.contactId === p.id));
  const met = unwritten.filter((p) => p.met && p.metOn).sort((a, b) => (b.metOn || "").localeCompare(a.metOn || ""))[0];
  if (met) return { c: met, title: `Thank ${met.name.split(" ")[0]} for meeting you`, why: `You met at ${met.met} on ${fmtDate(met.metOn!)}.` };
  const hiring = unwritten.find((p) => p.org && openAt(p.org).length);
  if (hiring) return { c: hiring, title: `Ask ${hiring.name.split(" ")[0]} about ${hiring.org}`, why: `${hiring.org} has ${openAt(hiring.org).length} opening${openAt(hiring.org).length === 1 ? "" : "s"} on your list.` };
  return null;
}

/** Until the school shares its alumni list: a LinkedIn search the student runs themselves, and Add an alum.
 *  Small buttons that sit in the ask card's bottom row (one card for everything alumni, Dec 12). */
function Alumni({ onAdd }: { onAdd: () => void }) {
  const { ws } = useStore();
  const p = ws!.profile;
  const role = (p.targetRoles || "").split(",")[0].trim().toLowerCase();
  return (
    <>
      <a className="btn btn-ghost btn-sm" href={`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${p.school || ""} ${role}`.trim())}`} target="_blank" rel="noreferrer" data-testid="link-alumni-linkedin">Find {p.school ? `${p.school} ` : ""}alumni on LinkedIn<small className="tn-sub">Opens a search set to your school and the job you want</small></a>
      <button className="btn btn-ghost btn-sm" onClick={onAdd} data-testid="button-add-alum">Add an alum you found<small className="tn-sub">Save their name and how you found them, Remy keeps the notes</small></button>
    </>
  );
}

/** Alumni from the student's school who said yes to helping (server/alumni/alumni.ts, owners-only "alumni" feature).
 *  Asking counts toward the alum's monthly cap and opens the question in the student's own mail app or LinkedIn. */
function SchoolAlumni({ fallback, onMessage }: { fallback: ReactNode; onMessage?: (a: AlumProfile) => void }) {
  const { ws, run } = useStore();
  const hubOpen = useAccess()("alumnihub") === "open";
  const [list, setList] = useState<AlumProfile[] | null>(null);
  const [field, setField] = useState("");
  const [find, setFind] = useState("");
  const [asking, setAsking] = useState<AlumProfile | null>(null);
  const [asks, setAsks] = useState<MyAlumAsk[]>([]);
  const loadAsks = () => api<{ asks: MyAlumAsk[] }>("GET", "/api/alumni/asks").then((r) => setAsks(r.asks), () => {});
  useEffect(() => { api<{ alumni: AlumProfile[] }>("GET", "/api/alumni").then((r) => setList(r.alumni), () => setList([])); loadAsks(); }, []);
  const invite = async () => {
    const r = await run(() => api<{ token: string }>("POST", "/api/alumni/invite"));
    if (!r) return;
    const me = (ws!.profile.preferredName || ws!.profile.name || "").split(" ")[0];
    const body = `Hi,\n\nI'm using Remy, a career coach for students, and it lets alumni answer one short question a month from students at our school. You pick how many and can pause any time. Would you join? It takes about a minute:\n\n${inviteUrl(r.token)}\n\nThanks,\n${me}`;
    location.href = `mailto:?subject=${encodeURIComponent("Would you help students from our school?")}&body=${encodeURIComponent(body)}`;
  };
  // Remy writes the note; it opens in the student's own mail app with their link.
  const inviteBtn = <button className="btn btn-ghost btn-sm" onClick={invite} title="Remy writes the note; it opens in your own mail app with their link." data-testid="button-invite-alum">Invite an alum you know<small className="tn-sub">Remy writes the note, it opens in your own mail app</small></button>;
  if (!list) return <div className="row"><Spinner /></div>;
  if (!list.length) return <AskQuestions alumni={0} more={<>{fallback}{inviteBtn}</>} />;
  const fields = [...new Set(list.map((a) => a.major).filter(Boolean))].slice(0, 6);
  const shown = list.filter((a) => (!field || a.major === field) && (!find.trim() || `${a.title} ${a.company} ${a.city} ${a.name}`.toLowerCase().includes(find.trim().toLowerCase())));
  const open = list.filter((a) => a.left > 0).length;
  return (
    <section className="stack-sm" data-testid="community-school-alumni">
      <h2>Alumni from your school</h2>
      <p className="op-say"><b>{open} {open === 1 ? "alum" : "alumni"} can help this month.</b> Ask one small question. Most answer within a few days.</p>
      <AskQuestions alumni={open} more={inviteBtn} />
      {hubOpen && <StudentHub onAsk={(id) => { const a = list.find((x) => x.id === id); if (a) setAsking(a); }} />}
      {list.some((a) => a.left > 0) && <h3 className="al-sec">Or write to one alum yourself</h3>}
      {asks.some((k) => k.topic !== CHAT_TOPIC) && <YourAsks asks={asks.filter((k) => k.topic !== CHAT_TOPIC)} setAsks={setAsks} hub={hubOpen} />}
      <div className="al-filters">
        {fields.length > 1 && <div className="al-qs">{["", ...fields].map((f) => <button key={f || "any"} className={field === f ? "on" : ""} aria-pressed={field === f} onClick={() => setField(f)} data-testid={`button-alumni-field-${f || "any"}`}>{f || "Any field"}</button>)}</div>}
        <input className="input al-search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search a company, role or city" aria-label="Search alumni" data-testid="input-alumni-search" />
      </div>
      <div className="al-grid">{shown.map((a) => <AlumCardView key={a.id} a={a} action={a.left ? <div className="ch-acts"><button className="btn btn-primary btn-sm" onClick={() => setAsking(a)} data-testid="button-ask-alum">Ask a question</button>{onMessage && <button className="btn btn-secondary btn-sm" onClick={() => onMessage(a)} data-testid="button-message-alum"><MessageCircle size={14} /> Message</button>}</div> : undefined} />)}</div>
      {!shown.length && <p className="small muted">No one matches that yet. Try another field.</p>}
      {asking && <AskAlum a={asking} onClose={() => setAsking(null)} onAsked={(left) => { setList(list.map((x) => (x.id === asking.id ? { ...x, left } : x))); loadAsks(); }} />}
    </section>
  );
}

/** The question that matters most this time of year (Dec 8 research: finance recruiting peaks Aug-Nov and Dec-Feb). */
const seasonTopic = (m = new Date().getMonth()) =>
  m === 11 || m <= 1 ? "What should I be doing now, before summer recruiting?" : m <= 4 ? "How do I make the most of a summer internship?" : m <= 6 ? "What should I prepare before recruiting starts?" : "What would you do this recruiting season in my spot?";
const ASK_TOPICS = [seasonTopic(), "How did you get your internship?", "What's the first year like?", "Can I send you my resume?"];

/** The student's asks, each with an ending (Dec 8 research: 95% of replies come within 2 days, one follow-up at day 7 adds
 *  about half again, a third one hurts; a real thank-you keeps alumni helping). Remy drafts; the student sends from their own mail. */
function YourAsks({ asks, setAsks, hub }: { asks: MyAlumAsk[]; setAsks: (a: MyAlumAsk[]) => void; hub?: boolean }) {
  const { ws, run } = useStore();
  const me = (ws!.profile.preferredName || ws!.profile.name || "").split(" ")[0];
  const [thanking, setThanking] = useState("");
  const [line, setLine] = useState("");
  // What they did next (alumni hub): shows on the alum's "Your impact" tab with their thank-you line.
  const [next, setNext] = useState<AlumNext | "">("");
  const [later, setLater] = useState<string[]>([]);
  const shown = [...asks.filter((a) => a.state === "open"), ...asks.filter((a) => a.state !== "open" && a.days <= 30)].slice(0, 4);
  if (!shown.length) return null;
  const close = async (a: MyAlumAsk, state: "replied" | "quiet", outcome = "") => {
    const r = await run(() => api<{ asks: MyAlumAsk[] }>("POST", `/api/alumni/asks/${a.id}`, { state, outcome, ...(hub && next ? { next } : {}) }));
    if (r) { setAsks(r.asks); setThanking(""); setLine(""); setNext(""); }
  };
  const mail = (a: MyAlumAsk, subject: string, body: string) => {
    if (a.email) location.href = `mailto:${a.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    else if (a.linkedin) { navigator.clipboard?.writeText(body).catch(() => {}); window.open(/^https?:/.test(a.linkedin) ? a.linkedin : `https://${a.linkedin}`, "_blank", "noopener"); }
  };
  const first = (a: MyAlumAsk) => a.name.split(" ")[0];
  const followUp = (a: MyAlumAsk) => mail(a, "Following up on my question", `Hi ${first(a)},\n\nJust bumping my note from last week in case it got buried. Even a one-line answer would help a lot:\n\n${a.topic}\n\nThanks either way,\n${me}`);
  const thank = async (a: MyAlumAsk) => {
    await close(a, "replied", line.trim());
    mail(a, "Thank you", `Hi ${first(a)},\n\nThank you for taking the time to answer. ${line.trim() ? line.trim() + "\n\n" : "It really helped me figure out my next step.\n\n"}I'll let you know how it goes.\n${me}`);
  };
  return (
    <div className="op-card al-asks" data-testid="alumni-your-asks">
      <span className="op-kick">Alumni you wrote to</span>
      {shown.map((a) => (
        <div className="al-ask" key={a.id} data-testid="alumni-your-ask">
          <div className="al-ask-top">
            <div><b>{a.name}</b><small>{a.topic} · {a.days === 0 ? "today" : a.days === 1 ? "yesterday" : `${a.days} days ago`}</small></div>
            {a.state !== "open" ? <span className={`chip ${a.state === "quiet" || a.state === "cant" ? "chip-plain" : "chip-live"}`}>{{ replied: "Replied", answered: "Answered", quiet: "No reply", cant: "Couldn't this month", open: "" }[a.state]}</span>
              : a.days < 3 ? <span className="small muted">Most alumni answer within 2 days.</span> : null}
          </div>
          {a.state === "open" && a.days >= 3 && thanking !== a.id && !later.includes(a.id) && <div className="al-ask-acts">
            <span className="small">Did {first(a)} reply?</span>
            <button className="btn btn-primary btn-sm" onClick={() => { setThanking(a.id); setLine(""); }} data-testid="button-ask-replied">Yes</button>
            {a.days >= 7 && (a.email || a.linkedin) && <button className="btn btn-secondary btn-sm" onClick={() => followUp(a)} title="One follow-up helps. More than one usually doesn't." data-testid="button-ask-follow-up">Not yet: send one follow-up</button>}
            {a.days >= 7 ? <button className="btn btn-ghost btn-sm" onClick={() => close(a, "quiet")} data-testid="button-ask-quiet">No, close it</button>
              : <button className="btn btn-ghost btn-sm" onClick={() => setLater([...later, a.id])} data-testid="button-ask-not-yet">Not yet</button>}
          </div>}
          {a.state === "open" && a.days >= 3 && a.days < 7 && thanking !== a.id && <p className="xs muted">Not yet? Give it until day 7, then Remy drafts one short follow-up.</p>}
          {(thanking === a.id || (a.state === "answered" && !a.outcome)) && <div className="stack-sm al-thank">
            <label className="small" htmlFor={`thank-${a.id}`}>{thanking === a.id ? "Great. Say thanks while it's fresh." : `${first(a)} says they answered. Say thanks?`} One line on what helped shows up on their alumni page (optional).</label>
            <input id={`thank-${a.id}`} className="input" value={line} onChange={(e) => setLine(e.target.value)} maxLength={200} placeholder="Your tip on the timeline got me to apply early." data-testid="input-ask-thanks" />
            {hub && <div className="stack-sm"><span className="xs muted">What did you do next? (optional, they'll see it)</span>
              <div className="al-qs" role="group" aria-label="What you did next">{(Object.keys(ALUM_NEXT) as AlumNext[]).map((n) => <button type="button" key={n} className={next === n ? "on" : ""} aria-pressed={next === n} onClick={() => setNext(next === n ? "" : n)} data-testid={`button-ask-next-${n}`}>{ALUM_NEXT[n]}</button>)}</div></div>}
            <div className="row" style={{ gap: 8 }}>
              {(a.email || a.linkedin) && <button className="btn btn-primary btn-sm" onClick={() => thank(a)} data-testid="button-ask-thank">Write my thank-you</button>}
              <button className="btn btn-ghost btn-sm" onClick={() => close(a, "replied", line.trim())} data-testid="button-ask-save">Just save</button>
            </div>
          </div>}
        </div>
      ))}
    </div>
  );
}
/** The student's question to one alum: a short draft from their own profile that they edit, then send themselves. */
export function AskAlum({ a, onClose, onAsked }: { a: AlumProfile; onClose: () => void; onAsked: (left: number) => void }) {
  const { ws, run } = useStore();
  const p = ws!.profile;
  const me = (p.preferredName || p.name || "").split(" ")[0];
  const [topic, setTopic] = useState(ASK_TOPICS[0]);
  const goal = (p.targetRoles || "").split(",")[0].trim();
  const role = goal && goal[0].toLowerCase() + goal.slice(1);
  const intro = [p.classYear && p.classYear.toLowerCase(), p.major && `in ${p.major}`, p.school && `at ${p.school}`].filter(Boolean).join(" ");
  const draft = (t: string) => `Hi ${a.name.split(" ")[0]},\n\nI'm ${me || "a student"}${intro ? `, a ${intro}` : ""}, and I found you through Remy's alumni list.${role ? ` I'm aiming for ${role} roles.` : ""}\n\n${t}\n\nThanks for helping students from our school.\n${me}`;
  const [text, setText] = useState(draft(topic));
  const [busy, setBusy] = useState(false);
  const pick = (t: string) => { setTopic(t); setText(draft(t)); };
  const send = async () => {
    setBusy(true);
    const r = await run(() => api<{ email: string; linkedin: string }>("POST", `/api/alumni/${a.id}/ask`, { topic }));
    setBusy(false);
    if (!r) return;
    onAsked(Math.max(0, a.left - 1));
    if (r.email) location.href = `mailto:${r.email}?subject=${encodeURIComponent(`${p.school ? p.school + " student" : "A student"} with a question`)}&body=${encodeURIComponent(text)}`;
    else if (r.linkedin) { navigator.clipboard?.writeText(text).catch(() => {}); window.open(/^https?:/.test(r.linkedin) ? r.linkedin : `https://${r.linkedin}`, "_blank", "noopener"); }
    onClose();
  };
  return (
    <Modal title={`Ask ${a.name}`} onClose={onClose}>
      <div className="stack-sm" data-testid="modal-ask-alum">
        <span className="small muted">What do you want to know? Keep it to one question.</span>
        <div className="al-qs">{ASK_TOPICS.map((t) => <button key={t} className={topic === t ? "on" : ""} aria-pressed={topic === t} onClick={() => pick(t)} data-testid="button-ask-topic">{t}</button>)}</div>
        <textarea className="textarea" value={text} onChange={(e) => setText(e.target.value)} style={{ minHeight: 190 }} aria-label="Your message" data-testid="input-ask-alum" />
        <div className="al-row">
          <p className="al-note">{a.reach === "linkedin" ? "Opens their LinkedIn; your message is copied to paste there." : "Opens in your own mail app."} Remy never sends it for you.</p>
          <CopyButton text={text} />
          <button className="btn btn-primary" onClick={send} disabled={busy || text.trim().length < 20} data-testid="button-ask-alum-send">{busy && <Spinner />} {a.reach === "linkedin" ? "Open their LinkedIn" : "Open in my mail app"}</button>
        </div>
      </div>
    </Modal>
  );
}

/** Remy's keep-in-touch advice for one person: a thank-you within two days of meeting, then a check-in about every
 *  six weeks after the last email, and one thing worth talking about. shortcut: fixed six-week rhythm, make it per person if students ask. */
function keepInTouch(w: Workspace, p: Contact, openings: number): { when: string; talk: string } {
  const today = new Date().toLocaleDateString("en-CA");
  const sent = w.outreach.filter((o) => o.contactId === p.id && o.status !== "draft").map((o) => o.createdAt.slice(0, 10)).sort().pop();
  const first = p.name.split(" ")[0];
  let when: string;
  if (!sent && p.metOn && Date.parse(today) - Date.parse(p.metOn) <= 2 * 864e5) when = "Send a thank-you today or tomorrow, while they remember you.";
  else if (!sent) when = `Write ${first} a short hello this week.`;
  else {
    const next = new Date(Date.parse(sent + "T12:00") + 42 * 864e5).toLocaleDateString("en-CA");
    when = next <= today ? `Check in now: it's been six weeks since your last email.` : `Check in around ${fmtDate(next)} with a short update.`;
  }
  const talk = openings ? `The ${openings === 1 ? "opening" : `${openings} openings`} at ${p.org} on your list: ask what the team is like.`
    : p.met ? `Something you talked about at ${p.met}, then one question about their work${p.org ? ` at ${p.org}` : ""}.`
    : `What their work${p.org ? ` at ${p.org}` : ""} is like day to day, and how they got there.`;
  return { when, talk };
}

function ReviewModal({ draft, onClose }: { draft: OutreachDraft; onClose: () => void }) {
  const { ws, save, run } = useStore();
  const w = ws!;
  const [d, setD] = useState(draft);
  const [tips, setTips] = useState<string[] | null>(null);
  const [coaching, setCoaching] = useState(false);
  const coach = async () => { setCoaching(true); const r = await run(() => api<{ tips: string[] }>("POST", "/api/ai/outreach-feedback", { contactId: d.contactId, subject: d.subject, body: d.body })); setCoaching(false); if (r) setTips(r.tips); };
  const p = w.contacts.find((x) => x.id === d.contactId);
  const persist = (patch: Partial<OutreachDraft>) => {
    const next = { ...d, ...patch };
    setD(next);
    return save("outreach", w.outreach.map((x) => (x.id === d.id ? next : x)));
  };
  const mailto = `mailto:${encodeURIComponent(d.to)}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`;
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(d.to)}&su=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`;
  return (
    <Modal title="Review before anything is sent" onClose={onClose} wide>
      <div className="notice small"><Send size={16} style={{ color: "var(--plum)", marginTop: 2 }} /><div>Remy doesn't send email. After you approve, it opens the message in <strong>your</strong> email so you send it yourself.</div></div>
      <dl className="kv"><dt>To</dt><dd data-testid="text-recipient">{p?.name} {d.to ? <>&lt;{d.to}&gt;</> : <span className="muted">(no email saved: type it in your email app, or send the note on LinkedIn)</span>}</dd><dt>From</dt><dd>{w.profile.applicationEmail || "Your email account"}</dd></dl>
      <label className="field"><span>Subject</span><input className="input" value={d.subject} onChange={(e) => setD({ ...d, subject: e.target.value, status: "draft" })} data-testid="input-outreach-subject" /></label>
      <label className="field"><span>Full message</span><textarea className="textarea" style={{ minHeight: 220 }} value={d.body} onChange={(e) => setD({ ...d, body: e.target.value, status: "draft" })} data-testid="input-outreach-body" /></label>
      <div className="stack-sm">
        <button className="btn btn-secondary btn-sm" style={{ alignSelf: "flex-start" }} disabled={coaching || d.body.trim().split(/\s+/).length < 15} onClick={coach} data-testid="button-outreach-feedback">{coaching ? <Spinner /> : <Sparkles size={14} />} Get Remy's feedback</button>
        {!d.body.trim() && <span className="xs muted">Write it in your own words: who you are, one real reason you're reaching out to {p?.name.split(" ")[0] || "them"}, and a small ask like a 15-minute chat. Remy comments; it won't rewrite it.</span>}
        {tips && <ul className="small" style={{ paddingLeft: 18 }} data-testid="outreach-tips">{tips.map((t) => <li key={t}>{t}</li>)}</ul>}
      </div>
      {d.linkedin && (
        <div className="field"><span>LinkedIn note (under 200 characters)</span>
          <div className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}><p className="small" style={{ flex: 1, background: "var(--surface-2)", border: "1px solid var(--line)", borderRadius: 10, padding: "9px 12px" }} data-testid="text-linkedin-note">{d.linkedin}</p>
            <CopyButton text={d.linkedin || ""} /></div>
        </div>
      )}
      <div className="row" style={{ justifyContent: "space-between" }}>
        <CopyButton text={`${d.to ? `To: ${d.to}\n` : ""}Subject: ${d.subject}\n\n${d.body}`} />
        <div className="row">
          {d.status === "draft" ? (
            <button className="btn btn-primary" onClick={() => run(() => persist({ status: "approved", approvedAt: new Date().toISOString() }), "Approved")} data-testid="button-approve-outreach">Approve message</button>
          ) : (
            <>
              <a className="btn btn-secondary" href={gmail} target="_blank" rel="noreferrer" onClick={() => persist({ status: "handed-off" })} data-testid="link-open-gmail">Open in Gmail</a>
              <a className="btn btn-primary" href={mailto} onClick={() => persist({ status: "handed-off" })} data-testid="link-open-mail">Open in my email app</a>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
