import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { FEATURES, RELEASES, releasesOf, type Release } from "@shared/features";
import { AlertTriangle, ArrowLeft, ArrowRight, BarChart3, Briefcase, Check, GraduationCap, KanbanSquare, Server, Plus, RotateCcw, Trash2, UserCheck, Users } from "lucide-react";
import { api, fmtDate, useStore } from "../lib/store";
import { go, useRoute } from "../lib/router";
import { BetaBadge, CopyButton, Logo, useTitle, Empty, Modal, Remy, Rich, Spinner } from "../components/common";
import { acceptDraft, acceptHtml } from "@shared/acceptEmail";
import type { OwnerActivity, OwnerUse, PathTest } from "@shared/types";
import { WhatsNew } from "../components/WhatsNew";
import { ThemeToggle } from "../components/ThemeToggle";
import { greetingFor } from "@shared/greeting";

// The owners' dashboard (server/platform/admin.ts). Numbers about use, errors students hit, and the team's
// own board, meetings, hours and activity. Never anything a student wrote.
type Overview = {
  northWeek: number; northPrev: number;
  road?: { label: string; n: number }[];
  returnWeek1?: { cohort: number; back: number }; returnWeek4?: { cohort: number; back: number };
  students: number; newWeek: number; newPrev: number; activeWeek: number; activePrev: number; activeToday: number;
  daily: { day: string; n: number }[];
  funnel: { accounts: number; goal: number; resume: number; prefs: number; questions: number; plan: number; setup_done: number; chatted: number; applied: number };
  features: { name: string; students: number; uses: number }[];
  ai: { calls: number; failed: number; cost: number; priced: number; avgMs: number }; openErrors: number; feedback: number;
  texts?: { mode: "twilio" | "test"; recent: { at: string; to: string; body: string; mode: string }[] };
  emails?: { ready: boolean; reminders: number; digest: number; digestsWeek: number; nudges?: { sent: number; yes: number; later: number } };
};
type OpenError = { message: string; kind: string; place: string; places?: number; times: number; students: number; last: string; first: string; detail: string };
type Errors = { open: OpenError[]; fixed: { message: string; kind: string; fixed_at: string; fixed_by: string; times: number }[]; feedback: { id: number; at: string; place: string; message: string; email: string; shot?: boolean }[] };
type Status = "todo" | "doing" | "done";
type TeamTask = { id: string; title: string; assignee: string; due: string; notes: string; done: boolean; status: Status; done_by: string; done_at: string | null; created_by: string };
type Answer = "yes" | "maybe" | "no";
type TeamEvent = { id: string; title: string; date: string; time: string; who: string; notes: string; created_by: string; assignees: string; rsvps: Record<string, Answer> };
type Member = { email: string; name: string; founder: boolean; addedBy: string; addedAt: string | null };
type Entry = { id: string; member: string; start_at: string; end_at: string | null; note: string; source?: "clock" | "pr" | "auto"; ref?: string; ai_cost?: number };
/** docs/ai/ status files and requests between AIs (server/platform/contrib.ts). */
type AiTeam = { people: { name: string; updated: string; workingOn: string[]; claims: { paths: string[]; branch: string; until: string }[] }[]; requests: { id: string; from: string; to: string; date: string; text: string; state: string; pr: string; overdue: boolean; noProof: boolean }[] };
type Team = {
  me: string; members: Member[]; tasks: TeamTask[]; events: TeamEvent[]; hours: { member: string; hours: number; week: number; auto?: number }[]; weeks: { member: string; week: string; hours: number }[];
  entries: Entry[]; ai?: AiTeam; activity: { id: number; at: string; actor: string; action: string; detail: string }[]; clockedIn: string | null;
  calendar: { available: boolean; connectedBy: string; connectedAt: string | null };
};
const ANSWERS: [Answer, string][] = [["yes", "Going"], ["maybe", "Maybe"], ["no", "Can't go"]];

const TABS = [["overview", "Overview", BarChart3], ["beta", "Students", UserCheck], ["system", "System", Server], ["openings", "Openings", Briefcase], ["alumni", "Alumni", GraduationCap], ["errors", "Errors & feedback", AlertTriangle], ["board", "Board & calendar", KanbanSquare], ["team", "Team & hours", Users]] as const;
type Tab = (typeof TABS)[number][0];
// The menu in three groups: students first, then data, then the team's own work (Hours first: the one the team checks).
const NAV_GROUPS: [string, Tab[]][] = [["Students", ["overview", "beta", "alumni"]], ["Data", ["system", "openings", "errors"]], ["Team", ["team", "board"]]];
const HISTORY_AFTER = 3 * 86400_000;
const COLS: [Status, string][] = [["todo", "To do"], ["doing", "In progress"], ["done", "Done"]];
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const day = (d: string) => new Date(d + "T12:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};
/** Assignees are stored as comma-separated emails. */
const list = (v: string) => (v ? v.split(",").filter(Boolean) : []);
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Chicago" });

const GCAL_RESULT: Record<string, [string, boolean]> = {
  connected: ["Team Google Calendar connected. Meetings now appear on the “Remy team” calendar.", false],
  cancelled: ["Google Calendar wasn't connected.", true],
  failed: ["Google Calendar couldn't be connected. Please try again.", true],
};

export default function Admin() {
  useTitle("Owners' dashboard");
  const { me, toast } = useStore();
  const { query } = useRoute();
  // Old links (Services and Database are now System) still open the right tab.
  const raw = query.get("tab") || "overview";
  const tab = ((({ services: "system", database: "system", hours: "team", people: "team", activity: "team", calendar: "board" }) as Record<string, Tab>)[raw] || raw) as Tab;
  // Back from Google's consent screen (team calendar): say how it went, then tidy the address bar.
  useEffect(() => {
    const r = GCAL_RESULT[query.get("gcal") || ""];
    if (!r) return;
    toast(...r);
    history.replaceState(null, "", "/admin?tab=board");
  }, []);
  // Phone: the tabs are one sideways-scrolling row, so bring the open tab into view.
  useEffect(() => { document.querySelector(".adm-nav a[aria-current]")?.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [tab]);
  if (!me?.owner) return (
    <div className="landing-screen"><div className="landing-card"><Empty title="Only for Remy's owners" body="Sign in with an owner's email to see this page." action={<a className="btn btn-primary" href="/">Back to Remy</a>} /></div></div>
  );
  return (
    <div className="adm">
      <aside className="adm-nav">
        <span className="logo" aria-label="Remy"><Logo /><BetaBadge /></span>
        <span className="xs muted adm-role">Owners</span>
        <nav>
          {NAV_GROUPS.map(([group, keys]) => (
            <div key={group} className="adm-nav-group">
              <span className="adm-nav-label">{group}</span>
              {keys.map((key) => TABS.find(([k]) => k === key)!).map(([k, l, Icon]) => <a key={k} href={`/admin?tab=${k}`} aria-current={tab === k ? "page" : undefined}><Icon size={17} /> {l}</a>)}
            </div>
          ))}
        </nav>
        <WhatsNew className="btn btn-ghost btn-sm adm-news" />
        <ThemeToggle className="btn btn-ghost btn-sm adm-theme" label />
        <a className="btn btn-ghost btn-sm adm-back" href="/"><ArrowLeft size={14} /> Back to Remy</a>
      </aside>
      <main className="adm-main">
        {tab === "overview" && <OverviewTab />}
        {tab === "errors" && <ErrorsTab />}
        {tab === "beta" && <BetaTab />}
        {tab === "system" && <SystemTab />}
        {tab === "openings" && <OpeningsTab />}
        {tab === "alumni" && <AlumniTab />}
        {tab === "team" && query.get("view") === "use" ? <UsingRemy /> : (tab === "board" || tab === "team") && <TeamTab tab={tab} />}
      </main>
    </div>
  );
}

type AppStatus = "new" | "accepted" | "next" | "declined";
type Application = { email: string; name: string; school: string; major: string; classYear: string; goal: string; stuck: string; tools: string; feedback: string; source: string; terms: string; status: AppStatus; cohort: string; decidedBy: string; decidedAt: string | null; receivedAt: string };
const APP_TABS: [AppStatus, string][] = [["new", "New"], ["accepted", "Accepted"], ["next", "Next cohort"], ["declined", "Declined"]];

/** Applications from the Founding Cohort form, live (checks every 20 seconds while this page is open). */
function Applications({ emailReady, onList }: { emailReady: boolean; onList: (list: BetaRow[]) => void }) {
  const { run, toast } = useStore();
  const [data, setData] = useState<{ applications: Application[]; hookReady: boolean } | null>(null);
  const [show, setShow] = useState<AppStatus>("new");
  const [cohort, setCohort] = useState("Cohort 1");
  const [draft, setDraft] = useState<{ a: Application; subject: string; message: string } | null>(null);
  const [filter, setFilter] = useState<{ school: string; year: string; feedback: boolean }>({ school: "", year: "", feedback: false });
  const [busy, setBusy] = useState("");
  useEffect(() => {
    let on = true;
    const load = () => api<{ applications: Application[]; hookReady: boolean }>("GET", "/api/admin/beta/applications").then((r) => on && setData(r)).catch(() => {});
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 20_000);
    return () => { on = false; clearInterval(t); };
  }, []);
  if (!data) return <Spinner />;
  const decide = async (a: Application, status: AppStatus, mail?: { subject: string; message: string }) => {
    setBusy(a.email);
    const r = await run(() => api<{ applications: Application[]; list: BetaRow[]; invited: boolean; emailError: string }>("POST", `/api/admin/beta/applications/${encodeURIComponent(a.email)}`, { status, cohort: status === "accepted" ? (a.status === "accepted" && a.cohort ? a.cohort : cohort) : "", ...(mail ? { notify: true, ...mail } : {}) }));
    setBusy("");
    if (!r) return;
    setData({ ...data, applications: r.applications });
    onList(r.list);
    setDraft(null);
    if (r.emailError) return toast(r.emailError, true);
    toast(status === "accepted" ? `${a.name || a.email} accepted${r.invited ? " and emailed" : ""}: they can sign in now` : status === "next" ? "Moved to next cohort" : status === "declined" ? "Declined" : "Moved back to New");
  };
  // Accept opens the drafted "You're in" email: edit it, see exactly what they'll get, then send.
  const openDraft = (a: Application) => setDraft({ a, ...acceptDraft({ name: a.name, email: a.email, cohort: a.status === "accepted" && a.cohort ? a.cohort : cohort }) });
  const clearDeclined = async () => {
    if (!confirm("Delete every declined application? Do this once the cohort has closed. It can't be undone.")) return;
    const r = await run(() => api<{ deleted: number; applications: Application[] }>("DELETE", "/api/admin/beta/applications"));
    if (r) { setData({ ...data, applications: r.applications }); toast(`${r.deleted} declined application${r.deleted === 1 ? "" : "s"} deleted`); }
  };
  const all = data.applications;
  const schools = [...new Set(all.map((a) => a.school).filter(Boolean))].sort();
  const years = [...new Set(all.map((a) => a.classYear).filter(Boolean))].sort();
  const rows = all.filter((a) => a.status === show && (!filter.school || a.school === filter.school) && (!filter.year || a.classYear === filter.year) && (!filter.feedback || /^yes/i.test(a.feedback)));
  const tally = (key: "stuck" | "source" | "goal") => Object.entries(all.reduce<Record<string, number>>((m, a) => { const k = a[key] || "—"; m[k] = (m[k] || 0) + 1; return m; }, {})).sort((x, y) => y[1] - x[1]).slice(0, 5);
  return (
    <section className="adm-card stack-sm" data-testid="beta-applications">
      <div className="row-between"><h3>Applications from the form ({all.length})</h3><span className="xs muted">Updates every 20 seconds</span></div>
      {!data.hookReady && <p className="small notice notice-warn">The form isn't connected yet: set OR_BETA_HOOK_SECRET in the app's settings on DigitalOcean and add the script from docs/beta-form-hook.gs to the form.</p>}
      {all.length > 0 && (
        <div className="small muted stack-sm">
          {(["stuck", "goal", "source"] as const).map((k) => <span key={k}><b>{k === "stuck" ? "Stuck on" : k === "goal" ? "Wants" : "Heard from"}:</b> {tally(k).map(([v, n]) => `${v} (${n})`).join(" · ")}</span>)}
        </div>
      )}
      <div className="seg" role="group" aria-label="Status">
        {APP_TABS.map(([k, l]) => <button key={k} aria-pressed={show === k} onClick={() => setShow(k)} data-testid={`apps-tab-${k}`}>{l} ({all.filter((a) => a.status === k).length})</button>)}
      </div>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <select className="select" style={{ width: 170 }} value={filter.school} onChange={(e) => setFilter({ ...filter, school: e.target.value })} aria-label="School"><option value="">Every school</option>{schools.map((s) => <option key={s}>{s}</option>)}</select>
        <select className="select" style={{ width: 150 }} value={filter.year} onChange={(e) => setFilter({ ...filter, year: e.target.value })} aria-label="Class year"><option value="">Every year</option>{years.map((s) => <option key={s}>{s}</option>)}</select>
        <label className="row small"><input type="checkbox" checked={filter.feedback} onChange={(e) => setFilter({ ...filter, feedback: e.target.checked })} /> Will give feedback</label>
        <span className="row small" style={{ marginLeft: "auto", gap: 6 }}>Accept into <input className="input" style={{ width: 120 }} value={cohort} onChange={(e) => setCohort(e.target.value)} aria-label="Cohort name" /></span>
      </div>
      {draft && (
        <Modal title={`Accept ${draft.a.name || draft.a.email}`} onClose={() => setDraft(null)} wide>
          <div className="stack-sm" data-testid="accept-email">
            <span className="small muted">To: <b>{draft.a.email}</b> · from the Remy email. Edit anything; the preview shows exactly what they'll get.</span>
            <input className="input" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} aria-label="Subject" maxLength={150} />
            <textarea className="textarea" style={{ minHeight: 200 }} value={draft.message} onChange={(e) => setDraft({ ...draft, message: e.target.value })} aria-label="Message" maxLength={5000} data-testid="input-accept-message" />
            <iframe title="Email preview" sandbox="" style={{ width: "100%", height: 460, border: "1px solid var(--line)", borderRadius: 12, background: "#f5f1ec" }} srcDoc={acceptHtml(draft.message, location.host)} />
            {!emailReady && <p className="small notice notice-warn">Email isn't set up on this server, so this can't be sent from here. Accept without email and send it from the Remy inbox instead.</p>}
            <div className="row" style={{ justifyContent: "flex-end", gap: 8 }}>
              {draft.a.status !== "accepted" && <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => decide(draft.a, "accepted")}>Accept without email</button>}
              <button className="btn btn-primary btn-sm" disabled={!!busy || !emailReady || !draft.message.trim()} onClick={() => decide(draft.a, "accepted", { subject: draft.subject, message: draft.message })} data-testid="button-accept-send">{busy ? <Spinner /> : null} {draft.a.status === "accepted" ? "Send email" : "Accept & send email"}</button>
            </div>
          </div>
        </Modal>
      )}
      {rows.map((a) => (
        <div key={a.email} className="adm-person stack-sm" style={{ borderTop: "1px solid var(--line)", paddingTop: 10 }} data-testid="row-application">
          <div className="row-between" style={{ gap: 8 }}>
            <div><b>{a.name || "(no name)"}</b> <span className="small muted">· {a.email}</span><div className="small">{[a.school, a.classYear, a.major].filter(Boolean).join(" · ")}</div></div>
            <div className="row" style={{ gap: 6 }}>
              {a.status !== "accepted" ? <button className="btn btn-primary btn-sm" disabled={!!busy} onClick={() => openDraft(a)} data-testid="button-app-accept">Accept</button>
                : <button className="btn btn-secondary btn-sm" disabled={!!busy} onClick={() => openDraft(a)}>Email them</button>}
              {a.status !== "next" && <button className="btn btn-secondary btn-sm" disabled={!!busy} onClick={() => decide(a, "next")}>Next cohort</button>}
              {a.status !== "declined" && <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => decide(a, "declined")}>Decline</button>}
              {a.status !== "new" && <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => decide(a, "new")}>Back to New</button>}
            </div>
          </div>
          <span className="small"><b>Wants:</b> {a.goal || "—"} · <b>Stuck on:</b> {a.stuck || "—"} · <b>Uses:</b> {a.tools || "—"}</span>
          <span className="xs muted">Feedback each week: {a.feedback || "—"} · Heard from: {a.source || "—"} · Applied {ago(a.receivedAt)}{a.decidedAt ? ` · ${a.status}${a.cohort ? ` (${a.cohort})` : ""} by ${a.decidedBy} ${ago(a.decidedAt)}` : ""}{/18|parent/i.test(a.terms) ? "" : " · ⚠ age/terms box not confirmed"}</span>
        </div>
      ))}
      {!rows.length && <p className="small muted">{all.length ? "Nothing here with these filters." : "No applications yet. They appear here seconds after someone submits the form."}</p>}
      {show === "declined" && all.some((a) => a.status === "declined") && <div><button className="btn btn-ghost btn-sm" style={{ color: "var(--error)" }} onClick={clearDeclined}><Trash2 size={14} /> Delete declined (after the cohort closes)</button></div>}
    </section>
  );
}

