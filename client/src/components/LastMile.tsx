// Owners (Dec 11, competitor gap 5): "After the offer" on Tracker rows marked Offer: deciding, moving, day one,
// the return offer and taxes. Steps and sources in shared/lastMile.ts; ticks are saved on the row.
import { useState } from "react";
import { Copy } from "lucide-react";
import { lastMile, mileCount } from "@shared/lastMile";
import type { TrackItem } from "@shared/types";
import { useStore } from "../lib/store";
import { Modal } from "./common";

const groupsFor = (t: TrackItem, p: { name: string; workAuth: string }) => lastMile({ company: t.company, role: t.role, name: p.name, workAuth: p.workAuth });

export function MileCell({ t, onOpen }: { t: TrackItem; onOpen: () => void }) {
  const { ws } = useStore();
  const c = mileCount(t, groupsFor(t, ws!.profile));
  return <button className="op-link link-btn tt-next" onClick={onOpen} data-testid="button-tt-lastmile">After the offer · {c.done} of {c.total}</button>;
}

export function MileModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { ws, save, run, toast } = useStore();
  const w = ws!;
  const t = w.tracker.find((x) => x.id === id);
  const [open, setOpen] = useState<string | null>(null);
  if (!t) return null;
  const groups = groupsFor(t, w.profile), done = t.lastMile || [], c = mileCount(t, groups);
  const tick = (sid: string) => run(() => save("tracker", w.tracker.map((x) => (x.id === t.id ? { ...x, lastMile: done.includes(sid) ? done.filter((d) => d !== sid) : [...done, sid] } : x))));
  const copy = (text: string) => navigator.clipboard?.writeText(text).then(() => toast("Copied. Fill in the [brackets] in your own words"), () => {});
  return (
    <Modal title={`After the offer: ${t.company}`} onClose={onClose}>
      <div className="stack-sm lm" data-testid="lastmile-modal">
        <p className="small muted">{c.done} of {c.total} done. Tick each one as you go, from deciding to your first weeks.</p>
        {groups.filter((g) => g.steps.length).map((g) => (
          <section key={g.id} className="stack-sm">
            <h3 className="dp-month">{g.title}</h3>
            <ul className="lm-steps">{g.steps.map((s) => (
              <li key={s.id} className={done.includes(s.id) ? "done" : ""}>
                <label className="lm-row"><input type="checkbox" checked={done.includes(s.id)} onChange={() => tick(s.id)} data-testid={`check-lastmile-${s.id}`} /><b>{s.title}</b></label>
                <button className="op-link link-btn xs" onClick={() => setOpen(open === s.id ? null : s.id)} aria-expanded={open === s.id} data-testid="button-lastmile-more">{open === s.id ? "Less" : "How"}</button>
                {open === s.id && <div className="lm-more stack-sm">
                  <p className="small">{s.body}</p>
                  {s.script && <><pre className="lm-script">{s.script}</pre><button className="btn btn-secondary btn-sm" onClick={() => copy(s.script!)} data-testid="button-lastmile-copy"><Copy size={14} /> Copy message</button></>}
                  <a className="xs muted" href={s.source} target="_blank" rel="noreferrer">Source</a>
                </div>}
              </li>
            ))}</ul>
          </section>
        ))}
      </div>
    </Modal>
  );
}
