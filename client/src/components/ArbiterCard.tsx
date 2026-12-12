// Outreach Arbiter for owners (Admin → Overview, key `arbiter`): what Remy would bring up first for each active student
// right now, as counts only (Privacy: the dashboard shows no student's applications). Rules: shared/arbiter.ts.
import { useEffect, useState } from "react";
import { api, useStore } from "../lib/store";
import { useAccess } from "./ComingSoon";

type Arb = { students: number; send: number; nothing: number; byKind: Record<string, number>; held: Record<string, number>; avgWeek: number; budget: { day: number; week: number } };
const KIND: Record<string, string> = { deadline: "Deadline", interview: "Interview", follow: "Follow-up", draft: "Waiting draft", match: "New opening" };

export function ArbiterCard() {
  const { run } = useStore();
  const open = useAccess()("arbiter") === "open";
  const [d, setD] = useState<Arb | null>(null);
  useEffect(() => { if (open) run(() => api<Arb>("GET", "/api/admin/arbiter")).then((r) => r && setD(r)); }, [open]);
  if (!open || !d) return null;
  return (
    <section className="card stack-sm" data-testid="card-arbiter">
      <b>Outreach Arbiter, right now</b>
      <p className="sm muted">Active students (last 21 days): {d.students}. Remy would reach {d.send} now; {d.nothing} have nothing worth a message. Emails used: {d.avgWeek} a week on average, budget {d.budget.day} a day and {d.budget.week} a week.</p>
      <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
        {Object.entries(d.byKind).map(([k, n]) => <span className="chip" key={k}>{KIND[k] || k}: {n}</span>)}
      </div>
      {Object.entries(d.held).map(([why, n]) => <p className="xs muted" key={why}>Held for {n}: {why}</p>)}
    </section>
  );
}
