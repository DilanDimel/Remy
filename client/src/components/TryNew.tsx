// "Try the new layout" (Dec 19, Dilan: "put all the options on there so I can click through on the website and let
// people try it"). Owners only: a switch on Home, Jobs and Community flips those pages between today's layout and the
// proposed one from the Dec 19 site test. The choice is kept on this device; students never see the switch or the layout.
import { useEffect, useSyncExternalStore } from "react";
import { ArrowUpRight } from "lucide-react";
import { datedPlan, planDay } from "@shared/datedPlan";
import { roadFor, planYear } from "@shared/roads";
import type { Workspace } from "@shared/types";
import { useOwnersOnly } from "../lib/store";

const KEY = "remy-try-layout";
const subs = new Set<() => void>();
const read = () => { try { return localStorage.getItem(KEY) === "new"; } catch { return false; } };
const write = (on: boolean) => { try { localStorage.setItem(KEY, on ? "new" : "today"); } catch { /* private mode */ } subs.forEach((f) => f()); };
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

/** True when an owner has the proposed layout on. Also hangs `try-new` on <html> so the CSS block can restyle the page. */
export function useTryNew() {
  const owner = useOwnersOnly(), picked = useSyncExternalStore(sub, read, () => false);
  const on = owner && picked;
  useEffect(() => { document.documentElement.classList.toggle("try-new", on); return () => document.documentElement.classList.remove("try-new"); }, [on]);
  return on;
}

export function TryNewSwitch() {
  const owner = useOwnersOnly(), on = useTryNew();
  if (!owner) return null;
  return (
    <div className="pv-switch tn-switch" role="group" aria-label="Page layout (owners)" data-testid="try-new-switch">
      <span className="xs muted">Owners · try a layout</span>
      <button className={"chip" + (!on ? " chip-on" : " chip-plain")} aria-pressed={!on} onClick={() => write(false)} data-testid="button-try-today">Today</button>
      <button className={"chip" + (on ? " chip-on" : " chip-plain")} aria-pressed={on} onClick={() => write(true)} data-testid="button-try-new">New</button>
    </div>
  );
}

/** Home's third column in the new layout: the next dates from My Path and where it leads, so Home and My Path are one story. */
export function HomePath({ w }: { w: Workspace }) {
  const p = w.profile, year = planYear(p), about = [p.major, p.minors, p.targetRoles].join(" ");
  const road = roadFor(p.major, p.path) || roadFor([p.targetRoles, p.interests].join(" "), p.path);
  const today = new Date().toISOString().slice(0, 10);
  const dates = datedPlan({ field: [road?.label, about].filter(Boolean).join(" "), year, graduation: p.graduation, road }).filter((d) => d.by >= today).sort((a, b) => a.by.localeCompare(b.by)).slice(0, 4);
  const goal = (p.targetRoles || "").split(",")[0].trim();
  return (
    <section className="tn-path" aria-labelledby="h-path" data-testid="home-path">
      <div className="home-list-head"><h2 id="h-path">Your path</h2><a href="/path" className="btn btn-ghost btn-sm">Open My Path <ArrowUpRight size={14} /></a></div>
      {dates.length ? <ol>{dates.map((d) => <li key={d.id}><span>{planDay(d.by)}</span>{d.title}</li>)}</ol> : <p className="muted small">No dated steps yet. Open My Path to pick your field.</p>}
      {goal && <a className="tn-goal" href="/path"><small>Where it leads</small><b>{goal}</b></a>}
    </section>
  );
}