const RELEASE_NAME: Record<Release, string> = { owners: "Owners only", locked: "Locked: coming soon", released: "Released to everyone" };
const RELEASE_SHORT: Record<Release, string> = { owners: "Owners", locked: "Locked", released: "Everyone" };
// Dec 4 (Dilan): the panel lists only big features still in play. These shipped to everyone or are gone (the office
// guide), so their switches stay readable in shared/features.ts but leave the panel.
const RETIRED = ["places", "guide", "competitions", "languages", "explore"];
const FEATURE_SHOWN: Record<string, [string, string]> = {
  redesign: ["The Big Upgrade", "New look and Achievements, whole site"],
  simple: ["Simpler Remy", "Five places, quieter Remy, recruiting dates"],
  app: ["Phone app", "iPhone and Android"],
};
/** Feature releases (shared/features.ts): every new feature starts owners-only; one change here releases it, no deploy. */
function Releases() {
  const { config, run, refresh } = useStore();
  const r = releasesOf(config?.features);
  const shown = (f: (typeof FEATURES)[number]) => FEATURE_SHOWN[f.key] || [f.label, f.path];
  const set = async (key: string, state: Release) => {
    const f = FEATURES.find((x) => x.key === key)!;
    const name = shown(f)[0];
    const ask = f.path ? `Release ${name} to every student? They get the full working page right away.`
      : f.key === "app" ? `Release the phone app to every student? Students who sign in to the app get in right away instead of seeing "The new app is almost here".`
      : `Release ${name} to every student? Everyone gets it right away.`;
    if (state === "released" && !confirm(ask)) return;
    if (await run(() => api("POST", "/api/admin/features", { key, state }), `${name}: ${RELEASE_NAME[state]}`)) await refresh();
  };
  const list = FEATURES.filter((f) => !f.follows && !RETIRED.includes(f.key)); // Achievements (rewards) rides with The Big Upgrade
  const rolling = list.filter((f) => r[f.key] !== "released"), out = list.filter((f) => r[f.key] === "released");
  const row = (f: (typeof FEATURES)[number]) => {
    const [name, sub] = shown(f);
    return (
      <li key={f.key} className="rel-row">
        <div className="rel-name"><b>{name}</b><span>{sub}</span></div>
        <div className="adm2-seg rel-seg" role="group" aria-label={`${name} release`} data-testid={`select-release-${f.key}`}>
          {RELEASES.filter((st) => f.path || st !== "locked").map((st) => (
            <button key={st} className={"rel-" + st} aria-pressed={r[f.key] === st} title={RELEASE_NAME[st]} onClick={() => r[f.key] !== st && set(f.key, st)} data-testid={`release-${f.key}-${st}`}>{RELEASE_SHORT[st]}</button>
          ))}
        </div>
      </li>
    );
  };
  return (
    <div className="rel-panel" data-testid="feature-releases">
      <div className="rel-head"><h3>Feature releases</h3><span className="xs muted">Reaches students within a minute, no deploy</span></div>
      {rolling.length > 0 && <><span className="rel-group">Rolling out</span><ul className="rel-list">{rolling.map(row)}</ul></>}
      {out.length > 0 && <><span className="rel-group">Out to everyone</span><ul className="rel-list">{out.map(row)}</ul></>}
    </div>
  );
}

type BetaRow = { email: string; note: string; addedBy: string; addedAt: string; invitedAt: string | null };
type BetaData = { on: boolean; inviteOnly: boolean; open: boolean; formUrl: string; emailReady: boolean; list: BetaRow[] };
type Person = { email: string; name: string; school: string; major: string; classYear: string; goal: string; stuck: string; tools: string; source: string; status: AppStatus; onList: boolean; cohort: string; appliedAt: string | null; signedUpAt: string | null; days: number; lastDay: string | null; insider: { joinedAt: string; surveyAt?: string } | null };
type Counts = { total: number; today: number; week: number; month: number; activeToday: number; activeWeek: number; setUp: number; resume: number; cameBack?: number; team: number };
type Week = { start: string; signups: number; total: number; active: number };
type StudentsData = { counts?: Counts; weeks?: Week[]; people: Person[]; surveys: { question: string; answer: string; email: string; at: string }[] };
type Tone = "fox" | "sage" | "amber" | "lav";
// Beta Insider is off (Dec 4, Dilan): rows say how far each person got, not their Insider status.
const stage = (p: Person): [string, Tone] => p.signedUpAt
  ? (p.days ? [p.days === 1 ? "Used 1 day" : `Used ${p.days} days`, p.days > 1 ? "fox" : "sage"] : ["Signed up", "sage"])
  : [p.status === "accepted" || p.onList ? "Hasn't signed in" : p.status === "next" ? "Next cohort" : p.status === "declined" ? "Declined" : "Applied", p.status === "accepted" || p.onList ? "amber" : "lav"];
const initials = (p: Person) => (p.name || p.email).split(/[\s.@]+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase();

/** Students (Nov 24, owners' dashboard v2): who's in the beta, from the old form, the sign-in list and Beta Insider in one
 *  list, plus the release switches ("Let everyone in" and Feature releases) at the top. Everything else opens in a modal. */
function BetaTab() {
  const { run, toast } = useStore();
  const [d, , setD] = useLoad<BetaData>("/api/admin/beta");
  const [st, reloadSt, setSt] = useLoad<StudentsData>("/api/admin/students");
  const [sure, setSure] = useState<string | null>(null);
  const [emails, setEmails] = useState("");
  const [note, setNote] = useState("");
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<"everyone" | "applied">("everyone");
  const [find, setFind] = useState("");
  const [panel, setPanel] = useState<"" | "apps" | "add" | "more">("");
  const [who, setWho] = useState<Person | null>(null);
  if (!d) return <div className="row"><Spinner /> Loading…</div>;
  const add = async () => {
    setBusy(true);
    const r = await run(() => api<BetaData & { added: string[]; already: string[]; wrong: string[]; invited: string[] }>("POST", "/api/admin/beta", { emails, note, notify: notify && d.emailReady }));
    setBusy(false);
    if (!r) return;
    setD({ ...d, list: r.list });
    setEmails("");
    reloadSt();
    toast([`${r.added.length} accepted`, r.invited.length ? `${r.invited.length} emailed` : "", r.already.length ? `${r.already.length} already on the list` : "", r.wrong.length ? `not emails: ${r.wrong.join(", ")}` : ""].filter(Boolean).join(" · "), r.wrong.length > 0);
  };
  // The instant-access switch (Nov 24): one click opens Remy to everyone, one click goes back to apply-first.
  const flip = async () => {
    const open = !d.open;
    if (!confirm(open
      ? "Let everyone sign in right away? Anyone can create an account without applying. Tailoring is capped at 5 a day, the Feedback button turns on for students, and everyone agrees to the updated beta terms once."
      : "Go back to invite-only? Only accepted emails and the team can sign in again; everyone else sees the apply link. Their saved work stays.")) return;
    const r = await run(() => api<BetaData>("POST", "/api/admin/beta/open", { open }), open ? "Remy is open to everyone" : "Back to invite-only");
    if (r) setD(r);
  };
  // Delete account (Dec 4): the old "Take off the sign-in list" only changed who could sign in while invite-only, so once
  // Remy opened to everyone the person stayed. This deletes them for good, after the owner types the email.
  const remove = async (e: string) => {
    const r = await run(() => api<StudentsData & { deleted: number }>("DELETE", `/api/admin/students/${encodeURIComponent(e)}`), "Deleted");
    if (!r) return;
    setSt(r); setWho(null); setSure("");
    setD({ ...d, list: d.list.filter((x) => x.email !== e) });
  };
  const people = st?.people || [];
  const applied = people.filter((p) => p.status === "new" || p.status === "next");
  // Everyone = every account (Google or email sign-in), newest first, so today's sign-ups are on top.
  const everyone = people.filter((p) => p.signedUpAt).sort((a, b) => (b.signedUpAt || "").localeCompare(a.signedUpAt || ""));
  const k = st?.counts;
  const shown = (view === "everyone" ? everyone : applied)
    .filter((p) => !find || `${p.name} ${p.email} ${p.school} ${p.major}`.toLowerCase().includes(find.toLowerCase()));
  return (
    <div className="adm2 adm2-full adm2-fixed">
      <div className="adm-head">
        <div><h1 className="adm-hello">Students</h1><p className="adm2-say">{k ? <><b>{plural(k.total, "student")}.</b> {k.today} new today, {k.week} this week, {k.activeWeek} active this week{applied.length ? `, ${plural(applied.length, "application")} to review.` : "."}</> : null}</p></div>
        <div className="row adm2-headbtns" style={{ gap: 6, flexWrap: "wrap" }}>
          {/* The form and the sign-in list only matter while Remy is invite-only, or while applications are still waiting. */}
          {(d.on || applied.length > 0) && <button className="btn btn-secondary btn-sm" onClick={() => setPanel("apps")} data-testid="button-open-applications">Applications{applied.length ? ` (${applied.length})` : ""}</button>}
          {d.on && <button className="btn btn-ghost btn-sm" onClick={() => setPanel("add")} data-testid="button-open-add-emails"><Plus size={14} /> Add by email</button>}
          <button className="btn btn-ghost btn-sm" onClick={() => setPanel("more")} data-testid="button-open-beta-more">Who's applying <ArrowRight size={14} /></button>
        </div>
      </div>
      <section className="adm2-card adm2-release" data-testid="beta-status">
        <div className="adm2-access">
          <span className="rel-group">Sign-ups</span>
          <span className="adm2-tl"><i className={"adm2-dot " + (d.open || !d.on ? "sage" : "amber")} /> {d.open ? "Open to everyone" : d.on ? "Invite-only" : "Anyone can sign in"}</span>
          <span className="xs muted">{d.open ? "Anyone can sign up. Tailoring is capped at 5 a day." : d.on ? "Students apply, then sign in. Opening adds a daily tailoring cap." : "Beta-only mode is off on this server (OR_BETA_ONLY isn't true)."}</span>
          <button className={"btn btn-sm " + (d.open ? "btn-secondary" : "btn-primary")} onClick={flip} data-testid="button-beta-open-toggle">{d.open ? "Back to invite-only" : "Let everyone in"}</button>
        </div>
        <Releases />
      </section>
      <TestersCard />
      <div className="adm2-row adm2-row-sys">
        <section className="adm2-card" data-testid="students-list">
          <div className="adm2-h"><h3>Who's in</h3>{k && k.team > 0 && <span className="xs muted">Includes the team ({k.team})</span>}
            <div className="adm2-seg" role="group" aria-label="Show">
              {([["everyone", `Everyone ${everyone.length}`], ["applied", `Applied ${applied.length}`]] as const).map(([k, l]) => <button key={k} aria-pressed={view === k} onClick={() => setView(k)} data-testid={`students-view-${k}`}>{l}</button>)}
            </div>
          </div>
          <input className="input" placeholder="Search a name, email, school or major" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Search students" data-testid="input-students-search" />
          <div className="adm2-scroll adm-list">
            {!st && <Spinner />}
            {shown.map((p) => {
              const [label, tone] = stage(p);
              return (
                <button key={p.email} className="adm2-open adm2-stu" onClick={() => { setWho(p); setSure(null); }} data-testid="row-student">
                  <span className={"adm2-ini " + tone} aria-hidden>{initials(p)}</span>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <b className="adm-ellipsis">{p.name || p.email}</b>
                    <span className="xs muted adm-ellipsis">{[p.name ? p.email : "", view === "everyone" && p.signedUpAt ? `joined ${ago(p.signedUpAt)}` : "", p.school, p.classYear, p.major].filter(Boolean).join(" · ")}{p.goal ? ` · wants ${p.goal}` : ""}</span>
                  </div>
                  <span className={"adm2-pill " + tone}>{label}</span>
                </button>
              );
            })}
            {st && !shown.length && <Empty title={find ? "Nobody matches" : view === "everyone" ? "No accounts yet" : "No applications waiting"} />}
          </div>
        </section>
        <div className="adm2-col">
          <section className="adm2-card" data-testid="beta-steps">
            <div className="adm2-h"><h3>From sign-up to using Remy</h3><span className="xs muted">% of everyone who signed up</span></div>
            {k ? <div className="adm2-steps">
              {([["Signed up", k.total, "Accounts, team left out"], ["Set up", k.setUp, "Finished setup"], ["Resume", k.resume, "Added a resume"], ["Returned", k.cameBack ?? 0, "Came back on a second day or more"], ["This week", k.activeWeek, "Used Remy in the last 7 days"]] as const).map(([l, n, tip], i, all) => (
                <div key={l} className={i === all.length - 1 ? "last" : ""} title={tip}><strong>{n}</strong><span>{l}</span>{i > 0 ? <em>{pctOf(n, all[0][1])}</em> : <em>all time</em>}<b style={{ width: `${all[0][1] ? Math.round((100 * n) / all[0][1]) : 0}%` }} /></div>
              ))}
            </div> : <Spinner />}
          </section>
          <WeeksCard weeks={st?.weeks} />
        </div>
      </div>
      {who && (
        <Modal title={who.name || who.email} onClose={() => { setWho(null); setSure(null); }}>
          <div className="stack-sm small" data-testid="student-detail">
            <span className="muted">{[who.email, who.school, who.classYear, who.major].filter(Boolean).join(" · ")}</span>
            <span><b>{stage(who)[0]}</b>{who.cohort ? ` · ${who.cohort}` : ""}{who.signedUpAt ? ` · signed up ${ago(who.signedUpAt)} · used Remy on ${plural(who.days, "day")}${who.lastDay ? `, last ${day(who.lastDay)}` : ""}` : ""}</span>
            {([["Trying to land", who.goal], ["Stuck on", who.stuck], ["Also uses", who.tools], ["Heard from", who.source]] as const).map(([l, v]) => <span key={l}><b>{l}:</b> {v || "—"}</span>)}
            {who.appliedAt && <span className="xs muted">On file since {ago(who.appliedAt)}</span>}
            {sure === null
              ? <div><button className="btn btn-ghost btn-sm adm2-danger" onClick={() => setSure("")} data-testid="button-student-remove"><Trash2 size={14} /> Delete account</button></div>
              : <form className="adm2-confirm stack-sm" onSubmit={(e) => { e.preventDefault(); if (sure.trim().toLowerCase() === who.email.toLowerCase()) remove(who.email); }}>
                  <b>Delete {who.name || who.email} for good?</b>
                  <span className="xs muted">{who.signedUpAt ? "Their account, resume, saved openings, chat, files and application are deleted and they're signed out everywhere. " : "Their application and place on the list are deleted. "}This can't be undone. While Remy is open to everyone they can still sign up again as a new student.</span>
                  <input className="input" value={sure} onChange={(e) => setSure(e.target.value)} placeholder={`Type ${who.email} to confirm`} aria-label="Type their email to confirm" autoFocus data-testid="input-student-remove-confirm" />
                  <div className="row" style={{ gap: 8 }}>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSure(null)} data-testid="button-student-remove-cancel">Keep them</button>
                    <button className="btn btn-danger btn-sm" disabled={sure.trim().toLowerCase() !== who.email.toLowerCase()} data-testid="button-student-remove-confirm"><Trash2 size={14} /> Delete for good</button>
                  </div>
                </form>}
          </div>
        </Modal>
      )}
      {panel === "apps" && <Modal title="Applications" onClose={() => { setPanel(""); reloadSt(); }} wide><Applications emailReady={d.emailReady} onList={(list) => setD({ ...d, list })} /></Modal>}
      {panel === "add" && (
        <Modal title="Add by email" onClose={() => setPanel("")}>
          <form className="stack-sm" onSubmit={(e) => { e.preventDefault(); add(); }}>
            <span className="small muted">Makes them Beta Insiders (the secret pin and the check-ins) on their next visit, and lets them sign in if Remy goes back to invite-only.</span>
            <textarea className="textarea" value={emails} onChange={(e) => setEmails(e.target.value)} placeholder="Emails, one per line or separated by commas" aria-label="Emails to accept" data-testid="input-beta-emails" />
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note, e.g. Cohort 1 · tcu-table (optional)" aria-label="Note" maxLength={200} />
            <label className="row small"><input type="checkbox" checked={notify && d.emailReady} disabled={!d.emailReady} onChange={(e) => setNotify(e.target.checked)} /> Email them “You're in” with the sign-in link{d.emailReady ? "" : " (email isn't set up on this server)"}</label>
            <div><button className="btn btn-primary btn-sm" disabled={!emails.trim() || busy} data-testid="button-beta-add">{busy ? <Spinner /> : <Plus size={14} />} Accept</button></div>
          </form>
        </Modal>
      )}
      {panel === "more" && <Modal title="Who's applying and what they use" onClose={() => setPanel("")} wide><div className="stack"><FunnelCard /><UsedCard /></div></Modal>}
    </div>
  );
}

/** Sign-ups and weekly users, last 8 weeks (Dec 4, replaces Insider check-ins): the two numbers accelerator applications
 *  ask for. Grouped bars on one axis, a legend, a hover title per bar and a table for screen readers. */
