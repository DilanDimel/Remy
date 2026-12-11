import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Copy, Lightbulb, MessageCircle, Sparkles } from "lucide-react";
import type { Application, ClaimFlag, Job, Workspace } from "@shared/types";
import { assembleLetter, checkLetter, checkPart, guessStyle, guideFor, LETTER_PARTS, starterFor, STYLES, styleOf, type CoachNote, type LetterPart, type LetterParts, type LetterStyle } from "@shared/coverLetter";
import { api, useStore } from "../lib/store";
import { FitTextarea } from "./FitTextarea";
import { Spinner } from "./common";
import { useAccess } from "./ComingSoon";

/** Owners first (Dec 11, from Julio): is "Write it with Remy" open for this person? */
export const useLetterCoachOpen = () => useAccess()("coverletter") === "open";

type Feedback = { good: string; fixes: string[]; question: string; flags: ClaimFlag[] };
const ICON = { fix: AlertTriangle, tip: Lightbulb, good: CheckCircle2 };

function Notes({ notes, testid }: { notes: CoachNote[]; testid: string }) {
  if (!notes.length) return null;
  return (
    <ul className="lc-notes" data-testid={testid}>
      {notes.map((n, i) => { const I = ICON[n.level]; return <li key={i} className={`lc-note lc-${n.level}`}><I size={14} aria-hidden /><span>{n.text}</span></li>; })}
    </ul>
  );
}

function RemySays({ f }: { f: Feedback }) {
  return (
    <div className="lc-remy stack-sm" data-testid="letter-coach-feedback" aria-live="polite">
      <span className="eyebrow">Remy's notes</span>
      {f.good && <span className="small"><b>Works:</b> {f.good}</span>}
      {f.fixes.length > 0 && <ol className="small lc-fixes">{f.fixes.map((x, i) => <li key={i}>{x}</li>)}</ol>}
      {f.question && <span className="small"><b>Ask yourself:</b> {f.question}</span>}
      {f.flags.map((g, i) => <span key={i} className="small lc-flag"><AlertTriangle size={13} aria-hidden /> <span><b>“{g.term}”</b>: {g.message}</span></span>)}
      {!f.good && !f.fixes.length && !f.question && !f.flags.length && <span className="small muted">Nothing to change here.</span>}
    </div>
  );
}

