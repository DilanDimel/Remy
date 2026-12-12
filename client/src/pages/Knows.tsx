// What Remy knows (Dec 12 proposal, owners-only `knows`; mockup knows-desk.png). Every fact Remy uses to reach out, where
// it came from, and where to change it. AI memory facts can be forgotten right here; the rest live on their own page.
// With `events` open too, the timeline below shows what happened, newest first (shared/knows.ts).
import { useEffect, useState } from "react";
import { CheckCircle2, ChevronRight, Eye, ShieldCheck, Trash2 } from "lucide-react";
import type { KnownFact, TimelineItem } from "@shared/knows";
import { api, useStore } from "../lib/store";
import { go } from "../lib/router";
import { Empty, PageHead, Spinner } from "../components/common";

const when = (iso: string) => (iso ? new Date(iso.length === 10 ? iso + "T12:00" : iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "");

export default function Knows() {
  const { ws, run, save } = useStore();
  const [d, setD] = useState<{ facts: KnownFact[]; timeline: TimelineItem[] } | null>(null);
  const load = () => run(() => api<{ facts: KnownFact[]; timeline: TimelineItem[] }>("GET", "/api/knows")).then((r) => r && setD(r));
  useEffect(() => { load(); }, []);
  const forget = async (f: KnownFact) => {
    if (await run(() => save("memory", ws!.memory.filter((m) => m.id !== f.memoryId)), "Forgotten. Remy stops using it now.")) load();
  };
  if (!d) return <div className="page"><div className="row"><Spinner /> Loading…</div></div>;
  return (
    <div className="page" data-testid="page-knows">
      <PageHead hue="acct" icon={<Eye size={18} />} title="What Remy knows" line="Everything Remy uses to reach out to you, and where each fact came from. Change or forget any of it." />
      <div className="kn">
        <section className="kn-card" data-testid="knows-list">
          {!d.facts.length ? <Empty title="Nothing yet" body="Finish setup or add your resume, and what Remy learns shows up here." /> : d.facts.map((f) => (
            <div className="kn-row" key={f.id}>
              <CheckCircle2 size={16} className="kn-ok" aria-hidden />
              <span className="kn-grow">{f.text}<br /><span className="kn-src">{f.source}{f.at ? ` · ${when(f.at)}` : ""}</span></span>
              {f.memoryId
                ? <button className="icon-btn" aria-label={`Forget: ${f.text}`} onClick={() => forget(f)} data-testid={`button-knows-forget-${f.id}`}><Trash2 size={15} /></button>
                : <button className="btn btn-ghost btn-sm" onClick={() => go(f.where)} data-testid={`button-knows-change-${f.id}`}>Change <ChevronRight size={14} /></button>}
            </div>
          ))}
        </section>
        <aside className="kn-side">
          <div className="kn-card"><ShieldCheck size={18} className="kn-ok" aria-hidden /><h3>Only you see this</h3><p className="sm muted">Remy never sells or shares it, and never sends anything for you. Forget a fact and Remy stops using it right away.</p></div>
          {!!d.timeline.length && (
            <div className="kn-card" data-testid="knows-timeline">
              <b>What happened lately</b>
              {d.timeline.slice(0, 12).map((t, i) => <div className="kn-row" key={i}><span className="kn-n">{when(t.at)}</span><span className="kn-grow">{t.text}<br /><span className="kn-src">{t.source}</span></span></div>)}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
