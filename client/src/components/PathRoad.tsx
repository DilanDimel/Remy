// My Path's dates on the path itself (Dilan, Dec 12: "people won't scroll down for the dates, integrate them into my
// path"). One road from Today to the season ahead, each stop a date with what to do by then, right above the map in the
// same card. Tap a stop for the detail and "Add to calendar". Items come from shared/datedPlan.ts (same as DatedPlan).
import { useState } from "react";
import { CalendarCheck, CalendarPlus, Check, ExternalLink, Flag, List, GraduationCap, Rocket, Sparkles, Sun } from "lucide-react";
import { planDay, type PlanItem } from "@shared/datedPlan";
import type { Task } from "@shared/types";
import { go } from "../lib/router";

const CAT: Record<PlanItem["kind"], Task["category"]> = { season: "Apply", program: "Apply", step: "Prepare", summer: "Apply", intl: "Prepare", lastmile: "Prepare" };
// One gem hue per kind of date, so the road reads at a glance (the key under the road says which is which).
const KIND: Record<PlanItem["kind"], { hue: string; label: string; Icon: typeof Flag }> = {
  season: { hue: "var(--gem-blue)", label: "Openings", Icon: Rocket },
  program: { hue: "var(--gem-violet)", label: "Programs", Icon: GraduationCap },
  summer: { hue: "var(--gem-teal)", label: "Summer", Icon: Sun },
  step: { hue: "var(--gem-gold)", label: "Your steps", Icon: Flag },
  lastmile: { hue: "var(--gem-gold)", label: "Your steps", Icon: Flag },
  intl: { hue: "var(--gem-pink)", label: "Visa", Icon: Flag },
};
const short = (s: string) => s.replace(/^Apply to (your first )?/, "").replace(/^[^:]{0,60}: /, "");

export function PathRoad({ items, task, add, onAll }: { onAll: () => void; items: PlanItem[]; task: (title: string) => Task | undefined; add: (title: string, why: string, category: Task["category"], due: string) => unknown }) {
  const [openDay, setOpenDay] = useState("");
  if (!items.length) return null;
  // One stop per day; a day with three programs is one stop that says so.
  const days = [...new Set(items.map((i) => i.by))].sort().slice(0, 7);
  const stops = days.map((by) => ({ by, list: items.filter((i) => i.by === by) }));
  const shown = stops.find((s) => s.by === openDay);
  const kinds = [...new Map(items.map((i) => [KIND[i.kind].label, KIND[i.kind]])).values()];
  const planned = items.filter((i) => task(i.title)?.due).length;
  const left = items.length - stops.reduce((n, s) => n + s.list.length, 0);
  return (
    <div className="prd" data-testid="path-road">
      <div className="prd-top">
        <b className="prd-h"><CalendarCheck aria-hidden="true" /> Your dates on the way</b>
        <span className="prd-key" aria-label="Key">{kinds.map((k) => <span key={k.label} style={{ "--k": k.hue } as React.CSSProperties}><i aria-hidden="true" />{k.label}</span>)}</span>
        <span className="prd-meta">{planned ? `${planned} of ${items.length} on your calendar` : `${items.length} dates coming up`}</span>
      </div>
      <ol className="prd-road" aria-label="Your dates, soonest first">
        <li className="prd-stop prd-now" aria-label="Today"><span className="prd-pin"><Sparkles aria-hidden="true" /></span><small>Today</small><b>You are here</b></li>
        {stops.map((s) => {
          const first = s.list[0], k = KIND[first.kind], on = s.list.every((i) => !!task(i.title)?.due);
          return (
            <li key={s.by} className={"prd-stop" + (openDay === s.by ? " sel" : "") + (on ? " on" : "")} style={{ "--k": k.hue } as React.CSSProperties}>
              <button onClick={() => setOpenDay(openDay === s.by ? "" : s.by)} aria-expanded={openDay === s.by} data-testid="button-road-stop">
                <span className="prd-pin">{on ? <Check aria-hidden="true" /> : <k.Icon aria-hidden="true" />}{s.list.length > 1 && <em>{s.list.length}</em>}</span>
                <small>by {planDay(s.by)}</small>
                <b>{s.list.length > 1 ? `${s.list.length} ${KIND[first.kind].label.toLowerCase()} close` : short(first.title)}</b>
              </button>
            </li>
          );
        })}
        <li className="prd-stop prd-more"><button onClick={onAll} data-testid="button-road-more"><span className="prd-pin">{left > 0 ? `+${left}` : <List aria-hidden="true" />}</span><small>{left > 0 ? "Later" : "Every date"}</small><b>All dates and programs</b></button></li>
      </ol>
      {shown && (
        <div className="prd-detail" data-testid="road-detail">
          {shown.list.map((i) => {
            const t = task(i.title), on = !!t?.due;
            return (
              <div key={i.id} className="prd-item" style={{ "--k": KIND[i.kind].hue } as React.CSSProperties}>
                <div><b>{i.title}</b><span>{i.why}{i.sure === false && <em> Last year's dates. Check the site.</em>}</span></div>
                <div className="prd-acts">
                  {i.source && <a className="btn btn-ghost btn-sm" href={i.source} target="_blank" rel="noreferrer" data-testid="link-road-source"><ExternalLink /> Source</a>}
                  {i.link && <button className="btn btn-ghost btn-sm" onClick={() => go(i.link!)} data-testid="button-road-go">{i.link.startsWith("/opportunities") ? "See openings" : "Open"}</button>}
                  {on ? <span className="dp-on"><Check /> On your calendar</span>
                    : <button className="btn btn-primary btn-sm" onClick={() => add(i.title, i.why, CAT[i.kind], i.by)} data-testid="button-road-add"><CalendarPlus /> Add to calendar</button>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
