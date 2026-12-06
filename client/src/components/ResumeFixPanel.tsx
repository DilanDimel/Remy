// One "things to fix" panel beside the resume (owners, Simpler Remy, Dec 3). Dilan's hands-on test: the side column of
// five cards (format, review, ATS X-Ray, LinkedIn, approved materials) didn't say what it was, three buttons started the
// same fix with three counts, and views opened inside it ran past the resume. Now: the flagged lines grouped in plain
// words (the same list the walk, the chat and Remy's offer use), then a few one-line checks. The panel is sticky with
// its own scroll, so it never grows past the resume.
import { useMemo, useState } from "react";
import { Check, CircleAlert } from "lucide-react";
import type { ResumeDoc, ResumeQuality } from "@shared/types";
import { filePages, reviewResume } from "@shared/review";
import { fixLines, type Cat, type FixLine } from "@shared/markup";
import { AtsXray, atsChecks } from "./AtsXray";
import { useFormat } from "./FormatCheck";
import { useStore } from "../lib/store";
import type { SideCtx } from "./ResumeMarkup";

const FIELD_LABEL = { name: "Full name", email: "Email", phone: "Phone", location: "City, state", links: "LinkedIn URL" } as const;
// What each highlight filter means, said once in the panel while that filter is on.
const ABOUT: Record<Cat, [string, string]> = {
  action: ["Action words", "Every line should open with what you did. Recruiters read the first word first."],
  hard: ["Hard skills & tools", "What postings and resume filters search for. Keep each one where you really used it."],
  soft: ["Soft skills", "Believable when a line shows it happening, with a number or a result next to it."],
  number: ["Numbers", "Numbers make a line easy to believe. Add one only where you know the real figure."],
  result: ["Results", "What changed because of you. The strongest kind of line."],
};
const GROUPS: [FixLine["kind"], string][] = [["numbers", "Add a number"], ["verbs", "Start with what you did"]];

