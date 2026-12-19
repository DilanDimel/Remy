// Alumni routing (Dec 11, owners-only with "alumni"): the student writes one question and Remy coaches it as they type,
// then sends it to the 3 best-matched alumni (student helpers fill in while the alumni pool is small). Answers come back
// here; anyone quiet for 3 days is passed over. Helpers and alumni answer in RoutedList. server/alumni/routing.ts.
import { useEffect, useState, type ReactNode } from "react";
import { Check, Lightbulb } from "lucide-react";
import { coachQuestion, QUESTION_TOPICS, ROUTE } from "@shared/alumQuestion";
import type { AlumQuestion, RoutedQuestion } from "@shared/types";
import { api, useStore } from "../lib/store";
import { Spinner } from "./common";

const ago = (d: number) => (d === 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`);

/** The student's question box plus their questions and answers. */
type Polished = { polished: string; flags: string[] };

/** One card for everything alumni: ask a question (opens up when tapped), then the quieter ways to grow your people in
 *  one row underneath (Dec 12, Dilan: Community had four stacked cards before your own people and "looks confusing"). */
export function AskQuestions({ alumni, more }: { alumni: number; more?: ReactNode }) {
  const { run, ws } = useStore();
  // The example speaks in the student's own year and major, not one field's (build for every major).
  const year = (ws?.profile.classYear || "").toLowerCase(), major = ws?.profile.major || "";
  const example = `I'm a ${year || "student"}${major ? ` in ${major}` : ""} and I've applied to three summer programs. What should I focus on to land one for next summer?`;
  const [data, setData] = useState<{ questions: AlumQuestion[]; helper: boolean; forMe: RoutedQuestion[] } | null>(null);
  const [topic, setTopic] = useState<string>(QUESTION_TOPICS[0]);
  // From a job's "Who to contact" tab: /community?ask=<company> starts the question for the student to finish.
  const [body, setBody] = useState(() => { const c = new URLSearchParams(location.search).get("ask"); return c ? `I'm applying to ${c.slice(0, 80)}. ` : ""; });
  const [busy, setBusy] = useState("");
  // Closed it's one line to tap; it opens with topics and tips once they start (or arrive from a job's "Who to contact").
  const [opened, setOpened] = useState(() => new URLSearchParams(location.search).has("ask"));
  useEffect(() => { api<NonNullable<typeof data>>("GET", "/api/alumni/questions").then(setData, () => setData({ questions: [], helper: false, forMe: [] })); }, []);
  const coach = coachQuestion(body);
  // "Polish with Remy": shown next to the student's own words; they use it, edit it after, or keep theirs.
  const [polish, setPolish] = useState<Polished | null>(null);
  const tidy = async () => {
    setBusy("polish");
    const r = await run(() => api<Polished>("POST", "/api/alumni/questions/polish", { topic, body }));
    setBusy("");
    if (r) setPolish(r);
  };
  const send = async () => {
    setBusy("send");
    const r = await run(() => api<{ questions: AlumQuestion[] }>("POST", "/api/alumni/questions", { topic, body }));
    setBusy("");
    if (r && data) { setData({ ...data, questions: r.questions }); setBody(""); }
  };
  const close = async (id: string, state: "answered" | "closed") => {
    setBusy(id);
    const r = await run(() => api<{ questions: AlumQuestion[] }>("POST", `/api/alumni/questions/${id}`, { state }));
    setBusy("");
    if (r && data) setData({ ...data, questions: r.questions });
  };
  if (!data) return <div className="row"><Spinner /></div>;
  const open = opened || !!body.trim();
  const year0 = ws?.profile.classYear;
  const canHelp = data.helper || (!!year0 && year0 !== "First-year");
  const toggleHelper = async () => {
    setBusy("helper");
    const r = await run(() => api<{ helper: boolean; forMe: RoutedQuestion[] }>("POST", "/api/alumni/helper", { on: !data.helper }));
    setBusy("");
    if (r) setData({ ...data, helper: r.helper, forMe: r.forMe });
  };
  const shown = data.questions.filter((x) => x.state === "open" || x.days <= 30).slice(0, 4);
  return (
    <>
      <div className="op-card al-askq" data-testid="alumni-ask-question">
        <div className="stack-sm">
          <span className="op-kick">Ask the people who've done it</span>
          <b className="iv-q-t">Ask one question. Remy finds {alumni >= ROUTE.fanout ? `the ${ROUTE.fanout} alumni` : "the alumni and older students"} who fit it best.</b>
          {open && <span className="small muted">If nobody answers in {ROUTE.days} days, Remy passes it to the next person. Answers come back here.</span>}
        </div>
        {open && <div className="al-qs" role="radiogroup" aria-label="What it's about">{QUESTION_TOPICS.map((t) => <button key={t} role="radio" className={topic === t ? "on" : ""} aria-checked={topic === t} onClick={() => setTopic(t)} data-testid="button-question-topic">{t}</button>)}</div>}
        <textarea className="textarea" value={body} onChange={(e) => setBody(e.target.value)} onFocus={() => setOpened(true)} maxLength={1200} style={{ minHeight: open ? 110 : 52 }} rows={open ? 4 : 1} aria-label="Your question" autoFocus={new URLSearchParams(location.search).has("ask")}
          placeholder={open ? example : "Ask alumni anything about getting hired"} data-testid="input-question" />
        {body.trim() && <ul className="al-coach" aria-live="polite" data-testid="question-coach">
          {coach.tips.length ? coach.tips.map((t) => <li key={t.id} className={t.block ? "must" : ""}><Lightbulb size={14} aria-hidden /> {t.say}</li>)
            : <li className="ok"><Check size={14} aria-hidden /> Clear and specific. Good to send.</li>}
        </ul>}
        {polish && <div className="al-polish" data-testid="question-polish">
          <span className="op-kick">Remy's version</span>
          <p>{polish.polished}</p>
          {polish.flags.length > 0 && <p className="xs al-flag" role="note">Remy used words you didn't: {polish.flags.slice(0, 4).join(", ")}. Only keep them if they're true.</p>}
          <div className="row" style={{ gap: 8 }}>
            <button className="btn btn-secondary btn-sm" onClick={() => { setBody(polish.polished); setPolish(null); }} data-testid="button-polish-use">Use this</button>
            <button className="btn btn-ghost btn-sm" onClick={() => setPolish(null)} data-testid="button-polish-keep">Keep mine</button>
          </div>
        </div>}
        {open && <div className="al-row">
          <p className="al-note">Only your first name, year and major go with it. Never your email.</p>
          {body.trim().split(/\s+/).length >= 6 && !polish && <button className="btn btn-ghost" onClick={tidy} disabled={!!busy} data-testid="button-question-polish">{busy === "polish" && <Spinner />} Polish with Remy</button>}
          <button className="btn btn-primary" onClick={send} disabled={!coach.ready || busy === "send"} data-testid="button-question-send">{busy === "send" && <Spinner />} Send my question</button>
        </div>}
        {(more || canHelp) && <div className="al-more" data-testid="community-more">
          {more}
          {canHelp && <button className="btn btn-ghost btn-sm" onClick={toggleHelper} disabled={busy === "helper"} aria-pressed={data.helper} title={data.helper ? "Remy sends you questions from younger students in your field when there aren't enough alumni, with at most one email a day." : "Answer the odd question from younger students in your field. A few lines each, only when alumni can't."} data-testid="button-helper-toggle">{busy === "helper" && <Spinner />} {data.helper ? "Helping younger students: turn off" : "Help younger students"}<small className="tn-sub">A question now and then from your field, a few lines each</small></button>}
        </div>}
      </div>
      {shown.length > 0 && <div className="op-card al-asks" data-testid="alumni-your-questions">
        <span className="op-kick">Your questions</span>
        {shown.map((x) => (
          <div className="al-ask" key={x.id} data-testid="alumni-your-question">
            <div className="al-ask-top">
              <div><b>{x.body.length > 90 ? x.body.slice(0, 88) + "…" : x.body}</b><small>{x.topic} · {ago(x.days)}</small></div>
              <span className={`chip ${x.answers.length ? "chip-live" : "chip-plain"}`}>{x.state === "answered" ? "Helped" : x.state === "closed" ? "Closed" : x.state === "reported" ? "Being checked" : x.answers.length ? `${x.answers.length} answer${x.answers.length === 1 ? "" : "s"}` : x.waiting ? `With ${x.waiting} ${x.waiting === 1 ? "person" : "people"}` : "Looking for someone"}</span>
            </div>
            {x.state === "reported" && <p className="xs muted">Someone flagged this question, so the Remy team is taking a look before it goes out again.</p>}
            {x.state === "open" && !x.answers.length && <p className="xs muted">{x.waiting ? `Passes to the next person in ${x.passesIn || 1} day${x.passesIn === 1 ? "" : "s"} if nobody answers.` : "Everyone who fits has seen it. Remy sends it to new alumni as they join."} Asked {x.tried} so far.</p>}
            {x.answers.map((a, i) => <div className="al-answer" key={i} data-testid="alumni-answer"><p>{a.answer}</p><small><b>{a.name}</b>{a.line && ` · ${a.line}`} · {a.kind === "alum" ? "Alum" : "Student"}</small></div>)}
            {x.state === "open" && <div className="al-ask-acts">
              {x.answers.length > 0 && <button className="btn btn-primary btn-sm" onClick={() => close(x.id, "answered")} disabled={busy === x.id} data-testid="button-question-helped">This helped</button>}
              <button className="btn btn-ghost btn-sm" onClick={() => close(x.id, "closed")} disabled={busy === x.id} data-testid="button-question-close">{x.answers.length ? "Close" : "I don't need this anymore"}</button>
            </div>}
          </div>
        ))}
      </div>}
      {data.helper && data.forMe.length > 0 && <HelperCard forMe={data.forMe} set={(forMe) => setData({ ...data, forMe })} />}
    </>
  );
}

