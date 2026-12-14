// Morning brief (Dec 12 proposal #2, owners-only `brief`; mockup brief-desk.png). The Outreach Arbiter's picks for today
// (shared/arbiter.ts): at most three cards, each with one why-line, one action and Not now, plus how much of Remy's
// speaking-first budget this week's emails used.
import { useEffect, useState, type ReactNode } from "react";
import { Briefcase, CalendarClock, ChevronRight, ArrowUpRight, Clock, Sun, FileText, Mic } from "lucide-react";
import type { BriefCard, BriefKind, Budget } from "@shared/arbiter";
import { firstName } from "@shared/names";
import { api, useStore } from "../lib/store";
import { go } from "../lib/router";
import { Empty, PageHead, Spinner } from "../components/common";
import { useAccess } from "../components/ComingSoon";

const ICON: Record<BriefKind, JSX.Element> = { deadline: <CalendarClock size={13} />, interview: <Mic size={13} />, follow: <Clock size={13} />, draft: <FileText size={13} />, match: <Briefcase size={13} /> };
const hello = (h: number) => (h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening");

/** Today's cards and budget, with Not now (hides a card for 3 days). Used by this page and the strip on Home. */
function useBrief() {
  const { ws, run, save } = useStore();
  const [d, setD] = useState<{ cards: BriefCard[]; budget: Budget } | null>(null);
  useEffect(() => { run(() => api<{ cards: BriefCard[]; budget: Budget }>("GET", "/api/brief")).then((r) => r && setD(r)); }, []);
  const later = async (c: BriefCard) => {
    const until = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
    setD((x) => x && { ...x, cards: x.cards.filter((y) => y.key !== c.key) });
    const today = new Date().toISOString().slice(0, 10); // days already past are dropped, so the list stays short
    const kept = Object.fromEntries(Object.entries(ws!.settings.briefLater || {}).filter(([, d]) => d >= today));
    await save("settings", { briefLater: { ...kept, [c.key]: until } });
  };
  return { ws, d, later };
}

function Card({ c, later, at }: { c: BriefCard; later: (c: BriefCard) => void; at: string }) {
  return (
    <section className="br-card" data-testid={`${at}-card-${c.kind}`}>
      <span className="br-k">{ICON[c.kind]} {c.label}</span>
      <h2 className="br-h">{c.title}</h2>
      <p className="sm">{c.body}</p>
      <p className="br-why"><b>Why:</b> {c.why}</p>
      <div className="br-acts">
        <button className="btn btn-primary btn-sm" onClick={() => go(c.action.to)} data-testid={`button-${at}-go-${c.kind}`}>{c.action.label} <ChevronRight size={14} /></button>
        <button className="btn btn-ghost btn-sm" onClick={() => later(c)} data-testid={`button-${at}-later-${c.kind}`}>Not now</button>
      </div>
    </section>
  );
}

/** Home, owners with `brief` open: Remy speaks first, at the top of the page (Dilan, Dec 12: the new parts weren't visible). */
export function BriefStrip({ empty, onShown }: { empty?: ReactNode; onShown?: (keys: string[]) => void }) {
  const { d, later } = useBrief();
  const knows = useAccess()("knows") === "open";
  // Home leaves what the brief already shows out of its lists, so nothing appears twice (Dilan, Dec 12).
  useEffect(() => { onShown?.(d?.cards.map((c) => c.key) || []); }, [d]);
  if (!d) return null;
  if (!d.cards.length && empty) return <>{empty}</>;
  return (
    <section className="br-strip" aria-label="Today's brief" data-testid="home-brief">
      <div className="row-between"><b className="br-strip-h"><Sun size={16} aria-hidden /> Today's brief</b>
        {/* Dec 14: Home's header buttons were cut; what Remy knows stays one quiet link away, beside what it explains. */}
        {knows && <a href="/accounts?tab=memory" className="btn btn-ghost btn-sm" onClick={(e) => { e.preventDefault(); go("/accounts?tab=memory"); }} data-testid="button-home-knows">What Remy knows <ArrowUpRight size={14} /></a>}
      </div>
      {d.cards.length ? <div className="br-row">{d.cards.map((c) => <Card key={c.key} c={c} later={later} at="home-brief" />)}</div>
        : <p className="sm muted">You're caught up: no deadline, interview or follow-up is close. Remy brings the next one here.</p>}
    </section>
  );
}

export default function Brief() {
  const { ws, d, later } = useBrief();
  if (!d) return <div className="page"><div className="row"><Spinner /> Loading…</div></div>;
  const name = firstName(ws!) || "there", n = d.cards.length;
  const b = d.budget;
  return (
    <div className="page" data-testid="page-brief">
      <PageHead hue="jobs" icon={<Sun size={18} />} title={`${hello(new Date().getHours())}, ${name}`}
        line={n ? `${n === 1 ? "One thing" : n === 2 ? "Two things" : "Three things"} worth your time today. That's all.` : "Nothing needs you today."} />
      <div className="br">
        <div className="br-list">
          {!n ? <Empty title="You're caught up" body="No deadlines, interviews or follow-ups are close, and no new opening beats what you have. Remy will bring the next one here." /> : d.cards.map((c) => (
            <Card key={c.key} c={c} later={later} at="brief" />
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