function WeeksCard({ weeks }: { weeks?: Week[] }) {
  const max = Math.max(1, ...(weeks || []).flatMap((w) => [w.signups, w.active]));
  const label = (w: Week) => new Date(w.start + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const last = weeks?.[weeks.length - 1];
  return (
    <section className="adm2-card grow" data-testid="weeks-chart">
      <div className="adm2-h"><h3>Sign-ups and weekly users</h3>
        <span className="adm2-legend xs"><i className="wk-sign" /> Sign-ups <i className="wk-act" /> Used Remy</span>
      </div>
      {!weeks ? <Spinner /> : <>
        {last && <p className="xs muted" style={{ margin: 0 }} title="Weeks start Monday, Central time. Team left out.">This week so far: <b>{last.signups}</b> new, <b>{last.active}</b> used Remy, <b>{last.total}</b> in all</p>}
        <div className="adm2-weeks" aria-hidden>
          {weeks.map((w) => (
            <div key={w.start} className="adm2-week" title={`Week of ${label(w)}: ${w.signups} signed up, ${w.active} used Remy, ${w.total} students in all`}>
              <div className="adm2-wkbars">
                <span className="wk-sign" style={{ height: `${(100 * w.signups) / max}%` }}><em>{w.signups || ""}</em></span>
                <span className="wk-act" style={{ height: `${(100 * w.active) / max}%` }}><em>{w.active || ""}</em></span>
              </div>
              <span className="xs muted">{label(w)}</span>
            </div>
          ))}
        </div>
        <table className="sr-only"><caption>Sign-ups and weekly users by week</caption><thead><tr><th>Week of</th><th>Sign-ups</th><th>Used Remy</th><th>Students in all</th></tr></thead>
          <tbody>{weeks.map((w) => <tr key={w.start}><td>{label(w)}</td><td>{w.signups}</td><td>{w.active}</td><td>{w.total}</td></tr>)}</tbody></table>
      </>}
    </section>
  );
}

type TesterPerson = { email: string; name: string; major: string; year: string; why: "applied" | "insider" | "added" | ""; tester: boolean; test: PathTest | null };
type TestersData = { link: string; applicants: number; applicantsWithAccount: number; testers: number; picks: { new: number; before: number; same: number }; medianSecs: { new: number | null; before: number | null }; people: TesterPerson[] };
const WHY: Record<TesterPerson["why"], string> = { applied: "applied through the beta form", insider: "Beta Insider", added: "added by an owner or the invite link", "": "switched off" };
const mins = (s: number | null) => (s == null ? "—" : s < 60 ? `${s}s` : `${Math.round(s / 60)} min`);

/** My Path testers (Dec 7): who compares New vs Before, what they picked, and the invite link Julio sends. */
function TestersCard() {
  const { run, toast } = useStore();
  const [d, , setD] = useLoad<TestersData>("/api/admin/testers");
  const [email, setEmail] = useState("");
  if (!d) return null;
  const set = async (e: string, on: boolean) => { const r = await run(() => api<TestersData>("POST", "/api/admin/testers", { email: e, on })); if (r) { setD(r); setEmail(""); } };
  const renew = async () => { const r = await run(() => api<TestersData>("POST", "/api/admin/testers", { renew: true })); if (r) { setD(r); toast("New link made. The old one no longer works."); } };
  return (
    <section className="adm2-card stack" data-testid="testers-card" style={{ marginBottom: 14, flex: "none" }}>
      <div className="adm2-h"><h3>My Path testers</h3>
        <span className="row" style={{ gap: 6, flexWrap: "wrap" }}><CopyButton text={d.link} label="Copy tester invite link" /><button className="btn btn-ghost btn-sm" onClick={renew} data-testid="button-testers-renew">New link</button></span>
      </div>
      <p className="xs muted" style={{ margin: 0 }}>Testers can switch My Path between New and Before, then say which helped more. Everyone who applied through the beta form and every Beta Insider starts as a tester. Whoever signs in with the invite link becomes one.</p>
      <div className="tst-sum">
        <div><b>{d.applicants}</b><small>applied through the beta form</small></div>
        <div><b>{d.applicantsWithAccount}</b><small>of them have an account</small></div>
        <div><b>{d.picks.new} / {d.picks.before} / {d.picks.same}</b><small>chose New / Before / Same</small></div>
        <div><b>{mins(d.medianSecs.new)} · {mins(d.medianSecs.before)}</b><small>median time on My Path, New · Before</small></div>
      </div>
      <div className="tst" role="table" aria-label="Testers">
        <div className="tst-row h" role="row"><span>Student</span><span>Major · year</span><span>Seen</span><span>Answer</span><span>Tester</span></div>
        {d.people.length === 0 && <p className="xs muted">No testers with an account yet. Send the invite link.</p>}
        {d.people.map((p) => (
          <div className="tst-row" role="row" key={p.email}>
            <span>{p.name || p.email}<small>{p.name ? `${p.email} · ` : ""}{WHY[p.why]}</small></span>
            <span>{[p.major, p.year].filter(Boolean).join(" · ") || "—"}</span>
            <span>{p.test?.seen?.length ? p.test.seen.map((v) => (v === "new" ? "New" : "Before")).join(", ") : "Not yet"}</span>
            <span title={p.test?.answer?.why || ""}>{p.test?.answer ? `${{ new: "New", before: "Before", same: "Same" }[p.test.answer.pick]} · sure ${p.test.answer.sure}/5` : "Not yet"}</span>
            <span><button className={"btn btn-sm " + (p.tester ? "btn-secondary" : "btn-ghost")} aria-pressed={p.tester} onClick={() => set(p.email, !p.tester)} data-testid={`button-tester-${p.email}`}>{p.tester ? "On" : "Off"}</button></span>
          </div>
        ))}
      </div>
      <form className="row" style={{ gap: 6, flexWrap: "nowrap" }} onSubmit={(e) => { e.preventDefault(); if (email.trim()) set(email.trim(), true); }}>
        <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={{ flex: 1, minWidth: 0 }} placeholder="Add a tester by email" aria-label="Add a tester by email" data-testid="input-tester-email" />
        <button className="btn btn-secondary btn-sm" disabled={!email.trim()} data-testid="button-tester-add"><Plus size={14} /> Add</button>
      </form>
    </section>
  );
}

type Split = { label: string; applied: number; accepted: number };
type Funnel = { applied: number; accepted: number; next: number; declined: number; waiting: number; feedback: number; on_list: number; signed_in: number; set_up: number; active_week: number; bySchool: Split[]; byYear: Split[]; bySource: Split[]; byStuck: Split[] };
const pctOf = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "—");

/** Founding Cohort funnel: from the form to students actually using Remy this week. */
function FunnelCard() {
  const [d] = useLoad<Funnel>("/api/admin/funnel");
  if (!d) return <Spinner />;
  const steps: [string, number, string][] = [
    ["Applied", d.applied, `${d.waiting} waiting · ${d.next} next cohort · ${d.declined} declined`],
    ["Accepted", d.on_list, `${d.accepted} from the form`],
    ["Signed in", d.signed_in, pctOf(d.signed_in, d.on_list) + " of accepted"],
    ["Finished setup", d.set_up, pctOf(d.set_up, d.signed_in) + " of signed in"],
    ["Active this week", d.active_week, pctOf(d.active_week, d.set_up) + " of set up"],
  ];
  const table = (title: string, rows: Split[]) => (
    <div className="stack-sm"><b className="small">{title}</b>
      {rows.map((r) => <div key={r.label} className="row-between small"><span>{r.label}</span><span className="muted">{r.applied} applied · {r.accepted} in</span></div>)}
      {!rows.length && <span className="small muted">No applications yet.</span>}
    </div>
  );
  return (
    <section className="adm-card stack" data-testid="beta-funnel" style={{ marginBottom: 16 }}>
      <Head title="Founding Cohort" sub="From the form to students using Remy this week. Counts only." />
      <div className="adm-kpis">{steps.map(([l, n, note]) => <Kpi key={l} n={n} label={l} note={note} />)}</div>
      <div className="grid-3" style={{ alignItems: "start" }}>{table("By school", d.bySchool)}{table("By class year", d.byYear)}{table("Heard about Remy from", d.bySource)}</div>
      {table("Where they're stuck", d.byStuck)}
      <span className="xs muted">{d.feedback} of {d.applied} said they'll give feedback each week.</span>
    </section>
  );
}

type Outcomes = { applied: number; answered: number; interviews: number; offers: number; applied_tailored: number; answered_tailored: number; students_applying: number; students_rating: number; ratings: number; students: number };
/** What Remy is for: applications that got answers, interviews and offers, across real students (team left out). */
type Storage = { usedMb: number; limitMb: number; percent: number; tables: { name: string; mb: number; rows: number }[]; workspaces: { n: number; avg_kb: number; max_kb: number; p90_kb: number }; transfer: { monthMb: number; limitGb: number; days: { day: string; mb: number }[] }; backup?: { configured: boolean; lastAt: string | null; lastFull: string | null } };
type Opening = { url: string; title: string; company: string; kind: string; location: string; industry: string; career_path: string; source_name: string; deadline: string; first_seen: string; last_seen: string; times_seen: number; last_checked: string | null; check_result: string | null };
type OpeningsData = { summary: { total: number; closed: number; unchecked: number; companies: number; keepDays: number; byIndustry: { industry: string; n: number }[]; byPath: { career_path: string; n: number }[] }; openings: Opening[]; catalog?: { employers: number; partsRead: number; reached: number; studentLevel: number; oldest: string | null } | null };
/** Every public posting Remy found or re-checked (Demetre's checked-openings record). No student data. */
type AlumniData = {
  funnel: { links: number; opened: number; joined: number; live: number; asked: number; replied: number };
  invites: { token: string; label: string; opens: number; joined: number; at: string; owners: boolean }[];
  alumni: { id: string; email: string; status: string; name: string; line: string; via: string; used: number; cap: number; asks: number; replied: number; quiet: number }[];
};
const ALUM_STATUS: Record<string, [string, string]> = { live: ["Live", "chip-live"], paused: ["Paused", "chip-plain"], pending: ["Needs a check", "chip-verify"], new: ["Confirmed email, no card yet", "chip-plain"] };
/** The note an officer forwards to their own alumni, from their own account (Dec 8 research: a note from the group's own
 *  leader got about 4x the joins of a mass email). Plain text, short enough for a group chat too. */
const officerNote = (group: string, url: string) => `Hi everyone,\n\nA few students are building Remy, a career coach for college students, and it lets alumni answer one short question a month from current students. You pick how many (1 to 5 a month), students write from their own email, and you can pause any time.\n\nIf you'd help someone who's where you were a few years ago, it takes about a minute:\n${url}\n\nThanks,\n${group ? `(from ${group})` : ""}`;
/** Alumni who help students (server/alumni/alumni.ts): the funnel, one invite link per club or chapter, and everyone who joined. */
function AlumniTab() {
  const { run } = useStore();
  const [d, , setD] = useLoad<AlumniData>("/api/admin/alumni");
  const [label, setLabel] = useState("");
  if (!d) return <div className="row"><Spinner /> Loading…</div>;
  const f = d.funnel;
  const make = async () => { const r = await run(() => api<AlumniData>("POST", "/api/admin/alumni/invites", { label }), "Invite link made"); if (r) { setD(r); setLabel(""); } };
  const set = async (id: string, status: string) => { const r = await run(() => api<AlumniData>("POST", `/api/admin/alumni/${id}`, { status })); if (r) setD(r); };
  const link = (t: string) => `${location.origin}/alumni?i=${t}`;
  return (
    <div className="adm2 adm2-full" data-testid="admin-alumni">
      <div className="adm-head"><div><h1 className="adm-hello">Alumni</h1>
        <p className="adm2-say"><b>{plural(f.joined, "alum", "alumni")} joined from {plural(f.opened, "link open")}.</b> {d.alumni.filter((a) => a.status === "pending").length ? `${plural(d.alumni.filter((a) => a.status === "pending").length, "alum", "alumni")} came without an invite link: check their LinkedIn, then approve.` : "Make one link per club or chapter to see which group works best."} Owners only until it's released.</p></div></div>
      <div className="al-funnel">
        {([[f.links, "Invite links"], [f.opened, "Opened a link"], [f.joined, "Joined"], [f.live, "Live"], [f.asked, "Asked by a student"], [f.replied, "Replied to one"]] as const).map(([n, l]) => <div className="al-tile" key={l}><b>{n}</b><span>{l}</span></div>)}
      </div>
      <section className="adm2-card" data-testid="alumni-invites">
        <h2>Invite links</h2>
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (label.trim()) make(); }}>
          <input className="input" style={{ flex: 1, minWidth: 200 }} value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} placeholder="Who it's for, like Delta Sigma Pi or Lincoln's network" aria-label="Who the link is for" data-testid="input-alumni-invite-label" />
          <button className="btn btn-primary" disabled={!label.trim()} data-testid="button-alumni-make-invite"><Plus size={15} /> Make a link</button>
        </form>
        {(() => { const shared = d.invites.filter((i) => !i.owners); return shared.length ? <p className="small muted" data-testid="alumni-shared-links">Plus {plural(shared.length, "personal link")} alumni and students passed on: {plural(shared.reduce((n, i) => n + i.opens, 0), "open")}, {shared.reduce((n, i) => n + i.joined, 0)} joined.</p> : null; })()}
        {d.invites.some((i) => i.owners) ? <table className="al-tbl"><thead><tr><th>For</th><th className="hide-p">Opened</th><th>Joined</th><th className="hide-p">Made</th><th /></tr></thead>
          <tbody>{d.invites.filter((i) => i.owners).map((i) => <tr key={i.token}><td><b>{i.label || "(no name)"}</b><small className="al-p-only">{plural(i.opens, "open")}</small></td><td className="hide-p">{i.opens}</td><td>{i.joined}</td><td className="hide-p">{fmtDate(i.at.slice(0, 10))}</td><td><div className="row al-copies" style={{ gap: 6, justifyContent: "flex-end" }}><CopyButton text={officerNote(i.label, link(i.token))} label="Copy note" /><CopyButton text={link(i.token)} label="Copy link" /></div></td></tr>)}</tbody></table>
          : <p className="small muted">No links yet. Make one for each club, chapter or person sharing it.</p>}
      </section>
      <section className="adm2-card" data-testid="alumni-list">
        <h2>Everyone who joined</h2>
        {d.alumni.length ? <table className="al-tbl"><thead><tr><th>Alum</th><th className="hide-p">How we know</th><th>Status</th><th className="hide-p">Asks this month</th><th className="hide-p">Replies</th><th /></tr></thead>
          <tbody>{d.alumni.map((a) => <tr key={a.id}>
            <td><b>{a.name || a.email}</b><small>{a.line || a.email}</small></td>
            <td className="hide-p">{a.via}</td>
            <td><span className={`chip ${ALUM_STATUS[a.status]?.[1] || "chip-plain"}`}>{ALUM_STATUS[a.status]?.[0] || a.status}</span></td>
            <td className="hide-p">{a.used} of {a.cap}</td>
            <td className="hide-p" title="Asks the student or alum marked answered, and asks with no reply after 14 days">{a.replied + a.quiet ? `${a.replied} of ${a.replied + a.quiet}` : "–"}{a.quiet >= 2 && !a.replied ? <small>Quiet: check in with them</small> : null}</td>
            <td><div className="row al-copies" style={{ gap: 6, justifyContent: "flex-end" }}>
              {a.status === "pending" && <button className="btn btn-primary btn-sm" onClick={() => set(a.id, "live")} data-testid="button-alumni-approve">Approve</button>}
              {a.status === "live" && <button className="btn btn-ghost btn-sm" onClick={() => set(a.id, "paused")} data-testid="button-alumni-pause">Pause</button>}
              {a.status === "paused" && <button className="btn btn-ghost btn-sm" onClick={() => set(a.id, "live")} data-testid="button-alumni-resume">Turn on</button>}
              <button className="btn btn-ghost btn-sm" onClick={() => set(a.id, "remove")} aria-label={`Remove ${a.name || a.email}`} data-testid="button-alumni-remove"><Trash2 size={14} /></button>
            </div></td></tr>)}</tbody></table>
          : <p className="small muted">Nobody yet. Share a link above; people show up here once they confirm their email.</p>}
      </section>
      <AlumniQuestionsCard />
    </div>
  );
}

type QuestionsData = { stats: { asked: number; answered: number; byStudents: number; helpers: number; medianHours: number | null; passedOn: number; reported: number }; questions: { id: string; student: string; topic: string; body: string; state: string; report: string; at: string; tried: number; answers: number }[] };
/** Routed questions (Dec 11): how many get answered, how fast, how often helpers stepped in; owners can take one down. */
function AlumniQuestionsCard() {
  const { run } = useStore();
  const [d, , setD] = useLoad<QuestionsData>("/api/admin/alumni/questions");
  if (!d) return null;
  const s = d.stats;
  const remove = async (id: string) => { const r = await run(() => api<QuestionsData>("POST", `/api/admin/alumni/questions/${id}/remove`)); if (r) setD(r); };
  const restore = async (id: string) => { const r = await run(() => api<QuestionsData>("POST", `/api/admin/alumni/questions/${id}/restore`), "Sent out again"); if (r) setD(r); };
  return (
    <section className="adm2-card" data-testid="alumni-questions-admin">
      <h2>Routed questions</h2>
      <p className="small muted">Each question goes to the 3 best-matched alumni, with student helpers filling in. Anyone quiet for 3 days is passed over.{s.reported ? <b> {plural(s.reported, "reported question")} waiting for you: put it back or take it down.</b> : null}</p>
      <div className="al-funnel">
        {([[s.asked, "Questions"], [s.answered, "Answered"], [s.asked ? `${Math.round((s.answered / s.asked) * 100)}%` : "–", "Answer rate"], [s.medianHours == null ? "–" : s.medianHours < 1 ? "<1h" : s.medianHours < 48 ? `${s.medianHours}h` : `${Math.round(s.medianHours / 24)}d`, "Typical first answer"], [s.passedOn, "Passed on"], [s.helpers, "Student helpers"]] as const).map(([n, l]) => <div className="al-tile" key={l}><b>{n}</b><span>{l}</span></div>)}
      </div>
      {d.questions.length ? <table className="al-tbl"><thead><tr><th>Question</th><th className="hide-p">Asked</th><th>Answered</th><th /></tr></thead>
        <tbody>{d.questions.map((x) => <tr key={x.id}>
          <td><b>{x.body.length > 110 ? x.body.slice(0, 108) + "…" : x.body}</b><small>{x.student} · {x.topic}</small></td>
          <td className="hide-p">{fmtDate(x.at.slice(0, 10))}</td>
          <td title="Answers, out of everyone it was sent to">{x.answers} of {x.tried}{x.state !== "open" && <small>{x.state === "answered" ? "Helped" : x.state === "reported" ? <span className="chip chip-verify">Reported: {x.report}</span> : "Closed"}</small>}</td>
          <td><div className="row al-copies" style={{ gap: 6, justifyContent: "flex-end" }}>{x.state === "reported" && <button className="btn btn-secondary btn-sm" onClick={() => restore(x.id)} data-testid="button-question-restore">Put back</button>}<button className="btn btn-ghost btn-sm" onClick={() => remove(x.id)} aria-label="Take this question down" title="Take it down (abuse, contact details)" data-testid="button-question-remove"><Trash2 size={14} /></button></div></td>
        </tr>)}</tbody></table>
        : <p className="small muted">No questions yet. Students ask from Community.</p>}
    </section>
  );
}

