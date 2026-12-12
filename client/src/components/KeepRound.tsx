// Keep or Pass round (Dec 12 combined proposal #15, owners-only behind `keeppass`): the best new openings, one at a time.
// Keep saves it and tells Remy "more like this"; Pass hides it and asks one quick "why" so the next ones fit better.
// Arrow keys on computers, a swipe on phones. Same PUT /api/jobs/:id/interest signal as the Keep / Pass buttons on each card.
import { useEffect, useRef, useState } from "react";
import { BadgeCheck, Heart, Landmark, Sparkles, Users, X } from "lucide-react";
import type { Job, JobFit, Workspace } from "@shared/types";
import { JOB_INTEREST_REASONS, type JobInterestReason } from "@shared/types";
import { fitPct, liveLine, skillLine } from "@shared/keepRound";
export { roundOf } from "@shared/keepRound";
import { jobPay } from "@shared/pay";
import { shortTitle } from "@shared/org";
import { api, useStore } from "../lib/store";
import { go } from "../lib/router";
import { shortPlace } from "../lib/jobs";
import { OrgLogo } from "./OrgLogo";
import { useAccess } from "./ComingSoon";
import { useJobPeople } from "./JobPeople";

/** Owners with `keeppass` on: the round is open to them (never useOwnerView(), which is true for every student). */
export const useKeepRound = () => useAccess()("keeppass") === "open";
const WHY: Record<JobInterestReason, string> = { role: "Not my field", location: "Wrong place", format: "Remote or in person", pay: "Pay", requirements: "I don't qualify", company: "Not this employer" };

/** The entry card above the list. */
export function KeepRoundStart({ count, fresh }: { count: number; fresh: number }) {
  if (!count) return null;
  return (
    <section className="card card-pad kr-start" data-testid="keep-round-start">
      <span className="kr-k"><Sparkles size={13} aria-hidden="true" /> Keep or Pass</span>
      <p className="small"><b>{fresh ? `${fresh} new this week.` : `${count} openings you haven't looked at.`}</b> {count < (fresh || count) ? `See the best ${count}` : "See them"} one at a time and keep the ones worth applying to.</p>
      <button className="btn btn-primary btn-sm" onClick={() => go("/opportunities?round=1")} data-testid="button-start-round">Start</button>
    </section>
  );
}

