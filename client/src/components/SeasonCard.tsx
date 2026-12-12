import { CalendarClock } from "lucide-react";
import type { Workspace } from "@shared/types";
import { seasonFor } from "@shared/seasons";
import { yearNumber } from "@shared/roads";
import { go } from "../lib/router";
import { useOwnerView } from "../lib/store";

/** When the student's field usually recruits interns, so they know whether to apply now or prepare. */
export function SeasonCard({ w, inline }: { w: Workspace; inline?: boolean }) {
  const owner = useOwnerView();
  // Internship seasons are a college thing; trade, apprenticeship, high school, working and military paths don't have one.
  // The field is the student's target roles when they named some ("Welding Technology Certificate" isn't tech).
  if (["trade", "apprenticeship", "high-school", "working", "military", "some-college"].includes(w.profile.path || "")) return null;
  if (/certificate|apprentic|weld|hvac|plumb|electrician|cosmetolog|lineworker|cdl\b/i.test(`${w.profile.major} ${w.profile.targetRoles}`)) return null;
  // One source for everyone (Dec 4): the recruiting-windows study, with what it means for this student's year.
  const year = yearNumber(w.profile.classYear || "");
  const s = seasonFor(w.profile.targetRoles, undefined, year) || seasonFor([w.profile.major, w.profile.interests].join(" "), undefined, year);
  if (!s) return null;
  // Home (Dec 12): one line at the top of "Openings for you", not a lone band at the bottom of the page.
  if (inline) return (
    <div className={"season-line" + (s.open ? " open" : "")} data-testid="season-card">
      <CalendarClock size={15} aria-hidden />
      <span className="grow"><b>{s.open ? `${s.label} internships are recruiting now.` : `${s.label} internships open in ${s.opens}.`}</b> {s.forYear || `Usually ${s.window}.`} <a href={s.source} target="_blank" rel="noreferrer">Source</a></span>
      {!s.open && <button className="btn btn-ghost btn-sm" onClick={() => go("/resume?tab=base")} data-testid="button-season-go">Get ready</button>}
    </div>
  );
  if (owner) return (
    // Owners: a plain band with the countdown up front (no dark bands, Dilan Nov 22).
    <section className="season-band" data-testid="season-card">
      <span className="season-cd"><b>{s.open ? "Now" : `~${s.monthsUntil}`}</b>{s.open ? "open" : s.monthsUntil === 1 ? "month" : "months"}</span>
      <span className="grow"><b>{s.open ? `${s.label} internships are recruiting now` : `${s.label} internships open in ${s.opens}`}</b><small>{s.forYear ? `${s.forYear} ` : `Usually ${s.window}. `}<a href={s.source} target="_blank" rel="noreferrer">Source</a></small></span>
      <button className="btn btn-sm" onClick={() => go(s.open ? "/opportunities" : "/resume?tab=base")} data-testid="button-season-go">{s.open ? "See openings" : "Get ready"}</button>
    </section>
  );
  return (
    <section className="card card-pad row season-card" style={{ gap: 12, alignItems: "flex-start" }} data-testid="season-card">
      <CalendarClock size={20} style={{ color: "var(--fox)", flexShrink: 0, marginTop: 2 }} />
      <div className="stack-sm grow" style={{ gap: 4 }}>
        <b className="small">{s.open ? `${s.label} internships are recruiting now` : `${s.label} internships usually open in ${s.opens}${s.monthsUntil === 1 ? ", next month" : ` (in about ${s.monthsUntil} months)`}`}</b>
        <span className="small muted">{s.forYear ? "" : `Usually ${s.window}. `}{s.note} <a href={s.source} target="_blank" rel="noreferrer" className="xs">Source</a></span>
      </div>
      <button className="btn btn-secondary btn-sm" onClick={() => go(s.open ? "/opportunities" : "/resume?tab=base")}>{s.open ? "See openings" : "Get ready"}</button>
    </section>
  );
}
