// Remy checks the page (owners first, `pagecheck`; Dilan picked "measure first, then AI looks", Dec 4): how full the
// student's own PDF page is and how many lines still fit, what looks out of place (numbered, with pins on the page), and
// what Remy sees by eye on top. Unsaved changes are measured too, so a fix that would spill onto page 2 says so first.
import { useEffect, useState } from "react";
import type { PageFacts, ResumeDoc } from "@shared/types";
import { api } from "../lib/store";
import { useAccess } from "./ComingSoon";

/** Page 1 as a small JPEG for Remy's look (the full drawing is a 2x PNG, too big to send). */
export function pageJpeg(png: string): Promise<string> {
  return new Promise((done) => {
    const im = new Image();
    im.onload = () => {
      const w = Math.min(1000, im.width), c = document.createElement("canvas");
      c.width = w; c.height = Math.round((im.height * w) / im.width);
      const g = c.getContext("2d")!;
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); // the page's own paper, not transparent black
      g.drawImage(im, 0, 0, c.width, c.height);
      done(c.toDataURL("image/jpeg", 0.8));
    };
    im.onerror = () => done("");
    im.src = png;
  });
}

/** The measured page for this version of the resume. `img`: page 1 as drawn, sent once per saved version so Remy can
 *  look too; unsaved changes are only measured (free and instant). */
export function usePageFacts(doc: ResumeDoc, dirty: boolean, img: string | null, version: string, pdf: boolean) {
  const on = useAccess()("pagecheck") === "open" && pdf;
  const [facts, setFacts] = useState<{ v: string; f: PageFacts | null } | null>(null);
  const [looked, setLooked] = useState<string | null>(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    const look = !dirty && !!img && looked !== version;
    const t = setTimeout(() => {
      api<PageFacts | null>("POST", "/api/resume/page-check", { ...(dirty ? { doc } : {}), ...(look ? { img } : {}) })
        .then((f) => { if (!live) return; setFacts({ v: version, f }); if (look) setLooked(version); })
        .catch(() => live && setFacts({ v: version, f: null }));
    }, dirty ? 500 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [on, version, dirty, img]);
  return { on, facts: on && facts?.v === version ? facts.f : null };
}

export function PageCheckCard({ facts, overBy }: { facts: PageFacts; overBy: number }) {
  const [open, setOpen] = useState(false);
  const one = facts.pages === 1;
  const room = facts.linesLeft === 0 ? "No room left: one more line goes onto page 2" : facts.linesLeft === 1 ? "Room for about 1 more line" : `Room for about ${facts.linesLeft} more lines`;
  // Each finding names its line, so the student knows which one without hunting for the pin.
  const clip = (t: string) => (t.length > 40 ? t.slice(0, 41).replace(/\s+\S*$/, "") + "…" : t);
  const notes = [...facts.odd.map((o) => ({ pin: true, text: o.kind === "dates" ? o.detail : `“${clip(o.text.replace(/^[•●▪◦‣∙·*–-]\s*/, ""))}”${(o.lines || 1) > 1 ? ` and ${o.lines! - 1} more ${o.lines === 2 ? "line" : "lines"}` : ""}: ${o.detail}` })),
    ...(facts.look || []).map((t) => ({ pin: false, text: t }))];
  return (
    <div className="pc" role="status" data-testid="page-check">
      <div className="pc-head">
        <b className="small">Remy checked your page</b>
        {one ? <>
          <span className="pc-meter" aria-hidden="true"><span style={{ width: `${facts.full}%` }} /></span>
          <span className="small" data-testid="page-check-room">{facts.full}% full · {room}</span>
        </> : !overBy && <span className="small" data-testid="page-check-room">{facts.lastLines} {facts.lastLines === 1 ? "line runs" : "lines run"} onto page {facts.pages}</span>}
        {notes.length > 0 && <button className="btn btn-ghost btn-sm" aria-expanded={open} onClick={() => setOpen(!open)} data-testid="button-page-check-notes">{notes.length} {notes.length === 1 ? "thing looks" : "things look"} off</button>}
      </div>
      {open && (
        <ol className="pc-list" data-testid="page-check-notes">
          {notes.map((n, i) => <li key={i} className="small"><span className={n.pin ? "pc-num" : "pc-num pc-eye"} aria-hidden="true">{n.pin ? i + 1 : "•"}</span>{n.text}</li>)}
        </ol>
      )}
    </div>
  );
}
