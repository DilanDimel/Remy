// Owners (Dec 11, competitor gap 1): My Path's dated plan, "do X by date Y" for the student's field and year.
// Items come from shared/datedPlan.ts; "Add to calendar" makes a dated to-do, which the Calendar and reminder emails use.
import { useState } from "react";
import { CalendarPlus, Check } from "lucide-react";
import { planDay, planMonth, type PlanItem } from "@shared/datedPlan";
import type { Task } from "@shared/types";
import { go } from "../lib/router";

const CAT: Record<PlanItem["kind"], Task["category"]> = { season: "Apply", program: "Apply", step: "Prepare", summer: "Apply", intl: "Prepare", lastmile: "Prepare" };

export function DatedPlan({ items, task, add }: { items: PlanItem[]; task: (title: string) => Task | undefined; add: (title: string, why: string, category: Task["category"], due: string) => unknown }) {
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  const shown = all ? items : items.slice(0, 6);
  const months = [...new Set(shown.map((i) => planMonth(i.by)))];
  const planned = items.filter((i) => task(i.title)?.due).length;
  return (
    <section className="card mp-card dp" aria-labelledby="dp-h" data-testid="dated-plan">
      <div className="mp-ch"><h2 id="dp-h">Your dates</h2><span className="mp-meta">{planned ? `${planned} of ${items.length} on your calendar` : `${items.length} dates until graduation`}</span></div>
      <p className="mp-lead">What to do by when, for your field and year. Dates are typical, so check each posting.</p>
      {months.map((mo) => (
        <div key={mo}>
          <h3 className="dp-month">{mo}</h3>
          <ol className="mp-rows">{shown.filter((i) => planMonth(i.by) === mo).map((i) => {
            const t = task(i.title), on = !!t?.due;
            return (
              <li key={i.id} className={"mp-row dp-row" + (t?.done ? " done" : "")} data-testid={`row-plan-${i.kind}`}>
                <span className="dp-day"><small>by</small>{planDay(i.by)}</span>
                <div><b>{i.title}</b><span className="mp-why">{i.why}{i.sure === false && <em className="dp-check"> Last year's dates. Check the site.</em>}
                  {i.source && <> <a className="dp-src" href={i.source} target="_blank" rel="noreferrer">Source</a></>}</span></div>
                <div className="mp-act">
                  {i.link && <button className="btn btn-ghost btn-sm" onClick={() => go(i.link!)} data-testid="button-plan-go">{i.link.startsWith("/resume") ? "Open resume" : i.link.startsWith("/opportunities") ? "See openings" : "Open"}</button>}
                  {on ? <span className="dp-on"><Check /> On your calendar</span>
                    : <button className="btn btn-secondary btn-sm" onClick={() => add(i.title, i.why, CAT[i.kind], i.by)} data-testid="button-plan-add"><CalendarPlus /> Add to calendar</button>}
                </div>
              </li>
            );
          })}</ol>
        </div>
      ))}
      {items.length > 6 && <button className="btn btn-ghost btn-sm dp-more" onClick={() => setAll(!all)} data-testid="button-plan-more">{all ? "Show fewer" : `Show all ${items.length}`}</button>}
    </section>
  );
}
