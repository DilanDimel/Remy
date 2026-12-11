// "Who to contact" for one opening (owners-only "contacts" feature, Dec 10, Julio's ask from the Dec 6 meeting).
// Three real sources, best first: alumni from the student's school who work there, people the student already knows
// there, and an address the posting itself gives for questions (rare: under 1 in 100, shared/jobContacts.ts).
// Nothing is sent for the student: every note opens in their own mail app. Remy never reads LinkedIn; the search
// link is one the student opens themselves.
import { useEffect, useState } from "react";
import { Mail, Plus, Search, UserPlus } from "lucide-react";
import type { AlumProfile, Contact, Job } from "@shared/types";
import { linkedinSearch, postingContacts } from "@shared/jobContacts";
import { api, rid, useStore } from "../lib/store";
import { sameOrg } from "../lib/jobs";
import { useAccess } from "./ComingSoon";
import { Modal } from "./common";
import { AskAlum } from "../pages/Community";
import { go } from "../lib/router";

const first = (name: string) => name.trim().split(/\s+/)[0] || "there";
const mailto = (to: string, subject: string, body: string) => `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

/** Every person the student can reach about this opening: alumni, their own contacts, the posting's address. */
export function useJobPeople(j: Job) {
  const { ws } = useStore();
  const alumniOpen = useAccess()("alumni") === "open";
  const [alumni, setAlumni] = useState<AlumProfile[]>([]);
  useEffect(() => { if (alumniOpen) api<{ alumni: AlumProfile[] }>("GET", "/api/alumni").then((r) => setAlumni(r.alumni), () => {}); }, [alumniOpen]);
  return {
    alumni: alumni.filter((a) => sameOrg(a.company, j.company)),
    known: ws!.contacts.filter((c) => sameOrg(c.org, j.company)),
    posting: postingContacts(j.postingText || j.summary || ""),
  };
}

/** The tab's label count: how many people Remy found. */
export const peopleCount = (p: ReturnType<typeof useJobPeople>) => p.alumni.length + p.known.length + p.posting.length;

export function JobPeople({ j }: { j: Job }) {
  const { ws } = useStore();
  const w = ws!;
  const p = useJobPeople(j);
  const [asking, setAsking] = useState<AlumProfile | null>(null);
  const [adding, setAdding] = useState(false);
  const me = first(w.profile.preferredName || w.profile.name || "");
  const role = j.title;
  const note = (name: string) => `Hi ${first(name)},\n\nI'm ${me}${w.profile.school ? `, a student at ${w.profile.school}` : ""}. I'm applying for the ${role} role at ${j.company} and wanted to ask one quick question: what do you wish applicants knew about the team?\n\nThanks for your time,\n${me}`;
  const alumniOpen = useAccess()("alumni") === "open";
  const none = !p.alumni.length && !p.known.length && !p.posting.length;
  return (
    <div className="stack jp" data-testid="job-people">
      {none && <p className="small jp-lead">Remy hasn't found anyone at {j.company} for you yet. Here's how to find one person, and once you do, add them so they show up here and in your Tracker.</p>}
      {p.alumni.length > 0 && (
        <section className="stack-sm">
          <span className="jd-sub">Alumni from your school at {j.company}</span>
          {p.alumni.map((a) => (
            <div key={a.id} className="jp-row" data-testid="job-people-alum">
              <span className="jp-av" aria-hidden="true">{initials(a.name)}</span>
              <div className="jp-who"><b>{a.name}</b><span className="xs muted">{[a.title, a.year && `Class of ${a.year}`].filter(Boolean).join(" · ")}</span></div>
              {a.left > 0 ? <button className="btn btn-primary btn-sm" onClick={() => setAsking(a)} data-testid="button-job-ask-alum">Ask a question</button> : <span className="xs muted">Full this month</span>}
            </div>
          ))}
        </section>
      )}
      {p.known.length > 0 && (
        <section className="stack-sm">
          <span className="jd-sub">People you know there</span>
          {p.known.map((c) => (
            <div key={c.id} className="jp-row" data-testid="job-people-known">
              <span className="jp-av" aria-hidden="true">{initials(c.name)}</span>
              <div className="jp-who"><b>{c.name}</b><span className="xs muted">{[c.title, c.met && `met at ${c.met}`].filter(Boolean).join(" · ")}</span></div>
              {c.email ? <a className="btn btn-secondary btn-sm" href={mailto(c.email, `Question about ${j.company}`, note(c.name))} data-testid="button-job-write-known"><Mail size={14} /> Write</a> : <span className="xs muted">No email saved</span>}
            </div>
          ))}
        </section>
      )}
      {p.posting.length > 0 && (
        <section className="stack-sm">
          <span className="jd-sub">From the posting</span>
          {p.posting.map((c) => (
            <div key={c.email} className="jp-row" data-testid="job-people-posting">
              <span className="jp-av" aria-hidden="true">{c.name ? initials(c.name) : <Mail size={15} />}</span>
              <div className="jp-who"><b>{c.name || c.email}</b><span className="xs muted">{c.name ? c.email : `${j.company}'s inbox for questions`}</span></div>
              <a className="btn btn-secondary btn-sm" href={mailto(c.email, `Question about the ${role} role`, note(c.name || "there"))} data-testid="button-job-write-posting"><Mail size={14} /> Write</a>
            </div>
          ))}
          <span className="xs muted">The posting gives this address for questions. Keep it to one short question; your application still goes through Apply.</span>
        </section>
      )}
      <section className="stack-sm jp-find" data-testid="job-people-find">
        <span className="jd-sub">{none ? "Find someone" : "Find one more person"}</span>
        <ol className="jd-list">
          <li><a className="op-link" href={linkedinSearch(j.company, w.profile.school)} target="_blank" rel="noreferrer" data-testid="link-job-linkedin-search"><Search size={13} /> Search LinkedIn for {j.company}{w.profile.school ? ` + ${w.profile.school}` : " recruiters"} ↗</a> <span className="muted">An alum or a campus recruiter is the best first note.</span></li>
          {alumniOpen && <li><button className="op-link" onClick={() => go(`/community?ask=${encodeURIComponent(j.company)}`)} data-testid="button-job-route-question">Ask alumni about {j.company}</button> <span className="muted">Remy sends your question to the alumni who fit it best and passes it on if nobody answers.</span></li>}
          <li>Ask your career center or a professor who they know at {j.company}.</li>
          <li>Met someone at a career fair or info session? Add them below.</li>
        </ol>
      </section>
      <button className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setAdding(true)} data-testid="button-job-add-person"><UserPlus size={14} /> Add someone at {j.company}</button>
      {asking && <AskAlum a={asking} onClose={() => setAsking(null)} onAsked={() => setAsking(null)} />}
      {adding && <AddPerson org={j.company} onClose={() => setAdding(false)} />}
    </div>
  );
}

