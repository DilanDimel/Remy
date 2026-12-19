import { EmailBlocked } from "../components/EmailBlocked";
import { LOOKS, getLook, setLook } from "@/lib/look";
import { JOB_VIEWS, getJobView, setJobView } from "@/lib/jobView";
import { TryNewSwitch } from "../components/TryNew";
import { useEffect, useState } from "react";
import { Bell, Check, Clock, Download, Info, Lock, LogOut, Mic, Palette, Pencil, Plus, Trash2, Upload, UserRound } from "lucide-react";
import { ALL_PATHS, type MemoryFact, type Profile, type Workspace } from "@shared/types";
import { api, download, fmtDate, rid, useOwnerView, useOwnersOnly, useStore } from "../lib/store";
import { useAccess } from "../components/ComingSoon";
import { LinkedInGuide } from "../components/LinkedInGuide";
import Rewards from "./Rewards";
import { ACHIEVEMENTS, achievementsOf } from "@shared/achievements";
import { AskCard, useAsks } from "../components/RemyAsk";
import { KnowsMore } from "./Knows";
import { go } from "../lib/router";
import { Modal, PageHead, RemyNext, StatusChip } from "../components/common";
import { FieldControl, PROFILE_FIELDS, ProfileForm } from "./Onboarding";
import { yearOptions } from "@shared/setupDefaults";
import { nameConcern } from "@shared/junk";
import { useGoogleButton } from "./Welcome";
import { ProfileImport } from "../components/Uploaders";
import { GoogleCalendarCard } from "../components/GoogleCalendar";
import { atTcu, offerSchoolEmail, schoolVerified, SchoolVerify } from "../components/SchoolVerify";
import { useGoogleCalendar } from "../components/GoogleCalendar";
import { Avatar } from "../components/ProfilePhoto";
import { ConflictChoice } from "../components/ConflictChoice";
import { ThemeChoice } from "../components/ThemeToggle";
import { splitQA } from "@shared/remyAsks";
import { NotesConnect, useMeetingsOpen, useNotesOn } from "../components/MeetingNotes";
import { CareerTime } from "../components/CareerTime";
import { ProfilePhoto } from "../components/ProfilePhoto";
import { knownName } from "@shared/names";
import { LanguageCard } from "../components/LanguageChoice";
import { useT } from "../lib/i18n";

type Tab = "profile" | "sources" | "memory" | "achievements" | "settings" | "data";

export default function Accounts({ query }: { query: URLSearchParams }) {
  const { ws } = useStore();
  const owner = useOwnerView();
  const waiting = ws!.memory.filter((m) => m.status === "suggested").length;
  const t = useT();
  const access = useAccess();
  const achv = access("rewards") === "open" && access("simple") === "open";
  const knowsOpen = access("knows") === "open"; // Dec 12: What Remy knows and AI memory are one tab (owners first) // Simpler Remy: Achievements live here (Dilan, Dec 4)
  const asked = (query.get("tab") as Tab) || "profile";
  const tab = asked === "achievements" && !achv ? "profile" : asked; // no Achievements yet (feature not released): Profile, never a blank page
  const say = ownerSay(tab, ws!);
  // Phones: the tab row scrolls sideways, so bring the open tab (e.g. Achievements from a pop-up) into view.
  useEffect(() => {
    const show = () => {
      const b = document.querySelector<HTMLElement>(`[data-testid="tab-accounts-${tab}"]`), row = b?.parentElement;
      if (b && row && row.scrollWidth > row.clientWidth) row.scrollLeft += b.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - b.offsetWidth) / 2;
    };
    show();
    const late = setTimeout(show, 500); // shortcut: again once fonts and phone styles have settled the row's width
    return () => clearTimeout(late);
  }, [tab, owner]);
  const tabs = (
      <div className="tabs" role="tablist">
        {([["profile", "Profile"], ["sources", "Connected sources"], ["memory", knowsOpen ? "What Remy knows" : "AI memory"], ...(achv ? [["achievements", "Achievements"]] : []), ["settings", "Appearance & alerts"], ["data", "Account & data"]] as [Tab, string][]).map(([k, l]) => (
          <button key={k} role="tab" className="tab" aria-selected={tab === k} onClick={() => go(`/accounts?tab=${k}`)} data-testid={`tab-accounts-${k}`}>{t(l)}{owner && k === "memory" && waiting > 0 && <span className="ac-count" data-testid="count-memory-waiting">{waiting}</span>}</button>
        ))}
      </div>
  );
  if (owner) return (
    <div className="ac">
      <TryNewSwitch />
      <PageHead hue="acct" icon={<UserRound />} title={t("Account")} line={<p className="op-say ac-say" data-testid="text-account-say"><b>{say[0]}</b> {say[1]}</p>} />
      {tabs}
      {tab === "profile" && <OwnerProfile />}
      {tab === "sources" && <OwnerSources />}
      {tab === "memory" && <OwnerMemory />}
      {tab === "memory" && knowsOpen && <KnowsMore />}
      {tab === "achievements" && achv && <Rewards bare />}
      {tab === "settings" && <OwnerSettings />}
      {tab === "data" && <OwnerData />}
    </div>
  );
  return (
    <>
      <TryNewSwitch />
      <PageHead hue="acct" icon={<UserRound />} title="Account" line={<p className="hide-phone">See exactly what Remy knows, where it came from, and change or delete it.</p>} />
      {tabs}
      {tab === "profile" && <div className="card card-pad stack"><ProfilePhoto initials={(ws!.profile.preferredName || knownName(ws!) || "S").split(/\s+/).map((x: string) => x[0]).slice(0, 2).join("").toUpperCase()} /><p className="xs muted">Changes here update fit and recommendations. Approved application documents are never rewritten — they're marked for your review instead.</p><ProfileForm /></div>}
      {tab === "sources" && <Sources />}
      {tab === "memory" && <Memory />}
      {tab === "memory" && knowsOpen && <KnowsMore />}
      {tab === "achievements" && achv && <Rewards bare />}
      {tab === "settings" && <Settings />}
      {tab === "data" && <Data />}
    </>
  );
}

const OWNER_SOURCES = ["Resume", "LinkedIn"];