export function KeepRound({ jobs, fresh, fits }: { jobs: Job[]; fresh: number; fits: Record<string, JobFit> }) {
  const { setWs, run, toast } = useStore();
  // The round is fixed when it starts, so keeping or passing doesn't reshuffle the cards still to come.
  const [deck] = useState(jobs);
  const [i, setI] = useState(0);
  const [kept, setKept] = useState(0);
  const [asking, setAsking] = useState<Job | null>(null);
  const card = useRef<HTMLElement>(null);
  const drag = useRef<{ x: number; id: number } | null>(null);
  const j = deck[i];
  const put = (job: Job, body: object) => run(() => api<Workspace>("PUT", `/api/jobs/${job.id}/interest`, body)).then((r) => { if (r) setWs(r); return r; });
  // The card leaves toward the side chosen, then the next one comes in.
  const leave = async (dir: 1 | -1) => {
    const el = card.current;
    if (el && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      await el.animate([{ transform: el.style.transform || "none", opacity: 1 }, { transform: `translateX(${dir * 120}px) rotate(${dir * 3}deg)`, opacity: 0 }], { duration: 220, easing: "cubic-bezier(.4,0,1,1)" }).finished;
    if (el) el.style.transform = "";
    setI((n) => n + 1);
  };
  const keep = () => { if (!j) return; setAsking(null); setKept((n) => n + 1); put(j, { rating: 5, keep: true }); leave(1); };
  const pass = () => {
    if (!j) return;
    const job = j;
    put(job, { rating: 1, hide: true });
    toast(`Passed on ${job.company}.`, false, { label: "Undo", run: () => { run(() => api<Workspace>("DELETE", `/api/jobs/${job.id}/interest?unhide=1`)).then((r) => r && setWs(r)); setAsking(null); setI(deck.indexOf(job)); } });
    setAsking(job);
    leave(-1);
  };
  const why = (reason: JobInterestReason | null) => { if (asking && reason) put(asking, { rating: 1, hide: true, reason }); setAsking(null); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === "ArrowRight") { e.preventDefault(); keep(); } else if (e.key === "ArrowLeft") { e.preventDefault(); pass(); }
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  });
  // Phones: drag the card past a third of its width to keep (right) or pass (left); short drags spring back.
  const down = (e: React.PointerEvent) => { if (e.pointerType !== "mouse" && !(e.target as HTMLElement).closest("button")) drag.current = { x: e.clientX, id: e.pointerId }; };
  const move = (e: React.PointerEvent) => { const d = drag.current, el = card.current; if (d && el && d.id === e.pointerId) { const dx = e.clientX - d.x; el.style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`; } };
  const up = (e: React.PointerEvent) => {
    const d = drag.current, el = card.current;
    drag.current = null;
    if (!d || !el) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > el.offsetWidth / 3) (dx > 0 ? keep : pass)();
    else el.style.transform = "";
  };

  const back = <button className="btn btn-ghost btn-sm" onClick={() => go("/opportunities")} data-testid="button-round-back">Back to the list</button>;
  if (!j) return (
    <div className="kr" data-testid="keep-round-done">
      <section className="card card-pad kr-card kr-done">
        <h2>That's the round.</h2>
        <p className="small muted">You kept {kept} of {deck.length}. Remy uses every keep and pass to pick the next ones.</p>
        {asking && <PassWhy job={asking} onPick={why} />}
        <div className="kr-acts">{kept > 0 && <button className="btn btn-primary" onClick={() => go("/opportunities?kept=1")} data-testid="button-round-see-kept">See kept</button>}{back}</div>
      </section>
    </div>
  );
  const f = fits[j.id];
  const pct = fitPct(f);
  const posted = j.foundAt;
  return (
    <div className="kr" data-testid="keep-round">
      <p className="kr-line">One at a time: keep the ones worth applying to.{fresh > deck.length ? ` The best ${deck.length} of ${fresh} new this week.` : fresh ? ` ${fresh} new this week.` : ""}</p>
      {asking && <PassWhy job={asking} onPick={why} />}
      <section ref={card} className="card card-pad kr-card" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label={`${j.title} at ${j.company}, ${i + 1} of ${deck.length}`} data-testid="keep-card">
        <div className="row-between"><span className="kr-k"><Sparkles size={13} aria-hidden="true" /> {i + 1} of {deck.length}</span>{posted && <span className="chip chip-plain">{ago(posted)}</span>}</div>
        <div className="kr-head">
          <OrgLogo company={j.company} url={j.applyUrl} />
          <div className="kr-title"><h2>{shortTitle(j.title, j.company)}</h2><span className="small muted">{[j.company, shortPlace(j.location), jobPay(j)].filter(Boolean).join(" · ")}</span></div>
          {pct !== null && <div className="kr-fit"><b>{pct}%</b><span className="xs muted">fits you</span></div>}
        </div>
        <RoundFacts j={j} f={f} />
        {f?.why && <p className="kr-why small"><Sparkles size={14} aria-hidden="true" /><span><b>Why you're getting this:</b> <span className="muted">{f.why}</span></span></p>}
        <div className="kr-acts">
          <button className="btn btn-secondary" onClick={pass} data-testid="button-round-pass"><X size={16} /> Pass</button>
          <button className="btn btn-primary" onClick={keep} data-testid="button-round-keep"><Heart size={16} /> Keep</button>
        </div>
      </section>
      <p className="xs muted kr-hint"><span className="hide-phone">Keyboard: ← pass, → keep.</span><span className="opp-phone-only">Swipe right to keep, left to pass.</span> Passing asks one quick "why" so the next ones fit better.</p>
      <div className="kr-acts">{back}</div>
    </div>
  );
}

function RoundFacts({ j, f }: { j: Job; f?: JobFit }) {
  const people = useJobPeople(j);
  const skills = skillLine(f);
  const who = [people.alumni.length ? `${people.alumni.length === 1 ? "An alum" : `${people.alumni.length} alumni`} from your school ${people.alumni.length === 1 ? "works" : "work"} there.` : "", people.known.length ? `You know ${people.known.map((c) => c.name).slice(0, 2).join(" and ")} there.` : ""].filter(Boolean).join(" ");
  const live = liveLine(j);
  return (
    <div className="kr-facts">
      {skills && <p className="kr-row small"><BadgeCheck size={16} className="kr-yes" aria-hidden="true" /><span>{skills}</span></p>}
      {who && <p className="kr-row small"><Users size={16} aria-hidden="true" /><span>{who}</span></p>}
      {live && <p className="kr-row small"><Landmark size={16} aria-hidden="true" /><span>{live}</span></p>}
    </div>
  );
}

function PassWhy({ job, onPick }: { job: Job; onPick: (r: JobInterestReason | null) => void }) {
  return (
    <div className="notice kr-ask fade-up" role="group" aria-label={`Why pass on ${job.company}?`} data-testid="round-why">
      <span className="small"><b>Why pass on {job.company}?</b></span>
      <div className="row kr-chips">
        {JOB_INTEREST_REASONS.map((r) => <button key={r} className="chip chip-plain" onClick={() => onPick(r)} data-testid={`round-why-${r}`}>{WHY[r]}</button>)}
        <button className="btn btn-ghost btn-sm" onClick={() => onPick(null)} data-testid="round-why-skip">Skip</button>
      </div>
    </div>
  );
}

function ago(iso: string) {
  const h = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 3600_000));
  return h < 1 ? "Found just now" : h < 24 ? `Found ${h} hour${h === 1 ? "" : "s"} ago` : `Found ${Math.round(h / 24)} day${Math.round(h / 24) === 1 ? "" : "s"} ago`;
}
