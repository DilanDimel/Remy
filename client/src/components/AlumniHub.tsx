// Alumni hub, part 1 (Dec 11, Dilan picked "Impact, Hiring, student strip"; owners-only feature "alumnihub").
// The alum's "Your impact" and "Hiring" tabs on /alumni, and "From your alumni this month" on Community. Research and
// mockups: project files alumni-dec7/hub-proposal.md. Server: server/alumni/hub.ts. Remy never sends for the student.
import { useEffect, useState, type ReactNode } from "react";
import { Check, ExternalLink } from "lucide-react";
import { ALUM_NEXT, type AlumHub, type AlumJob, type StudentAlumJob } from "@shared/types";
import { api, fmtDate, useStore } from "../lib/store";
import { Spinner } from "./common";

export const HUB_TABS = ["Questions", "Your impact", "Hiring"] as const;
export type HubTab = (typeof HUB_TABS)[number];
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
const linkText = (u: string) => u.replace(/^https?:\/\//, "").replace(/\/$/, "");

export function HubTabs({ tab, setTab, asks }: { tab: HubTab; setTab: (t: HubTab) => void; asks: number }) {
  return <div className="alh-tabs" role="tablist" aria-label="Your alumni page">{HUB_TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => setTab(t)} data-testid={`tab-hub-${t.split(" ").pop()!.toLowerCase()}`}>{t}{t === "Hiring" && asks > 0 && <span className="alh-dot">{asks}</span>}</button>)}</div>;
}

/** What their help led to: the students' own thank-you lines and what they did next, plus what the monthly note says. */
export function HubImpact({ hub, notify }: { hub: AlumHub; notify: boolean }) {
  const outcomes = hub.impact.filter((i) => i.next).length;
  return (
    <div className="alh-cols" data-testid="hub-impact">
      <div className="stack-sm">
        <div className="al-sec" style={{ marginTop: 0 }}>What happened after you helped</div>
        {hub.impact.length ? <div className="al-list">{hub.impact.map((n, i) => <div className="alh-note" key={i} data-testid="hub-impact-item">
          <div className="alh-note-top"><b>{n.who}</b><small>{fmtDate(n.at.slice(0, 10))}</small></div>
          {n.line ? <p className="al-quote">"{n.line}"</p> : <p className="al-quote">{n.kind === "question" ? "Said your answer helped." : "Thanked you."}</p>}
          {n.next && <span className="chip chip-live"><Check size={12} strokeWidth={3} /> {ALUM_NEXT[n.next]}</span>}
        </div>)}</div>
          : <p className="small muted">When students thank you, their words and what they did next show up here.</p>}
        <p className="xs muted">Students write these themselves when they say thanks. Only you see them.</p>
      </div>
      <div className="al-prev">
        <span>Your monthly note from Remy</span>
        <div className="alh-mail">
          <b>{hub.impact.length ? `${hub.impact.length} thank-you${hub.impact.length === 1 ? "" : "s"}${outcomes ? `, ${outcomes} with a next step` : ""}` : "Nothing yet this month"}</b>
          <p>{notify ? "On the 1st, if you helped someone last month, Remy sends you one short email with how many students and the lines they wrote." : "Monthly emails are off. Turn them on in Edit my card to get one short thank-you on the 1st."}</p>
          <small>Only when something happened. Never more than one a month.</small>
        </div>
      </div>
    </div>
  );
}

