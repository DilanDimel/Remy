// The alum's own page (/alumni, Dec 7, Dilan): open to anyone with a link, no Remy account. An invite link (?i=) says who
// it's from; an email code confirms the address; a one-minute card goes live for students; then their page shows the asks,
// pause, their own link to pass on, and delete. The key from the server stays on this device (server/alumni/alumni.ts).
import { useEffect, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { ALUM_CAPS, ALUM_HELPS, type AlumHub, type AlumAskState, type AlumCard, type AlumMe, type AlumProfile, type RoutedQuestion } from "@shared/types";
import { api, fmtDate, useStore } from "../lib/store";
import { providerOn } from "../lib/signin";
import { useRoute } from "../lib/router";
import { CopyButton, Remy, Spinner, useTitle } from "../components/common";
import { sentCode } from "./Welcome";
import { RoutedList } from "../components/AlumniQuestions";
import { HubHiring, HubImpact, HubTabs, type HubTab } from "../components/AlumniHub";
import { TryNewSwitch, useTryNew } from "../components/TryNew";
import { alumChat, ChatInboxView, sampleChat, type ChatApi } from "../components/Chat";

const KEY = "remy-alum-key";
const blank: AlumCard = { name: "", school: "", year: "", major: "", title: "", company: "", city: "", helps: ["Answer questions by email"], note: "", reach: "email", linkedin: "" };
export const inviteUrl = (token: string) => `${location.origin}/alumni?i=${token}`;
/** "Jan 1": when a full alum's monthly asks open again. */
export const nextMonth = (d = new Date()) => new Date(d.getFullYear(), d.getMonth() + 1, 1).toLocaleDateString("en-US", { month: "short", day: "numeric" });
/** Owners' "Alumni" view (Dec 11, Dilan: owners must never be asked to sign up): a preview with sample data. Nothing here
 *  calls the server, so no alum row is made and nothing is saved. */
const sampleMe = (school: string): AlumMe => ({
  email: "", status: "live", cap: 3, notify: true, thisMonth: 1, helped: 3, invite: "",
  card: { name: "Priya Shah", school, year: "2022", major: "Biology", title: "Research Associate", company: "UT Southwestern", city: "Dallas, TX", helps: ["Answer questions by email", "Recruiting timeline for my field"], note: "Ask me about recruiting timelines.", reach: "email", linkedin: "" },
  asks: [
    { id: "s1", student: "Maya, sophomore, Biology", topic: "How did you get your first lab job?", at: new Date(Date.now() - 864e5).toISOString(), state: "open", outcome: "" },
    { id: "s2", student: "Leo, junior, Nursing", topic: "What's the first year like?", at: new Date(Date.now() - 9 * 864e5).toISOString(), state: "replied", outcome: "Thank you, the timeline you sent helped me plan my spring." },
  ],
});
const SAMPLE_QS: RoutedQuestion[] = [
  { id: "q1", student: "Ava, sophomore, Biology", topic: "Recruiting timeline", body: "I'm a sophomore in biology and I've applied to two summer research programs. Should I also email labs directly this cycle, or wait to hear back first?", at: new Date().toISOString(), days: 0, state: "waiting", answer: "", helped: false, left: 3 },
];
const ago = (d: number) => new Date(Date.now() - d * 864e5).toISOString();
/** Sample hub tabs for the owners' preview (feature "alumnihub"), same shape the server sends a real alum. */
const SAMPLE_HUB: AlumHub = {
  open: true, referredThisMonth: 0,
  impact: [
    { who: "Maya, sophomore, Biology", at: ago(2), line: "Your tip on the timeline got me to apply early.", next: "interview", kind: "ask" },
    { who: "Leo, junior, Nursing", at: ago(9), line: "Thank you, the timeline you sent helped me plan my spring.", next: "applied", kind: "ask" },
    { who: "Ava, sophomore, Biology", at: ago(23), line: "", next: "", kind: "question" },
  ],
  jobs: [{ id: "j1", role: "Summer Research Intern, 2027", place: "Dallas, TX", link: "https://careers.example.com/jobs/2214", note: "Small lab, lots of bench time. Happy to say what the interviews are like.", refer: 2, at: ago(3), daysLeft: 27, open: true }],
  referrals: [{ id: "r1", jobId: "j1", role: "Summer Research Intern, 2027", student: "Maya, sophomore, Biology", at: ago(1), state: "open" }],
};
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

/** One alum as students see them (Community and the alum's own preview). */
export function AlumCardView({ a, action }: { a: Omit<AlumProfile, "id">; action?: ReactNode }) {
  const role = [a.title, a.company].filter(Boolean).join(" · ");
  const line = [a.year && `Class of ${a.year}`, a.major, a.city].filter(Boolean).join(" · ");
  return (
    <div className={`al-card${a.left ? "" : " full"}`} data-testid="alum-card">
      <div className="al-top"><div className="al-av" aria-hidden>{initials(a.name)}</div><div><b>{a.name || "Your name"}</b>{role && <small>{role}</small>}{line && <small>{line}</small>}</div></div>
      <span className="al-ver"><Check size={12} strokeWidth={3} /> Confirmed alum</span>
      <div className="al-helps">{a.helps.map((h) => <span key={h}>{h}</span>)}</div>
      {a.note && <p className="al-quote">"{a.note}"</p>}
      <div className="al-foot"><span>{a.left ? `${a.left} of ${a.cap} asks left this month` : `Full until ${nextMonth()}`}</span>{action}</div>
    </div>
  );
}

export default function AlumniPage() {
  useTitle("Alumni");
  const { query } = useRoute();
  const invite = query.get("i") || "";
  const asOwner = query.get("as") === "owner";
  const [from, setFrom] = useState<string | null>(null);
  const [me, setMe] = useState<AlumMe | null>(null);
  // Back from "Continue with LinkedIn": the server put their key in the #hash (never sent to a server or logged).
  const [key, setKey] = useState(() => {
    const k = /^#k=([\w-]{20,64})$/.exec(location.hash)?.[1];
    if (k) { localStorage.setItem(KEY, k); history.replaceState(null, "", location.pathname + location.search); }
    return k || localStorage.getItem(KEY) || "";
  });
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(!asOwner);
  const { ws } = useStore();
  if (asOwner && !me) setMe(sampleMe(ws?.profile.school || "Your school"));
  // Opened straight from a link, the workspace can arrive after the sample: fill in the owner's school once it does.
  if (asOwner && me?.card.school === "Your school" && ws?.profile.school) setMe({ ...me, card: { ...me.card, school: ws.profile.school } });
  useEffect(() => {
    if (invite) api<{ label: string }>("GET", `/api/alumni/invite/${encodeURIComponent(invite)}`).then((r) => setFrom(r.label), (e) => setErr(e.message));
    if (asOwner) return;
    if (!key) { setLoading(false); return; }
    api<AlumMe>("POST", "/api/alumni/me", { key }).then(setMe, () => { localStorage.removeItem(KEY); setKey(""); }).finally(() => setLoading(false));
  }, []);
  const signedIn = (k: string, m: AlumMe) => { localStorage.setItem(KEY, k); setKey(k); setMe(m); };
  const gone = () => { localStorage.removeItem(KEY); setKey(""); setMe(null); };
  const body = loading ? <div className="row" style={{ justifyContent: "center" }}><Spinner /></div>
    : !me ? <Join invite={invite} from={from} onIn={signedIn} />
    : me.status === "new" || editing ? <CardForm k={key} me={me} preview={asOwner} onSaved={(m) => { setMe(m); setEditing(false); }} onBack={me.status === "new" ? undefined : () => setEditing(false)} />
    : <Home k={key} me={me} preview={asOwner} setMe={setMe} onEdit={() => setEditing(true)} onGone={gone} />;
  return (
    <div className="landing-screen al-stage" data-testid="page-alumni">
      <div className={`landing-card fade-up${me ? " al-wide" : ""}`}>
        {asOwner && me && <div className="al-owner" data-testid="alumni-owner-view"><span><b>Alumni view.</b> A preview of an alum's page with sample data. Nothing here is saved, and you aren't added as an alum.</span><a className="btn btn-secondary btn-sm" href="/" data-testid="button-alumni-back-to-remy">Back to Remy</a></div>}
        {err && <div className="notice notice-warn" role="alert" data-testid="alumni-error">{err}</div>}
        <TryNewSwitch quiet />
        {body}
        {!(me && (me.status === "new" || editing)) && <div className="landing-foot"><p className="xs muted">RemyAI is a career coach for college students. Remy never sends email for students, and never shares your email outside Remy. <a className="auth-link" href="/policies">Privacy and terms</a></p></div>}
      </div>
    </div>
  );
}

function Join({ invite, from, onIn }: { invite: string; from: string | null; onIn: (k: string, m: AlumMe) => void }) {
  const { config } = useStore();
  const linkedin = providerOn(config, "linkedin_oidc");
  const [email, setEmail] = useState("");
  const [sent, setSentRaw] = useState(() => sentCode.read("remy-alum-code-sent"));
  const setSent = (to: string) => { sentCode.write(to, "remy-alum-code-sent"); setSentRaw(to); };
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const tryNew = useTryNew();
  const call = async (fn: () => Promise<void>) => { setBusy(true); setMsg(""); try { await fn(); } catch (e: any) { setMsg(e.message); } finally { setBusy(false); } };
  const start = () => call(async () => { await api("POST", "/api/alumni/start", { email }); setSent(email.trim().toLowerCase()); });
  const verify = (c = code) => call(async () => { const r = await api<{ key: string; me: AlumMe }>("POST", "/api/alumni/verify", { email: sent, code: c, invite }); sentCode.write("", "remy-alum-code-sent"); onIn(r.key, r.me); });
  return (
    <div className="stack" data-testid="alumni-join">
      <div className="landing">
        <Remy size={64} mood="wave" />
        <h1 className="motto">{sent ? "Check your email" : "Help a student from your school"}</h1>
        <p className="sub">{from ? `Invited by ${from}. ` : ""}Answer one short question a month from a student, by email. You pick how many, and you can pause any time.</p>
      </div>
      {tryNew && !sent && <div className="tn-how" data-testid="alumni-how">
        <div><small>A question looks like this</small>"I'm a sophomore in biology. How did you find your first lab job?"</div>
        <div><small>What it takes</small>About five minutes, by email or LinkedIn. You choose 1 to 5 students a month.</div>
        <div><small>What students see</small>Only the card you fill in next: your name, class year and job. Your email is never public.</div>
      </div>}
      {!invite && !sent && <p className="small muted" data-testid="alumni-no-invite">No invite link? You can still join. Someone from the Remy team checks new alumni first, usually within a day.</p>}
      {sent ? (
        <form className="stack-sm" onSubmit={(e) => { e.preventDefault(); verify(); }}>
          <span className="small">We sent a 6-digit code to <strong>{sent}</strong>. It expires in 10 minutes.</span>
          <div className="row">
            <input className="input" style={{ flex: 1, minWidth: 140, letterSpacing: 4 }} inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={code} onChange={(e) => { const c = e.target.value.replace(/\D/g, "").slice(0, 6); setCode(c); if (c.length === 6 && !busy) void verify(c); }} placeholder="123456" aria-label="6-digit code" data-testid="input-alumni-code" />
            <button className="btn btn-primary" disabled={code.length !== 6 || busy} data-testid="button-alumni-verify">{busy && <Spinner />} Continue</button>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start", padding: 0 }} onClick={() => { setSent(""); setCode(""); }} data-testid="button-alumni-other-email">Use a different email</button>
        </form>
      ) : (
        <form className="row" onSubmit={(e) => { e.preventDefault(); start(); }}>
          <input className="input" style={{ flex: 1, minWidth: 180 }} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" autoComplete="email" autoCapitalize="none" aria-label="Email address" data-testid="input-alumni-email" />
          <button className="btn btn-primary" disabled={!/.+@.+\..+/.test(email) || busy} data-testid="button-alumni-send">{busy && <Spinner />} Send code</button>
        </form>
      )}
      {linkedin && !sent && <>
        <div className="al-or"><span>or</span></div>
        <a className="btn btn-secondary al-li-btn" href={`/api/auth/oauth/linkedin/start?alum=1&invite=${encodeURIComponent(invite)}`} data-testid="button-alumni-linkedin"><LinkedInMark /> Continue with LinkedIn</a>
        <p className="xs muted">LinkedIn only shares your name, email and photo with Remy. Nothing is posted.</p>
      </>}
      {msg && <p className="small" role="alert" style={{ color: "var(--error)" }}>{msg}</p>}
    </div>
  );
}
const LinkedInMark = () => <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden fill="currentColor"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" /></svg>;
/** LinkedIn's free "Add to profile" link: a Remy Alumni Mentor credential the alum confirms on LinkedIn (no approval needed).
 *  shortcut: organizationName shows no logo; switch to organizationId once Remy's LinkedIn Page id is known. */
const addToLinkedIn = (since: string) => {
  const d = new Date(since);
  const q = new URLSearchParams({ startTask: "CERTIFICATION_NAME", name: "Remy Alumni Mentor", organizationName: "RemyAI", issueYear: String(d.getFullYear()), issueMonth: String(d.getMonth() + 1), certUrl: "https://remyai.org/alumni" });
  return `https://www.linkedin.com/profile/add?${q}`;
};

function CardForm({ k, me, preview, onSaved, onBack }: { k: string; me: AlumMe; preview?: boolean; onSaved: (m: AlumMe) => void; onBack?: () => void }) {
  const [c, setC] = useState<AlumCard>({ ...blank, ...me.card, helps: me.card.helps?.length ? me.card.helps : blank.helps });
  const [cap, setCap] = useState(me.cap || 3);
  const [notify, setNotify] = useState(me.notify !== false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const set = (k2: keyof AlumCard) => (e: { target: { value: string } }) => setC({ ...c, [k2]: e.target.value });
  const field = (k2: keyof AlumCard, label: string, ph = "") => (
    <label className="al-f"><small>{label}</small><input className="input" value={String(c[k2] || "")} onChange={set(k2)} placeholder={ph} data-testid={`input-alum-${k2}`} /></label>
  );
  const toggle = (h: string) => setC({ ...c, helps: c.helps.includes(h) ? c.helps.filter((x) => x !== h) : [...c.helps, h] });
  const save = async () => { if (preview) return onSaved({ ...me, card: c, cap, notify }); setBusy(true); setMsg(""); try { onSaved(await api<AlumMe>("POST", "/api/alumni/me/card", { key: k, card: c, cap, notify })); } catch (e: any) { setMsg(e.message); } finally { setBusy(false); } };
  return (
    <div className="al-cols" data-testid="alumni-card-form">
      <div>
        <span className="op-kick">{me.status === "new" ? "Last step · about a minute" : "Your card"}</span>
        <h2 className="al-h">How can you help students?</h2>
        <p className="al-sub">Students only see what you choose here. You can change or pause it any time.</p>
        <div className="al-form">
          {field("name", "Name")}{field("school", "School", "Your college or university")}
          {field("year", "Class year", "2023")}{field("major", "Major")}
          {field("title", "Job title")}{field("company", "Company")}
          {field("city", "City", "Dallas, TX")}
          <label className="al-f"><small>One line for students (optional)</small><input className="input" value={c.note} onChange={set("note")} maxLength={240} placeholder="Ask me about recruiting timelines." data-testid="input-alum-note" /></label>
        </div>
        <div className="al-sec">How you can help</div>
        <div className="al-qs">{ALUM_HELPS.map((h) => <button type="button" key={h} className={c.helps.includes(h) ? "on" : ""} aria-pressed={c.helps.includes(h)} onClick={() => toggle(h)} data-testid={`button-help-${h.split(" ")[0].toLowerCase()}`}>{h}</button>)}</div>
        <div className="al-sec">How many students a month</div>
        <div className="al-seg" role="group" aria-label="Students a month">{ALUM_CAPS.map((n) => <button type="button" key={n} className={cap === n ? "on" : ""} aria-pressed={cap === n} onClick={() => setCap(n)} data-testid={`button-cap-${n}`}>{n}</button>)}</div>
        <div className="al-sec">How students reach you</div>
        <div className="al-radio al-radio2" role="radiogroup">
          <button type="button" role="radio" aria-checked={c.reach === "email"} className={c.reach === "email" ? "on" : ""} onClick={() => setC({ ...c, reach: "email" })} data-testid="button-reach-email"><i /><div><b>My email</b><small>Shown only to a signed-in student who asks you, inside Remy. Never public.</small></div></button>
          <button type="button" role="radio" aria-checked={c.reach === "linkedin"} className={c.reach === "linkedin" ? "on" : ""} onClick={() => setC({ ...c, reach: "linkedin" })} data-testid="button-reach-linkedin"><i /><div><b>My LinkedIn</b><small>Students message you there.</small></div></button>
        </div>
        {c.reach === "linkedin" && <input className="input" style={{ marginTop: 8 }} value={c.linkedin} onChange={set("linkedin")} placeholder="linkedin.com/in/your-name" aria-label="LinkedIn profile link" data-testid="input-alum-linkedin" />}
        <label className="al-check"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} data-testid="input-alum-notify" /> Email me when a student writes, so I don't miss it</label>
        {msg && <p className="small" role="alert" style={{ color: "var(--error)" }}>{msg}</p>}
        <div className="al-actions">
          <button className="btn btn-primary" onClick={save} disabled={busy} data-testid="button-alum-save">{busy && <Spinner />} {me.status === "new" ? "Save and go live" : "Save"}</button>
          {onBack && <button className="btn btn-ghost" onClick={onBack} data-testid="button-alum-back">Back</button>}
        </div>
      </div>
      <div className="al-prev"><span>What students see</span><AlumCardView a={{ ...c, cap, left: cap }} /></div>
    </div>
  );
}

const ASK_STATE: Record<AlumAskState, [string, string]> = { open: ["Waiting", "chip-plain"], replied: ["You helped", "chip-live"], answered: ["Answered", "chip-live"], quiet: ["No reply", "chip-plain"], cant: ["Passed", "chip-plain"] };
function Home({ k, me, preview, setMe, onEdit, onGone }: { k: string; me: AlumMe; preview?: boolean; setMe: (m: AlumMe) => void; onEdit: () => void; onGone: () => void }) {
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState("");
  const call = async (what: string, fn: () => Promise<void>) => { setBusy(what); try { await fn(); } finally { setBusy(""); } };
  const close = (id: string, state: "answered" | "cant") => preview ? setMe({ ...me, asks: me.asks.map((a) => (a.id === id ? { ...a, state } : a)) })
    : call(id, async () => setMe(await api<AlumMe>("POST", "/api/alumni/me/ask", { key: k, id, state })));
  // Questions Remy routed to them (server/alumni/routing.ts): answer here, or "Not this time" passes it on.
  const [qs, setQs] = useState<RoutedQuestion[]>(preview ? SAMPLE_QS : []);
  const [qErr, setQErr] = useState("");
  useEffect(() => { if (preview) return; api<{ questions: RoutedQuestion[] }>("POST", "/api/alumni/me/questions", { key: k }).then((r) => setQs(r.questions), () => {}); }, [k]);
  const answer = async (id: string, text: string | null) => {
    if (preview) { setQs(text === null ? qs.filter((x) => x.id !== id) : qs.map((x) => (x.id === id ? { ...x, state: "answered", answer: text } : x))); return true; }
    try {
      const r = await api<{ questions: RoutedQuestion[] }>("POST", "/api/alumni/me/reply", text === null ? { key: k, id, skip: true } : { key: k, id, answer: text });
      setQs(r.questions); setQErr("");
      setMe(await api<AlumMe>("POST", "/api/alumni/me", { key: k }));
      return true;
    } catch (e: any) { setQErr(e.message); return false; }
  };
  const flag = async (id: string, why: string) => {
    if (preview) return setQs(qs.filter((x) => x.id !== id));
    try { setQs((await api<{ questions: RoutedQuestion[] }>("POST", "/api/alumni/me/report", { key: k, id, why })).questions); setQErr(""); }
    catch (e: any) { setQErr(e.message); }
  };
  const pause = () => preview ? setMe({ ...me, status: me.status === "paused" ? "live" : "paused" }) : call("pause", async () => setMe(await api<AlumMe>("POST", "/api/alumni/me/pause", { key: k, paused: me.status !== "paused" })));
  const del = () => preview ? setSure(false) : call("delete", async () => { await api("POST", "/api/alumni/me/delete", { key: k }); onGone(); });
  // Hub tabs (owners-only "alumnihub"): the server says whether they're open for this alum.
  const [hub, setHub] = useState<AlumHub | null>(preview ? SAMPLE_HUB : null);
  const [tab, setTab] = useState<HubTab>("Questions");
  useEffect(() => { if (!preview) api<AlumHub>("POST", "/api/alumni/me/hub", { key: k }).then(setHub, () => {}); }, [k]);
  const hubTry = async (fn: () => Promise<AlumHub>): Promise<string | null> => { try { setHub(await fn()); return null; } catch (e: any) { return e.message; } };
  const saveJob = async (j: { id: string; role: string; place: string; link: string; note: string; refer: number }) => {
    if (!preview) return hubTry(() => api<AlumHub>("POST", "/api/alumni/me/jobs", { key: k, job: j }));
    if (!j.role.trim() || !j.link.trim()) return "Add the role and the link to the public posting.";
    const link = /^https?:\/\//.test(j.link) ? j.link : `https://${j.link}`;
    setHub({ ...hub!, jobs: [{ ...j, link, id: j.id || String(Date.now()), at: new Date().toISOString(), daysLeft: 30, open: true }, ...hub!.jobs.filter((x) => x.id !== j.id)] });
    return null;
  };
  const closeJob = (id: string) => preview ? setHub({ ...hub!, jobs: hub!.jobs.map((x) => (x.id === id ? { ...x, open: false } : x)) })
    : void hubTry(() => api<AlumHub>("POST", "/api/alumni/me/jobs/close", { key: k, id }));
  const decide = (id: string, state: "referred" | "no") => preview ? setHub({ ...hub!, referrals: hub!.referrals.map((r) => (r.id === id ? { ...r, state } : r)) })
    : void hubTry(() => api<AlumHub>("POST", "/api/alumni/me/referrals", { key: k, id, state }));
  // Community chat (owners-only "chat"): students' messages, once one has written. Owners' preview shows a sample.
  const [chat] = useState<ChatApi>(() => (preview ? sampleChat() : alumChat(k)));
  const [chats, setChats] = useState(0);
  useEffect(() => { chat.inbox().then((b) => setChats(b.threads.length), () => {}); }, [chat]);
  const first = me.card.name.split(" ")[0];
  const status = { live: ["Live", "chip-live"], paused: ["Paused", "chip-plain"], pending: ["Being checked", "chip-verify"], new: ["", ""] }[me.status];
  return (
    <div className="stack" data-testid="alumni-home">
      <div className="row-between">
        <div><span className="op-kick">Your alumni page</span>
          <h2 className="al-h">{me.helped ? `Thanks, ${first}. You've helped ${me.helped} student${me.helped === 1 ? "" : "s"}.` : `Thanks, ${first}. You're all set.`}</h2>
          <p className="al-sub">{me.status === "pending" ? "Someone from the Remy team checks new alumni first, usually within a day. Then students can ask you." : me.status === "paused" ? "Paused: students can't ask you until you turn it back on." : `Students from ${me.card.school} can ask you. You set the pace.`}</p></div>
        <span className={`chip ${status[1]}`} data-testid="alumni-status">{status[0]}</span>
      </div>
      <div className="al-tiles">
        <div className="al-tile"><b>{me.thisMonth} of {me.cap}</b><span>Asks this month</span></div>
        <div className="al-tile"><b>{me.helped}</b><span>Students helped</span></div>
        <div className="al-tile"><b>{me.asks.length}</b><span>Asks so far</span></div>
      </div>
      {chats > 0 && <section className="stack-sm" data-testid="alumni-messages"><div className="al-sec" style={{ marginTop: 0 }}>Messages from students</div><ChatInboxView side="alum" chat={chat} /></section>}
      {hub?.open && <HubTabs tab={tab} setTab={setTab} asks={hub.referrals.filter((r) => r.state === "open").length} />}
      {hub?.open && tab === "Your impact" ? <HubImpact hub={hub} notify={me.notify} />
        : hub?.open && tab === "Hiring" ? <HubHiring hub={hub} name={me.card.name} line={[me.card.year && `Class of ${me.card.year}`, me.card.major].filter(Boolean).join(" · ")} onSave={saveJob} onClose={closeJob} onDecide={decide} /> :
      <div className="al-cols">
        <div>
          {qs.length > 0 && <div data-testid="alumni-routed"><div className="al-sec" style={{ marginTop: 0 }}>Questions for you</div>
            {qErr && <div className="notice notice-warn" role="alert">{qErr}</div>}
            <RoutedList list={qs} onReply={answer} onReport={flag} /></div>}
          <div className="al-sec" style={qs.length ? undefined : { marginTop: 0 }}>Recent asks</div>
          {me.asks.length ? <div className="al-list">{me.asks.slice(0, 6).map((a) => <div className="al-li" key={a.id} data-testid="alum-ask">
            <div><b>{a.student || "A student"}</b><small>{[a.topic, fmtDate(a.at.slice(0, 10))].filter(Boolean).join(" · ")}</small>{a.outcome && <p className="al-quote">"{a.outcome}"</p>}</div>
            {a.state === "open" ? <div className="al-li-acts">
              <button className="btn btn-secondary btn-sm" onClick={() => close(a.id, "answered")} disabled={!!busy} data-testid="button-alum-answered">{busy === a.id && <Spinner />} I answered</button>
              <button className="btn btn-ghost btn-sm" onClick={() => close(a.id, "cant")} disabled={!!busy} title="Frees this slot for another student this month" data-testid="button-alum-cant">Can't this month</button>
            </div> : <span className={`chip ${ASK_STATE[a.state][1]}`}>{ASK_STATE[a.state][0]}</span>}
          </div>)}</div>
            : <p className="small muted">No asks yet. When a student asks, their email comes straight to you from their own mail app.</p>}
          {me.helped > 0 && me.status !== "pending" && <div className="al-share" data-testid="alumni-add-linkedin"><span className="small"><b>You've helped {me.helped} student{me.helped === 1 ? "" : "s"}.</b> Show it on LinkedIn as a Remy Alumni Mentor.</span><a className="btn btn-secondary btn-sm" href={addToLinkedIn(me.asks[me.asks.length - 1]?.at || new Date().toISOString())} target="_blank" rel="noopener" data-testid="button-alumni-add-linkedin"><LinkedInMark /> Add to LinkedIn</a></div>}
          {me.invite && <div className="al-share"><span className="small"><b>Know another alum who'd help?</b> Send them your link.</span><CopyButton text={inviteUrl(me.invite)} label="Copy my link" /></div>}
          <div className="al-actions">
            <button className="btn btn-secondary" onClick={onEdit} data-testid="button-alum-edit">Edit my card</button>
            {me.status !== "pending" && <button className="btn btn-secondary" onClick={pause} disabled={!!busy} data-testid="button-alum-pause">{busy === "pause" && <Spinner />} {me.status === "paused" ? "Turn back on" : "Pause"}</button>}
            <button className="btn btn-ghost" onClick={() => (sure ? del() : setSure(true))} disabled={!!busy} data-testid="button-alum-delete">{busy === "delete" && <Spinner />} {sure ? "Tap again to delete it all" : "Delete my alumni page"}</button>
          </div>
        </div>
        <div className="al-prev"><span>Your card, as students see it</span><AlumCardView a={{ ...me.card, cap: me.cap, left: Math.max(0, me.cap - me.thisMonth) }} /></div>
      </div>}
    </div>
  );
}
