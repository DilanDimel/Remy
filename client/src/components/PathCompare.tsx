// My Path testers (Dec 7, Julio's ask; Dilan picked "owner switch + invite link" and the cleaned Before): a slim bar under
// the title switches My Path between New (the plan) and Before (the Dec 3 layout without the game). Half the testers
// start on each (the server alternates), time on each is counted, and once both are seen Remy asks one question, once.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PathTest, PathVersion, Workspace } from "@shared/types";
import { api, useStore } from "../lib/store";
import { Modal, Spinner } from "./common";

const NAME: Record<PathVersion, string> = { new: "New", before: "Before" };
const MAX_SPAN = 30 * 60; // a tab left open overnight shouldn't count as hours on My Path
const asked = new Set<string>(); // "Not now" waits for the next visit (a reload), not the next click

export function PathCompare({ renderNew, renderBefore }: { renderNew: () => ReactNode; renderBefore: () => ReactNode }) {
  const { ws, setWs, save } = useStore();
  const t: PathTest = ws!.pathTest || {};
  const tRef = useRef(t);
  tRef.current = t;
  const view: PathVersion = t.view || t.first || "new";
  const [ask, setAsk] = useState(false);

  // First visit: the server picks the starting version so testers split evenly.
  useEffect(() => { if (!t.first) api<Workspace>("POST", "/api/testers/start").then(setWs).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Seconds on each version, added when the tester switches, leaves the page or hides the tab.
  const since = useRef(Date.now());
  const flush = (extra: Partial<PathTest> = {}) => {
    const cur = tRef.current, v: PathVersion = cur.view || cur.first || "new";
    const s = Math.min(MAX_SPAN, Math.round((Date.now() - since.current) / 1000));
    since.current = Date.now();
    if (s < 2 && !Object.keys(extra).length) return;
    const next = { ...cur, secs: { ...cur.secs, [v]: (cur.secs?.[v] || 0) + s }, ...extra };
    tRef.current = next;
    save("pathTest", next).catch(() => {});
  };
  useEffect(() => {
    const vis = () => { if (document.visibilityState === "hidden") flush(); else since.current = Date.now(); };
    document.addEventListener("visibilitychange", vis);
    return () => { document.removeEventListener("visibilitychange", vis); flush(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const seen = t.seen || (t.first ? [t.first] : []);
  const pick = (v: PathVersion) => { if (v !== view) flush({ view: v, seen: [...new Set([...seen, v])] }); };
  // Asked once, after both versions were opened. "Not now" asks again next visit, at most twice in all.
  const due = seen.length >= 2 && !t.answer && (t.notNow || 0) < 2 && !asked.has(ws!.profile.email || "me");
  useEffect(() => { if (due) { const id = setTimeout(() => setAsk(true), 20_000); return () => clearTimeout(id); } }, [due]);

  return (
    <>
      <div className="tb" role="region" aria-label="My Path tester" data-testid="path-tester-bar">
        <span className="tb-k">Tester</span>
        <b>Compare My Path</b>
        <span className="tb-say">{t.answer ? "Thanks, your answer is in. Switch anytime." : "You're helping the team pick a design. Use both, then say which helped more."}</span>
        <span className="mp-seg" role="group" aria-label="My Path version">
          {(["new", "before"] as const).map((v) => <button key={v} className={view === v ? "on" : ""} aria-pressed={view === v} onClick={() => pick(v)} data-testid={`button-path-version-${v}`}>{NAME[v]}</button>)}
        </span>
        <button className="btn btn-ghost btn-sm" onClick={() => setAsk(true)} data-testid="button-path-which">{t.answer ? "Change my answer" : "Which is better?"}</button>
      </div>
      {view === "before" ? renderBefore() : renderNew()}
      {ask && <WhichAsk t={t} onClose={(later) => {
        setAsk(false);
        if (later && !t.answer) { asked.add(ws!.profile.email || "me"); flush({ notNow: (t.notNow || 0) + 1 }); }
      }} />}
    </>
  );
}

function WhichAsk({ t, onClose }: { t: PathTest; onClose: (later: boolean) => void }) {
  const { setWs, run } = useStore();
  const [pick, setPick] = useState<PathVersion | "same" | "">(t.answer?.pick || "");
  const [sure, setSure] = useState(t.answer?.sure || 0);
  const [why, setWhy] = useState(t.answer?.why || "");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    const r = await run(() => api<Workspace>("POST", "/api/testers/answer", { pick, sure, why }), "Thanks! That helps the team pick.");
    setBusy(false);
    if (r) { setWs(r); onClose(false); }
  };
  return (
    <Modal title="Which My Path helped you more?" onClose={() => onClose(true)}>
      <div className="stack" data-testid="path-which">
        <p className="small muted" style={{ margin: 0 }}>You've tried both. Three quick questions, then you're done.</p>
        <div className="stack-sm">
          <b className="small">Which helped you know what to do next?</b>
          <span className="mp-seg" role="group">
            {([["new", "New"], ["before", "Before"], ["same", "About the same"]] as const).map(([k, l]) => <button key={k} className={pick === k ? "on" : ""} aria-pressed={pick === k} onClick={() => setPick(k)} data-testid={`button-which-${k}`}>{l}</button>)}
          </span>
        </div>
        <div className="stack-sm">
          <b className="small">How sure are you about your next step now?</b>
          <span className="mp-seg" role="group" aria-label="1 is not sure, 5 is very sure">
            {[1, 2, 3, 4, 5].map((n) => <button key={n} className={sure === n ? "on" : ""} aria-pressed={sure === n} onClick={() => setSure(n)} data-testid={`button-which-sure-${n}`}>{n}</button>)}
          </span>
          <span className="xs muted">1 = not sure at all, 5 = I know exactly what to do</span>
        </div>
        <label className="stack-sm">
          <b className="small">What made the difference? <span className="muted">(optional)</span></b>
          <textarea className="input" rows={3} maxLength={1000} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Anything: what was clearer, what got in the way, or &quot;I couldn't tell&quot;." data-testid="input-which-why" />
        </label>
        <div className="row" style={{ gap: 8, justifyContent: "flex-end" }}>
          <button className="btn btn-ghost btn-sm" onClick={() => onClose(true)} data-testid="button-which-later">{t.answer ? "Cancel" : "Not now"}</button>
          <button className="btn btn-primary btn-sm" disabled={!pick || !sure || busy} onClick={send} data-testid="button-which-send">{busy ? <Spinner /> : null}Send</button>
        </div>
      </div>
    </Modal>
  );
}
