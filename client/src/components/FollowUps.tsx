// Follow-ups (owners first, Dec 11): the dated follow-up on a Tracker row, its draft, and "I sent it". The note opens in
// the student's own mail app; Remy never sends it (shared/followUp.ts).
import { useState } from "react";
import { Mail } from "lucide-react";
import type { TrackItem, TrackStatus } from "@shared/types";
import { dueLabel, followMailto, followUpsDue, markFollowed, type FollowUp } from "@shared/followUp";
import { rid, useStore } from "../lib/store";
import { go } from "../lib/router";
import { Modal } from "./common";
import { useUsualWait } from "./Outcomes";

/** The Tracker's Next step cell when a follow-up is due or coming. */
export function FollowCell({ f, onOpen }: { f: FollowUp; onOpen: () => void }) {
  return (
    <button className={`op-link link-btn ${f.in <= 0 ? "tt-next" : "muted"}`} onClick={onOpen} title={f.why} data-testid="button-tt-followup">
      {dueLabel(f)}
    </button>
  );
}

/** "2 follow-ups due" above the table, opening the most overdue one. */
export function FollowStrip({ onOpen }: { onOpen: (f: FollowUp) => void }) {
  const { ws } = useStore();
  const due = followUpsDue(ws!, undefined, 0, useUsualWait());
  if (!due.length) return null;
  const f = due[0];
  return (
    <div className="card card-pad row-between fu-strip" data-testid="followup-strip">
      <span className="small"><b>{due.length} follow-up{due.length === 1 ? "" : "s"} due.</b> {f.title}{f.in < 0 ? ` (${-f.in} day${f.in === -1 ? "" : "s"} late)` : " today"}.</span>
      <button className="btn btn-primary btn-sm" onClick={() => onOpen(f)} data-testid="button-followup-strip">Write it</button>
    </div>
  );
}

export function FollowModal({ f, onClose }: { f: FollowUp; onClose: () => void }) {
  const { ws, save, run } = useStore();
  const w = ws!;
  const [subject, setSubject] = useState(f.subject);
  const [body, setBody] = useState(f.body);
  const [on, setOn] = useState("");
  const t = w.tracker.find((x) => x.id === f.trackId);
  if (!t) return null;
  const put = (next: TrackItem, msg: string) => run(() => save("tracker", w.tracker.map((x) => (x.id === t.id ? next : x))), msg).then(onClose);
  const status = (s: TrackStatus): TrackItem => ({ ...t, status: s, events: [...t.events, { id: rid("ev"), at: new Date().toISOString(), status: s, source: "Manual correction" }] });
  const close = f.kind === "close";
  return (
    <Modal title={f.title} onClose={onClose}>
      <div className="stack-sm" data-testid="followup-modal">
        <p className="small muted">{f.why}</p>
        {!close && <>
          <p className="small">{f.to ? <>To <b>{f.to.name}</b>{f.to.email ? ` (${f.to.email})` : ", no email saved yet"}.</> : <>No one saved at {f.company} yet. A recruiter or someone on the team is best.{" "}
            <button className="op-link link-btn" onClick={() => go(t.jobId ? `/opportunities?id=${t.jobId}` : "/community")} data-testid="button-followup-find">Find who to write to</button></>}</p>
          <label className="field"><span>Subject</span><input className="input" value={subject} onChange={(e) => setSubject(e.target.value)} data-testid="input-followup-subject" /></label>
          <label className="field"><span>Note</span><textarea className="textarea" style={{ minHeight: 170 }} value={body} onChange={(e) => setBody(e.target.value)} data-testid="input-followup-body" /></label>
          <p className="xs muted">Fill in the parts in [brackets] in your own words. Remy doesn't send anything: it opens in your mail app.</p>
          <div className="row wrap">
            <a className="btn btn-primary btn-sm" href={followMailto({ ...f, subject, body })} data-testid="button-followup-mail"><Mail size={14} /> Open in my mail app</a>
            <button className="btn btn-secondary btn-sm" onClick={() => put(markFollowed(t), "Noted. Remy will tell you if it's time for another")} data-testid="button-followup-sent">I sent it</button>
          </div>
        </>}
        {close && <div className="row wrap">
          <button className="btn btn-primary btn-sm" onClick={() => put(status("No reply"), "Marked No reply")} data-testid="button-followup-noreply">Mark No reply</button>
          <button className="btn btn-secondary btn-sm" onClick={() => put(markFollowed(t), "Okay, one more check-in in two weeks")} data-testid="button-followup-wait">Keep waiting</button>
        </div>}
        <div className="row wrap fu-later">
          <span className="small muted">Not yet? Remind me on</span>
          <input className="input" type="date" style={{ width: "auto" }} value={on} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setOn(e.target.value)} aria-label="Remind me on" data-testid="input-followup-date" />
          <button className="btn btn-ghost btn-sm" disabled={!on} onClick={() => put({ ...t, followOn: on }, "Moved")} data-testid="button-followup-later">Move it</button>
        </div>
      </div>
    </Modal>
  );
}
