// Owners (Dec 11, competitor gap 3): early programs (insight days, sophomore programs, fellowships, federal
// internships) that fit the student's field, year and visa status. Matching in shared/programs.ts.
import { useState } from "react";
import { CalendarPlus, Check, ExternalLink } from "lucide-react";
import { closedNow, closesBy, monthName } from "@shared/programs";
import type { Program } from "@shared/programsData";
import type { Task } from "@shared/types";

// `more`: some programs are already on "Your dates" above, so this card lists only the rest (Dec 11: the same
// fellowships showed twice, once in each card).
export function ProgramsCard({ list, more, task, add }: { list: Program[]; more?: boolean; task: (title: string) => Task | undefined; add: (title: string, why: string, category: Task["category"], due: string) => unknown }) {
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, 3);
  return (
    <section className="card mp-card" aria-labelledby="pg-h" data-testid="programs-card">
      <div className="mp-ch"><h2 id="pg-h">{more ? "More early programs" : "Early programs for you"}</h2><span className="mp-meta">{list.length} {more ? "more " : ""}that take your year</span></div>
      <p className="mp-lead">{more ? "The ones with dates are already above. These are the rest: insight days, fellowships and government internships." : "Insight days, sophomore programs, fellowships and government internships. Many close months before summer."}</p>
      <ul className="mp-rows">{shown.map((p) => {
        const title = `Apply to ${p.org}: ${p.name}`, shut = closedNow(p), by = shut ? "" : closesBy(p), t = task(title);
        const facts = [shut ? `Closed for this year (usually ${monthName(p.opens) ? `${monthName(p.opens)} to ` : ""}${monthName(p.closes)})` : p.closes ? `Usually closes in ${monthName(p.closes)}` : "No set deadline posted", p.paid ? "Paid" : "", p.who ? `Who: ${p.who}` : "", p.field === "Any field" ? "Any major" : ""].filter(Boolean).join(" · ");
        return (
          <li key={p.org + p.name} className={"mp-row dp-row" + (shut ? " done" : "")} data-testid="row-program">
            <span className="dp-day"><small>{shut ? "next year" : p.closes ? "closes" : "rolling"}</small>{p.closes ? monthName(shut && p.opens ? p.opens : p.closes).slice(0, 3) : "Any"}</span>
            <div><b>{p.name}</b><span className="mp-why">{p.org} · {facts}{!p.sure && <em className="dp-check"> Dates are from last year, so check the site.</em>}</span></div>
            <div className="mp-act">
              <a className="btn btn-ghost btn-sm" href={p.url} target="_blank" rel="noreferrer" data-testid="link-program"><ExternalLink /> Official page</a>
              {by && (t?.due ? <span className="dp-on"><Check /> On your calendar</span>
                : <button className="btn btn-secondary btn-sm" onClick={() => add(title, `Usually closes in ${monthName(p.closes)}. ${p.url}`, "Apply", by)} data-testid="button-program-add"><CalendarPlus /> Add deadline</button>)}
            </div>
          </li>
        );
      })}</ul>
      {list.length > 3 && <button className="btn btn-ghost btn-sm dp-more" onClick={() => setAll(!all)} data-testid="button-programs-more">{all ? "Show fewer" : `Show all ${list.length}`}</button>}
    </section>
  );
}