export function ResumeFixPanel({ doc, upd, quality, ctx, onEditByHand, onFormats }: { doc: ResumeDoc; upd: (fn: (d: ResumeDoc) => void) => void; quality?: ResumeQuality; ctx: SideCtx; onEditByHand: () => void; onFormats: () => void }) {
  const lines = useMemo(() => fixLines(doc), [doc]);
  const { ws } = useStore();
  const { todo, good } = useMemo(() => reviewResume(doc, { listLike: true, pages: filePages(ws?.resume) }), [doc, ws?.resume]);
  const contact = todo.find((t) => t.kind === "contact");
  const dates = todo.find((t) => t.kind === "dates");
  const total = lines.length + (contact ? 1 : 0) + (dates ? 1 : 0);
  const [all, setAll] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [why, setWhy] = useState(false);
  const fmt = useFormat();
  const fmtBad = fmt?.findings.filter((x) => x.level !== "tip") || [];
  // Name, email and phone are the Contact row; the rest is whether a job site can read the file.
  const readable = atsChecks(doc, true).checks.filter(([l]) => !["Name", "Email", "Phone"].includes(l)).every(([, ok]) => ok);
  const checks: [string, boolean, string, (() => void) | null][] = [
    ["Job sites can read it", readable, why ? "Hide" : "Why", () => setWhy(!why)],
    [fmt?.look ? "Using one of Remy's clean formats" : fmtBad.length ? fmtBad[0].title.replace(/\.$/, "") : "Clean format", !fmtBad.length || !!fmt?.look, fmtBad.length && !fmt?.look ? "See 3 clean formats" : "Change", onFormats],
    ["Every entry has dates", !dates, "Add", dates ? onEditByHand : null],
    ["Contact details", !contact, "Add", contact ? () => setContactOpen(true) : null],
  ];
  const row = (l: FixLine) => (
    <button key={l.id} className="rfp-row" onClick={() => ctx.start(l.text)} title={l.where} data-testid="rfp-line"><span className="rfp-dot" /><span className="rfp-t">{l.text}</span></button>
  );
  const about = ctx.filter && ABOUT[ctx.filter];
  const forFilter = ctx.filter === "action" ? lines.filter((l) => l.kind === "verbs") : ctx.filter === "number" ? lines.filter((l) => l.kind === "numbers") : [];
  return (
    <div className="rfp-in" data-testid="resume-fix-panel">
      <div className="rfp-sec">
        <div className="rfp-h"><h3>{about ? about[0] : total ? `${total} thing${total === 1 ? "" : "s"} to fix` : "Nothing big to fix"}</h3>{!about && total > 0 && <span className="xs muted" data-testid="rfp-count">{lines.length} line{lines.length === 1 ? "" : "s"}{total > lines.length ? ` + ${total - lines.length} more` : ""}</span>}</div>
        {about ? <p className="xs muted">{about[1]}</p>
          : lines.length > 0 ? <>
            <p className="xs muted">Click a line to fix it right on your resume. Remy uses only what you already wrote, and nothing changes until you press Use it.</p>
            {!ctx.walking && <button className="btn btn-secondary btn-sm rfp-start" onClick={() => ctx.start()} data-testid="button-walk-start">Fix them one by one</button>}
          </> : <p className="xs muted">{good[0] || "Your lines read strong."}</p>}
      </div>
      {ctx.coach && <div className="rfp-sec rfp-coach">{ctx.coach}</div>}
      {about ? (
        <div className="rfp-sec">
          {forFilter.length > 0 ? <div className="rfp-group"><span className="rfp-gh">{ctx.filter === "action" ? "Lines that don't start with what you did" : "Lines that could use a number"} · {forFilter.length}</span>{forFilter.map(row)}</div>
            : <p className="xs muted">Nothing to fix here. The highlighted words on your resume are what Remy found.</p>}
        </div>
      ) : (lines.length > 0 || contact || dates) && (
        <div className="rfp-sec">
          {GROUPS.map(([k, label]) => { const g = lines.filter((l) => l.kind === k); if (!g.length) return null; const shown = all ? g : g.slice(0, 4); return (
            <div key={k} className="rfp-group" data-testid={`rfp-group-${k}`}>
              <span className="rfp-gh">{label} · {g.length}</span>
              {shown.map(row)}
              {g.length > shown.length && <button className="rfp-more" onClick={() => setAll(true)} data-testid="rfp-more">+ {g.length - shown.length} more</button>}
            </div>
          ); })}
          {contact && <div className="rfp-group">
            <span className="rfp-gh">Contact</span>
            <button className="rfp-row" onClick={() => setContactOpen(!contactOpen)} aria-expanded={contactOpen} data-testid="rfp-contact"><span className="rfp-dot" /><span className="rfp-t">{contact.title}</span></button>
            {contactOpen && contact.kind === "contact" && contact.fields.map((f) => (
              <label key={f} className="field"><span>{FIELD_LABEL[f]}</span>
                <input className="input" value={doc.contact[f]} onChange={(e) => upd((d) => { d.contact[f] = e.target.value; })} data-testid={`review-input-${f}`} /></label>
            ))}
          </div>}
          {dates && <div className="rfp-group">
            <span className="rfp-gh">Dates</span>
            <button className="rfp-row" onClick={onEditByHand} data-testid="rfp-dates"><span className="rfp-dot" /><span className="rfp-t">{dates.title}</span></button>
          </div>}
        </div>
      )}
      <div className="rfp-sec">
        <div className="rfp-h"><h3 className="rfp-h-small">Checks</h3><span className="xs muted">{checks.filter((c) => c[1]).length} of {checks.length} pass</span></div>
        {checks.map(([label, ok, act, on]) => (
          <div key={label} className="rfp-check">
            {ok ? <Check size={15} className="rfp-ok" /> : <CircleAlert size={15} className="rfp-miss" />}
            <span className="small">{label}</span>
            {on && <button className="rfp-link" onClick={on} data-testid={`rfp-check-${label.split(" ")[0].toLowerCase()}`}>{act}</button>}
          </div>
        ))}
        {why && <div className="rfp-detail"><AtsXray doc={doc} quality={quality} upd={upd} brief /></div>}
      </div>
    </div>
  );
}