/** Write your cover letter with Remy: the student writes each paragraph, Remy asks, checks and gives notes, never writes. */
export function LetterCoach({ a, job }: { a: Application; job: Job }) {
  const { ws, setWs, run, config } = useStore();
  const facts = useMemo(() => ({
    company: job.company, role: job.title, name: ws?.resume?.doc.contact.name || ws?.profile.name,
    school: ws?.profile.school, major: ws?.profile.major, year: ws?.profile.classYear?.toLowerCase(),
  }), [job, ws?.profile, ws?.resume?.doc.contact.name]);
  const [style, setStyle] = useState<LetterStyle>((a.coach?.style as LetterStyle) || guessStyle(`${job.title} ${job.summary} ${job.requirements.map((r) => r.quote).join(" ")}`));
  const [parts, setParts] = useState<LetterParts>(a.coach?.parts || {});
  const [fb, setFb] = useState<Partial<Record<LetterPart | "all", Feedback>>>({});
  const [busy, setBusy] = useState<LetterPart | "all" | "use" | "">("");
  const first = useRef(true);
  // Saved as they write (a second after they stop), so nothing is lost when they leave.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => { api<{ workspace: Workspace }>("PUT", `/api/applications/${a.id}/coach`, { style, parts }).catch(() => {}); }, 1200);
    return () => clearTimeout(t);
  }, [style, parts, a.id]);
  const whole = checkLetter(parts, style, job.requirements, facts);
  const letter = assembleLetter(parts, facts);
  const ask = async (part: LetterPart | "all") => {
    setBusy(part);
    const r = await run(() => api<Feedback & { feedback: Omit<Feedback, "flags">; workspace: Workspace }>("POST", `/api/applications/${a.id}/coach/feedback`, { style, parts, part }));
    if (r) { setFb((m) => ({ ...m, [part]: { ...r.feedback, flags: r.flags } })); setWs(r.workspace); }
    setBusy("");
  };
  const use = async () => {
    setBusy("use");
    const r = await run(() => api<{ workspace: Workspace }>("PUT", `/api/applications/${a.id}/letter`, { letter }), "Your letter is now your cover letter, checked against your resume");
    if (r) setWs(r.workspace);
    setBusy("");
  };
  const aiOn = !!config?.ai.available;
  const unwritten = whole.notes.some((n) => n.level === "fix" && /^Still to write/.test(n.text));
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard?.writeText(letter).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }).catch(() => {});

  return (
    <div className="lc stack" data-testid="letter-coach">
      <div className="card card-pad stack-sm">
        <h3>Write it with Remy</h3>
        <p className="small muted">You write each paragraph. Remy gives you the questions to answer, a template to start from, and notes on what to make stronger. He won't write it for you.</p>
        <label className="stack-sm lc-style">
          <span className="xs muted">Letter style for your field</span>
          <select className="input" value={style} onChange={(e) => setStyle(e.target.value as LetterStyle)} data-testid="select-letter-style">
            {STYLES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        <span className="small">{styleOf(style).lead} <span className="muted">About {styleOf(style).words[0]}-{styleOf(style).words[1]} words.</span></span>
      </div>

      <div className="lc-grid">
        <div className="stack">
          {LETTER_PARTS.map((p, i) => {
            const g = guideFor(p, style);
            const text = parts[p] || "";
            const f = fb[p];
            return (
              <section key={p} className="card card-pad stack-sm" data-testid={`letter-part-${p}`}>
                <div className="row-between">
                  <h3 className="lc-title"><span className="lc-num" aria-hidden>{i + 1}</span>{g.title}{p === "more" && <span className="xs muted"> (optional)</span>}</h3>
                </div>
                <span className="small">{g.job}</span>
                {g.tip && <span className="small lc-tip"><b>In your field:</b> {g.tip}</span>}
                <span className="xs muted">Answer these in your paragraph:</span>
                <ul className="small muted lc-asks">{g.ask.map((q) => <li key={q}>{q}</li>)}</ul>
                <FitTextarea className="textarea" style={{ minHeight: 96 }} value={text} placeholder="Write it in your own words." aria-label={g.title} onChange={(e) => setParts((m) => ({ ...m, [p]: e.target.value }))} data-testid={`input-letter-${p}`} />
                <Notes notes={checkPart(p, text, facts)} testid={`letter-notes-${p}`} />
                <div className="row lc-actions">
                  {!text.trim() && <button className="btn btn-secondary btn-sm" onClick={() => setParts((m) => ({ ...m, [p]: starterFor(p, facts) }))} data-testid={`button-letter-template-${p}`}>Start from the template</button>}
                  <button className="btn btn-secondary btn-sm" onClick={() => ask(p)} disabled={!!busy || !text.trim() || !aiOn} data-testid={`button-letter-feedback-${p}`}>{busy === p ? <Spinner /> : <MessageCircle size={14} />} Ask Remy</button>
                </div>
                {f && <RemySays f={f} />}
              </section>
            );
          })}
        </div>

        <aside className="card card-pad stack-sm lc-side" data-testid="letter-coach-check">
          <h3>Check against the posting</h3>
          <Notes notes={whole.notes} testid="letter-notes-all" />
          {job.requirements.length > 0 && <>
            <span className="xs muted">What {job.company} asks for ({whole.covered.length} of {whole.covered.length + whole.missing.length} in your letter)</span>
            <ul className="lc-reqs" data-testid="letter-coverage">
              {[...whole.covered.map((r) => [r, true] as const), ...whole.missing.map((r) => [r, false] as const)].map(([r, ok]) => (
                <li key={r.id} className={ok ? "lc-good" : "lc-open"}>{ok ? <CheckCircle2 size={14} aria-hidden /> : <span className="lc-dot" aria-hidden />}<span className="small">{r.quote}</span></li>
              ))}
            </ul>
            {whole.missing.length > 0 && <span className="xs muted">You don't need all of them. Show the two or three you can back up best; don't claim the rest.</span>}
          </>}
          <button className="btn btn-secondary btn-sm" onClick={() => ask("all")} disabled={!!busy || !letter || !aiOn} data-testid="button-letter-feedback-all">{busy === "all" ? <Spinner /> : <Sparkles size={14} />} Ask Remy about the whole letter</button>
          {fb.all && <RemySays f={fb.all} />}
          {a.generatedAt ? <>
            <button className="btn btn-primary" onClick={use} disabled={!!busy || !letter || unwritten} data-testid="button-letter-use">{busy === "use" && <Spinner />} Use this as my cover letter</button>
            <span className="xs muted">It replaces the draft in "Remy's draft", goes through the same honesty check, and is what you approve and download.</span>
          </> : <>
            <button className="btn btn-primary" onClick={copy} disabled={!letter || unwritten} data-testid="button-letter-copy"><Copy size={14} /> {copied ? "Copied" : "Copy my letter"}</button>
            <span className="xs muted">Paste it into the application. Want Word and PDF files with a tailored resume? Press Tailor with AI above; your paragraphs stay here.</span>
          </>}
        </aside>
      </div>
    </div>
  );
}