/** One hiring note as students see it. */
export function HiringCard({ j, name, line, action, foot }: { j: Pick<AlumJob, "role" | "place" | "link" | "note" | "refer" | "daysLeft">; name: string; line: string; action?: ReactNode; foot?: ReactNode }) {
  return (
    <div className="al-card" data-testid="hub-hiring-card">
      <span className="op-kick">My team is hiring</span>
      <div><b className="alh-role">{j.role || "Role"}</b>{j.place && <small className="alh-meta">{j.place}</small>}
        {j.link && <a className="alh-link small" href={j.link} target="_blank" rel="noopener" data-testid="link-hub-posting">See the public posting <ExternalLink size={12} /></a>}</div>
      {j.note && <p className="al-quote">"{j.note}"</p>}
      <div className="alh-by"><span className="al-av sm" aria-hidden>{initials(name)}</span><span className="small"><b>{name}</b>{line && ` · ${line}`}</span></div>
      {j.refer > 0 && <p className="xs muted">Can refer up to {j.refer} a month, once they've answered you.</p>}
      {foot}
      <div className="al-foot"><span>{j.daysLeft ? `Ends in ${j.daysLeft} day${j.daysLeft === 1 ? "" : "s"}` : "Ended"}</span>{action}</div>
    </div>
  );
}

const blankJob = { id: "", role: "", place: "", link: "", note: "", refer: 0 };
/** The alum's hiring notes: post (always with the public posting), renew, take down, and decide referral asks. */
export function HubHiring({ hub, name, line, onSave, onClose, onDecide }: {
  hub: AlumHub; name: string; line: string;
  onSave: (j: typeof blankJob) => Promise<string | null>; onClose: (id: string) => void; onDecide: (id: string, state: "referred" | "no") => void;
}) {
  const live = hub.jobs.filter((j) => j.open);
  const [j, setJ] = useState(blankJob);
  const [writing, setWriting] = useState(!live.length);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof blankJob) => (e: React.ChangeEvent<HTMLInputElement>) => setJ({ ...j, [k]: e.target.value });
  const save = async () => { setBusy(true); const e = await onSave(j); setBusy(false); setErr(e || ""); if (!e) { setJ(blankJob); setWriting(false); } };
  const open = hub.referrals.filter((r) => r.state === "open");
  return (
    <div className="alh-cols" data-testid="hub-hiring">
      <div className="stack-sm">
        {open.length > 0 && <div data-testid="hub-referral-asks"><div className="al-sec" style={{ marginTop: 0 }}>Referral asks</div>
          <div className="al-list">{open.map((r) => <div className="al-li" key={r.id} data-testid="hub-referral-ask">
            <div><b>{r.student || "A student"}</b><small>{r.role} · {fmtDate(r.at.slice(0, 10))} · applied on the posting</small></div>
            <div className="al-li-acts"><button className="btn btn-secondary btn-sm" onClick={() => onDecide(r.id, "referred")} data-testid="button-hub-referred">I referred them</button>
              <button className="btn btn-ghost btn-sm" onClick={() => onDecide(r.id, "no")} data-testid="button-hub-not-referred">Not this time</button></div>
          </div>)}</div>
          <p className="xs muted">They wrote to you from their own email. Saying no is fine, and they aren't told why.</p></div>}
        {live.length > 0 && <div><div className="al-sec" style={open.length ? undefined : { marginTop: 0 }}>Your notes</div>
          <div className="al-list">{live.map((x) => <div className="al-li" key={x.id} data-testid="hub-my-job">
            <div><b>{x.role}</b><small>Ends in {x.daysLeft} day{x.daysLeft === 1 ? "" : "s"}{x.refer ? ` · refers up to ${x.refer} a month` : ""}</small></div>
            <div className="al-li-acts"><button className="btn btn-secondary btn-sm" onClick={() => { setJ({ id: x.id, role: x.role, place: x.place, link: x.link, note: x.note, refer: x.refer }); setWriting(true); }} data-testid="button-hub-edit-job">Edit or renew</button>
              <button className="btn btn-ghost btn-sm" onClick={() => onClose(x.id)} data-testid="button-hub-close-job">Take down</button></div>
          </div>)}</div></div>}
        {!writing ? <div className="al-actions"><button className="btn btn-primary" onClick={() => { setJ(blankJob); setWriting(true); }} disabled={live.length >= 3} data-testid="button-hub-new-job">Post a "my team is hiring" note</button>{live.length >= 3 && <span className="xs muted">Up to 3 at a time.</span>}</div> : <>
          <div className="al-sec" style={live.length || open.length ? undefined : { marginTop: 0 }}>{j.id ? "Edit your note" : 'Post a "my team is hiring" note'}</div>
          <div className="al-form">
            <label className="al-f"><small>Role</small><input className="input" value={j.role} onChange={set("role")} maxLength={100} placeholder="Summer Analyst, 2027" data-testid="input-hub-role" /></label>
            <label className="al-f"><small>Where it's based (optional)</small><input className="input" value={j.place} onChange={set("place")} maxLength={80} placeholder="Dallas, TX or Remote" data-testid="input-hub-where" /></label>
            <label className="al-f alh-span"><small>Link to the public posting (so every student can apply)</small><input className="input" value={j.link} onChange={set("link")} maxLength={400} inputMode="url" placeholder="careers.yourcompany.com/jobs/123" data-testid="input-hub-link" /></label>
            <label className="al-f alh-span"><small>One line for students (optional)</small><input className="input" value={j.note} onChange={set("note")} maxLength={240} placeholder="Happy to say what the interviews are like." data-testid="input-hub-line" /></label>
          </div>
          <div className="alh-toggle">
            <label className="al-check" style={{ marginTop: 0 }}><input type="checkbox" checked={j.refer > 0} onChange={(e) => setJ({ ...j, refer: e.target.checked ? 1 : 0 })} data-testid="input-hub-refer" /> I can refer students for this role</label>
            {j.refer > 0 && <div className="stack-sm">
              <div className="row" style={{ gap: 10, flexWrap: "wrap" }}><span className="small">Up to</span>
                <div className="al-seg" role="group" aria-label="Referral asks a month">{[1, 2, 3].map((x) => <button key={x} type="button" className={j.refer === x ? "on" : ""} aria-pressed={j.refer === x} onClick={() => setJ({ ...j, refer: x })} data-testid={`button-hub-refer-${x}`}>{x}</button>)}</div>
                <span className="small">asks a month</span></div>
              <ul className="alh-rules">
                <li>Only students you've already answered can ask.</li>
                <li>They apply on the public posting first. A referral is never the only way in.</li>
                <li>You decide each one. Saying no is fine and they aren't told why.</li>
              </ul>
            </div>}
          </div>
          {err && <div className="notice notice-warn" role="alert" data-testid="hub-job-error">{err}</div>}
          <div className="al-actions"><button className="btn btn-primary" onClick={save} disabled={busy} data-testid="button-hub-post">{busy && <Spinner />} {j.id ? "Save and show for 30 more days" : "Post it for 30 days"}</button>
            <button className="btn btn-ghost" onClick={() => { setWriting(false); setErr(""); setJ(blankJob); }} data-testid="button-hub-cancel">Not now</button></div>
        </>}
      </div>
      <div className="al-prev"><span>What students see</span>
        {writing || !live.length ? <HiringCard j={{ ...j, link: j.link ? `https://${linkText(j.link)}` : "", daysLeft: 30 }} name={name} line={line} />
          : <HiringCard j={live[0]} name={name} line={line} />}
      </div>
    </div>
  );
}

/** Community, for students: hiring notes from alumni at their school. "Ask about it" uses the normal one-question ask;
 *  a referral ask opens only once that alum answered them, after they applied on the public posting. */
export function StudentHub({ onAsk }: { onAsk: (alumId: string) => void }) {
  const { ws, run } = useStore();
  const [jobs, setJobs] = useState<StudentAlumJob[] | null>(null);
  const [referring, setReferring] = useState("");
  const [applied, setApplied] = useState(false);
  const load = () => api<{ jobs: StudentAlumJob[] }>("GET", "/api/alumni/jobs").then((r) => setJobs(r.jobs), () => setJobs([]));
  useEffect(() => { load(); }, []);
  if (!jobs?.length) return null;
  const me = (ws!.profile.preferredName || ws!.profile.name || "").split(" ")[0];
  const refer = async (j: StudentAlumJob) => {
    const r = await run(() => api<{ email: string; linkedin: string; name: string; role: string; link: string }>("POST", `/api/alumni/jobs/${j.id}/refer`, { applied }));
    if (!r) return;
    const first = r.name.split(" ")[0] || "there";
    const body = `Hi ${first},\n\nThank you again for answering my question. I saw your note that your team is hiring for ${r.role}, and I've applied on the public posting (${r.link}).\n\nIf you think I'd be a fit, would you be open to referring me? If not, no worries at all, and thanks for your help either way.\n\n${me}`;
    if (r.email) location.href = `mailto:${r.email}?subject=${encodeURIComponent(`Referral for ${r.role}?`)}&body=${encodeURIComponent(body)}`;
    else if (r.linkedin) { navigator.clipboard?.writeText(body).catch(() => {}); window.open(/^https?:/.test(r.linkedin) ? r.linkedin : `https://${r.linkedin}`, "_blank", "noopener"); }
    setReferring(""); setApplied(false); load();
  };
  return (
    <section className="stack-sm" data-testid="hub-students">
      <h3 className="al-sec">From your alumni this month</h3>
      <div className="alh-strip">{jobs.slice(0, 6).map((j) => <HiringCard key={j.id} j={j} name={j.name} line={j.line}
        action={j.left > 0 ? <button className="btn btn-secondary btn-sm" onClick={() => onAsk(j.alumId)} data-testid="button-hub-ask-about">Ask {j.name.split(" ")[0]} about it</button> : undefined}
        foot={j.asked ? <span className="chip chip-plain" style={{ alignSelf: "flex-start" }} data-testid="hub-referral-asked">Referral asked</span>
          : j.canRefer ? (referring === j.id ? <div className="alh-door stack-sm" data-testid="hub-referral-door">
            <label className="al-check" style={{ marginTop: 0 }}><input type="checkbox" checked={applied} onChange={(e) => setApplied(e.target.checked)} data-testid="input-hub-applied" /> I applied on the public posting</label>
            <p className="xs muted">Remy writes a short note. It opens in your own mail app, and you send it.</p>
            <div className="row" style={{ gap: 8 }}><button className="btn btn-primary btn-sm" disabled={!applied} onClick={() => refer(j)} data-testid="button-hub-write-referral">Write my note</button>
              <button className="btn btn-ghost btn-sm" onClick={() => { setReferring(""); setApplied(false); }} data-testid="button-hub-referral-cancel">Cancel</button></div>
          </div> : <div className="alh-door-line"><span className="small"><b>{j.name.split(" ")[0]} answered you,</b> so you can ask for a referral.</span><button className="btn btn-primary btn-sm" onClick={() => { setReferring(j.id); setApplied(false); }} data-testid="button-hub-ask-referral">Ask for a referral</button></div>)
          : null} />)}</div>
    </section>
  );
}