function Sources() {
  const { ws, config, me } = useStore();
  const w = ws!;
  const ownerView = useOwnerView();
  const [open, setOpen] = useState("");
  const signedIn = me?.kind === "google" || me?.kind === "supabase";
  const linkedin = w.imports.find((i) => /linkedin/i.test(i.kind));
  const handshake = w.imports.find((i) => /handshake/i.test(i.kind));
  const stellic = w.imports.find((i) => /stellic|tcu|degree/i.test(i.kind));
  // Each row says what's actually connected right now; "chip" overrides the status wording.
  const rows: { name: string; status: any; chip?: string; label: string; detail: string; importKind?: string }[] = [
    { name: "Resume", status: w.resume ? "Student provided" : "Needs setup", chip: w.resume ? "Added" : "Not added", label: w.resume ? `${w.resume.fileName} · ${fmtDate(w.resume.uploadedAt)}` : "Not uploaded yet", detail: "Your evidence base. Replace it anytime in Resume/CV." },
    { name: "LinkedIn", status: linkedin ? "Student provided" : "Needs setup", chip: linkedin ? "Added" : "Not added", label: linkedin ? `${linkedin.fileName} · ${fmtDate(linkedin.at)}` : "Upload your profile PDF (Resources → Save to PDF on LinkedIn)", detail: "LinkedIn doesn't let apps read profiles directly, so Remy uses the PDF you download.", importKind: "LinkedIn profile (PDF)" },
    { name: "Handshake", status: handshake ? "Student provided" : "Needs setup", chip: handshake ? "Added" : "Not added", label: handshake ? `${handshake.fileName} · ${fmtDate(handshake.at)}` : "Paste your Handshake profile or a posting", detail: "Handshake requires your login; Remy never asks for it.", importKind: "Handshake" },
    // Stellic is TCU's degree-planning tool; everyone else pastes their plan from their own school's tool.
    atTcu(me)
      ? { name: "Stellic / TCU academic", status: stellic ? "Student provided" : "Needs setup", chip: stellic ? "Added" : "Not added", label: stellic ? `${stellic.fileName} · ${fmtDate(stellic.at)}` : "Paste your degree plan from Stellic", detail: "Requirements must come from your advisor and official tools.", importKind: "Stellic / degree plan" }
      : { name: "Degree plan", status: stellic ? "Student provided" : "Needs setup", chip: stellic ? "Added" : "Not added", label: stellic ? `${stellic.fileName} · ${fmtDate(stellic.at)}` : "Paste your plan from your school's degree-planning tool", detail: "Requirements must come from your advisor and official tools.", importKind: "Degree plan" },
    // Proof the student already has: added as suggested facts they approve one by one.
    ...([
      ["Volunteer hours", "GivePulse / volunteer record", "Upload your GivePulse impact transcript (PDF) or paste your service hours", "Verified hours and organizations, for your resume and LinkedIn Volunteering."],
      ["Certificates", "Certificate", "Upload a certificate PDF or paste its text", "Name, issuer and date, so LinkedIn Licenses & certifications and your resume match."],
      ["Unofficial transcript", "Unofficial transcript", "Upload your unofficial transcript (PDF) or paste it", "Courses and honors you choose to keep. Nothing is added until you approve it."],
    ] as const).map(([name, kind, todo, detail]) => {
      const done = w.imports.find((i) => i.kind === kind);
      return { name, status: done ? "Student provided" : "Needs setup", chip: done ? "Added" : "Not added", label: done ? `${done.fileName} · ${fmtDate(done.at)}` : todo, detail, importKind: kind };
    }),
  ].filter((r) => !ownerView || OWNER_SOURCES.includes(r.name));
  // Owners (Nov 22, Dilan): imports students never use or Remy can't really do are gone; the transcript moved to setup.

  return (
    <div className="stack">
      <GoogleCalendarCard />
      <SchoolVerify />
      {rows.map((r) => (
        <div key={r.name} className="stack-sm">
          <div className="source-row" data-testid="row-source">
            <div style={{ flex: 1 }}>
              <div className="row"><strong className="small">{r.name}</strong><StatusChip label={r.status}>{r.chip}</StatusChip></div>
              <div className="small">{r.label}</div>
              <div className="xs muted">{r.detail}</div>
            </div>
            {r.importKind && <button className="btn btn-secondary btn-sm" onClick={() => setOpen(open === r.name ? "" : r.name)}>{open === r.name ? "Close" : "Import"}</button>}
          </div>
          {open === r.name && r.importKind && <ProfileImport kind={r.importKind} hint="Facts found here are added as suggestions for you to approve in AI memory." onDone={() => { setOpen(""); go("/accounts?tab=memory"); }} />}
        </div>
      ))}
      {w.imports.length > 0 && (
        <details className="card card-pad stack-sm">
          <summary className="small" style={{ cursor: "pointer" }}><b>Import history</b> <span className="muted">({w.imports.length})</span></summary>
          {w.imports.map((i) => <div key={i.id} className="small">{fmtDate(i.at)} · <strong>{i.kind}</strong> · {i.fileName}{i.factsAdded ? ` · ${i.factsAdded} fact(s) suggested` : ""}</div>)}
        </details>
      )}
    </div>
  );
}

const CATS: MemoryFact["category"][] = ["background", "goal", "preference", "skill", "experience", "constraint", "other"];

function Memory() {
  const { ws, save, run } = useStore();
  const w = ws!;
  const [edit, setEdit] = useState<MemoryFact | null>(null);
  const put = (list: MemoryFact[], msg?: string) => run(() => save("memory", list), msg);
  const suggested = w.memory.filter((m) => m.status === "suggested");
  const approved = w.memory.filter((m) => m.status === "approved");
  return (
    <div className="stack">
      <div className="notice small"><div>Remy uses <strong>facts</strong> — not your chat history — when drafting and recommending, and its claim checker treats them as true. Answers you typed yourself (in setup, interview stories or while tailoring) are saved here automatically because they're your own words. If one isn't right anymore, edit or delete it.</div></div>
      {suggested.length > 0 && (
        <div className="card card-pad stack-sm">
          <h3>Waiting for your approval · {suggested.length}</h3>
          {suggested.map((m) => (
            <div key={m.id} className="item">
              <div className="item-main stack-sm"><div><span className="small">{m.text}</span><div className="why">{m.source}</div></div>{m.conflict && <ConflictChoice fact={m} />}</div>
              {!m.conflict && <button className="btn btn-primary btn-sm" onClick={() => put(w.memory.map((x) => (x.id === m.id ? { ...x, status: "approved" } : x)), "Approved")} data-testid="button-approve-memory"><Check size={14} /> Approve</button>}
              <button className="icon-btn" onClick={() => put(w.memory.filter((x) => x.id !== m.id), "Removed")} aria-label="Delete"><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
      )}
      <div className="card card-pad stack-sm mem-card">
        <div className="row-between"><h3>Approved facts · {approved.length}</h3><button className="btn btn-secondary btn-sm" onClick={() => setEdit({ id: rid("f"), text: "", category: "other", source: "Added by you", status: "approved", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() })} data-testid="button-add-memory">Add a fact</button></div>
        {approved.length ? approved.map((m) => (
          <div key={m.id} className="item" data-testid="row-memory">
            <div className="item-main"><span className="small">{m.text}</span><div className="why"><span className="chip chip-plain">{m.category}</span> {m.source} · {fmtDate(m.updatedAt)}</div></div>
            <button className="icon-btn" onClick={() => setEdit(m)} aria-label="Edit"><Pencil size={15} /></button>
            <button className="icon-btn" onClick={() => put(w.memory.filter((x) => x.id !== m.id), "Forgotten")} aria-label="Delete" data-testid="button-delete-memory"><Trash2 size={15} /></button>
          </div>
        )) : <span className="small muted">Nothing yet. Answers from onboarding, facts you approve from imports, and things you tell Remy to remember appear here.</span>}
      </div>
      {edit && (
        <Modal title={w.memory.some((x) => x.id === edit.id) ? "Edit fact" : "Add a fact"} onClose={() => setEdit(null)}>
          <label className="field"><span>Fact</span><textarea className="textarea" value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} data-testid="input-memory-text" /></label>
          <label className="field"><span>Category</span><select className="select" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value as MemoryFact["category"] })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
          <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn btn-primary" disabled={!edit.text.trim()} onClick={async () => { await put(w.memory.some((x) => x.id === edit.id) ? w.memory.map((x) => (x.id === edit.id ? edit : x)) : [...w.memory, edit], "Saved"); setEdit(null); }} data-testid="button-save-memory">Save</button></div>
        </Modal>
      )}
    </div>
  );
}

