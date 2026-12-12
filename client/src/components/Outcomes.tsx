// Outcome graph and ghost predictor (owners first, Dec 12, key "outcomes"). The rules and wording live in
// shared/outcomes.ts; the numbers come from /api/outcomes (companies with 3+ students only) and posting ages from
// /api/outcomes/postings. Tracker rows say the usual wait; job details say how long the posting has been up and how
// students fared at that company. The owners' page is OutcomesPanel in Admin → Openings.
import { useEffect, useMemo, useState } from "react";
import { companyLine, postingLine, similarOpenings, usualWait, waitLine, type OutcomeGraph, type PublicOutcomes } from "@shared/outcomes";
import type { UsualWait } from "@shared/followUp";
import type { Job, TrackItem } from "@shared/types";
import { api, useStore } from "../lib/store";
import { useJobs } from "../lib/jobs";
import { go } from "../lib/router";
import { Modal } from "./common";
import { useAccess } from "./ComingSoon";

let outcomes: PublicOutcomes | null = null;
let loading: Promise<void> | null = null;
const ages = new Map<string, number | null>();

/** The public outcome numbers, loaded once per visit, or null while closed or loading. */
export function useOutcomes(): PublicOutcomes | null {
  const open = useAccess()("outcomes") === "open";
  const [, bump] = useState(0);
  useEffect(() => {
    if (!open || outcomes) return;
    loading ||= api<PublicOutcomes>("GET", "/api/outcomes").then((o) => { outcomes = o; }, () => { loading = null; });
    loading.then(() => bump((n) => n + 1));
  }, [open]);
  return open ? outcomes : null;
}

/** Days since Remy first saw each posting link (looked up once per link). */
function usePostingAge(url: string): number | null | undefined {
  const open = useAccess()("outcomes") === "open";
  const [, bump] = useState(0);
  useEffect(() => {
    if (!open || !url || ages.has(url)) return;
    api<{ days: Record<string, number> }>("POST", "/api/outcomes/postings", { urls: [url] })
      .then((r) => { ages.set(url, r.days[url] ?? null); bump((n) => n + 1); }, () => {});
  }, [open, url]);
  return open ? ages.get(url) : undefined;
}

/** For follow-up dates: the usual wait at each company, or undefined while closed or loading (the standard 8 days). */
export function useUsualWait(): UsualWait | undefined {
  const o = useOutcomes();
  return useMemo(() => (o ? (t: TrackItem) => usualWait(t, o) : undefined), [o]);
}

/** Tracker "Applied" cell: the usual wait at this company, or that it has passed. Opens the full line and, once the
 *  wait has passed, three similar open roles to apply to instead of waiting. */
export function WaitNote({ t }: { t: TrackItem }) {
  const w = waitLine(t, useOutcomes());
  const [open, setOpen] = useState(false);
  if (!w) return null;
  return <>
    <button className={"link-btn tt-wait" + (w.past ? " tt-next" : "")} onClick={() => setOpen(true)} title={w.text} data-testid="tt-wait">{w.past ? `Past the usual ${w.usual} days` : `Usually answers within ${w.usual} days`}</button>
    {open && <Modal title={w.past ? `No answer from ${t.company} yet` : `How long ${t.company} usually takes`} onClose={() => setOpen(false)}><WaitDetail t={t} text={w.text} past={w.past} /></Modal>}
  </>;
}

function WaitDetail({ t, text, past }: { t: TrackItem; text: string; past: boolean }) {
  const { ws } = useStore();
  const { jobs } = useJobs();
  const like = past ? similarOpenings(t, jobs || [], ws!) : [];
  return (
    <div className="stack-sm" data-testid="wait-detail">
      <p className="small">{text}</p>
      {like.length > 0 && <>
        <p className="small"><b>{like.length === 1 ? "A similar opening" : `${like.length} similar openings`} you could apply to now</b></p>
        <ul className="wait-like">{like.map((j) => <li key={j.id}><button className="link-btn wait-job" onClick={() => go(`/opportunities?id=${j.id}`)} data-testid="button-wait-similar"><b className="wait-job-t">{j.title}</b><span className="muted small">{j.company}{j.location ? ` · ${j.location}` : ""}</span></button></li>)}</ul>
      </>}
    </div>
  );
}

/** Job details: how long the posting has been up, and how students on Remy fared at the company. */
export function JobOutcomes({ j }: { j: Job }) {
  const o = useOutcomes();
  const age = usePostingAge((j.sourceUrl || j.applyUrl || "").trim());
  const lines = [postingLine(age), companyLine(j.company, o)].filter((x): x is string => !!x);
  if (!lines.length) return null;
  return <div className="job-outcomes" data-testid="job-outcomes">{lines.map((l) => <p key={l} className="small">{l}</p>)}</div>;
}

