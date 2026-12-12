// What Remy knows (Dec 12 proposal, owners-only `knows`; mockup knows-desk.png). Every fact Remy uses to reach out, where
// it came from, and where to change it. AI memory facts can be forgotten right here; the rest live on their own page.
// With `events` open too, the timeline below shows what happened, newest first (shared/knows.ts).
import { useEffect, useState } from "react";
import { CheckCircle2, ChevronRight, ShieldCheck } from "lucide-react";
import type { KnownFact, TimelineItem } from "@shared/knows";
import { api, useStore } from "../lib/store";
import { go, replaceRoute } from "../lib/router";
import { Empty, Spinner } from "../components/common";

const when = (iso: string) => (iso ? new Date(iso.length === 10 ? iso + "T12:00" : iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "");

/** The rest of What Remy knows, under the facts Remy learned (Account → What Remy knows; Dilan, Dec 12: "isn't that
 *  basically AI memory?", so it's one place now). Profile, Tracker, calendar and Settings facts with where to change
 *  them, and what happened lately. Learned facts are edited in the list above, so they're left out here. */
export function KnowsMore() {
  const { run } = useStore();
  const [d, setD] = useState<{ facts: KnownFact[]; timeline: TimelineItem[] } | null>(null);
  useEffect(() => { run(() => api<{ facts: KnownFact[]; timeline: TimelineItem[] }>("GET", "/api/knows")).then((r) => r && setD(r)); }, []);
  if (!d) return <div className="row"><Spinner /> Loading…</div>;
  const facts = d.facts.filter((f) => !f.memoryId);
  return (
    <div className="kn" data-testid="page-knows">
      <section className="kn-card" data-testid="knows-list">
        <h3>From your profile, Tracker, calendar and settings</h3>
        <p className="sm muted" style={{ margin: 0 }}>Remy uses these to decide what to bring up and when. Change any of them where they live.</p>
        {!facts.length ? <Empty title="Nothing yet" body="Finish setup or add your resume, and it shows up here." /> : facts.map((f) => (
          <div className="kn-row" key={f.id}>
            <CheckCircle2 size={16} className="kn-ok" aria-hidden />
            <span className="kn-grow">{f.text}<br /><span className="kn-src">{f.source}{f.at ? ` · ${when(f.at)}` : ""}</span></span>
            <button className="btn btn-ghost btn-sm" onClick={() => go(f.where)} data-testid={`button-knows-change-${f.id}`}>Change <ChevronRight size={14} /></button>
          </div>
        ))}
      </section>
      <aside className="kn-side">
        <div className="kn-card"><ShieldCheck size={18} className="kn-ok" aria-hidden /><h3>Only you see this</h3><p className="sm muted">Remy never sells or shares it, and never sends anything for you. Download or delete all of it under Account data.</p></div>
        {!!d.timeline.length && (
          <div className="kn-card" data-testid="knows-timeline">
            <b>What happened lately</b>
            {d.timeline.slice(0, 12).map((t, i) => <div className="kn-row" key={i}><span className="kn-n">{when(t.at)}</span><span className="kn-grow">{t.text}<br /><span className="kn-src">{t.source}</span></span></div>)}
          </div>
        )}
      </aside>
    </div>
  );
}

/** Old links to /knows land on the one place it lives now. */
export default function Knows() {
  useEffect(() => { replaceRoute("/accounts?tab=memory"); }, []);
  return null;
}