function Settings() {
  const { ws, save } = useStore();
  const ownerView = useOwnerView(); // match emails: redesign stage 5, owners first
  const s = ws!.settings;
  const toggle = (k: keyof typeof s.notify) => save("settings", { notify: { ...s.notify, [k]: !s.notify[k] } });
  return (
    <div className="grid-2 acc-settings" style={{ alignItems: "start" }}>
      <LanguageCard />
      <div className="card card-pad stack">
        <h3>Theme</h3>
        <ThemeChoice />
        <p className="xs muted">Match my device follows your phone or computer. The sun and moon button switches straight between light and dark.</p>
        <h3>Weekly career time</h3>
        <CareerTime compact />
        <h3>Assistant</h3>
        <label className="row small"><input type="checkbox" checked={s.assistantOpen} onChange={() => save("settings", { assistantOpen: !s.assistantOpen })} /> Keep Remy open (you can always minimize him from his panel)</label>
      </div>
      <div className="card card-pad stack">
        <h3>Reminders</h3>
        <EmailBlocked />
        <p className="xs muted">Emails go to your application email (or your sign-in email). Guest accounts don't get emails.</p>
        {([["deadlines", "Deadline reminder emails (3 days before and on the day)"], ["weeklyPlan", "Weekly digest email: new openings and deadlines, on your career-time day"]] as const).map(([k, l]) => (
          <label key={k} className="row small"><input type="checkbox" checked={s.notify[k]} onChange={() => toggle(k)} data-testid={`toggle-${k}`} /> {l}</label>
        ))}
        {ownerView && (
          <label className="field">
            <span>Emails about a new opening that fits you, with a Yes button that starts tailoring</span>
            <select className="select" value={s.nudges || "weekly"} onChange={(e) => save("settings", { nudges: e.target.value as "daily" | "weekly" | "off" })} data-testid="select-nudges">
              <option value="daily">At most once a day</option>
              <option value="weekly">At most once a week</option>
              <option value="off">Off</option>
            </select>
          </label>
        )}
        {ownerView && <UrgentTexts />}
      </div>
    </div>
  );
}

/** Opt-in texts for urgent deadlines. The number is saved only when texts are on (or to remove it): typing one
 *  with texts off keeps it on this screen until they tick the box (legal audit, Nov 24). */
function UrgentTexts() {
  const { ws, save, toast, config } = useStore();
  const owner = useOwnersOnly();
  const t = ws!.settings.texts || { on: false, phone: "" };
  const [phone, setPhone] = useState(t.phone);
  const [adding, setAdding] = useState(false);
  const valid = (p: string) => { const d = p.replace(/\D/g, ""); return /^1?[2-9]\d{2}[2-9]\d{6}$/.test(d); };
  const keep = (next: { on: boolean; phone: string }) => {
    if (next.on && !valid(next.phone)) { setAdding(true); toast("Add a US phone number first, like (555) 555-0123.", true); return; }
    save("settings", { texts: next });
  };
  // Only offered when texts really go out (Dec 12: production has no text sender, so the switch promised texts that
  // never came). Anyone who already turned them on still sees it, to turn it off; owners see it in test mode.
  if (!config?.texts && !t.on && !owner) return null;
  return (
    <div className="stack-sm" data-testid="urgent-texts">
      <div className="ac-set-row"><div><b>Text me about closing deadlines</b><small>When an application closes today or tomorrow, at most one text a day{!config?.texts ? " · test mode: nothing is sent yet" : ""}</small></div>
        <Switch on={t.on} onChange={() => (t.on ? keep({ on: false, phone }) : valid(phone) ? keep({ on: true, phone }) : setAdding(true))} label="Text me about closing deadlines" testid="toggle-texts" /></div>
      {(t.on || adding || phone) && <>
        <input className="input" type="tel" inputMode="tel" autoComplete="tel" placeholder="Your US mobile number" aria-label="Phone number for urgent texts" value={phone} autoFocus={adding && !t.on}
          onChange={(e) => setPhone(e.target.value)} onBlur={() => { if (phone !== t.phone && (phone === "" || valid(phone))) keep({ on: (t.on || adding) && phone !== "", phone }); }} data-testid="input-text-phone" />
        {phone && !valid(phone) && <span className="xs bad">Use a US number with area code.</span>}
      </>}
    </div>
  );
}