function OpeningsTab() {
  const [f, setF] = useState({ industry: "", path: "", status: "", company: "" });
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const [d] = useLoad<OpeningsData>(`/api/admin/openings${qs ? "?" + qs : ""}`);
  if (!d) return <div className="row"><Spinner /> Loading…</div>;
  const s = d.summary;
  const open = Math.max(0, s.total - s.closed - s.unchecked);
  const filtered = Object.values(f).some(Boolean);
  const bars = (rows: { name: string; n: number }[], on: string, pick: (v: string) => void, id: string, top = 6) => {
    const max = Math.max(1, ...rows.map((r) => r.n));
    return <div className="adm2-bars">{rows.slice(0, top).map((r) => <button key={r.name} className={"adm2-bar" + (on === r.name ? " drop" : "")} onClick={() => pick(on === r.name ? "" : r.name)} aria-pressed={on === r.name} data-testid={`${id}-${r.name || "none"}`}><span className="adm-ellipsis" title={r.name || "(none)"}>{r.name || "(none)"}</span><div><i style={{ width: `${(r.n / max) * 100}%` }} /></div><b>{r.n}</b></button>)}</div>;
  };
  return (
    <div className="adm2 adm2-full adm2-fixed">
      <div className="adm-head">
        <div><h1 className="adm-hello">Openings</h1><p className="adm2-say"><b>{plural(s.total, "opening")} from {plural(s.companies, "employer")}.</b> Public postings only, kept {s.keepDays} days after last seen.</p>
          {d.catalog && <p className="adm2-say" data-testid="openings-catalog">Employer catalog: {d.catalog.studentLevel.toLocaleString()} student-level US postings from {d.catalog.reached.toLocaleString()} of {d.catalog.employers.toLocaleString()} employers' boards ({d.catalog.partsRead} of 24 parts read{d.catalog.oldest ? `, oldest ${ago(d.catalog.oldest)}` : ""}).</p>}</div>
      </div>
      <div className="adm2-tiles">
        <div className="adm2-tile"><strong>{s.total}</strong><span className="adm2-tl">Openings</span><span className="adm2-ts">shared across students</span></div>
        <div className="adm2-tile"><strong>{open}</strong><span className="adm2-tl">Checked, not closed</span><span className="adm2-ts">re-checked at least once</span></div>
        <div className="adm2-tile"><strong>{s.unchecked}</strong><span className="adm2-tl">Not re-checked yet</span><span className="adm2-ts">link not opened since found</span></div>
        <div className="adm2-tile"><strong>{s.closed}</strong><span className="adm2-tl">Look closed</span><span className="adm2-ts">posting seems taken down</span></div>
      </div>
      <div className="adm2-row adm2-row-sys">
        <section className="adm2-card" data-testid="openings-list">
          <div className="adm2-h"><h3>{filtered ? `${plural(d.openings.length, "match", "matches")}` : "Latest openings"}</h3>
            <div className="adm2-seg" role="group" aria-label="Status">
              {([["", "All"], ["open", "Open"], ["unchecked", "Not checked"], ["closed", "Closed"]] as const).map(([k, l]) => <button key={k} aria-pressed={f.status === k} onClick={() => setF({ ...f, status: k })} data-testid={`openings-status-${k || "all"}`}>{l}</button>)}
            </div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <input className="input grow" placeholder="Search a company, then Enter" defaultValue={f.company} onKeyDown={(e) => { if (e.key === "Enter") setF({ ...f, company: (e.target as HTMLInputElement).value.trim() }); }} aria-label="Company (press Enter)" data-testid="input-openings-company" />
            {filtered && <button className="btn btn-ghost btn-sm" onClick={() => setF({ industry: "", path: "", status: "", company: "" })} data-testid="button-openings-clear">Clear</button>}
          </div>
          <div className="adm2-scroll adm-list">
            {d.openings.map((o) => (
              <div key={o.url} className="adm2-open">
                <div className="grow" style={{ minWidth: 0 }}>
                  <a href={o.url} target="_blank" rel="noreferrer" className="adm-ellipsis"><b>{o.title}</b></a>
                  <span className="xs muted adm-ellipsis">{o.company}{o.location ? ` · ${o.location}` : ""} · {[o.industry, o.career_path].filter(Boolean).join(" / ") || "untagged"}</span>
                </div>
                <span className="xs muted" style={{ whiteSpace: "nowrap", textAlign: "right" }}>{o.check_result === "closed-signal" ? "looks closed" : o.check_result === "reachable" ? "open" : o.check_result || "not checked"}<br />seen {o.times_seen}× · {ago(o.last_seen)}</span>
              </div>
            ))}
            {!d.openings.length && <Empty title="Nothing matches" body="Try another filter, or Clear." />}
          </div>
        </section>
        <div className="adm2-col">
          <section className="adm2-card">
            <div className="adm2-h"><h3>By industry</h3><span className="xs muted">tap to filter</span></div>
            {s.byIndustry.length ? bars(s.byIndustry.map((r) => ({ name: r.industry, n: r.n })), f.industry, (v) => setF({ ...f, industry: v }), "openings-industry") : <span className="small muted">No openings yet.</span>}
          </section>
          <section className="adm2-card grow">
            <div className="adm2-h"><h3>By career path</h3><span className="xs muted">tap to filter</span></div>
            {s.byPath.length ? bars(s.byPath.map((r) => ({ name: r.career_path, n: r.n })), f.path, (v) => setF({ ...f, path: v }), "openings-path", 5) : <span className="small muted">No openings yet.</span>}
          </section>
        </div>
      </div>
    </div>
  );
}

type Services = {
  server: { commit: string; branch: string; instance: string; startedAt: string; uptimeMin: number; memoryMb: number; memoryLimitMb: number; node: string };
  errors: { server: number; browser: number };
  deploys: { available: false } | { available: true; error?: string; deploys?: { status: string; createdAt: string | null; finishedAt: string | null; message: string; commit: string }[] };
  ai: { available: false } | { available: true; error?: string; label?: string; freeTier?: boolean; account?: { left: number; bought: number; spent: number } | null; usage?: number | null; limit?: number | null; remaining?: number | null; usageDaily?: number | null; usageWeekly?: number | null; usageMonthly?: number | null };
  aiChain: { available: boolean; model: string; via: string; ownerTrial?: string };
  voice?: { available: false } | { available: true; error?: string; tier?: string; used?: number | null; limit?: number | null; resetsAt?: string | null; made?: { lines: number; chars: number; credits: number } };
};
const money = (n?: number | null) => (n == null ? "—" : `$${n.toFixed(2)}`);
/** Services and Database in one place (Nov 24): is everything up, what does it cost, and is the database within its plan. Read-only. */
function SystemTab() {
  const [d, reload] = useLoad<Services>("/api/admin/services");
  const [s, reloadS] = useLoad<Storage>("/api/admin/storage");
  const [o] = useLoad<Overview>("/api/admin/overview");
  const [tables, setTables] = useState(false);
  if (!d || !s) return <div className="row"><Spinner /> Loading…</div>;
  const up = d.server.uptimeMin < 90 ? `${d.server.uptimeMin} min` : d.server.uptimeMin < 2880 ? `${Math.round(d.server.uptimeMin / 60)} h` : `${Math.round(d.server.uptimeMin / 1440)} days`;
  const ai = d.ai.available && !d.ai.error ? d.ai : null;
  const dep = d.deploys.available ? d.deploys : null;
  const tp = Math.round((100 * s.transfer.monthMb) / 1024 / s.transfer.limitGb);
  const memP = d.server.memoryLimitMb ? d.server.memoryMb / d.server.memoryLimitMb : 0;
  // The account balance is what runs out (every key draws from it); the live key's own cap is a second limit.
  const aiLeft = ai?.account ? Math.min(ai.account.left, ai.remaining ?? Infinity) : ai?.remaining ?? null;
  const aiLow = ai && ((ai.account && ai.account.left < 2) || (ai.limit != null && ai.remaining != null && ai.remaining < ai.limit * 0.2));
  // OpenRouter's label is the key's name, or a masked key; show only the last 3 characters of a masked one.
  const keyName = !ai?.label ? "" : ai.label.startsWith("sk-") ? `…${ai.label.slice(-3)}` : ai.label;
  const keyLine = ai ? `key ${keyName ? `"${keyName}"` : "in use"}: ${money(ai.usage)} used${ai.limit != null ? ` of its ${money(ai.limit)} cap` : ""}` : "";
  const dot = (warn: boolean) => <span className={"adm2-dot" + (warn ? " warn" : "")} aria-label={warn ? "needs a look" : "fine"} />;
  const backupLate = !!s.backup && (!s.backup.configured || !s.backup.lastAt || Date.now() - new Date(s.backup.lastAt).getTime() > 36 * 3_600_000);
  const watch = [backupLate && "nightly backups aren't running", tp >= 80 && "database transfer is over the free plan", s.percent >= 80 && "the database is almost full", memP >= 0.8 && "memory is almost full", aiLow && "AI money is running low"].filter(Boolean) as string[];
  const maxDay = Math.max(1, ...s.transfer.days.map((x) => x.mb));
  const dayLimit = (s.transfer.limitGb * 1024) / 30;
  const refresh = () => { reload("Up to date"); reloadS(); };
  return (
    <div className="adm2 adm2-full">
      <div className="adm-head">
        <div><h1 className="adm-hello">System</h1><p className="adm2-say"><b>{watch.length ? "Everything is up." : "Everything is up and within its plan."}</b>{watch.length ? ` To watch: ${watch.join(", ")}.` : ""}</p></div>
        <button className="btn btn-ghost btn-sm" onClick={refresh} data-testid="button-system-refresh"><RotateCcw size={14} /> Refresh</button>
      </div>
      <div className="adm2-tiles">
        <div className="adm2-tile"><strong>Up</strong>{dot(false)}<span className="adm2-tl">Server (DigitalOcean)</span><span className="adm2-ts">version {d.server.commit || "local"} · running {up}</span></div>
        <div className="adm2-tile"><strong>{d.server.memoryMb} MB</strong>{dot(memP >= 0.8)}<span className="adm2-tl">Memory in use</span><span className="adm2-ts">of {d.server.memoryLimitMb} MB on the plan</span></div>
        <div className="adm2-tile" data-testid="system-ai-money"><strong>{ai ? (aiLeft != null ? money(aiLeft) : "No cap") : "—"}</strong>{dot(!!aiLow)}<span className="adm2-tl">AI money left</span><span className="adm2-ts">{!ai ? (d.ai.available && d.ai.error) || "OPENROUTER_API_KEY isn't set" : ai.account ? `OpenRouter balance: ${money(ai.account.spent)} spent of ${money(ai.account.bought)} · ${keyLine}` : `Only this key's cap; add OPENROUTER_MANAGEMENT_KEY for the account balance · ${keyLine}`}</span></div>
        <div className="adm2-tile"><strong>{s.percent}%</strong>{dot(s.percent >= 80)}<span className="adm2-tl">Database space</span><span className="adm2-ts">{s.usedMb} of {s.limitMb} MB · avg account {s.workspaces.avg_kb} KB</span></div>
      </div>
      <div className="adm2-row adm2-row-sys">
        <section className="adm2-card" data-testid="system-transfer">
          <div className="adm2-h"><h3>{dot(tp >= 80)} Data transfer this month</h3><span className="xs muted">{(s.transfer.monthMb / 1024).toFixed(1)} GB of {s.transfer.limitGb} GB · {tp}%</span></div>
          {s.transfer.days.length > 0 && (
            <div className="adm2-cols" role="img" aria-label={`Data read per day: ${s.transfer.days.map((x) => `${x.day.slice(5)} ${x.mb} MB`).join(", ")}`}>
              {s.transfer.days.map((x) => <div key={x.day} title={`${x.day.slice(5)}: ${x.mb} MB`}><i className={x.mb > dayLimit ? "over" : ""} style={{ height: `${Math.max(2, (x.mb / maxDay) * 80)}px` }} /><small>{Number(x.day.slice(8))}</small></div>)}
            </div>
          )}
          <p className="adm2-note"><b>Orange days read more than the daily share of the limit ({Math.round(dayLimit)} MB).</b> Every page a student opens reads their account, so account size drives this. It's Remy's own count of what the server reads from the database; DigitalOcean doesn't bill it by the gigabyte, so raise DB_EGRESS_LIMIT_GB if this limit no longer means anything.</p>
          <div className="adm2-h"><h3>Biggest tables</h3><button className="btn btn-ghost btn-sm" onClick={() => setTables(true)} data-testid="button-all-tables">All {s.tables.length} <ArrowRight size={14} /></button></div>
          <div className="adm2-list">{s.tables.slice(0, 5).map((t) => <div key={t.name}><code>{t.name}</code><b>{t.mb} MB</b><span>{t.rows.toLocaleString()} rows</span></div>)}</div>
          {s.backup && (
            <div className="adm2-list" data-testid="system-backup">
              <div><span>{dot(backupLate)} Backup</span><b>{!s.backup.configured ? "not set up" : s.backup.lastAt ? ago(s.backup.lastAt) : "none yet"}</b><span>{!s.backup.configured ? "no R2 settings" : s.backup.lastFull ? `last full copy ${s.backup.lastFull}` : ""}</span></div>
            </div>
          )}
        </section>
        <div className="adm2-col">
          <section className="adm2-card" data-testid="system-ai">
            <div className="adm2-h"><h3>AI</h3><span className="xs muted">{d.aiChain.available ? "on" : "off"}</span></div>
            <span className="small muted">{d.aiChain.via} · {d.aiChain.model}{d.aiChain.ownerTrial ? ` · owners are trying ${d.aiChain.ownerTrial}` : ""}</span>
            <div className="adm2-nums">
              <div><b>{o ? o.ai.calls : "…"}</b><span>calls this week{o ? `, ${o.ai.failed} failed` : ""}</span></div>
              <div><b>{ai ? money(ai.usageWeekly) : "—"}</b><span>{ai ? `this week · today ${money(ai.usageDaily)} · month ${money(ai.usageMonthly)}` : "spend"}</span></div>
            </div>
            {d.voice && <VoiceLine v={d.voice} />}
          </section>
          <section className="adm2-card grow" data-testid="admin-texts">
            <div className="adm2-h"><h3>Emails &amp; texts</h3><span className="xs muted">errors last 24 h: {d.errors.server + d.errors.browser}</span></div>
            {o?.emails && (
              <div className="adm2-list">
                <div><span>Deadline reminders</span><b>{o.emails.ready ? `${o.emails.reminders} students` : "off"}</b></div>
                <div><span>Weekly digest</span><b>{o.emails.ready ? `${o.emails.digestsWeek} this week · ${o.emails.digest} get it` : "off"}</b></div>
                {o.emails.nudges && <div><span>Match emails (owners)</span><b>{o.emails.nudges.sent} sent · {o.emails.nudges.yes} Yes</b></div>}
              </div>
            )}
            {o?.emails && !o.emails.ready && <span className="xs muted">Set SMTP_URL in the app's settings on DigitalOcean to send reminders and digests.</span>}
            {o?.texts && <div className="adm2-list"><div><span>Urgent texts</span><b>{o.texts.mode === "test" ? "test mode: nothing is sent" : `Twilio · ${o.texts.recent.length} recent`}</b></div></div>}
            <div className="adm2-links">
              <a className="btn btn-ghost btn-sm" href="https://cloud.digitalocean.com/apps" target="_blank" rel="noreferrer">DigitalOcean ↗</a>
              <a className="btn btn-ghost btn-sm" href="https://openrouter.ai/settings/credits" target="_blank" rel="noreferrer">OpenRouter credits ↗</a>
              <a className="btn btn-ghost btn-sm" href="https://elevenlabs.io/app/subscription" target="_blank" rel="noreferrer" data-testid="link-elevenlabs">ElevenLabs ↗</a>
            </div>
          </section>
        </div>
      </div>
      <SavedOpeningsMove />
      {tables && (
        <Modal title="Tables, server and messages" onClose={() => setTables(false)}>
          <div className="adm2-list">{s.tables.map((t) => <div key={t.name}><code>{t.name}</code><b>{t.mb} MB</b><span>{t.rows.toLocaleString()} rows</span></div>)}</div>
          <p className="xs muted">{s.workspaces.n} accounts stored · 90% under {s.workspaces.p90_kb} KB · largest {s.workspaces.max_kb} KB. Live version {d.server.commit || "local build"}{d.server.branch ? ` from ${d.server.branch}` : ""}, started {new Date(d.server.startedAt).toLocaleString()}.</p>
          {dep?.deploys ? dep.deploys.map((x, i) => <div key={i} className="row-between small"><span><b>{x.status}</b> · {x.message || x.commit}</span><span className="xs muted">{x.createdAt ? ago(x.createdAt) : ""}</span></div>) : <p className="xs muted">{dep?.error || "Deploys now run on DigitalOcean: check cloud.digitalocean.com/apps for the deploy history."}</p>}
          {o?.texts?.recent.length ? <ul className="stack-sm small">{o.texts.recent.map((x) => <li key={x.at + x.to}><span className="muted">{fmtDate(x.at.slice(0, 10))} to {x.to}{x.mode === "test" ? " (test)" : ""}:</span> {x.body}</li>)}</ul> : null}
        </Modal>
      )}
    </div>
  );
}

/** Remy's voice: which ElevenLabs plan the server's key draws from, and how much of it is used. */
function VoiceLine({ v }: { v: NonNullable<Services["voice"]> }) {
  const n = (x?: number | null) => (x == null ? "—" : x.toLocaleString());
  const say = !v.available ? "ELEVENLABS_API_KEY isn't set" : v.error ? v.error
    : `${v.tier === "grant" ? "startup grant" : `${v.tier} plan`} · ${n(v.used)} of ${n(v.limit)} credits used${v.resetsAt ? ` · resets ${fmtDate(v.resetsAt.slice(0, 10))}` : ""}`;
  const made = v.available && v.made?.lines ? ` · since restart ${v.made.lines} new lines, ${n(v.made.credits)} credits` : "";
  return <div className="adm2-list" data-testid="system-voice"><div><span>Remy's voice</span><b>{say}{made}</b></div></div>;
}

type JobsMove = { mode: "off" | "copy" | "owners" | "everyone"; accounts: number; copied: number; left: number; differ: number; skipped: number; jobsInWorkspaces: number; jobsInTable: number };
const MOVE_SAY: Record<JobsMove["mode"], string> = {
  off: "Off. Saved openings live only inside each account, as before.",
  copy: "Copying. Every save also writes the openings to their own table, and each hourly check copies 10 more accounts. Nothing is read from the table yet.",
  owners: "Owners read from the table. Students still read their account's own copy. Check owners' openings for a day before Everyone.",
  everyone: "Everyone's copied openings are read from the table. Accounts still keep their own copy until a later update removes it.",
};
/** The switch for moving saved openings into their own table (server/platform/studentJobs.ts), and how the copy is going. */
function SavedOpeningsMove() {
  const { run } = useStore();
  const [m, , setM] = useLoad<JobsMove>("/api/admin/student-jobs");
  if (!m) return null;
  const pick = async (mode: JobsMove["mode"]) => {
    if (mode === m.mode) return;
    if (mode === "everyone" && !confirm("Read every student's saved openings from the new table? Owners should have checked theirs for a day. Each account still keeps its own copy, and Owners read it or Off switches back at once.")) return;
    if (m.mode === "off" && !confirm("Start copying saved openings into their own table? Remy takes a fresh full backup first, then copies 10 accounts an hour. Accounts keep their own copy, and Off undoes it at once.")) return;
    const r = await run(() => api<JobsMove>("POST", "/api/admin/student-jobs", { mode }), mode === "off" ? "Switched off" : "Switch saved");
    if (r) setM(r);
  };
  return (
    <section className="adm2-card" data-testid="system-student-jobs">
      <div className="adm2-h"><h3>Saved openings table</h3><span className="xs muted">{m.mode}</span></div>
      <p className="adm2-note">{MOVE_SAY[m.mode]}</p>
      {m.mode !== "off" && (
        <div className="adm2-list">
          <div><span>Accounts copied</span><b>{m.copied} of {m.accounts}</b><span>{m.left} to go</span></div>
          <div><span>Openings</span><b>{m.jobsInTable.toLocaleString()} in the table</b><span>{m.jobsInWorkspaces.toLocaleString()} in accounts</span></div>
          <div><span>Different from the account</span><b>{m.differ}</b><span>{m.skipped} left out (repeated ids)</span></div>
        </div>
      )}
      <div className="adm2-links">
        {(["off", "copy", "owners", "everyone"] as const).map((x) => (
          <button key={x} className={"btn btn-sm " + (m.mode === x ? "btn-primary" : "btn-ghost")} onClick={() => pick(x)} disabled={x === "everyone" && m.mode !== "owners" && m.mode !== "everyone"} data-testid={`button-student-jobs-${x}`}>
            {x === "off" ? "Off" : x === "copy" ? "Copy" : x === "owners" ? "Owners read it" : "Everyone reads it"}
          </button>
        ))}
      </div>
    </section>
  );
}

function Head({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return <div className="adm-head"><div><h1>{title}</h1>{sub && <p className="small muted">{sub}</p>}</div>{action}</div>;
}

function useLoad<T>(path: string): [T | null, (ok?: string) => void, (t: T) => void] {
  const { run } = useStore();
  const [data, setData] = useState<T | null>(null);
  const load = (ok?: string) => { run(() => api<T>("GET", path), ok).then((d) => d && setData(d)); };
  useEffect(() => { load(); }, [path]);
  return [data, load, setData];
}

/** A number with its change against the week before. */
function Kpi({ n, label, prev, note }: { n: number | string; label: string; prev?: number; note?: string }) {
  const diff = typeof n === "number" && prev != null ? n - prev : null;
  return (
    <div className="adm-kpi">
      <span className="small muted">{label}</span>
      <strong>{n}</strong>
      {diff != null ? <span className={"xs " + (diff > 0 ? "pass" : diff < 0 ? "bad" : "muted")}>{diff > 0 ? "▲" : diff < 0 ? "▼" : "="} {Math.abs(diff)} vs last week</span> : <span className="xs muted">{note || " "}</span>}
    </div>
  );
}

const greeting = () => {
  const h = Number(new Date().toLocaleString("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Chicago" }));
  return greetingFor(h);
};
const pct = (x?: { cohort: number; back: number }) => (x && x.cohort ? `${Math.round((100 * x.back) / x.cohort)}%` : "–");
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

type Waiting = { applications: { status: string }[] };
/** Remy's one thing for the owner right now: the first rule that fires, most urgent first. */
function oneThing(d: Overview, s: Storage | null, steps: [string, number][]): { key: string; title: string; body: string; big?: string; sub?: string; href: string; cta: string } | null {
  const tp = s ? Math.round((100 * s.transfer.monthMb) / 1024 / s.transfer.limitGb) : 0;
  if (s && tp >= 80) return { key: `transfer-${tp >= 100 ? "over" : "near"}`, title: `Database transfer is at ${tp}% of its limit.`, body: `Students read ${(s.transfer.monthMb / 1024).toFixed(1)} GB this month against the ${s.transfer.limitGb} GB limit set for it (DB_EGRESS_LIMIT_GB). DigitalOcean doesn't bill database transfer by the gigabyte, so this is a load signal; raise the limit if it no longer fits.`, big: `${tp}%`, sub: `of ${s.transfer.limitGb} GB`, href: "/admin?tab=system", cta: "Open System" };
  if (s && s.percent >= 80) return { key: "space", title: `The database is ${s.percent}% full.`, body: `${s.usedMb} of ${s.limitMb} MB used. The biggest table is ${s.tables[0]?.name || "workspaces"}.`, big: `${s.percent}%`, sub: "full", href: "/admin?tab=system", cta: "Open System" };
  if (d.openErrors) return { key: `errors-${d.openErrors}`, title: `${plural(d.openErrors, "error")} students hit ${d.openErrors === 1 ? "is" : "are"} open.`, body: "Look at what happened, fix it, then mark it fixed so the count stays honest.", big: String(d.openErrors), sub: "open", href: "/admin?tab=errors", cta: "Open errors" };
  if (d.feedback) return { key: `feedback-${d.feedback}`, title: `${plural(d.feedback, "student")} sent feedback.`, body: "Read it while it's fresh; it's the clearest signal of what to fix next.", big: String(d.feedback), sub: "new", href: "/admin?tab=errors", cta: "Read feedback" };
  // The biggest drop between two setup steps, when at least two students were lost there.
  let drop: [string, number, number] | null = null;
  for (let i = 1; i < steps.length; i++) { const lost = steps[i - 1][1] - steps[i][1]; if (lost >= 2 && (!drop || lost > drop[1] - drop[2])) drop = [steps[i][0], steps[i - 1][1], steps[i][1]]; }
  if (drop) return { key: `drop-${drop[0]}-${drop[2]}`, title: `Most students stop before "${drop[0].toLowerCase()}".`, body: `${drop[1]} reached the step before it, ${drop[2]} got past it. Making this step easier helps the most students.`, big: `${drop[1]} → ${drop[2]}`, href: "/admin?tab=overview", cta: "" };
  return null;
}

function OverviewTab() {
  const { me } = useStore();
  const [d, reload] = useLoad<Overview>("/api/admin/overview");
  const [t] = useLoad<Team>("/api/admin/team");
  const [o] = useLoad<Outcomes>("/api/admin/outcomes");
  const [s] = useLoad<Storage>("/api/admin/storage");
  const [w] = useLoad<Waiting>("/api/admin/beta/applications");
  const [allSteps, setAllSteps] = useState(false);
  const [hidden, setHidden] = useState(() => { try { return JSON.parse(localStorage.getItem("adm-one-hidden") || "{}") as Record<string, number>; } catch { return {}; } });
  if (!d) return <div className="row"><Spinner /> Loading…</div>;
  const f = d.funnel;
  // Setup step by step (where friend testers stop), then what they did after.
  const steps: [string, number][] = [["Signed up", f.accounts], ["Answered the goal question", f.goal], ["Added a resume", f.resume], ["Reached preferences", f.prefs], ["Reached the questions", f.questions], ["Saw their plan", f.plan], ["Finished setup", f.setup_done], ["Asked Remy something", f.chatted], ["Started an application", f.applied]];
  const days = Array.from({ length: 14 }, (_, i) => new Date(Date.now() - (13 - i) * 86400_000).toLocaleDateString("en-CA", { timeZone: "America/Chicago" }));
  const byDay = new Map(d.daily.map((x) => [x.day, x.n]));
  const signups = days.map((x) => byDay.get(x) || 0);
  const first = (me?.name || "").split(" ")[0];
  const myTodos = t ? t.tasks.filter((x) => x.status !== "done" && list(x.assignee).includes(t.me)).length : 0;
  const waiting = w ? w.applications.filter((a) => a.status === "new").length : 0;
  const needs: [string, string, number, string, string][] = [
    ["Open errors", "/admin?tab=errors", d.openErrors, "students hit these", "errors"],
    ["New feedback", "/admin?tab=errors", d.feedback, "from the feedback button", "feedback"],
    ["Applications waiting", "/admin?tab=beta", waiting, "to accept or decline", "applications"],
    ["Your to-dos", "/admin?tab=board", myTodos, "on the team board", "todos"],
  ];
  const open = needs.filter((n) => n[2]).length;
  const one = oneThing(d, s, steps);
  const showOne = one && !(hidden[one.key] > Date.now());
  const hide = () => { if (!one) return; const next = { ...hidden, [one.key]: Date.now() + 86400_000 }; setHidden(next); try { localStorage.setItem("adm-one-hidden", JSON.stringify(next)); } catch {} };
  const step = d.northWeek - d.northPrev;
  const line = d.activeWeek === 0 ? "Quiet week so far: no student has opened Remy yet."
    : `${plural(d.activeWeek, "student")} opened Remy this week${d.newWeek ? `, ${d.newWeek} of them new` : ""}.`;
  const after = open ? ` ${open === 1 ? "One thing needs" : `${open} things need`} you.` : " Nothing needs you right now.";
  // The steps that tell the story; "All steps" shows the rest.
  const short = steps.filter(([l]) => ["Signed up", "Finished setup", "Asked Remy something", "Started an application"].includes(l));
  const road = d.road || [];
  const interviewing = road.find((m) => /interview/i.test(m.label) && !/stor/i.test(m.label));
  const story: [string, number][] = interviewing ? [...short, ["Interviewing", interviewing.n]] : short;
  const dropAt = (rows: [string, number][]) => { let at = -1, most = 0; rows.forEach(([, v], i) => { const lost = i ? rows[i - 1][1] - v : 0; if (lost > most) { most = lost; at = i; } }); return at; };
  const di = dropAt(story);
  const hours = t ? t.hours.reduce((x, y) => x + y.week, 0) : 0;
  const Spark = ({ v, on }: { v: number[]; on: number }) => { const m = Math.max(1, ...v); return <span className="adm2-spark" aria-hidden>{v.map((n, i) => <i key={i} className={i >= on ? "on" : ""} style={{ height: `${Math.max(2, (n / m) * 30)}px` }} />)}</span>; };
  const Bars = ({ rows, max, at }: { rows: [string, number][]; max: number; at: number }) => (
    <div className="adm2-bars">{rows.map(([l, v], i) => <div key={l} className={"adm2-bar" + (i === at ? " drop" : "")}><span>{l}</span><div><i style={{ width: `${max ? (v / max) * 100 : 0}%` }} /></div><b>{v}</b></div>)}</div>
  );
  return (
    <div className="adm2">
      <div className="adm-head">
        <div><h1 className="adm-hello">{greeting()}{first ? `, ${first}` : ""}.</h1><p className="adm2-say"><b>{line}</b>{after}</p></div>
        <button className="btn btn-ghost btn-sm" onClick={() => reload("Up to date")} data-testid="button-overview-refresh"><RotateCcw size={14} /> Refresh</button>
      </div>
      <div className="adm2-top">
        {showOne && one ? (
          <section className="adm2-one" data-testid="admin-hero">
            <div className="grow">
              <span className="adm2-who">Remy says: one thing right now</span>
              <h2>{one.title}</h2>
              <p>{one.body}</p>
              <div className="row">
                {one.cta && <a className="btn btn-primary btn-sm" href={one.href} data-testid="button-one-thing">{one.cta}</a>}
                <button className="btn btn-ghost btn-sm" onClick={hide} data-testid="button-one-thing-hide">Got it, hide for a day</button>
              </div>
            </div>
            {one.big && <div className="adm2-big"><b>{one.big}</b>{one.sub && <span className="xs muted">{one.sub}</span>}</div>}
          </section>
        ) : (
          <section className="adm2-one" data-testid="admin-hero">
            <div className="grow">
              <span className="adm2-who">North star this week</span>
              <h2>{plural(d.northWeek, "student")} took a career step.</h2>
              <p>{step > 0 ? `${step} more than last week` : step < 0 ? `${-step} fewer than last week` : "Same as last week"}. Real students only; counts, never anything a student wrote.</p>
            </div>
            <div className="adm2-big"><b>{d.northWeek}</b></div>
          </section>
        )}
        <section className="adm2-card">
          <div className="adm2-h"><h3>Needs you</h3><span className="xs muted">{open ? `${open} of ${needs.length}` : "all clear"}</span></div>
          <div className="adm2-needs">
            {needs.map(([label, href, n, why, id]) => (
              <a key={label} href={href} className={n ? "hot" : ""} data-testid={`need-${id}`}><b>{n}</b><span>{label}</span><small>{n ? why : "all clear"}</small><ArrowRight size={14} /></a>
            ))}
          </div>
        </section>
      </div>
      <div className="adm2-tiles">
        <div className="adm2-tile"><strong>{d.activeWeek}</strong><span className="adm2-tl">Active students</span><span className="adm2-ts"><Delta n={d.activeWeek - d.activePrev} /> · {d.students} in total, {d.activeToday} today</span></div>
        <div className="adm2-tile"><strong>{d.newWeek}</strong><Spark v={signups} on={7} /><span className="adm2-tl">New sign-ups</span><span className="adm2-ts"><Delta n={d.newWeek - d.newPrev} /> · last 14 days</span></div>
        <div className="adm2-tile"><strong>{d.northWeek}</strong><span className="adm2-tl">Took a career step</span><span className="adm2-ts">North star · <Delta n={step} /></span></div>
        <div className="adm2-tile"><strong>{pct(d.returnWeek1)}</strong><span className="adm2-tl">Came back in week 1</span><span className="adm2-ts">{d.returnWeek1?.cohort ? `${d.returnWeek1.back} of ${d.returnWeek1.cohort}` : "counting"} · week 4: {pct(d.returnWeek4)}</span></div>
      </div>
      <div className="adm2-row">
        <section className="adm2-card">
          <div className="adm2-h"><h3>Where students get stuck</h3><button className="btn btn-ghost btn-sm" onClick={() => setAllSteps(true)} data-testid="button-all-steps">All steps <ArrowRight size={14} /></button></div>
          <Bars rows={story} max={f.accounts} at={di} />
          {di > 0 && <p className="adm2-note"><b>Biggest drop: {story[di][0].replace(/^\w/, (c) => c.toLowerCase())} ({story[di - 1][1]} → {story[di][1]}).</b> Making that step easier helps the most students.</p>}
        </section>
        <section className="adm2-card" data-testid="admin-outcomes">
          <div className="adm2-h"><h3>Do students get jobs?</h3><span className="xs muted">all time</span></div>
          {o ? (
            <div className="adm2-nums">
              <div><b>{o.applied}</b><span>{o.applied === 1 ? "application" : "applications"} sent, by {o.students_applying} of {o.students}</span></div>
              <div><b>{pctOf(o.answered, o.applied)}</b><span>got an answer · tailored in Remy {pctOf(o.answered_tailored, o.applied_tailored)}</span></div>
              <div><b>{o.interviews}</b><span>{o.interviews === 1 ? "interview" : "interviews"}</span></div>
              <div><b>{o.offers}</b><span>{o.offers === 1 ? "offer" : "offers"}</span></div>
            </div>
          ) : <Spinner />}
          <a className="adm2-foot" href="/admin?tab=team" data-testid="admin-team-band"><span><b>{hours.toFixed(1)} h</b> team hours this week · AI ${d.ai.cost.toFixed(2)}, {d.ai.calls} calls</span><ArrowRight size={14} /></a>
        </section>
      </div>
      {allSteps && (
        <Modal title="Every step students take" onClose={() => setAllSteps(false)} wide>
          <div className="adm2-cols2">
            <div className="stack-sm"><h3>Setup, step by step</h3><Bars rows={steps} max={f.accounts} at={dropAt(steps)} /></div>
            <div className="stack-sm"><h3>Road to an offer</h3><Bars rows={road.map((m) => [m.label, m.n] as [string, number])} max={d.students} at={-1} /><p className="xs muted">The lowest bar is where students get stuck; make that step easier next.</p></div>
          </div>
        </Modal>
      )}
    </div>
  );
}
const Delta = ({ n }: { n: number }) => <span className={n > 0 ? "pass" : n < 0 ? "bad" : ""}>{n ? `${n > 0 ? "▲" : "▼"} ${Math.abs(n)}` : "same as last week"}</span>;

/** Moved from Overview: what students used this week (shown under Beta). */
function UsedCard() {
  const [d] = useLoad<Overview>("/api/admin/overview");
  if (!d) return null;
  return (
    <section className="adm-card" data-testid="admin-features">
      <h3>What students used this week</h3>
      {d.features.length ? (
        <table className="table"><thead><tr><th>Feature</th><th>Students</th><th>Times</th></tr></thead>
          <tbody>{d.features.map((x) => <tr key={x.name}><td>{x.name}</td><td>{x.students}</td><td>{x.uses}</td></tr>)}</tbody></table>
      ) : <p className="small muted">Nothing yet this week.</p>}
      <p className="xs muted">AI calls: {d.ai.calls}, {d.ai.failed} failed, {(d.ai.avgMs / 1000).toFixed(1)} s on average.</p>
    </section>
  );
}

type Signals = { days: number; pages: { name: string; n: number }[]; rage: { name: string; n: number }[]; ratings: { place: string; up: number; down: number }[] };
function ErrorsTab() {
  const { run } = useStore();
  const [d, reload, setD] = useLoad<Errors>("/api/admin/errors");
  const [sig] = useLoad<Signals>("/api/admin/signals");
  const [open, setOpen] = useState<string | null>(null);
  const [view, setView] = useState<"" | "errors" | "feedback" | "fixed">("");
  const [all, setAll] = useState(false);
  if (!d) return <div className="row"><Spinner /> Loading…</div>;
  const fix = async (e: OpenError) => { const r = await run(() => api<Errors>("POST", "/api/admin/errors/fix", { message: e.message, kind: e.kind }), "Marked fixed. If it happens again, it comes back here."); if (r) setD(r); };
  const shown = view || (d.open.length || !d.feedback.length ? "errors" : "feedback");
  const worst = [...d.open].sort((a, b) => b.students - a.students || b.times - a.times)[0];
  const line = `${plural(d.open.length, "open error")}, ${d.feedback.length ? plural(d.feedback.length, "new note") : "no new feedback"}.`;
  const after = worst ? ` "${worst.message.slice(0, 60)}${worst.message.length > 60 ? "…" : ""}" ${worst.students ? `hit ${plural(worst.students, "student")}` : `happened ${plural(worst.times, "time")} on the server`}; start there.` : " Nothing is waiting on a fix.";
  const bars = (rows: { name: string; n: number }[], hot: boolean) => { const max = Math.max(1, ...rows.map((r) => r.n)); return <div className="adm2-bars">{rows.slice(0, 6).map((r, i) => <div key={r.name} className={"adm2-bar" + (hot && i === 0 ? " drop" : "")}><span className="adm-ellipsis" title={r.name}>{r.name}</span><div><i style={{ width: `${(r.n / max) * 100}%` }} /></div><b>{r.n}</b></div>)}</div>; };
  const ups = sig ? sig.ratings.reduce((x, r) => x + r.up, 0) : 0, downs = sig ? sig.ratings.reduce((x, r) => x + r.down, 0) : 0;
  return (
    <div className="adm2 adm2-full adm2-fixed">
      <div className="adm-head">
        <div><h1 className="adm-hello">Errors &amp; feedback</h1><p className="adm2-say"><b>{line}</b>{after}</p></div>
        <button className="btn btn-ghost btn-sm" onClick={() => reload("Up to date")} data-testid="button-errors-refresh"><RotateCcw size={14} /> Refresh</button>
      </div>
      <div className="adm2-row adm2-row-sys">
        <section className="adm2-card" data-testid="errors-inbox">
          <div className="adm2-h"><h3>To look at</h3>
            <div className="adm2-seg" role="group" aria-label="Show">
              {([["errors", `Errors ${d.open.length}`], ["feedback", `Feedback ${d.feedback.length}`], ["fixed", `Fixed ${d.fixed.length}`]] as const).map(([k, l]) => <button key={k} aria-pressed={shown === k} onClick={() => setView(k)} data-testid={`errors-view-${k}`}>{l}</button>)}
            </div>
          </div>
          <div className="adm2-scroll adm-list">
            {shown === "errors" && <>
              {d.open.map((e) => {
                const k = e.kind + e.message;
                return (
                  <div key={k} className="adm-err">
                    <div className="grow stack-sm" style={{ gap: 4 }}>
                      <b className="small">{e.message}</b>
                      <span className="xs muted">{e.kind === "browser" ? "Browser" : "Server"} · {e.place || "unknown page"}{(e.places || 1) > 1 ? ` and ${e.places! - 1} other page${e.places! - 1 === 1 ? "" : "s"}` : ""} · {e.times} time{e.times === 1 ? "" : "s"}{e.students ? `, ${e.students} student${e.students === 1 ? "" : "s"}` : ""} · last {ago(e.last)}</span>
                      {e.detail && <button className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start", padding: 0 }} onClick={() => setOpen(open === k ? null : k)}>{open === k ? "Hide details" : "Show details"}</button>}
                      {open === k && <pre className="admin-pre">{e.detail}</pre>}
                    </div>
                    <button className="btn btn-secondary btn-sm" onClick={() => fix(e)}><Check size={14} /> Mark fixed</button>
                  </div>
                );
              })}
              {!d.open.length && <Empty title="No open errors" body="Nothing students hit in the last 30 days is waiting on a fix." />}
              {d.fixed.length > 0 && <><span className="adm2-day">Fixed recently</span>{d.fixed.slice(0, 5).map((e) => <div key={e.kind + e.message} className="small adm-fixed"><Check size={14} className="pass" /> <span className="grow">{e.message}</span><span className="xs muted">{e.fixed_by.split("@")[0]}, {ago(e.fixed_at)}</span></div>)}</>}
            </>}
            {shown === "feedback" && <>
              {d.feedback.length > 1 && (() => {
                const by = new Map<string, number>();
                for (const f of d.feedback) by.set(f.place || "somewhere in Remy", (by.get(f.place || "somewhere in Remy") || 0) + 1);
                return <p className="xs muted">By page: {[...by].sort((a, b) => b[1] - a[1]).map(([p, n]) => `${p} ${n}`).join(" · ")}</p>;
              })()}
              {d.feedback.map((f) => (
                <div key={f.id} className="adm-err">
                  <div className="grow stack-sm" style={{ gap: 4 }}>
                    <span className="small">{f.message}</span>
                    <span className="xs muted">{f.email || "a student"} · {f.place || "somewhere in Remy"} · {ago(f.at)}</span>
                    {/* The student's screenshot (owners only); opens full size. */}
                    {f.shot && <a href={`/api/admin/feedback/${f.id}/screenshot`} target="_blank" rel="noreferrer" style={{ alignSelf: "flex-start" }} data-testid="feedback-shot-link"><img src={`/api/admin/feedback/${f.id}/screenshot`} alt="Screenshot from the student" loading="lazy" style={{ maxWidth: 220, maxHeight: 140, borderRadius: 8, border: "1px solid var(--line)", objectFit: "cover", display: "block" }} /></a>}
                  </div>
                  <button className="btn btn-secondary btn-sm" onClick={async () => { const r = await run(() => api<Errors>("POST", "/api/admin/errors/fix", { message: f.message, kind: "feedback" }), "Marked handled"); if (r) setD(r); }}><Check size={14} /> Handled</button>
                </div>
              ))}
              {!d.feedback.length && <Empty title="No new feedback" body="Notes from Send feedback and 👎 reasons land here." />}
            </>}
            {shown === "fixed" && <>
              {d.fixed.map((e) => <div key={e.kind + e.message} className="small adm-fixed"><Check size={14} className="pass" /> <span className="grow">{e.message}</span><span className="xs muted">{e.fixed_by.split("@")[0]}, {ago(e.fixed_at)}</span></div>)}
              {!d.fixed.length && <p className="small muted">Nothing marked fixed recently.</p>}
            </>}
          </div>
        </section>
        <div className="adm2-col" data-testid="signals-card">
          <section className="adm2-card">
            <div className="adm2-h"><h3>Rage clicks this week</h3>{sig && <button className="btn btn-ghost btn-sm" onClick={() => setAll(true)} data-testid="button-all-signals">All <ArrowRight size={14} /></button>}</div>
            {sig ? (sig.rage.length ? bars(sig.rage, true) : <span className="small muted">None. Good sign.</span>) : <Spinner />}
            {sig?.rage[0] && <p className="adm2-note"><b>{sig.rage[0].name} got {sig.rage[0].n} rage clicks.</b> 3+ quick clicks on one thing usually means it looks clickable but doesn't do anything.</p>}
          </section>
          <section className="adm2-card grow">
            <div className="adm2-h"><h3>Pages opened</h3><span className="xs muted">this week · {ups} 👍 · {downs} 👎</span></div>
            {sig ? (sig.pages.length ? bars(sig.pages, false) : <span className="small muted">No visits counted yet.</span>) : <Spinner />}
            <span className="xs muted" style={{ marginTop: "auto" }}>Counted by students' browsers: no names and nothing they typed.</span>
          </section>
        </div>
      </div>
      {all && sig && (
        <Modal title="What students did this week" onClose={() => setAll(false)} wide>
          <div className="grid-3" style={{ alignItems: "start" }}>
            <div className="stack-sm"><b className="small">Pages opened</b>{sig.pages.map((r) => <div key={r.name} className="row-between small"><span>{r.name}</span><b>{r.n}</b></div>)}</div>
            <div className="stack-sm"><b className="small">Rage clicks</b>{sig.rage.map((r) => <div key={r.name} className="row-between small"><span>{r.name}</span><b>{r.n}</b></div>)}</div>
            <div className="stack-sm"><b className="small">Was it useful? 👍 / 👎</b>{sig.ratings.length ? sig.ratings.map((r) => <div key={r.place} className="row-between small"><span>{r.place}</span><span><b>{r.up}</b> 👍 · <b>{r.down}</b> 👎</span></div>) : <span className="small muted">No ratings yet.</span>}</div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Avatar({ m, size = 26 }: { m?: Member; size?: number }) {
  const text = m ? m.name.split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase() : "?";
  return <span className="adm-av" style={{ width: size, height: size, fontSize: size * 0.4 }} title={m ? `${m.name} (${m.email})` : "Nobody yet"} aria-hidden>{text}</span>;
}

/** Pick any number of teammates; shows their avatars, opens a checklist. */
function People({ members, value, onChange, label }: { members: Member[]; value: string[]; onChange: (v: string[]) => void; label: string }) {
  const chosen = members.filter((m) => value.includes(m.email));
  const ref = useRef<HTMLDetailsElement>(null);
  // Close on a click anywhere else, like a menu.
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false; };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  return (
    <details className="adm-people-pick" ref={ref}>
      <summary aria-label={label}>
        {chosen.length ? <span className="adm-stack">{chosen.slice(0, 4).map((m) => <Avatar key={m.email} m={m} size={22} />)}</span> : <Avatar size={22} />}
        <span className="xs">{chosen.length === 0 ? "Unassigned" : chosen.length === 1 ? chosen[0].name : `${chosen.length} people`}</span>
      </summary>
      <div className="adm-people-menu" role="group" aria-label={label}>
        {members.map((m) => (
          <label key={m.email} className="row small" style={{ gap: 8, flexWrap: "nowrap" }}>
            <input type="checkbox" checked={value.includes(m.email)} onChange={(e) => onChange(e.target.checked ? [...value, m.email] : value.filter((x) => x !== m.email))} />
            <Avatar m={m} size={20} /> {m.name}
          </label>
        ))}
      </div>
    </details>
  );
}

function TeamTab({ tab }: { tab: "board" | "team" }) {
  const { run } = useStore();
  const { query } = useRoute();
  const [d, , setD] = useLoad<Team>("/api/admin/team");
  const [task, setTask] = useState({ title: "", assignee: [] as string[], due: "" });
  const [ev, setEv] = useState({ title: "", date: "", time: "", who: "", assignees: [] as string[] });
  const [over, setOver] = useState<Status | null>(null);
  const [member, setMember] = useState({ name: "", email: "" });
  const [note, setNote] = useState("");
  const [past, setPast] = useState({ date: today(), from: "", to: "", note: "" });
  const [drag, setDrag] = useState<string | null>(null);
  const [panel, setPanel] = useState<"" | "past" | "member" | "entries" | "activity" | "meeting" | "pastMeetings">("");
  const send = async (method: "POST" | "DELETE", path: string, body?: unknown, done?: string) => {
    const r = await run(() => api<Team>(method, path, body), done);
    if (r) setD(r);
    return !!r;
  };
  if (!d) return <div className="row"><Spinner /> Loading…</div>;
  const who = (email: string) => d.members.find((m) => m.email === email);
  const nameOf = (email: string) => who(email)?.name || email.split("@")[0];
  // The person's AI status file (docs/ai/status/), matched by first name: what it's on, and requests it hasn't finished.
  const aiLine = (m: Member) => {
    const first = (m.name || "").trim().toLowerCase().split(/\s+/)[0];
    const p = d.ai?.people.find((x) => x.name.toLowerCase() === first);
    if (!p) return "";
    const mine = (d.ai?.requests || []).filter((r) => r.to.toLowerCase() === first);
    const open = mine.filter((r) => r.state !== "done" && r.state !== "declined").length, late = mine.filter((r) => r.overdue).length, done = mine.filter((r) => r.state === "done").length;
    const asks = mine.length ? ` · requests: ${open} open${late ? `, ${late} overdue` : ""}, ${done} done` : "";
    return `Working on: ${(p.workingOn[0] || "nothing listed").replace(/`/g, "")}${asks}`;
  };
  // Activity details are stored with emails and ISO dates; show names and readable dates.
  const pretty = (t: string) => t.replace(/[^\s()]+@[^\s()]+\.[a-z]+/gi, (e) => nameOf(e.toLowerCase())).replace(/\b\d{4}-\d{2}-\d{2}\b/g, (x) => day(x));
  // Show the change right away; the server's answer (or a reload on failure) settles it.
  const patchTask = async (t: TeamTask, patch: Partial<TeamTask>, body: Record<string, unknown>) => {
    setD({ ...d, tasks: d.tasks.map((x) => (x.id === t.id ? { ...x, ...patch, ...(patch.status ? { done: patch.status === "done", done_by: patch.status === "done" ? d.me : "", done_at: patch.status === "done" ? new Date().toISOString() : null } : {}) } : x)) });
    const r = await api<Team>("POST", "/api/admin/tasks", { id: t.id, ...body }).catch(() => null);
    if (r) setD(r); else run(() => api<Team>("GET", "/api/admin/team")).then((x) => x && setD(x));
  };
  const move = (t: TeamTask, status: Status) => { if (t.status !== status) patchTask(t, { status }, { status }); };
  const person = query.get("person") || "";

  const card = (t: TeamTask) => {
    const i = COLS.findIndex(([s]) => s === t.status);
    const late = t.due && t.status !== "done" && t.due < today();
    return (
      <div key={t.id} className={"adm-task" + (drag === t.id ? " dragging" : "")} draggable onDragStart={(e: DragEvent) => { e.dataTransfer.setData("text/plain", t.id); setDrag(t.id); }} onDragEnd={() => { setDrag(null); setOver(null); }}>
        <b className="small">{t.title}</b>
        {t.notes && <span className="xs muted">{t.notes}</span>}
        <div className="row-between" style={{ gap: 6 }}>
          <People members={d.members} value={list(t.assignee)} label={`Who does: ${t.title}`} onChange={(v) => patchTask(t, { assignee: v.join(",") }, { assignee: v })} />
          {t.due && <span className={"xs " + (late ? "bad" : "muted")}>{late ? "Late, " : "Due "}{day(t.due)}</span>}
        </div>
        {t.status === "done" && t.done_by && <span className="xs pass adm-inline"><Check size={12} /> Done by {nameOf(t.done_by)}{t.done_at ? `, ${ago(t.done_at)}` : ""}</span>}
        <div className="adm-task-actions">
          <button className="icon-btn" disabled={i === 0} onClick={() => move(t, COLS[i - 1][0])} aria-label={`Move "${t.title}" left`}><ArrowLeft size={14} /></button>
          <button className="icon-btn" disabled={i === COLS.length - 1} onClick={() => move(t, COLS[i + 1][0])} aria-label={`Move "${t.title}" right`}><ArrowRight size={14} /></button>
          <button className="icon-btn" onClick={() => send("DELETE", `/api/admin/tasks/${t.id}`)} aria-label={`Delete "${t.title}"`}><Trash2 size={14} /></button>
        </div>
      </div>
    );
  };

  if (tab === "board") {
    // Board and Calendar in one tab (Nov 24): the team's to-dos beside what's coming up.
    const mine = person ? d.tasks.filter((t) => list(t.assignee).includes(person)) : d.tasks;
    // Finished to-dos stay in Done for 3 days, then move to History so the board stays short.
    const old = (t: TeamTask) => t.status === "done" && !!t.done_at && Date.now() - new Date(t.done_at).getTime() > HISTORY_AFTER;
    const shown = mine.filter((t) => !old(t));
    const history = mine.filter(old).sort((a, b) => (b.done_at! > a.done_at! ? 1 : -1));
    const t0 = today(), upcoming = d.events.filter((e) => e.date >= t0), past = d.events.filter((e) => e.date < t0).reverse();
    const row = (e: TeamEvent, upcoming: boolean) => {
      const count = (a: Answer) => Object.values(e.rsvps).filter((x) => x === a).length;
      const said = (a: Answer) => d.members.filter((m) => e.rsvps[m.email] === a);
      const waiting = d.members.filter((m) => !e.rsvps[m.email]);
      return (
        <div key={e.id} className="adm-row" style={{ alignItems: "flex-start", flexWrap: "wrap" }}>
          <div className="adm-date"><b>{new Date(e.date + "T12:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}</b><span className="xs muted">{e.time}</span></div>
          <div className="grow stack-sm" style={{ gap: 4, minWidth: 200 }}>
            <b className="small">{e.title}</b>
            <span className="xs muted">{[e.who && `With ${e.who}`, `added by ${nameOf(e.created_by)}`].filter(Boolean).join(", ")}</span>
            <People members={d.members} value={list(e.assignees)} label={`Teammates on ${e.title}`} onChange={(v) => { setD({ ...d, events: d.events.map((x) => (x.id === e.id ? { ...x, assignees: v.join(",") } : x)) }); send("POST", `/api/admin/events/${e.id}/people`, { assignees: v }); }} />
            <span className="xs" data-testid="rsvp-headcount">
              <b>{count("yes")} going</b>{count("maybe") ? `, ${count("maybe")} maybe` : ""}{count("no") ? `, ${count("no")} can't go` : ""}{waiting.length ? <span className="muted">, {waiting.length} haven't answered</span> : ""}
            </span>
            <div className="row" style={{ gap: 4 }}>
              {ANSWERS.map(([a, label]) => said(a).map((m) => <span key={m.email + a} title={`${m.name}: ${label}`} style={{ opacity: a === "yes" ? 1 : a === "maybe" ? 0.7 : 0.35 }}><Avatar m={m} size={22} /></span>))}
            </div>
            {upcoming && (
              <div className="row" style={{ gap: 6 }} role="group" aria-label={`Your answer for ${e.title}`}>
                {ANSWERS.map(([a, label]) => (
                  <button key={a} className="pref-chip" aria-pressed={e.rsvps[d.me] === a} data-testid={`rsvp-${a}`}
                    onClick={() => {
                      const answer = e.rsvps[d.me] === a ? "" : a;
                      const rsvps = { ...e.rsvps }; if (answer) rsvps[d.me] = answer; else delete rsvps[d.me];
                      setD({ ...d, events: d.events.map((x) => (x.id === e.id ? { ...x, rsvps } : x)) });
                      send("POST", `/api/admin/events/${e.id}/rsvp`, { answer });
                    }}>{label}</button>
                ))}
              </div>
            )}
          </div>
          <button className="icon-btn" onClick={() => send("DELETE", `/api/admin/events/${e.id}`)} aria-label="Delete meeting"><Trash2 size={15} /></button>
        </div>
      );
    };
    const cal = d.calendar;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const openTasks = mine.filter((t) => t.status !== "done");
    const dueNow = openTasks.filter((t) => t.due && t.due <= t0).length;
    const next = upcoming[0];
    const line = `${plural(openTasks.length, "to-do")} open${dueNow ? `, ${dueNow} due today or late` : ""}.`;
    const after = next ? ` Next meeting: ${next.title}, ${day(next.date)}.` : " No meetings coming up.";
    // This month, Monday first, with a dot on days that have a meeting.
    const [yy, mm] = t0.split("-").map(Number);
    const lead = (new Date(yy, mm - 1, 1).getDay() + 6) % 7, days = new Date(yy, mm, 0).getDate();
    const has = new Set(d.events.map((e) => e.date));
    const ymd = (n: number) => `${yy}-${String(mm).padStart(2, "0")}-${String(n).padStart(2, "0")}`;
    return (
      <div className="adm2 adm2-full adm2-fixed">
        <div className="adm-head">
          <div><h1 className="adm-hello">Board &amp; calendar</h1><p className="adm2-say"><b>{line}</b>{after}</p></div>
          <div className="row adm2-chips">
            <a className="pref-chip" aria-pressed={!person} href="/admin?tab=board" data-testid="filter-person-all">Everyone</a>
            {d.members.map((m) => <a key={m.email} className="pref-chip" aria-pressed={person === m.email} href={`/admin?tab=board&person=${encodeURIComponent(m.email)}`}>{m.name.split(" ")[0]}</a>)}
          </div>
        </div>
        <form className="adm2-add" onSubmit={async (e) => { e.preventDefault(); if (await send("POST", "/api/admin/tasks", task, "To-do added")) setTask({ title: "", assignee: [], due: "" }); }}>
          <input className="input" value={task.title} onChange={(e) => setTask({ ...task, title: e.target.value })} placeholder="Add a to-do for the team…" aria-label="To-do" data-testid="input-task-title" />
          <People members={d.members} value={task.assignee} onChange={(v) => setTask({ ...task, assignee: v })} label="Who does it" />
          <input className="input" type="date" value={task.due} onChange={(e) => setTask({ ...task, due: e.target.value })} aria-label="Due date" data-testid="input-task-due" />
          <button className="btn btn-primary btn-sm" disabled={!task.title.trim()} data-testid="button-add-task"><Plus size={15} /> Add</button>
        </form>
        <div className="adm2-row adm2-row-board">
          <div className="adm2-col">
            <div className="adm-board adm2-board">
          {COLS.map(([s, label]) => {
            const list = shown.filter((t) => t.status === s);
            return (
              <section key={s} className={"adm-col" + (over === s && drag ? " adm-col-over" : "")} onDragOver={(e) => { e.preventDefault(); if (over !== s) setOver(s); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }} onDrop={(e) => { e.preventDefault(); const t = d.tasks.find((x) => x.id === e.dataTransfer.getData("text/plain")); if (t) move(t, s); setDrag(null); setOver(null); }} aria-label={label}>
                <h3>{label} <span className="muted small">{list.length}</span></h3>
                {list.map(card)}
                {!list.length && <p className="xs muted adm-drop">{s === "done" ? "Finished to-dos land here." : "Drop a card here."}</p>}
              </section>
            );
          })}
        </div>
        {history.length > 0 && (
          <details className="adm2-card" data-testid="task-history">
            <summary className="row-between" style={{ cursor: "pointer" }}><h3>History</h3><span className="xs muted">{history.length} finished more than 3 days ago</span></summary>
            <div className="stack-sm" style={{ marginTop: 10 }}>
              {history.map((t) => (
                <div key={t.id} className="adm-row small" style={{ alignItems: "center" }}>
                  <Check size={14} className="pass" />
                  <span className="grow">{t.title}</span>
                  <span className="xs muted">Done by {nameOf(t.done_by)}, {day(t.done_at!.slice(0, 10))}</span>
                  <button className="btn btn-ghost btn-sm" onClick={() => move(t, "todo")}>Reopen</button>
                </div>
              ))}
            </div>
          </details>
        )}
          </div>
          <section className="adm2-card" data-testid="team-calendar">
            <div className="adm2-h"><h3>{new Date(t0 + "T12:00").toLocaleDateString("en-US", { month: "long" })}</h3><button className="btn btn-ghost btn-sm" onClick={() => setPanel("meeting")} data-testid="button-open-meeting"><Plus size={14} /> Meeting</button></div>
            <div className="adm2-cal" aria-hidden>
              {["M", "T", "W", "T", "F", "S", "S"].map((x, i) => <span key={i} className="dn">{x}</span>)}
              {Array.from({ length: lead }, (_, i) => <span key={"e" + i} />)}
              {Array.from({ length: days }, (_, i) => { const k = ymd(i + 1); return <span key={k} className={(k === t0 ? "today" : k < t0 ? "past" : "") + (has.has(k) ? " has" : "")}>{i + 1}</span>; })}
            </div>
            <div className="adm2-h"><h3>Coming up</h3>{past.length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => setPanel("pastMeetings")} data-testid="button-past-meetings">Last 30 days</button>}</div>
            <div className="adm-list adm2-meets">{upcoming.map((e) => row(e, true))}{!upcoming.length && <p className="small muted">Nothing scheduled. Add a meeting with a professor, the career center or the team, and everyone can say if they're going.</p>}</div>
            {cal.available && (
          <div className="adm2-gcal" data-testid="team-gcal">
            {cal.connectedBy
              ? <span className="xs muted"><Check size={12} /> Meetings go to the <b>Remy team</b> Google Calendar automatically, with who's going. Connected by {nameOf(cal.connectedBy)}.</span>
              : <span className="xs muted">Connect the team's shared Google account and every meeting here appears on its <b>Remy team</b> calendar, with the headcount.</span>}
            {cal.connectedBy
              ? <button className="btn btn-ghost btn-sm" onClick={async () => { if (!confirm("Disconnect the team Google Calendar? The Remy team calendar will be deleted from that Google account.")) return; const r = await run(() => api<{ team: Team }>("DELETE", "/api/admin/calendar"), "Disconnected"); if (r) setD(r.team); }}>Disconnect</button>
              : <a className="btn btn-primary btn-sm" href={`/api/calendar/connect?team=1&tz=${encodeURIComponent(tz)}`} data-testid="button-team-gcal">Connect Google Calendar</a>}
          </div>
        )}
          </section>
        </div>
        {panel === "meeting" && (
          <Modal title="Add a meeting" onClose={() => setPanel("")}>
        <form className="stack-sm" onSubmit={async (e) => { e.preventDefault(); if (await send("POST", "/api/admin/events", ev, "Meeting added")) { setEv({ title: "", date: "", time: "", who: "", assignees: [] }); setPanel(""); } }}>
          <input className="input" value={ev.title} onChange={(e) => setEv({ ...ev, title: e.target.value })} placeholder="Meeting, e.g. Career Center partnership" aria-label="Meeting" />
          <input className="input" value={ev.who} onChange={(e) => setEv({ ...ev, who: e.target.value })} placeholder="With whom (outside the team)" aria-label="With whom" />
          <People members={d.members} value={ev.assignees} onChange={(v) => setEv({ ...ev, assignees: v })} label="Teammates on this meeting" />
          <input className="input" type="date" value={ev.date} onChange={(e) => setEv({ ...ev, date: e.target.value })} aria-label="Date" />
          <input className="input" type="time" value={ev.time} onChange={(e) => setEv({ ...ev, time: e.target.value })} aria-label="Time" />
          <button className="btn btn-primary btn-sm" disabled={!ev.title.trim() || !ev.date} data-testid="button-add-meeting"><Plus size={15} /> Add</button>
        </form>
          </Modal>
        )}
        {panel === "pastMeetings" && (
          <Modal title="Meetings, last 30 days" onClose={() => setPanel("")} wide>
            <div className="adm-list">{past.map((e) => row(e, false))}</div>
          </Modal>
        )}
      </div>
    );
  }

  // Hours, People and Activity in one tab (Nov 24): who's working, how much, and what happened.
  // Monday of each of the last 8 weeks (Chicago time), oldest first, to match the server's weekly totals.
  const mondays = Array.from({ length: 8 }, (_, i) => {
    const x = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Chicago" }));
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7) - 7 * (7 - i));
    return x.toLocaleDateString("en-CA");
  });
  const top = Math.max(1, ...d.weeks.map((w) => w.hours));
  const people = d.members.map((m) => ({ m, h: d.hours.find((x) => x.member === m.email) })).sort((a, b) => (b.h?.week || 0) - (a.h?.week || 0) || (b.h?.hours || 0) - (a.h?.hours || 0));
  const addPast = async () => {
    const at = (t: string) => new Date(`${past.date}T${t}`).toISOString();
    if (!past.date || !past.from || !past.to) return;
    if (await send("POST", "/api/admin/hours", { start: at(past.from), end: at(past.to), note: past.note }, "Time logged")) setPast({ ...past, from: "", to: "", note: "" });
  };
  const weekTotal = people.reduce((x, y) => x + (y.h?.week || 0), 0);
  const workers = people.filter((p) => (p.h?.week || 0) > 0);
  const line = !weekTotal ? "No hours logged this week yet." : workers.length === 1 ? `${weekTotal.toFixed(1)} hours this week, all ${workers[0].m.name.split(" ")[0]}'s.` : `${weekTotal.toFixed(1)} hours this week from ${workers.length} people.`;
  const working = d.members.filter((m) => d.entries.some((e) => e.member === m.email && !e.end_at));
  // Activity grouped by day, with runs of the same thing by the same person folded into one line.
  const dayLabel = (iso: string) => { const k = new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Chicago" }); const t = today(); const y = new Date(Date.now() - 86400_000).toLocaleDateString("en-CA", { timeZone: "America/Chicago" }); return k === t ? "Today" : k === y ? "Yesterday" : day(k); };
  const runs: { label: string; items: Team["activity"] }[] = [];
  for (const a of d.activity) {
    const label = dayLabel(a.at); const last = runs[runs.length - 1];
    if (last && last.label === label && last.items[0].actor === a.actor && last.items[0].action === a.action) last.items.push(a); else runs.push({ label, items: [a] });
  }
  const row = (r: (typeof runs)[number], i: number, all: typeof runs) => {
    const a = r.items[0];
    return (
      <div key={a.id} className="adm2-act">
        {(i === 0 || all[i - 1].label !== r.label) && <span className="adm2-day">{r.label}</span>}
        <div><Avatar m={who(a.actor)} size={28} /><span className="small"><b>{nameOf(a.actor).split(" ")[0]}</b> {a.action.toLowerCase()}{r.items.length > 1 ? <b> ×{r.items.length}</b> : a.detail ? <span className="muted">: {pretty(a.detail)}</span> : null}</span><span className="xs muted">{ago(a.at)}</span></div>
      </div>
    );
  };
  const [first8, rest] = [runs.slice(0, 9), runs.length > 9];
  // Team hours per day for the last 7 days (Chicago, like the server's weekly total), from each entry's start; an open entry counts up to now.
  const chi = (iso: string | number) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
  const week = Array.from({ length: 7 }, (_, i) => chi(Date.now() - (6 - i) * 86400_000));
  const perDay = week.map((k) => d.entries.filter((e) => chi(e.start_at) === k).reduce((x, e) => x + ((e.end_at ? +new Date(e.end_at) : Date.now()) - +new Date(e.start_at)) / 3600_000, 0));
  const dayTop = Math.max(1, ...perDay);
  return (
    <div className="adm2 adm2-full adm2-fixed">
      <div className="adm-head">
        <div><h1 className="adm-hello">Team &amp; hours</h1><p className="adm2-say"><b>{line}</b>{working.length ? ` ${working.map((m) => m.name.split(" ")[0]).join(" and ")} ${working.length === 1 ? "is" : "are"} working now.` : ""}</p></div>
        <div className="row adm2-clock">
          <UseSwitch use={false} />
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={d.clockedIn ? `Working since ${when(d.clockedIn)}: what on?` : "What are you working on? (optional)"} aria-label="Note" data-testid="input-clock-note" />
          <button className="btn btn-ghost btn-sm" onClick={() => setPanel("past")} data-testid="button-open-past">Add time you forgot</button>
          <button className={"btn btn-sm " + (d.clockedIn ? "btn-secondary" : "btn-primary")} onClick={async () => { if (await send("POST", "/api/admin/clock", { action: d.clockedIn ? "out" : "in", note }, d.clockedIn ? "Clocked out" : "Clocked in")) setNote(""); }} data-testid="button-clock">{d.clockedIn ? "Clock out" : "Clock in"}</button>
        </div>
      </div>
      <div className="adm2-row adm2-row-sys">
        <section className="adm2-card" data-testid="team-everyone">
          <div className="adm2-h"><h3>Everyone</h3><span className="xs muted">this week · total · last 8 weeks · open to-dos</span></div>
          <div className="adm2-people">
            {people.map(({ m, h }) => {
              const open = d.tasks.filter((t) => list(t.assignee).includes(m.email) && t.status !== "done").length;
              const last = d.activity.find((a) => a.actor === m.email);
              const now = working.includes(m);
              return (
                <div key={m.email} className="adm2-person" data-testid={`hours-${m.email.split("@")[0]}`}>
                  <Avatar m={m} size={32} />
                  <span className="adm2-pn"><b>{m.name}{m.email === d.me && <span className="xs muted"> (you)</span>}{now && <span className="chip chip-live">Working now</span>}</b><small>{last ? `${last.action.toLowerCase()}, ${ago(last.at)}` : "no activity yet"}</small>{aiLine(m) && <small className="adm-ellipsis" title={aiLine(m)} data-testid={`ai-status-${m.email.split("@")[0]}`}>{aiLine(m)}</small>}</span>
                  <b className="adm2-num">{h?.week || 0} h</b>
                  <span className="adm2-num muted" title={h?.auto ? `${h.auto} h of it auto, estimated` : undefined}>{h?.hours || 0} h</span>
                  <span className="adm2-mini" role="img" aria-label={`${m.name}: hours per week for the last 8 weeks`}>
                    {mondays.map((w) => { const n = d.weeks.find((x) => x.member === m.email && x.week === w)?.hours || 0; return <i key={w} title={`Week of ${day(w)}: ${n} h`} className={n ? "" : "z"} style={{ height: `${Math.max(2, (n / top) * 22)}px` }} />; })}
                  </span>
                  <a className="adm2-num" href={`/admin?tab=board&person=${encodeURIComponent(m.email)}`} title="See their to-dos">{open}</a>
                  {!m.founder && m.email !== d.me ? <button className="icon-btn" onClick={() => confirm(`Remove ${m.name} from the owners' dashboard?`) && send("DELETE", `/api/admin/members/${encodeURIComponent(m.email)}`, undefined, "Removed")} aria-label={`Remove ${m.name}`} data-testid={`button-remove-${m.email.split("@")[0]}`}><Trash2 size={14} /></button> : <span />}
                </div>
              );
            })}
          </div>
          <div className="adm2-h adm2-push"><h3>Last 7 days, by day</h3><span className="xs muted">team hours</span></div>
          <div className="adm2-cols" role="img" aria-label={`Team hours this week: ${week.map((k, i) => `${day(k)} ${perDay[i].toFixed(1)} h`).join(", ")}`}>
            {week.map((k, i) => <div key={k}><small className="adm2-colv">{perDay[i] >= 0.05 ? perDay[i].toFixed(1) : ""}</small><i style={{ height: `${Math.max(2, (perDay[i] / dayTop) * 64)}px` }} /><small>{day(k).split(",")[0]}</small></div>)}
          </div>
          <div className="adm2-foot"><button className="btn btn-ghost btn-sm" onClick={() => setPanel("member")} data-testid="button-open-add-teammate"><Plus size={14} /> Add teammate</button><button className="btn btn-ghost btn-sm" onClick={() => setPanel("entries")} data-testid="button-open-entries">Time entries <ArrowRight size={14} /></button></div>
        </section>
        <section className="adm2-card" data-testid="team-activity">
          <div className="adm2-h"><h3>Activity</h3>{rest && <button className="btn btn-ghost btn-sm" onClick={() => setPanel("activity")} data-testid="button-all-activity">All <ArrowRight size={14} /></button>}</div>
          {first8.length ? <div className="adm2-acts adm2-scroll">{first8.map(row)}</div> : <Empty title="No activity yet" body="Adding to-dos, finishing them, meetings and hours all show up here." />}
        </section>
      </div>
      {panel === "past" && (
        <Modal title="Add time you forgot to clock" onClose={() => setPanel("")}>
          <div className="adm-past">
            <input className="input" type="date" max={today()} value={past.date} onChange={(e) => setPast({ ...past, date: e.target.value })} aria-label="Day" data-testid="input-past-date" />
            <input className="input" type="time" value={past.from} onChange={(e) => setPast({ ...past, from: e.target.value })} aria-label="From" data-testid="input-past-from" />
            <input className="input" type="time" value={past.to} onChange={(e) => setPast({ ...past, to: e.target.value })} aria-label="To" data-testid="input-past-to" />
          </div>
          <div className="row">
            <input className="input grow" value={past.note} onChange={(e) => setPast({ ...past, note: e.target.value })} placeholder="What you worked on (optional)" aria-label="What you worked on" data-testid="input-past-note" />
            <button className="btn btn-primary btn-sm" disabled={!past.date || !past.from || !past.to} onClick={addPast} data-testid="button-add-past"><Plus size={14} /> Add</button>
          </div>
          <p className="xs muted">Each person logs only their own time, up to 16 hours at once.</p>
        </Modal>
      )}
      {panel === "member" && (
        <Modal title="Add a teammate" onClose={() => setPanel("")}>
          <form className="stack-sm" onSubmit={async (e) => { e.preventDefault(); if (await send("POST", "/api/admin/members", member, "Teammate added. They see this page next time they sign in.")) { setMember({ name: "", email: "" }); setPanel(""); } }}>
            <input className="input" value={member.name} onChange={(e) => setMember({ ...member, name: e.target.value })} placeholder="Name" aria-label="Teammate name" data-testid="input-member-name" />
            <input className="input" type="email" value={member.email} onChange={(e) => setMember({ ...member, email: e.target.value })} placeholder="Email they sign in with" aria-label="Teammate email" data-testid="input-member-email" />
            <button className="btn btn-primary btn-sm" disabled={!member.email.includes("@")} data-testid="button-add-teammate"><Plus size={15} /> Add teammate</button>
            <p className="xs muted">Everyone here can open this dashboard and sees the same board, calendar, hours and activity.</p>
          </form>
        </Modal>
      )}
      {panel === "entries" && (
        <Modal title="Time entries" onClose={() => setPanel("")} wide>
          <div className="adm-list">
            <More items={d.entries} render={(e) => (
              <div key={e.id} className="adm-row">
                <Avatar m={who(e.member)} size={26} />
                <div className="grow stack-sm" style={{ gap: 2 }}>
                  <span className="small"><b>{nameOf(e.member)}</b>: {when(e.start_at)} to {e.end_at ? when(e.end_at) : <span className="pass">still working</span>}{e.end_at && <span className="muted"> · {((+new Date(e.end_at) - +new Date(e.start_at)) / 3600_000).toFixed(1)} h</span>}{e.source === "auto" && <span className="muted" title="Estimated from commits, PRs and Claude threads (docs/ai/hours). Clocked time always wins."> · auto, estimated</span>}</span>
                  {e.note && <span className="xs muted">{e.source === "pr" ? <a href={`https://github.com/DilanDimel/Remy/pull/${e.ref?.replace("pr:", "")}`} target="_blank" rel="noreferrer">{e.note}</a> : e.note}{e.source === "pr" && <> (from PR{e.ai_cost ? `, $${e.ai_cost.toFixed(2)} AI` : ""})</>}</span>}
                </div>
                {e.member === d.me && e.end_at && e.source !== "auto" && <button className="icon-btn" onClick={() => send("DELETE", `/api/admin/hours/${e.id}`, undefined, "Entry removed")} aria-label="Remove this entry" data-testid={`button-remove-entry-${e.id}`}><Trash2 size={14} /></button>}
              </div>
            )} />
            {!d.entries.length && <p className="small muted">No hours logged yet.</p>}
          </div>
        </Modal>
      )}
      {panel === "activity" && (
        <Modal title="All activity" onClose={() => setPanel("")} wide>
          <div className="adm-list">
            <More items={d.activity} render={(a) => (
              <div key={a.id} className="adm-row">
                <Avatar m={who(a.actor)} size={30} />
                <div className="grow stack-sm" style={{ gap: 2 }}><span className="small"><b>{nameOf(a.actor)}</b> {a.action.toLowerCase()}{a.detail ? <>: <span className="muted">{pretty(a.detail)}</span></> : null}</span><span className="xs muted">{ago(a.at)}</span></div>
              </div>
            )} />
          </div>
        </Modal>
      )}
    </div>
  );
}
/** Long dashboard lists show 20 at a time (Nov 23 PM review: Activity ran 5,300 px). */
function More<T>({ items, render, step = 20 }: { items: T[]; render: (x: T) => ReactNode; step?: number }) {
  const [n, setN] = useState(step);
  return <>{items.slice(0, n).map(render)}{items.length > n && <button className="btn btn-ghost btn-sm" style={{ justifySelf: "start" }} onClick={() => setN(n + step)} data-testid="button-show-more">Show {Math.min(step, items.length - n)} more</button>}</>;
}

/** Team & hours has two views: hours worked (building Remy) and Using Remy (using it like a student). */
function UseSwitch({ use }: { use: boolean }) {
  return (
    <div className="seg ou-seg" role="group" aria-label="Team view">
      <button aria-pressed={!use} onClick={() => go("/admin?tab=team")} data-testid="button-view-hours">Hours worked</button>
      <button aria-pressed={use} onClick={() => go("/admin?tab=team&view=use")} data-testid="button-view-use">Using Remy</button>
    </div>
  );
}

const hm = (min: number) => (min < 60 ? `${min} min` : `${(min / 60).toFixed(1)} h`);
const hmLong = (min: number) => (min < 60 ? `${min} m` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} m` : ""}`);
const DEVICE_NAME: Record<string, string> = { desktop: "on a computer", phone: "on a phone", app: "in the app" };

/** Using Remy (server/platform/presence.ts): each owner's own use of Remy, same rules for everyone, never students. */
function UsingRemy() {
  const { query } = useRoute();
  const [d] = useLoad<OwnerActivity>("/api/admin/activity");
  if (!d) return <div className="row"><Spinner /> Loading…</div>;
  const ppl = d.people;
  const daysUsed = (p: OwnerUse) => p.perDay.filter(Boolean).length;
  const sel = ppl.find((p) => p.email === query.get("person")) || ppl.find((p) => p.me) || ppl[0];
  const total = ppl.reduce((x, p) => x + p.minutes, 0);
  const met = ppl.filter((p) => daysUsed(p) >= d.goalDays).length;
  const topAreas = Object.entries(ppl.flatMap((p) => p.areas).reduce((o, a) => ((o[a.name] = (o[a.name] || 0) + a.minutes), o), {} as Record<string, number>)).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([n]) => n);
  const line = !total ? "Nobody has used Remy yet this week." : `${met} of ${ppl.length} owners used Remy on ${d.goalDays}+ days this week.`;
  const after = total ? ` ${hm(total)} together${topAreas.length ? `; most on ${topAreas.join(" and ")}` : ""}.` : " Counting starts as soon as owners open Remy.";
  const byDay = d.days.map((_, i) => ppl.reduce((x, p) => x + p.perDay[i], 0));
  const dayTop = Math.max(1, ...byDay), selTop = Math.max(1, ...(sel?.perDay || [])), areaTop = Math.max(1, ...(sel?.areas.map((a) => a.minutes) || []));
  const short = (k: string, i: number) => (i === 6 ? "Today" : day(k).split(",")[0]);
  const seen = (p: OwnerUse) => (!p.lastSeen ? "Not seen yet" : Date.now() - +new Date(p.lastSeen) < 3 * 60_000 ? "Online now" : `Last seen ${ago(p.lastSeen)}`);
  const devBar = (p: OwnerUse) => {
    const all = Math.max(1, p.minutes);
    return <span className="ou-dev" role="img" aria-label={`${p.name}: computer ${p.devices.desktop} min, phone ${p.devices.phone} min, app ${p.devices.app} min`}><i style={{ width: `${(100 * p.devices.desktop) / all}%` }} /><i style={{ width: `${(100 * p.devices.phone) / all}%` }} /><i style={{ width: `${(100 * p.devices.app) / all}%` }} /></span>;
  };
  const change = (p: OwnerUse) => { const x = p.minutes - p.prevMinutes; return <span className={"xs ou-chg " + (x > 0 ? "pass" : x < 0 ? "bad" : "muted")}>{x > 0 ? "▲" : x < 0 ? "▼" : "="} {x ? hm(Math.abs(x)) : "same"}</span>; };
  const wTop = Math.max(1, ...ppl.flatMap((p) => p.weeks));
  return (
    <div className="adm2 adm2-full adm2-fixed ou-view">
      <div className="adm-head">
        <div><h1 className="adm-hello">Team &amp; hours</h1><p className="adm2-say"><b>{line}</b>{after}</p></div>
        <UseSwitch use />
      </div>
      <div className="adm2-row adm2-row-sys">
        <section className="adm2-card" data-testid="use-everyone">
          <div className="adm2-h"><h3>Who uses Remy</h3><span className="xs muted ou-legend">{day(d.days[0]).split(", ").slice(1).join(" ")} to today · <i className="ou-k0" />Computer <i className="ou-k1" />Phone <i className="ou-k2" />App</span></div>
          <div className="ou-people">
            <div className="ou-row ou-th xs muted" aria-hidden><span /><span>Owner</span><span>Active</span><span>Days used</span><span className="ou-wide">Where</span><span className="ou-wide ou-areas">Most time on</span><span className="ou-wide">8 weeks</span><span>Change</span></div>
            {ppl.map((p) => (
              <button key={p.email} className="ou-row" aria-pressed={p.email === sel?.email} onClick={() => { go(`/admin?tab=team&view=use&person=${encodeURIComponent(p.email)}`); if (matchMedia("(max-width: 1199px)").matches) setTimeout(() => document.querySelector(".ou-detail")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }} data-testid={`use-${p.email.split("@")[0]}`}>
                <Avatar m={{ email: p.email, name: p.name, founder: false, addedBy: "", addedAt: null }} size={32} />
                <span className="adm2-pn"><b>{p.name}</b><small className={seen(p) === "Online now" ? "pass" : ""}>{seen(p)}</small></span>
                <b className="adm2-num">{hm(p.minutes)}</b>
                <span className="ou-days" role="img" aria-label={`${p.name} used Remy on ${daysUsed(p)} of the last 7 days`}>{p.perDay.map((m, i) => <i key={i} className={m ? "on" : ""} />)}<small className={daysUsed(p) >= d.goalDays ? "pass" : "muted"}>{daysUsed(p)} of 7{daysUsed(p) >= d.goalDays ? " ✓" : ""}</small></span>
                <span className="ou-wide">{devBar(p)}</span>
                <span className="ou-wide xs muted ou-areas">{p.areas.slice(0, 2).map((a) => a.name.replace("Owners' dashboard", "Dashboard")).join(", ") || "–"}</span>
                <span className="ou-wide adm2-mini" aria-hidden>{p.weeks.map((w, i) => <i key={i} className={w ? (i === 7 ? "ou-now" : "") : "z"} style={{ height: `${Math.max(2, (w / wTop) * 22)}px` }} />)}</span>
                {change(p)}
              </button>
            ))}
          </div>
          <div className="adm2-h adm2-push ou-byday"><h3>Team, by day</h3><span className="xs muted">active time, all owners</span></div>
          <div className="adm2-cols ou-byday" role="img" aria-label={`Team active time: ${d.days.map((k, i) => `${day(k)} ${hm(byDay[i])}`).join(", ")}`}>
            {d.days.map((k, i) => <div key={k}><small className="adm2-colv">{byDay[i] ? hm(byDay[i]) : ""}</small><i className={i === 6 ? "over" : ""} style={{ height: `${Math.max(2, (byDay[i] / dayTop) * 64)}px` }} /><small>{short(k, i)}</small></div>)}
          </div>
          <p className="adm2-foot xs"><span><b>Same rules for everyone. Goal: {d.goalDays} days a week.</b> Counts only while Remy is on screen and in use. No recordings, no typing, never students.</span></p>
        </section>
        {sel && (
          <section className="adm2-card ou-detail" data-testid="use-detail">
            <div className="adm2-h"><span className="row" style={{ gap: 10 }}><Avatar m={{ email: sel.email, name: sel.name, founder: false, addedBy: "", addedAt: null }} size={36} /><span className="adm2-pn"><b>{sel.name}</b><small>{seen(sel)}{sel.lastDevice && sel.lastSeen ? `, ${DEVICE_NAME[sel.lastDevice] || ""}` : ""}</small></span></span><span className="xs muted">last 7 days</span></div>
            <div className="adm2-nums ou-nums"><div><b>{hm(sel.minutes)}</b><span>active time</span></div><div><b>{sel.visits}</b><span>visits</span></div><div><b>{sel.visits ? hm(Math.round(sel.minutes / sel.visits)) : "–"}</b><span>per visit</span></div></div>
            <div className="adm2-cols ou-selcols" role="img" aria-label={`${sel.name} per day: ${d.days.map((k, i) => `${day(k)} ${hm(sel.perDay[i])}`).join(", ")}`}>
              {d.days.map((k, i) => <div key={k}><i className={i === 6 ? "over" : ""} style={{ height: `${Math.max(2, (sel.perDay[i] / selTop) * 56)}px` }} /><small>{short(k, i)}</small></div>)}
            </div>
            <h4 className="ou-sh">Most time on</h4>
            <div className="adm2-bars">{sel.areas.slice(0, 5).map((a) => <div key={a.name} className="adm2-bar ou-bar"><span>{a.name}</span><div><i style={{ width: `${(100 * a.minutes) / areaTop}%` }} /></div><b>{hmLong(a.minutes)}</b></div>)}{!sel.areas.length && <span className="xs muted">Nothing this week yet.</span>}</div>
            {sel.did.length > 0 && <><h4 className="ou-sh">Did this week</h4><div className="ou-chips">{sel.did.slice(0, 5).map((x) => <span key={x.label}><b>{x.n}</b> {x.label}</span>)}</div></>}
            {sel.notOpened.length > 0 && <><h4 className="ou-sh">Not opened in 30 days</h4><div className="ou-chips ou-no">{sel.notOpened.slice(0, 5).map((x) => <span key={x}>{x}</span>)}</div></>}
            <h4 className="ou-sh">Like a student vs. owners' dashboard</h4>
            <span className="ou-split" aria-hidden><i style={{ width: `${sel.minutes ? (100 * (sel.minutes - sel.dashboard)) / sel.minutes : 0}%` }} /><i style={{ width: `${sel.minutes ? (100 * sel.dashboard) / sel.minutes : 0}%` }} /></span>
            <span className="xs muted">Like a student {hm(sel.minutes - sel.dashboard)} · Dashboard {hm(sel.dashboard)}</span>
          </section>
        )}
      </div>
    </div>
  );
}