const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((x) => x[0]?.toUpperCase() || "").join("");

/** Add one person at a company, from the job panel or a Tracker row. Saved to Community, so it shows in both. */
export function AddPerson({ org, onClose }: { org: string; onClose: () => void }) {
  const { ws, save, run, toast } = useStore();
  const w = ws!;
  const [c, setC] = useState({ name: "", title: "", email: "", met: "" });
  const add = async () => {
    if (c.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) { toast("That email doesn't look right. Fix it or leave it empty.", true); return; }
    const person: Contact = { id: rid("c"), name: c.name.trim(), title: c.title.trim(), org, email: c.email.trim(), why: c.met.trim() ? "" : `Works at ${org}`, met: c.met.trim(), metOn: c.met.trim() ? new Date().toISOString().slice(0, 10) : "", tags: [], label: "Student provided" };
    if (await run(() => save("contacts", [...w.contacts, person]), `${person.name} saved`)) onClose();
  };
  return (
    <Modal title={`Someone at ${org}`} onClose={onClose}>
      <div className="stack-sm" data-testid="modal-add-person">
        <label className="small">Name<input className="input" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} placeholder="Jordan Lee" autoFocus data-testid="input-person-name" /></label>
        <label className="small">Their role <span className="muted">(optional)</span><input className="input" value={c.title} onChange={(e) => setC({ ...c, title: e.target.value })} placeholder="Campus recruiter" data-testid="input-person-title" /></label>
        <label className="small">Email <span className="muted">(optional)</span><input className="input" type="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} placeholder="jordan@company.com" data-testid="input-person-email" /></label>
        <label className="small">Where you met <span className="muted">(optional)</span><input className="input" value={c.met} onChange={(e) => setC({ ...c, met: e.target.value })} placeholder="Fall career fair" data-testid="input-person-met" /></label>
        <span className="xs muted">Saved to Community and shown on this company's jobs and Tracker row.</span>
        <div className="row" style={{ justifyContent: "flex-end", gap: 8 }}>
          <button className="btn btn-ghost" onClick={onClose} data-testid="button-person-cancel">Cancel</button>
          <button className="btn btn-primary" onClick={add} disabled={!c.name.trim()} data-testid="button-person-save"><Plus size={14} /> Save</button>
        </div>
      </div>
    </Modal>
  );
}
