// Go back in history (Admin → History, Dec 12, Dilan: "a way to go back in history like doc, to see how it looked like and
// what changed"). Like a document's version history: versions down the side, the site as it looked in the middle, and
// what changed since the version before (merged PRs and the What's new notes students saw). Owners only (Admin).
import { useEffect, useMemo, useState } from "react";
import { ExternalLink, History } from "lucide-react";
import type { SiteHistory, SiteVersion } from "@shared/types";
import { api, useStore } from "../lib/store";
import { NEWS } from "../lib/news";
import { Empty, Spinner } from "./common";

const PAGES: [string, string][] = [["landing", "Homepage"], ["home", "Home"], ["path", "My Path"], ["resume", "Resume"], ["jobs", "Opportunities"], ["tracker", "Tracker"], ["community", "Community"], ["calendar", "Calendar"]];
const stamp = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
const dayOf = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

export function HistoryTab() {
  const { run } = useStore();
  const [d, setD] = useState<SiteHistory | null>(null);
  const [sel, setSel] = useState("");
  const [page, setPage] = useState("home");
  const [size, setSize] = useState<"desk" | "phone">("desk");
  const [compare, setCompare] = useState(false);
  const [all, setAll] = useState(false);
  useEffect(() => { setAll(false); }, [sel]);
  useEffect(() => { run(() => api<SiteHistory>("GET", "/api/admin/history")).then((r) => { if (r) { setD(r); setSel(r.versions[0]?.id || ""); } }); }, []);
  const i = d ? Math.max(0, d.versions.findIndex((v) => v.id === sel)) : 0;
  const v = d?.versions[i], before = d?.versions[i + 1];
  const changed = useMemo(() => {
    if (!d || !v) return { prs: [], notes: [] };
    const from = before?.date || "", to = v.date;
    return {
      prs: d.changes.filter((c) => c.at <= to && c.at > from),
      notes: NEWS.filter((n) => n.date <= to.slice(0, 10) && (!from || n.date > from.slice(0, 10))),
    };
  }, [d, v, before]);
  if (!d) return <div className="row"><Spinner /> Loading…</div>;
  const pages = PAGES.filter(([k]) => d.versions.some((x) => x.pages[k]));
  const pic = (x: SiteVersion | undefined, label: string) => {
    const src = x?.pages[page]?.[size];
    return (
      <figure className={"sh-pic" + (size === "phone" ? " sh-phone" : "")}>
        {src ? <a href={d.base + src} target="_blank" rel="noreferrer"><img src={d.base + src} alt={`${PAGES.find(([k]) => k === page)?.[1]} on ${x ? stamp(x.date) : ""}`} loading="lazy" /></a>
          : <div className="sh-none muted">No picture of this page in this version.</div>}
        <figcaption className="xs muted">{label}</figcaption>
      </figure>
    );
  };
  return (
    <div className="adm2 adm2-full">
      <div className="adm-head">
        <div><h1 className="adm-hello">History</h1>
          <p className="adm2-say"><b>{d.versions.length} saved versions of the site.</b> Pick one to see how each page looked to a student and what changed since the version before. A new version is saved after merges to main.</p></div>
      </div>
      {!d.versions.length ? <Empty icon={<History size={20} />} title="No saved versions yet" body="The first version is saved after the next merge to main." /> : (
        <div className="sh">
          <nav className="sh-list adm2-card" aria-label="Versions">
            <label className="sh-pick"><span className="xs muted">Version</span>
              <select value={v?.id} onChange={(e) => setSel(e.target.value)} data-testid="select-history-version">
                {d.versions.map((x, n) => <option key={x.id} value={x.id}>{stamp(x.date)}{n === 0 ? " (latest)" : ""}</option>)}
              </select>
            </label>
            <ol className="sh-items">
              {d.versions.map((x, n) => (
                <li key={x.id}>
                  {(n === 0 || dayOf(x.date) !== dayOf(d.versions[n - 1].date)) && <span className="sh-day xs muted">{dayOf(x.date)}</span>}
                  <button aria-pressed={x.id === v?.id} onClick={() => setSel(x.id)} data-testid={`button-history-${x.id}`}>
                    <b>{new Date(x.date).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}{n === 0 ? " · Latest" : ""}</b>
                    <span className="sm">{x.label || "Saved version"}{x.pr ? ` (#${x.pr})` : ""}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          <section className="sh-main">
            <div className="sh-bar">
              <div className="adm2-seg sh-pages" role="group" aria-label="Page">
                {pages.map(([k, l]) => <button key={k} aria-pressed={page === k} onClick={() => setPage(k)} data-testid={`button-history-page-${k}`}>{l}</button>)}
              </div>
              <div className="adm2-seg" role="group" aria-label="Device">
                <button aria-pressed={size === "desk"} onClick={() => setSize("desk")} data-testid="button-history-desk">Computer</button>
                <button aria-pressed={size === "phone"} onClick={() => setSize("phone")} data-testid="button-history-phone">Phone</button>
              </div>
              <label className="sh-compare sm"><input type="checkbox" checked={compare} disabled={!before} onChange={(e) => setCompare(e.target.checked)} data-testid="checkbox-history-compare" /> Compare with the version before</label>
            </div>
            <div className={"sh-pics" + (compare && before ? " sh-two" : "")}>
              {compare && before && pic(before, `Before: ${stamp(before.date)}`)}
              {pic(v, compare && before ? `This version: ${stamp(v!.date)}` : stamp(v!.date))}
            </div>
            <div className="adm2-card" data-testid="history-changes">
              <h3>What changed in this version</h3>
              {!changed.prs.length && !changed.notes.length && <p className="sm muted">{before ? "Nothing recorded between these two versions." : "This is the oldest saved version."}</p>}
              {!!changed.notes.length && <>
                <span className="xs muted">What students were told ({changed.notes.length})</span>
                <ul className="sh-notes">{(all ? changed.notes : changed.notes.slice(0, 6)).map((n) => <li key={n.id}><b>{n.title}</b>{n.owners ? <span className="xs muted"> · owners only</span> : null}<span className="sm muted"> {n.body}</span></li>)}</ul>
              </>}
              {!!changed.prs.length && <>
                <span className="xs muted">Changes merged ({changed.prs.length})</span>
                <ul className="sh-prs">{(all ? changed.prs : changed.prs.slice(0, 8)).map((c) => <li key={c.pr} className="sm"><a href={c.url} target="_blank" rel="noreferrer">#{c.pr} {c.title} <ExternalLink size={12} aria-hidden /></a><span className="xs muted"> {stamp(c.at)}</span></li>)}</ul>
              </>}
              {!all && (changed.notes.length > 6 || changed.prs.length > 8) && <button className="btn btn-ghost btn-sm sh-more" onClick={() => setAll(true)} data-testid="button-history-show-all">Show all {changed.notes.length + changed.prs.length} changes</button>}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