/** Questions from younger students for an older student who said "Help younger students" (the switch sits in the ask card). */
function HelperCard({ forMe, set }: { forMe: RoutedQuestion[]; set: (forMe: RoutedQuestion[]) => void }) {
  const { run } = useStore();
  const answer = async (id: string, text: string | null) => {
    const r = await run(() => api<{ forMe: RoutedQuestion[] }>("POST", "/api/alumni/helper/reply", text === null ? { id, skip: true } : { id, answer: text }));
    if (r) set(r.forMe);
    return !!r;
  };
  const flag = async (id: string, why: string) => {
    const r = await run(() => api<{ forMe: RoutedQuestion[] }>("POST", "/api/alumni/helper/report", { id, why }));
    if (r) set(r.forMe);
  };
  return (
    <div className="op-card al-helper" data-testid="alumni-helper">
      <span className="op-kick">Questions from younger students</span>
      <RoutedList list={forMe} onReply={answer} onReport={flag} />
    </div>
  );
}

/** Questions sent to one alum or helper: answer in a few lines, or "Not this time" so it passes on now. */
const REPORTS = [["unsafe", "Rude or unsafe"], ["spam", "Spam or selling"], ["personal", "Asks for personal details"]] as const;
export function RoutedList({ list, onReply, onReport }: { list: RoutedQuestion[]; onReply: (id: string, answer: string | null) => Promise<boolean>; onReport: (id: string, why: string) => void }) {
  const [text, setText] = useState<Record<string, string>>({});
  const [reporting, setReporting] = useState("");
  const [busy, setBusy] = useState("");
  const go = async (id: string, answer: string | null) => { setBusy(id); if (await onReply(id, answer)) setText({ ...text, [id]: "" }); setBusy(""); };
  return (
    <div className="al-list" data-testid="alumni-questions-for-me">
      {list.map((x) => (
        <div className="al-routed" key={x.id} data-testid="alumni-routed-question">
          <small>{x.student || "A student"} · {x.topic} · {ago(x.days)}</small>
          <p className="al-quote">"{x.body}"</p>
          {x.state === "answered" ? <div className="al-answer"><p>{x.answer}</p><small>{x.helped ? <><Check size={12} aria-hidden /> They said this helped.</> : "Your answer"}</small></div>
            : <>
              <textarea className="textarea" value={text[x.id] || ""} onChange={(e) => setText({ ...text, [x.id]: e.target.value })} maxLength={1500} style={{ minHeight: 80 }} aria-label="Your answer" placeholder="A few lines is plenty." data-testid="input-routed-answer" />
              <div className="al-li-acts">
                <button className="btn btn-primary btn-sm" onClick={() => go(x.id, text[x.id] || "")} disabled={!!busy || (text[x.id] || "").trim().split(/\s+/).length < 5} data-testid="button-routed-answer">{busy === x.id && <Spinner />} Send answer</button>
                <button className="btn btn-ghost btn-sm" onClick={() => go(x.id, null)} disabled={!!busy} title="Remy passes it to someone else right away" data-testid="button-routed-skip">Not this time</button>
                <span className="xs muted">{x.left ? `Passes on in ${x.left} day${x.left === 1 ? "" : "s"}` : "Passes on today"}</span>
                <button className="btn btn-ghost btn-sm al-report" onClick={() => setReporting(reporting === x.id ? "" : x.id)} aria-expanded={reporting === x.id} data-testid="button-routed-report">Report</button>
              </div>
              {reporting === x.id && <div className="al-reasons" role="group" aria-label="Why are you reporting it?" data-testid="routed-report-reasons">
                <span className="xs muted">Why? It stops going out until the Remy team looks.</span>
                {REPORTS.map(([k, l]) => <button key={k} className="btn btn-secondary btn-sm" onClick={() => { setReporting(""); onReport(x.id, k); }} data-testid={`button-report-${k}`}>{l}</button>)}
              </div>}
            </>}
        </div>
      ))}
    </div>
  );
}