type GhostPostings = { days: number; old: number; live: number; archived: number; oldest: { url: string; title: string; company: string; location: string; days: number }[]; lifetimes: { company: string; n: number; median_days: number }[] };
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");

/** Owners: the whole graph (every company, tailored vs base resume) and the long-open postings. */
export function OutcomesPanel() {
  const open = useAccess()("outcomes") === "open";
  const [d, setD] = useState<{ graph: OutcomeGraph; postings: GhostPostings } | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { if (open) api<{ graph: OutcomeGraph; postings: GhostPostings }>("GET", "/api/admin/outcome-graph").then(setD, (e) => setErr(e.message)); }, [open]);
  if (!open) return null;
  if (!d) return <section className="adm2-card" data-testid="outcomes-panel"><p className="small muted">{err || "Loading outcomes…"}</p></section>;
  const g = d.graph, p = d.postings;
  return (
    <section className="adm2-card stack-sm" data-testid="outcomes-panel">
      <div className="adm2-h"><h3>Outcomes and ghosting</h3><span className="xs muted">Real students only · counts, no names</span></div>
      <div className="adm2-tiles">
        <div className="adm2-tile"><strong>{g.total.applied}</strong><span className="adm2-tl">Applications</span><span className="adm2-ts">from {g.students} students</span></div>
        <div className="adm2-tile"><strong>{pct(g.total.replied, g.total.applied)}</strong><span className="adm2-tl">Heard back</span><span className="adm2-ts">{g.total.replied} from a person</span></div>
        <div className="adm2-tile"><strong>{pct(g.total.ghosted, g.total.applied)}</strong><span className="adm2-tl">Ghosted</span><span className="adm2-ts">nothing after 30 days</span></div>
        <div className="adm2-tile"><strong>{g.replyP70 ?? "–"}</strong><span className="adm2-tl">Usual wait (days)</span><span className="adm2-ts">{g.replyP70 == null ? `needs 10 replies, has ${g.replies}` : "7 in 10 replies by then"}</span></div>
      </div>
      <p className="small" data-testid="outcomes-versions">{g.tailored.applied ? `Tailored resume: ${pct(g.tailored.replied, g.tailored.applied)} heard back (${g.tailored.replied} of ${g.tailored.applied}).` : "No tailored resume has gone out yet."} {g.base.applied ? `Base resume: ${pct(g.base.replied, g.base.applied)} heard back (${g.base.replied} of ${g.base.applied}).` : ""} {g.versions === 1 ? "1 resume version went out." : `${g.versions} different resume versions went out.`}</p>
      <div className="adm2-scroll">
        <table className="al-tbl" data-testid="outcomes-companies">
          <thead><tr><th>Company</th><th className="hide-phone">Students</th><th>Applied</th><th>Heard back</th><th>Ghosted</th><th className="hide-phone">Usual wait</th><th className="hide-phone">Students see it</th></tr></thead>
          <tbody>{g.companies.slice(0, 40).map((c) => (
            <tr key={c.companyKey}><td>{c.company}</td><td className="hide-phone">{c.students}</td><td>{c.applied}</td><td>{c.replied}</td><td>{c.ghosted}</td><td className="hide-phone">{c.replyP70 == null ? "–" : `${c.replyP70} d`}</td><td className="hide-phone">{c.students >= 3 ? "Yes" : "Not yet (3 students)"}</td></tr>
          ))}</tbody>
        </table>
        {!g.companies.length && <p className="small muted">No applications tracked yet.</p>}
      </div>
      <h4>Long-open postings</h4>
      <p className="small" data-testid="outcomes-postings">{p.old} of {p.live} live postings {p.old === 1 ? "has" : "have"} been up {p.days}+ days and {p.old === 1 ? "doesn't" : "don't"} look closed. {p.archived === 1 ? "1 gone posting is" : `${p.archived} gone postings are`} archived with {p.archived === 1 ? "its lifetime" : "their lifetimes"}.</p>
      <div className="adm-list">{p.oldest.slice(0, 12).map((o) => <a key={o.url} href={o.url} target="_blank" rel="noreferrer" className="adm-ellipsis small"><b>{o.days} d</b> · {o.title} · {o.company}{o.location ? ` · ${o.location}` : ""}</a>)}</div>
      {p.lifetimes.length > 0 && <p className="xs muted">Typical posting lifetime: {p.lifetimes.slice(0, 6).map((l) => `${l.company} ${l.median_days} d (${l.n})`).join(" · ")}</p>}
    </section>
  );
}
