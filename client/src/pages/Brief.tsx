// Morning brief (Dec 12 proposal #2, owners-only `brief`; mockup brief-desk.png). The Outreach Arbiter's picks for today
// (shared/arbiter.ts): at most three cards, each with one why-line, one action and Not now, plus how much of Remy's
// speaking-first budget this week's emails used.
import { useEffect, useState } from "react";
import { Briefcase, CalendarClock, ChevronRight, Clock, Sun, FileText, Mic } from "lucide-react";
import type { BriefCard, BriefKind, Budget } from "@shared/arbiter";
import { localNow } from "@shared/arbiter";
import { firstName } from "@shared/names";
import { api, useStore } from "../lib/store";
import { go } from "../lib/router";
import { Empty, PageHead, Spinner } from "../components/common";

const ICON: Record<BriefKind, JSX.Element> = { deadline: <CalendarClock size={13} />, interview: <Mic size={13} />, follow: <Clock size={13} />, draft: <FileText size={13} />, match: <Briefcase size={13} /> };
const hello = (h: number) => (h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening");

export default function Brief() {
  const { ws, run, save } = useStore();
  const [d, setD] = useState<{ cards: BriefCard[]; budget: Budget } | null>(null);
  const load = () => run(() => api<{ cards: BriefCard[]; budget: Budget }>("GET", "/api/brief")).then((r) => r && setD(r));
  useEffect(() => { load(); }, []);
  const later = async (c: BriefCard) => {
    const until = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
    setD((x) => x && { ...x, cards: x.cards.filter((y) => y.key !== c.key) });
    await save("settings", { briefLater: { ...(ws!.settings.briefLater || {}), [c.key]: until } });
  };
  if (!d) return <div className="page"><div className="row"><Spinner /> Loading…</div></div>;
  const name = firstName(ws!) || "there", n = d.cards.length;
  const b = d.budget;
  return (
    <div className="page" data-testid="page-brief">
      <PageHead hue="jobs" icon={<Sun size={18} />} title={`${hello(localNow(new Date()).hour)}, ${name}`}
        line={n ? `${n === 1 ? "One thing" : n === 2 ? "Two things" : "Three things"} worth your time today. That's all.` : "Nothing needs you today."} />
      <div className="br">
        <div className="br-list">
          {!n ? <Empty title="You're caught up" body="No deadlines, interviews or follow-ups are close, and no new opening beats what you have. Remy will bring the next one here." /> : d.cards.map((c) => (
            <section className="br-card" key={c.key} data-testid={`brief-card-${c.kind}`}>
              <span className="br-k">{ICON[c.kind]} {c.label}</span>
              <h2 className="br-h">{c.title}</h2>
              <p className="sm">{c.body}</p>
              <p className="br-why"><b>Why:</b> {c.why}</p>
              <div className="br-acts">
                <button className="btn btn-primary btn-sm" onClick={() => go(c.action.to)} data-testid={`button-brief-go-${c.kind}`}>{c.action.label} <ChevronRight size={14} /></button>
                <button className="btn btn-ghost btn-sm" onClick={() => later(c)} data-testid={`button-brief-later-${c.kind}`}>Not now</button>
              </div>
            </section>
          ))}
        </div>
        <aside className="br-side">
          <div className="br-card">
            <b>Remy's week with you</b>
            <p className="sm muted">{b.usedWeek} of {b.week} messages used</p>
            <div className="br-bar" aria-hidden><span style={{ width: `${Math.min(100, (b.usedWeek / b.week) * 100)}%` }} /></div>
            <p className="sm muted">Remy sends at most {b.day} message a day and {b.week} a week, never between {b.quietFrom - 12} PM and {b.quietTo} AM. Deadlines due today or tomorrow always get through.</p>
            <button className="btn btn-secondary btn-sm" onClick={() => go("/accounts?tab=settings")} data-testid="button-brief-alerts">Change what Remy sends</button>
          </div>
        </aside>
      </div>
    </div>
  );
}
