import { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import type { Workspace } from "@shared/types";
import { api, useStore } from "../lib/store";
import { Spinner } from "./common";

export function ResumeUpload({ compact = false, onDone, onBusy, source }: { compact?: boolean; onDone?: () => void; onBusy?: (busy: boolean) => void; source?: "linkedin" }) {
  const { setWs, run, config } = useStore();
  const [busy, setBusy] = useState<"" | "file" | "text">("");
  useEffect(() => { onBusy?.(!!busy); }, [busy]);
  useEffect(() => () => onBusy?.(false), []); // the panel can close before busy resets
  const [drag, setDrag] = useState(false);
  const [paste, setPaste] = useState(false);
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const sendFile = async (f?: File | null) => {
    if (!f) return;
    setBusy("file");
    const fd = new FormData();
    fd.append("file", f);
    if (source) fd.append("source", source);
    const w = await run(() => api<Workspace>("POST", "/api/resume/upload", fd), source ? "LinkedIn read" : "Resume read — please review it");
    if (w) { setWs(w); onDone?.(); }
    setBusy("");
  };
  const sendText = async () => {
    setBusy("text");
    const w = await run(() => api<Workspace>("POST", "/api/resume/text", { text }), "Resume read — please review it");
    if (w) { setWs(w); onDone?.(); setPaste(false); }
    setBusy("");
  };
  return (
    <div className="stack">
      <div
        className={"dropzone" + (drag ? " drag" : "")}
        onClick={() => !busy && input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); sendFile(e.dataTransfer.files?.[0]); }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !busy) { e.preventDefault(); input.current?.click(); } }}
        data-testid="dropzone-resume"
        style={compact ? { padding: 18 } : undefined}
      >
        {busy === "file" ? <Spinner /> : <Upload size={22} style={{ color: "var(--plum)" }} />}
        <strong>{busy === "file" ? (config?.ai.available ? "Reading your resume with AI…" : "Reading your resume…") : "Upload your resume"}</strong>
        <span className="xs muted">PDF, Word (.docx) or .txt · up to 5 MB · text-based files work best</span>
        <input ref={input} type="file" accept=".pdf,.docx,.txt,.md" hidden onClick={(e) => e.stopPropagation()} onChange={(e) => { sendFile(e.target.files?.[0]); e.target.value = ""; }} data-testid="input-resume-file" />
      </div>
      <div className="row">
        <button className="btn btn-ghost btn-sm" onClick={() => setPaste((p) => !p)} disabled={!!busy} data-testid="button-paste-resume">Paste text instead</button>
      </div>
      {paste && (
        <div className="stack-sm">
          <textarea className="textarea" style={{ minHeight: 160 }} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste your full resume text…" aria-label="Resume text" data-testid="input-resume-text" />
          <div><button className="btn btn-primary btn-sm" disabled={text.length < 200 || !!busy} onClick={sendText} data-testid="button-submit-resume-text">{busy === "text" && <Spinner />} Read this resume</button></div>
        </div>
      )}
    </div>
  );
}

export function ProfileImport({ kind, hint, onDone, onBusy, pdfOnly }: { kind: string; hint: string; onDone?: (added: number) => void; onBusy?: (busy: boolean) => void; pdfOnly?: boolean }) {
  const { setWs, config } = useStore();
  const pdf = pdfOnly ?? /transcript/i.test(kind); // a transcript is always a PDF, wherever it's added
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { onBusy?.(busy); }, [busy]);
  useEffect(() => () => onBusy?.(false), []);
  const [text, setText] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const send = async (f?: File | null) => {
    setBusy(true);
    setError("");
    const fd = new FormData();
    fd.append("kind", kind);
    if (f) fd.append("file", f);
    else fd.append("text", text);
    // One quiet retry: a long PDF can time out once and then read fine (Dilan's transcript, Nov 27).
    let r: { workspace: Workspace; added: number } | undefined;
    for (let i = 0; i < 2 && !r; i++) {
      try { r = await api<{ workspace: Workspace; added: number }>("POST", "/api/import/profile", fd); }
      catch (e: any) {
        // A clear "what to do" instead of "Something went wrong"; limits and bad files aren't worth a retry.
        if (i === 1 || e?.status === 429 || e?.status === 400) setError(e?.status === 400 || e?.status === 429 ? String(e?.message || "") : "I couldn't read that file. Download it again as a PDF and upload it here. If it still fails, it may be a scan: try a text PDF from your portal.");
        if (e?.status === 429 || e?.status === 400) break;
      }
    }
    if (r) {
      setWs(r.workspace);
      setText("");
      onDone?.(r.added);
    }
    if (file.current) file.current.value = "";
    setBusy(false);
  };
  // Upload is the main way in; pasting is the fallback (owner feedback, Nov 20: two equal buttons didn't say what to do).
  // Transcripts are PDF only: nobody pastes a transcript (Dilan, Nov 27).
  return (
    <div className="stack-sm">
      <p className="xs muted">{hint}</p>
      <div className="row">
        <button className="btn btn-primary btn-sm" disabled={busy || !config?.ai.available} onClick={() => file.current?.click()} data-testid="button-import-upload">{busy && <Spinner />} {busy ? "Reading…" : "Upload PDF"}</button>
        <input ref={file} type="file" accept={pdf ? ".pdf,application/pdf" : ".pdf,.docx,.txt"} hidden onChange={(e) => send(e.target.files?.[0])} />
      </div>
      {error && <p className="xs" role="alert" style={{ color: "var(--error)" }} data-testid="text-import-error">{error}</p>}
      {!pdf && <textarea className="textarea" value={text} onChange={(e) => setText(e.target.value)} placeholder="Or paste the text here…" aria-label={`${kind} text`} style={{ minHeight: 80 }} data-testid={`input-import-${kind.toLowerCase().replace(/\W/g, "")}`} />}
      {!pdf && text.trim().length > 0 && <div className="row"><button className="btn btn-secondary btn-sm" disabled={busy || text.trim().length < 40 || !config?.ai.available} onClick={() => send()} data-testid={`button-import-${kind.toLowerCase().replace(/\W/g, "")}`}>{busy && <Spinner />} Read pasted text</button></div>}
    </div>
  );
}