function Data() {
  const { ws, me, config, setSession, setWs, run, toast, refresh } = useStore();
  const owner = useOwnerView();
  const [confirm, setConfirm] = useState(false);
  const google = useGoogleButton(async (credential) => {
    const r = await run(() => api("POST", "/api/auth/google", { credential }), "Signed in with Google");
    if (r) setSession(r.me, r.workspace);
  });
  const signOut = async () => { await run(() => api("POST", "/api/auth/logout")); await refresh(); };
  return (
    <div className="grid-2" style={{ alignItems: "start" }}>
      <div className="card card-pad stack">
        <h3>Account</h3>
        <dl className="kv">
          {/* Owners (Nov 23 PM review): "Signed in (email)" then "Email: email" said it twice; dates read "Nov 23, 2026, 2:38 PM" like the rest of Remy. */}
          <dt>Type</dt><dd>{me?.kind === "supabase" ? (owner ? "Signed in with email" : `Signed in (${me.email})`) : me?.kind === "google" ? "Google account" : me?.kind === "visitor" ? "Private preview workspace (this browser)" : "Demo workspace (this browser)"}</dd>
          {me?.email && <><dt>Email</dt><dd>{me.email}</dd></>}
          <dt>Last saved</dt><dd>{owner ? new Date(ws!.updatedAt).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : new Date(ws!.updatedAt).toLocaleString()}</dd>
        </dl>
        {(me?.kind === "guest" || me?.kind === "visitor") && <span className="small muted">You're using a demo account. Sign out, then sign in with Google or email on the home page to keep your work across devices.</span>}
        {(me?.kind === "google" || me?.kind === "supabase" || me?.kind === "guest") && <div><button className="btn btn-secondary btn-sm" onClick={signOut} data-testid="button-sign-out"><LogOut size={14} /> Sign out</button></div>}
      </div>
      <div className="card card-pad stack">
        <h3>Your data</h3>
        <p className="small muted">Your workspace is stored on the Remy server and only returned to your own session. Other visitors can't see it.</p>
        <div className="row">
          <button className="btn btn-secondary btn-sm" onClick={() => download("/api/export/data", "remy-my-data.json").catch((e) => toast(e.message, true))} data-testid="button-export-data"><Download size={14} /> Download my data</button>
          <button className="btn btn-danger btn-sm" onClick={() => setConfirm(true)} data-testid="button-delete-data"><Trash2 size={14} /> Delete everything</button>
        </div>
        <p className="xs muted"><a href="/policies">Privacy & terms</a> · <a href="/about">About Remy</a></p>
        <details>
        <summary className="small" style={{ cursor: "pointer", marginTop: 8 }}><b>AI activity</b> <span className="muted">(technical log)</span></summary>
        <div className="stack-sm" style={{ maxHeight: 240, overflow: "auto", marginTop: 6 }}>
          {ws!.aiLog.length ? [...ws!.aiLog].reverse().slice(0, 40).map((l) => <div key={l.id} className="xs"><span className={l.ok ? "pass" : "fail"}>●</span> {new Date(l.at).toLocaleString()} · {l.purpose} · {(l.ms / 1000).toFixed(1)}s{l.note ? ` · ${l.note}` : ""}</div>) : <span className="xs muted">No AI calls yet.</span>}
        </div>
        </details>
      </div>
      {confirm && <DeleteModal onClose={() => setConfirm(false)} />}
    </div>
  );
}

// ---------- Owners (Nov 24, Dilan approved the account-settings-v2 mockups): the same look as the redesigned pages ----------

const initialsOf = (w: Workspace) => (w.profile.preferredName || knownName(w) || "S").split(/\s+/).map((x: string) => x[0]).slice(0, 2).join("").toUpperCase();
/** Fields the profile meter counts: the ones Remy uses to pick and tailor openings. */
const MEASURED: (keyof Workspace["profile"])[] = ["path", "goal", "name", "preferredName", "applicationEmail", "school", "major", "classYear", "graduation", "location", "targetRoles", "regions", "opportunityTypes"]; // workAuth is optional: never nudged (legal audit)
/** How Remy's nudge names a missing field. */
const NUDGE: Partial<Record<keyof Workspace["profile"], string>> = { path: "where you are right now", goal: "what you're working toward", name: "your full name", preferredName: "what I should call you", applicationEmail: "your application email", school: "your school", major: "your major", classYear: "your class year", graduation: "when you graduate", location: "where you live", targetRoles: "roles you're curious about", regions: "where I should look", opportunityTypes: "the kinds of openings you want", workAuth: "your work authorization" };
const shortDate = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const pathLabel = (v: string) => ALL_PATHS.find(([k]) => k === v)?.[1] || "";

/** Remy's line under "Account": a bold fact about this tab, then why it matters. */
export function ownerSay(tab: Tab, w: Workspace): [string, string] {
  if (tab === "sources") {
    const n = [!!w.resume, w.imports.some((i) => /linkedin/i.test(i.kind))].filter(Boolean).length;
    return w.resume ? [`${n} of 2 files added.`, "Remy works from what you add here, nothing else."] : ["Your resume isn't here yet.", "It's the one Remy needs most."];
  }
  if (tab === "memory") {
    const n = w.memory.filter((m) => m.status === "approved").length;
    return [`${n} ${n === 1 ? "thing" : "things"} Remy knows about you.`, "He only uses facts you approved, never your chat history."];
  }
  if (tab === "settings") {
    const s = w.settings;
    const on = [s.notify.deadlines && "deadline reminders", s.notify.weeklyPlan && "a weekly digest", (s.nudges || "weekly") !== "off" && "openings that fit"].filter(Boolean) as string[];
    return on.length ? [`Remy emails you about ${on.join(", ").replace(/, ([^,]*)$/, " and $1")}.`, "Change any of it below."] : ["Remy won't email you.", "Turn reminders back on below whenever you like."];
  }
  if (tab === "achievements") {
    const n = achievementsOf(w).filter((a) => a.earned).length;
    return [`${n} of ${ACHIEVEMENTS.length} achievements earned.`, "Real steps in your search. Some earn Remy a new outfit."];
  }
  if (tab === "data") return ["Your data is yours.", "Download it or delete it anytime."];
  return ["Remy picks openings from this page.", "The more he knows, the better your matches."];
}

function OwnerProfile() {
  const { ws, save, run } = useStore();
  const w = ws!;
  const p = w.profile;
  // Editing one answer opens a box right where it sits (Dilan, Dec 12: tapping one pencil used to swap the whole page
  // for a 25-box form). Enter or Save keeps it, Esc or Cancel puts it back.
  // ?edit=targetRoles opens that answer (Jobs' "Change" lands on the thing it changes, not the top of the page).
  const [editK, setEditK] = useState<keyof Profile | null>(() => { const k = new URLSearchParams(location.search).get("edit") as keyof Profile; return k && k in p ? k : null; });
  const [draft, setDraft] = useState<Profile>(p);
  const open = (k: keyof Profile) => { setDraft(w.profile); setEditK(k); };
  const close = () => setEditK(null);
  const keep = async () => {
    if (!editK) return;
    if (String(draft[editK] ?? "") === String(w.profile[editK] ?? "")) return close();
    const r = await run(() => save("profile", { ...w.profile, [editK]: draft[editK] }), "Saved");
    if (r) close();
  };
  const filled = MEASURED.filter((k) => String(p[k] || "").trim()).length;
  const missing = MEASURED.find((k) => !String(p[k] || "").trim());
  const label = (k: keyof typeof p) => PROFILE_FIELDS.find(([f]) => f === k)?.[1] || (k === "goals" ? "Your goal this year" : k);
  const hint = (k: keyof typeof p) => PROFILE_FIELDS.find(([f]) => f === k)?.[2] || (k === "goals" ? "What would a great next year look like?" : undefined);
  const line = [p.major, p.classYear && `${p.classYear}${p.school ? ` at ${p.school}` : ""}`, p.graduation].filter(Boolean).join(" · ");
  const val = (k: keyof typeof p) => (k === "path" ? pathLabel(p.path || "") : String(p[k] || ""));
  // Every answer setup asks shows here, so none can only be changed by redoing setup.
  const groups: [string, (keyof typeof p)[]][] = [
    ["About you", ["name", "preferredName", "path", "school", "major", "minors", "gpa", "classYear"]],
    ["What you want", ["goal", "goals", "targetRoles", "opportunityTypes", "dreamEmployers", "avoid", "worries"]],
    ["Where and when", ["regions", "location", "relocation", "graduation", "timeline", "constraints", "workAuth", "applicationEmail"]],
  ];
  return (
    <div className="stack">
      <div className="ac-top">
        <div className="card card-pad ac-id">
          <div className="ac-me"><div className="ac-av-photo"><ProfilePhoto initials={initialsOf(w)} /></div><div><b>{p.name || knownName(w) || "Your name"}</b><small>{line || "Add your school and major"}</small></div></div>
          <div className="ac-meter">
            <div><span>Profile filled in</span><span data-testid="text-profile-filled">{filled} of {MEASURED.length}</span></div>
            <div className="ac-bar"><i style={{ width: `${Math.round((filled / MEASURED.length) * 100)}%` }} /></div>
            <span className="xs muted">Changes update which openings Remy picks. Applications you already approved stay as they are; Remy flags any that may need a look.</span>
          </div>
        </div>
        {missing
          ? <RemyNext testid="profile-nudge" title={`Add ${NUDGE[missing]}`} why="It helps me pick openings that fit you." label="Add it" onDo={() => open(missing)} ids={{ button: "button-profile-nudge" }} />
          : <div className="card card-pad ac-photo"><p className="small muted" style={{ margin: 0 }}><b>Your profile is complete.</b> Keep it current when your plans change, and Remy's picks follow.</p></div>}
      </div>
      <div className="card card-pad ac-three" data-testid="profile-read">
        {groups.map(([title, keys]) => (
          <div key={title}>
            <div className="ac-sec">{title}</div>
            {keys.filter((k) => !(k === "classYear" && !p.classYear && !yearOptions(p.path).length)).map((k) => editK === k ? (
              <div key={k} className="ac-f ac-f-edit" data-testid={`row-edit-${k}`}>
                <label className="field"><span>{label(k)}</span><FieldControl k={k} p={draft} setP={setDraft} placeholder={hint(k)} autoFocus onEnter={keep} onEscape={close} /></label>
                {(k === "name" || k === "preferredName") && nameConcern(String(draft[k] || ""), k === "preferredName") && <span className="xs field-warn" role="note" data-testid={`warn-profile-${k}`}>{nameConcern(String(draft[k] || ""), k === "preferredName")}</span>}
                <div className="row" style={{ gap: 6 }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={keep} data-testid={`button-save-field-${k}`}>Save</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={close} data-testid={`button-cancel-field-${k}`}>Cancel</button>
                </div>
              </div>
            ) : (
              <div key={k} className="ac-f">
                <div><small>{label(k)}</small>{val(k) ? <b>{val(k)}</b> : <button type="button" className="ac-empty" onClick={() => open(k)} data-testid={`button-add-${k}`}>Add</button>}</div>
                <button className="icon-btn" onClick={() => open(k)} aria-label={`Edit ${label(k)}`} data-testid={`button-edit-${k}`}><Pencil size={14} /></button>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Granola, Otter, Read AI, Fireflies or Fathom: the same sheet as Tracker's Connect. */
function NotesSource() {
  const { loaded, on } = useNotesOn();
  const [sheet, setSheet] = useState(false);
  return (
    <div className={"ac-src" + (on.length ? "" : " off")} data-testid="row-source-notes">
      <div className="top"><span className="ac-mono c"><Mic size={18} /></span><div><b>Meeting notes</b><small>{!loaded ? "Checking…" : on.length ? on.join(", ") : "No app connected"}</small></div><span className={"ac-st " + (on.length ? "on" : "no")}>{on.length ? "Connected" : "Off"}</span></div>
      <p>After a fair or a coffee chat, Remy reads the notes and suggests people and next steps for you to OK.</p>
      <div className="foot"><span className="xs muted">Granola, Otter, Read AI, Fireflies, Fathom</span><button className="btn btn-secondary btn-sm" onClick={() => setSheet(true)} data-testid="button-source-notes">{on.length ? "Manage" : "Connect"}</button></div>
      {sheet && <NotesConnect onClose={() => setSheet(false)} />}
    </div>
  );
}

function OwnerSources() {
  const { ws, me } = useStore();
  const w = ws!;
  const [open, setOpen] = useState(false);
  const gcal = useGoogleCalendar();
  const meetings = useMeetingsOpen();
  const linkedin = w.imports.find((i) => /linkedin/i.test(i.kind));
  // Options B and C (Dec 12 proposal, key `setup2`): one card style with three states (Off, Added, Needs a look), and
  // setup's illustrated LinkedIn guide instead of the bare uploader.
  const one = useAccess()("setup2") === "open";
  const liLook = one && w.memory.some((m) => m.status === "suggested" && /linkedin/i.test(m.source));
  const st = (on: boolean, onLabel = "Added", look = false) => one
    ? <span className={"ac-st " + (look ? "look" : on ? "on" : "no")}>{look ? "Needs a look" : on ? onLabel : "Off"}</span>
    : <span className={"ac-st " + (on ? "on" : "no")}>{on ? onLabel : onLabel === "Added" ? "Not added" : "Off"}</span>;
  if (one && open) return <div className="card card-pad" data-testid="sources-linkedin-guide"><LinkedInGuide onDone={() => setOpen(false)} /></div>;
  return (
    <div className={"ac-grid ac-grid-src" + (one ? " ac-one" : "")}>
      <div className="stack">
        {!w.resume && <RemyNext testid="sources-nudge" title="Add your resume first" why="Every rewrite and fit score starts from it." label={<><Upload size={14} /> Upload resume</>} onDo={() => go("/resume")} ids={{ button: "button-sources-resume" }} />}
        <div className="ac-srcs">
          <div className={"ac-src" + (w.resume ? "" : " off")} data-testid="row-source">
            <div className="top"><span className="ac-mono a">CV</span><div><b>Resume</b><small>{w.resume ? `${w.resume.fileName} · ${fmtDate(w.resume.uploadedAt)}` : "Not uploaded yet"}</small></div>{st(!!w.resume)}</div>
            <p>Your evidence base. Replace it anytime in Resume/CV.</p>
            <div className="foot"><span className="xs muted">Word or PDF</span><button className="btn btn-secondary btn-sm" onClick={() => go("/resume")} data-testid="button-source-resume">{w.resume ? "Open" : "Upload"}</button></div>
          </div>
          <div className={"ac-src" + (linkedin ? "" : " off")} data-testid="row-source">
            <div className="top"><span className="ac-mono b">in</span><div><b>LinkedIn</b><small>{linkedin ? `${linkedin.fileName} · ${fmtDate(linkedin.at)}` : "Not added yet"}</small></div>{st(!!linkedin, "Added", liLook)}</div>
            <p>LinkedIn doesn't let apps read profiles, so Remy uses the PDF you download.</p>
            <div className="foot"><span className="xs muted">LinkedIn → Resources → Save to PDF</span><button className="btn btn-secondary btn-sm" onClick={() => liLook ? go("/accounts?tab=memory") : setOpen(!open)} data-testid="button-source-linkedin">{open ? "Close" : liLook ? "Review" : linkedin ? "Replace" : "Import"}</button></div>
          </div>
          {gcal.available && (
            <div className={"ac-src" + (gcal.connected ? "" : " off")} data-testid="row-source-calendar">
              <div className="top"><span className="ac-mono c">31</span><div><b>Google Calendar</b><small>{gcal.connected ? "A calendar called “Remy”" : "Not connected"}</small></div>{st(!!gcal.connected, "Connected")}</div>
              <p>Your Remy deadlines and events show up in your own calendar.</p>
              <div className="foot"><span className="xs muted">Remy only writes to its own calendar</span>
                {gcal.connected
                  ? <button className="btn btn-secondary btn-sm" disabled={gcal.busy} onClick={gcal.disconnect} data-testid="button-source-gcal-off">Disconnect</button>
                  : <button className="btn btn-secondary btn-sm" disabled={gcal.busy || !gcal.signedIn} onClick={() => gcal.connect("calendar")} data-testid="button-source-gcal">Connect</button>}
              </div>
            </div>
          )}
          {meetings && <NotesSource />}
          {offerSchoolEmail(w, me) && <div className="ac-src ac-school"><SchoolVerify /></div>}
        </div>
        {open && <ProfileImport kind="LinkedIn profile (PDF)" hint="Facts found here are added as suggestions for you to approve in AI memory." onDone={() => { setOpen(false); go("/accounts?tab=memory"); }} />}
      </div>
      <div className="card card-pad">
        <div className="row-between"><h3>Import history</h3><span className="xs muted">{w.imports.length} {w.imports.length === 1 ? "import" : "imports"}</span></div>
        {w.imports.length ? (
          <ul className="ac-tl" data-testid="list-imports">
            {[...w.imports].reverse().slice(0, 6).map((i) => <li key={i.id}><div><b>{i.kind}</b><small>{i.fileName}{i.factsAdded ? ` · ${i.factsAdded} fact${i.factsAdded === 1 ? "" : "s"} suggested` : ""}</small></div><em>{fmtDate(i.at)}</em></li>)}
          </ul>
        ) : <p className="small muted">Nothing imported yet. Your LinkedIn PDF shows up here.</p>}
        <p className="small muted ac-foot">Facts found in an import are only suggestions. Nothing is used until you approve it in AI memory.</p>
      </div>
    </div>
  );
}

// Setup answers are kept as "Question — answer"; the list shows the answer first so it reads like a fact (Dec 12 test).
const qa = splitQA;
const CAT_CLASS: Record<string, string> = { goal: "goal", experience: "exp", preference: "pref", skill: "skill", constraint: "con", background: "bg", other: "bg" };
const FILTERS: [string, string, MemoryFact["category"][]][] = [["all", "All", []], ["goal", "Goals", ["goal"]], ["experience", "Experience", ["experience", "background"]], ["skill", "Skills", ["skill"]], ["other", "Other", ["preference", "constraint", "other"]]];

function OwnerMemory() {
  const { ws, save, run } = useStore();
  const w = ws!;
  const [edit, setEdit] = useState<MemoryFact | null>(null);
  const [filter, setFilter] = useState("all");
  const put = (list: MemoryFact[], msg?: string) => run(() => save("memory", list), msg);
  const suggested = w.memory.filter((m) => m.status === "suggested");
  const approved = w.memory.filter((m) => m.status === "approved");
  const cats = FILTERS.find(([k]) => k === filter)![2];
  const shown = cats.length ? approved.filter((m) => cats.includes(m.category)) : approved;
  const own = approved.filter((m) => /you|setup|answer|interview|tailor/i.test(m.source)).length;
  const asks = useAsks(true);
  const setup2 = useAccess()("setup2") === "open";
  const learnedHead = useAccess()("knows") === "open"; // the tab itself is "What Remy knows" then
  return (
    <div className="ac-grid ac-grid-mem">
      <div className="stack">
        {asks.length > 0 ? (
          // Nov 24: nothing to sort here by hand. Remy asks these where the student is; they can answer here too.
          <div className="ac-nudge ac-nudge-list" data-testid="memory-asks">
            <div className="row" style={{ gap: 10 }}><div><span className="ac-kick">Remy is asking you these · {asks.length}</span><b>Answer here now, or later when he asks on My Path.</b></div></div>
            <div className="ac-wait">{asks.map((a) => <div key={a.id}><AskCard ask={a} kicker={false} /></div>)}</div>
          </div>
        ) : suggested.length > 0 && (
          <div className="ac-nudge ac-nudge-list" data-testid="memory-waiting">
            <div className="row" style={{ gap: 10 }}><div><span className="ac-kick">Waiting for your OK · {suggested.length}</span><b>Keep what's true, delete the rest.</b></div></div>
            <div className="ac-wait">
              {suggested.map((m) => (
                <div key={m.id}>
                  <div className="stack-sm"><div><b>{m.text}</b><small>{m.source}</small></div>{m.conflict && <ConflictChoice fact={m} />}</div>
                  <div className="row" style={{ gap: 6 }}>
                    {!m.conflict && <button className="btn btn-primary btn-sm" onClick={() => put(w.memory.map((x) => (x.id === m.id ? { ...x, status: "approved" } : x)), "Approved")} data-testid="button-approve-memory"><Check size={14} /> Keep</button>}
                    <button className="icon-btn" onClick={() => put(w.memory.filter((x) => x.id !== m.id), "Removed")} aria-label="Delete" data-testid="button-remove-suggested"><Trash2 size={15} /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        {/* Option D (Dec 12 proposal, key `setup2`): the tiles repeated the list and its filters, so one line says it. */}
        {setup2 ? approved.length > 0 && <p className="small" style={{ margin: 0 }} data-testid="memory-count"><b>{approved.length} {approved.length === 1 ? "fact" : "facts"}</b>{own ? `, ${own} in your own words` : ""}.</p>
          : <div className="ac-tiles"><div className="ac-tile c"><b>{approved.length}</b><span>Approved facts</span></div><div className="ac-tile b"><b>{own}</b><span>From your own words</span></div></div>}
        <p className="small muted" style={{ margin: 0 }}>Remy uses facts, not your chat history, when drafting and recommending, and his claim checker treats them as true. Answers you type yourself are saved here automatically. If one isn't true anymore, edit or delete it.</p>
      </div>
      <div className="card card-pad">
        <div className="row-between"><h3>{learnedHead ? "What Remy learned" : "What Remy knows"}</h3><button className="btn btn-secondary btn-sm" onClick={() => setEdit({ id: rid("f"), text: "", category: "other", source: "Added by you", status: "approved", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() })} data-testid="button-add-memory"><Plus size={14} /> Add a fact</button></div>
        <div className="seg ac-filter" role="group" aria-label="Filter facts">
          {FILTERS.map(([k, l, c]) => { const n = c.length ? approved.filter((m) => c.includes(m.category)).length : approved.length; return <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)} data-testid={`filter-memory-${k}`}>{l} <em>{n}</em></button>; })}
        </div>
        <div className="ac-facts">
          {shown.length ? shown.map((m) => (
            <div key={m.id} className="ac-fact" data-testid="row-memory">
              <div>{qa(m.text) ? <><b>{qa(m.text)![1]}</b><small className="ac-fact-q">You answered: {qa(m.text)![0]}</small></> : <b>{m.text}</b>}<small><span className={"ac-cat " + (CAT_CLASS[m.category] || "bg")}>{m.category}</span>{m.source} · {shortDate(m.updatedAt)}</small></div>
              <div className="row" style={{ gap: 4 }}>
                <button className="icon-btn" onClick={() => setEdit(m)} aria-label="Edit" data-testid="button-edit-memory"><Pencil size={15} /></button>
                <button className="icon-btn" onClick={() => put(w.memory.filter((x) => x.id !== m.id), "Forgotten")} aria-label="Delete" data-testid="button-delete-memory"><Trash2 size={15} /></button>
              </div>
            </div>
          )) : <span className="small muted" style={{ gridColumn: "1 / -1", paddingTop: 10 }}>{approved.length ? "Nothing in this group yet." : "Nothing yet. Answers from setup, facts you approve from imports, and things you tell Remy to remember appear here."}</span>}
        </div>
      </div>
      {edit && <FactModal fact={edit} exists={w.memory.some((x) => x.id === edit.id)} onChange={setEdit} onClose={() => setEdit(null)} onSave={async () => { await put(w.memory.some((x) => x.id === edit.id) ? w.memory.map((x) => (x.id === edit.id ? edit : x)) : [...w.memory, edit], "Saved"); setEdit(null); }} />}
    </div>
  );
}

function FactModal({ fact, exists, onChange, onClose, onSave }: { fact: MemoryFact; exists: boolean; onChange: (f: MemoryFact) => void; onClose: () => void; onSave: () => void }) {
  return (
    <Modal title={exists ? "Edit fact" : "Add a fact"} onClose={onClose}>
      <label className="field"><span>Fact</span><textarea className="textarea" value={fact.text} onChange={(e) => onChange({ ...fact, text: e.target.value })} data-testid="input-memory-text" /></label>
      <label className="field"><span>Category</span><select className="select" value={fact.category} onChange={(e) => onChange({ ...fact, category: e.target.value as MemoryFact["category"] })} data-testid="select-memory-category">{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
      <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn btn-primary" disabled={!fact.text.trim()} onClick={onSave} data-testid="button-save-memory">Save</button></div>
    </Modal>
  );
}

function Switch({ on, onChange, label, testid }: { on: boolean; onChange: () => void; label: string; testid: string }) {
  return <input type="checkbox" role="switch" className="ac-sw" checked={on} onChange={onChange} aria-label={label} data-testid={testid} />;
}

function OwnerSettings() {
  const { ws, save } = useStore();
  const simple = useAccess()("simple") === "open"; // Simpler Remy: Remy opens when asked, so the Extras switch takes this spot
  // Option A (Dec 12 proposal, key `setup2`): the look picker is a design test, so once released only owners keep it.
  const setup2 = useAccess()("setup2") === "open", owners = useOwnersOnly();
  const lookPicker = simple && (!setup2 || owners);
  const [look, setLookState] = useState(getLook);
  const [jobView, setJobViewState] = useState(getJobView);
  const ownersOnly = useOwnerView();
  const s = ws!.settings;
  const t = useT();
  const toggle = (k: keyof typeof s.notify) => save("settings", { notify: { ...s.notify, [k]: !s.notify[k] } });
  return (
    <div className="ac-grid ac-grid-even">
      <div className="stack">
        <div className="card card-pad stack-sm">
          <h3 className="ac-h"><span className="ac-ic" style={{ "--h": "var(--gem-pink)" } as React.CSSProperties}><Palette size={15} /></span>{t("Look and feel")}</h3>
          <div className="ac-set">
            <div><div><b>{t("Colors")}</b><small>{t("Light, dark, or whatever your device uses.")}</small></div><ThemeChoice /></div>
            {/* Simpler Remy: Remy opens when asked; Achievements moved to its own tab, so Extras is gone (Dec 4). */}
            {!simple && <div><div><b>{t("Keep Remy open")}</b><small>{t("His panel stays beside every page. You can always minimize him.")}</small></div><Switch on={s.assistantOpen} onChange={() => save("settings", { assistantOpen: !s.assistantOpen })} label={t("Keep Remy open")} testid="toggle-assistant-open" /></div>}
            {lookPicker && <div><div><b>{t("Look")}</b><small>{t("Try a new design on every page, on this device.")}</small></div><div className="seg" role="group" aria-label={t("Look")}>{LOOKS.map(([k, l]) => <button key={k || "now"} className={look === k ? "on" : ""} aria-pressed={look === k} onClick={() => { setLook(k); setLookState(k); }} data-testid={`look-${l.toLowerCase()}`}>{t(l)}</button>)}</div></div>}
            {ownersOnly && <div className="hide-phone"><div><b>{t("Job details")}</b><small>{t("How a job opens on a computer, on this device.")}</small></div><div className="seg" role="group" aria-label={t("Job details")}>{JOB_VIEWS.map(([k, l]) => <button key={k} className={jobView === k ? "on" : ""} aria-pressed={jobView === k} onClick={() => { setJobView(k); setJobViewState(k); }} data-testid={`job-view-${k}`}>{t(l)}</button>)}</div></div>}
          </div>
        </div>
        <div className="card card-pad stack-sm">
          <div className="row-between"><h3 className="ac-h"><span className="ac-ic" style={{ "--h": "var(--hue-cal)" } as React.CSSProperties}><Clock size={15} /></span>{t("Weekly career time")}</h3><span className="xs muted">{t("Remy plans around it")}</span></div>
          <p className="small muted" style={{ margin: 0 }}>{t("45 minutes a week is plenty. Your weekly digest arrives then too.")}</p>
          <CareerTime compact />
        </div>
      </div>
      <div className="stack">
      <LanguageCard />
      <div className="card card-pad stack-sm">
        <div className="row-between"><h3 className="ac-h"><span className="ac-ic" style={{ "--h": "var(--fox)" } as React.CSSProperties}><Bell size={15} /></span>{t("How Remy reaches you")}</h3></div>
        <EmailBlocked />
        <div className="ac-set">
          <div><div><b>{t("Deadline reminders")}</b><small>{t("Email 3 days before and on the day")}</small></div><Switch on={s.notify.deadlines} onChange={() => toggle("deadlines")} label={t("Deadline reminder emails")} testid="toggle-deadlines" /></div>
          <div><div><b>{t("Weekly digest")}</b><small>{t("New openings and deadlines, on your career-time day")}</small></div><Switch on={s.notify.weeklyPlan} onChange={() => toggle("weeklyPlan")} label={t("Weekly digest email")} testid="toggle-weeklyPlan" /></div>
          <div><div><b>{t("Openings that fit you")}</b><small>{t("An email with a Yes button that starts tailoring")}</small></div>
            <select className="select ac-select" value={s.nudges || "weekly"} onChange={(e) => save("settings", { nudges: e.target.value as "daily" | "weekly" | "off" })} aria-label={t("Emails about openings that fit you")} data-testid="select-nudges">
              <option value="daily">{t("At most daily")}</option><option value="weekly">{t("At most weekly")}</option><option value="off">{t("Off")}</option>
            </select></div>
        </div>
        <UrgentTexts />
        <p className="xs muted" style={{ margin: 0 }}>{t("Emails go to your application email, or your sign-in email if you haven't added one.")}</p>
      </div>
      </div>
    </div>
  );
}

function OwnerData() {
  const { ws, me, run, refresh, toast } = useStore();
  const [confirm, setConfirm] = useState(false);
  const w = ws!;
  const signOut = async () => { await run(() => api("POST", "/api/auth/logout")); await refresh(); };
  const when = (d: string) => new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return (
    <div className="ac-grid ac-grid-even">
      <div className="stack">
        <div className="card card-pad stack-sm">
          <div className="ac-me"><div className="ac-av"><Avatar initials={initialsOf(w)} /></div><div><b>{w.profile.name || me?.name || "Your account"}</b><small>{me?.kind === "google" ? "Signed in with Google" : me?.kind === "supabase" ? "Signed in with email" : "Demo workspace (this browser)"}</small></div>
            {(me?.kind === "google" || me?.kind === "supabase" || me?.kind === "guest") && <button className="btn btn-secondary btn-sm" style={{ marginLeft: "auto" }} onClick={signOut} data-testid="button-sign-out"><LogOut size={14} /> Sign out</button>}
          </div>
          <dl className="ac-kv">
            {me?.email && <><dt>Email</dt><dd>{me.email}</dd></>}
            <dt>Last saved</dt><dd>{new Date(w.updatedAt).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</dd>
          </dl>
        </div>
        <div className="ac-acts">
          <button className="ac-act" onClick={() => download("/api/export/data", "remy-my-data.json").catch((e) => toast(e.message, true))} data-testid="button-export-data"><Download size={18} /><b>Download my data</b><small>Everything, as one file</small></button>
          <a className="ac-act" href="/policies" data-testid="link-policies"><Lock size={18} /><b>Privacy & terms</b><small>What Remy stores and why</small></a>
          <a className="ac-act" href="/about" data-testid="link-about"><Info size={18} /><b>About Remy</b><small>Who builds it</small></a>
        </div>
        <div className="card card-pad ac-danger">
          <div><b>Delete everything</b><small>Your resume, applications, memory and account, for good. This can't be undone.</small></div>
          <button className="btn btn-danger btn-sm" onClick={() => setConfirm(true)} data-testid="button-delete-data"><Trash2 size={14} /> Delete</button>
        </div>
      </div>
      <div className="card card-pad">
        <div className="row-between"><h3>What Remy's AI did</h3><span className="xs muted">latest {Math.min(w.aiLog.length, 8)}</span></div>
        {w.aiLog.length ? (
          <ul className="ac-log" data-testid="list-ai-log">
            {[...w.aiLog].reverse().slice(0, 8).map((l) => <li key={l.id}><i className={l.ok ? "" : "x"} aria-label={l.ok ? "Worked" : "Didn't work"} /><span>{l.purpose}{l.note ? ` · ${l.note}` : ""}</span><em>{when(l.at)} · {(l.ms / 1000).toFixed(1)}s</em></li>)}
          </ul>
        ) : <p className="small muted">No AI calls yet.</p>}
        <p className="small muted ac-foot">Your workspace is only returned to your own session. Every AI rewrite is checked against your approved facts before you see it.</p>
      </div>
      {confirm && <DeleteModal onClose={() => setConfirm(false)} />}
    </div>
  );
}

function DeleteModal({ onClose }: { onClose: () => void }) {
  const { run, toast, setSession } = useStore();
  return (
    <Modal title="Delete everything?" onClose={() => onClose()}>
          <p className="small">This permanently deletes your resume, applications, approved versions, memory, tracker, calendar, verified school email, your sign-in record and your Remy account (name, email, photo), deletes the “Remy” calendar from your Google Calendar if you connected it, then signs you out. Remy keeps nothing that identifies you. Downloaded files on your device aren't affected.</p>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button className="btn btn-ghost" onClick={() => onClose()}>Cancel</button>
            <button className="btn btn-danger" onClick={async () => { const r = await run(() => api<{ deleted: boolean; loginRemoved: boolean; calendarRemoved: boolean }>("DELETE", "/api/ws")); if (r) { const left = [!r.loginRemoved && "your sign-in record couldn't be removed automatically (email the Remy team and we'll remove it)", !r.calendarRemoved && "Google wouldn't let Remy delete its calendar, so delete “Remy” in Google Calendar yourself"].filter(Boolean); toast(left.length ? `Your Remy data was deleted, but ${left.join(", and ")}.` : "Everything was deleted and you're signed out", !!left.length); onClose(); setSession(null, null); } }} data-testid="button-confirm-delete">Delete permanently</button>
          </div>
        </Modal>
  );
}
