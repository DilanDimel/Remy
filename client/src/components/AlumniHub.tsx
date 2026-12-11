// PREVIEW ONLY (Dec 11, Dilan: "shouldn't we make an alumni community hub?"). Mockups built from real code with sample
// data, shown on /alumni?as=owner&hub=1 and /community?hub=1. Nothing here calls the server. Research and the proposal:
// project files alumni-dec7/hub-proposal.md. Not merged: this branch exists to take real-size screenshots.
import { useState, type ReactNode } from "react";
import { Check, ExternalLink, ThumbsUp } from "lucide-react";

const TABS = ["Questions", "Your impact", "Hiring", "Ask me anything", "Alumni in your field"] as const;
export type HubTab = (typeof TABS)[number];

export function HubTabs({ tab, setTab }: { tab: HubTab; setTab: (t: HubTab) => void }) {
  return <div className="alh-tabs" role="tablist" aria-label="Your alumni page">{TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => setTab(t)} data-testid={`tab-hub-${t.split(" ")[0].toLowerCase()}`}>{t}</button>)}</div>;
}

/** What their help led to: the student's own thank-you lines and outcomes, plus the monthly note Remy sends them. */
export function HubImpact() {
  const notes = [
    { who: "Maya, junior, Finance", when: "Dec 9", line: "Your tip on the timeline got me to apply early.", next: "Got a first-round interview" },
    { who: "Leo, sophomore, Accounting", when: "Dec 2", line: "Thank you, the timeline you sent helped me plan my spring.", next: "Applied to 3 programs" },
    { who: "Ava, sophomore, Finance", when: "Nov 18", line: "I didn't know advisory roles recruit later. Changed my plan.", next: "Changed their plan" },
  ];
  return (
    <div className="alh-cols" data-testid="hub-impact">
      <div className="stack-sm">
        <div className="al-sec" style={{ marginTop: 0 }}>What happened after you helped</div>
        <div className="al-list">{notes.map((n) => <div className="alh-note" key={n.who}>
          <div className="alh-note-top"><b>{n.who}</b><small>{n.when}</small></div>
          <p className="al-quote">"{n.line}"</p>
          <span className="chip chip-live"><Check size={12} strokeWidth={3} /> {n.next}</span>
        </div>)}</div>
        <p className="xs muted">Students write these lines themselves when they thank you. Only you see them.</p>
      </div>
      <div className="al-prev">
        <span>Your monthly note from Remy, on the 1st</span>
        <div className="alh-mail">
          <b>Your December with students</b>
          <p>You answered 2 questions this month. Maya used your timeline tip and got a first-round interview.</p>
          <p>1 student in Finance is waiting for someone like you. You have 2 of 3 asks left.</p>
          <small>One email a month, only when something happened. Turn it off on this page.</small>
        </div>
      </div>
    </div>
  );
}

/** "My team is hiring": always links the public posting, ends after 30 days. Referrals are opt-in and only after a real exchange. */
export function HubHiring() {
  const [refer, setRefer] = useState(true);
  const [n, setN] = useState(2);
  return (
    <div className="alh-cols" data-testid="hub-hiring">
      <div className="stack-sm">
        <div className="al-sec" style={{ marginTop: 0 }}>Post a "my team is hiring" note</div>
        <div className="al-form">
          <label className="al-f"><small>Role</small><input className="input" defaultValue="Summer Analyst, 2027" data-testid="input-hub-role" /></label>
          <label className="al-f"><small>Where it's based</small><input className="input" defaultValue="Dallas, TX" data-testid="input-hub-where" /></label>
          <label className="al-f" style={{ gridColumn: "1 / -1" }}><small>Link to the public posting (required, so every student can apply)</small><input className="input" defaultValue="careers.northwindpartners.com/jobs/2214" data-testid="input-hub-link" /></label>
          <label className="al-f" style={{ gridColumn: "1 / -1" }}><small>One line for students (optional)</small><input className="input" defaultValue="Small team, lots of client time. Happy to say what the interviews are like." data-testid="input-hub-line" /></label>
        </div>
        <div className="alh-toggle">
          <label className="al-check"><input type="checkbox" checked={refer} onChange={(e) => setRefer(e.target.checked)} data-testid="input-hub-refer" /> I can refer students for roles on my team</label>
          {refer && <div className="stack-sm">
            <div className="row" style={{ gap: 10, flexWrap: "wrap" }}><span className="small">Up to</span>
              <div className="al-seg" role="group" aria-label="Referrals a month">{[1, 2, 3].map((x) => <button key={x} className={n === x ? "on" : ""} aria-pressed={n === x} onClick={() => setN(x)} data-testid={`button-hub-refer-${x}`}>{x}</button>)}</div>
              <span className="small">a month</span></div>
            <ul className="alh-rules">
              <li>Only students who already traded a question with you can ask.</li>
              <li>They apply on the public posting first. A referral is never the only way in.</li>
              <li>You decide each one. Saying no is fine and they aren't told why.</li>
            </ul>
          </div>}
        </div>
        <div className="al-actions"><button className="btn btn-primary" data-testid="button-hub-post">Post it for 30 days</button><button className="btn btn-ghost" data-testid="button-hub-cancel">Not now</button></div>
      </div>
      <div className="al-prev"><span>What students see</span><HiringCard name="Jordan Ellis" line="Class of 2022 · Finance" role="Summer Analyst, 2027" company="Northwind Partners" where="Dallas, TX" note="Small team, lots of client time. Happy to say what the interviews are like." refer={refer ? n : 0} days={30} /></div>
    </div>
  );
}

function HiringCard({ name, line, role, company, where, note, refer, days, action }: { name: string; line: string; role: string; company: string; where: string; note: string; refer: number; days: number; action?: ReactNode }) {
  return (
    <div className="al-card" data-testid="hub-hiring-card">
      <span className="op-kick">My team is hiring</span>
      <div><b className="alh-role">{role}</b><small className="alh-meta">{company} · {where}</small>{action && <a className="alh-link small" href="#" onClick={(e) => e.preventDefault()}>See the public posting <ExternalLink size={12} /></a>}</div>
      <p className="al-quote">"{note}"</p>
      <div className="alh-by"><span className="al-av sm" aria-hidden>{name.split(" ").map((w) => w[0]).join("")}</span><span className="small"><b>{name}</b> · {line}</span></div>
      {refer > 0 && <p className="xs muted">Refers up to {refer} a month, after you've talked.</p>}
      <div className="al-foot"><span>Ends in {days} days</span>{action || <a className="btn btn-secondary btn-sm" href="#" onClick={(e) => e.preventDefault()}>Public posting <ExternalLink size={13} /></a>}</div>
    </div>
  );
}

/** A written Ask Me Anything for one week: students ask and upvote, the alum answers in writing when it suits them. */
export function HubAma() {
  const [qs, setQs] = useState([
    { id: 1, q: "What do analysts actually do in the first month?", by: "Junior, Finance", votes: 14, a: "" },
    { id: 2, q: "Is it worth applying if my GPA is a 3.3?", by: "Sophomore, Economics", votes: 11, a: "" },
    { id: 3, q: "How did you prepare for the technical questions?", by: "Junior, Accounting", votes: 6, a: "Mostly one book and a lot of practice out loud with a friend. Two weeks was enough." },
  ]);
  const [draft, setDraft] = useState("");
  return (
    <div className="alh-cols" data-testid="hub-ama">
      <div className="stack-sm">
        <div className="row-between"><div className="al-sec" style={{ marginTop: 0 }}>Your Ask Me Anything · Dec 15 to 21</div><span className="chip chip-live">Open</span></div>
        <p className="small muted">Students from your school ask and upvote. Answer the ones you like, in writing, any time this week. No call, no live event.</p>
        <div className="al-list">{qs.map((x, i) => <div className="alh-q" key={x.id}>
          <div className="alh-votes" aria-label={`${x.votes} votes`}><ThumbsUp size={14} /> {x.votes}</div>
          <div className="stack-sm" style={{ flex: 1, minWidth: 0 }}>
            <b>{x.q}</b><small className="alh-meta">{x.by}</small>
            {x.a ? <p className="alh-ans">{x.a}</p> : i === 0 && <>
              <textarea className="input" rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write your answer. Two or three lines is plenty." data-testid="input-hub-ama-answer" />
              <div className="row" style={{ gap: 8 }}><button className="btn btn-primary btn-sm" disabled={!draft.trim()} onClick={() => { setQs(qs.map((y) => (y.id === x.id ? { ...y, a: draft.trim() } : y))); setDraft(""); }} data-testid="button-hub-ama-answer">Post answer</button><button className="btn btn-ghost btn-sm" data-testid="button-hub-ama-skip">Skip</button></div>
            </>}
          </div>
        </div>)}</div>
      </div>
      <div className="al-prev"><span>This week so far</span>
        <div className="al-tiles" style={{ gridTemplateColumns: "1fr 1fr", margin: 0 }}>
          <div className="al-tile"><b>9</b><span>Questions</span></div>
          <div className="al-tile"><b>31</b><span>Upvotes</span></div>
          <div className="al-tile"><b>1</b><span>Answered</span></div>
          <div className="al-tile"><b>4 days</b><span>Left</span></div>
        </div>
        <p className="xs muted" style={{ marginTop: 10 }}>Answers stay on Remy for students at your school. Remy checks questions before you see them.</p>
      </div>
    </div>
  );
}

/** Other alumni from the same school who help, in the same field. Opt-in, both ways. */
export function HubPeers() {
  const [shown, setShown] = useState(true);
  const peers = [
    { n: "Priya Shah", r: "Software Engineer · Cobalt Labs", l: "Class of 2021 · Computer Science · Austin, TX", h: 7, c: "b" },
    { n: "Marcus Reed", r: "Registered Nurse · Brightline Health", l: "Class of 2020 · Nursing · Fort Worth, TX", h: 5, c: "c" },
    { n: "Elena Ruiz", r: "Associate · Harbor & Pine Advisory", l: "Class of 2023 · Finance · Houston, TX", h: 3, c: "d" },
  ];
  return (
    <div className="alh-cols" data-testid="hub-peers">
      <div className="stack-sm">
        <div className="al-sec" style={{ marginTop: 0 }}>Other alumni who help students</div>
        <div className="al-list">{peers.map((p) => <div className="al-li" key={p.n}>
          <div className="al-top"><div className={`al-av ${p.c}`} aria-hidden>{p.n.split(" ").map((w) => w[0]).join("")}</div><div><b>{p.n}</b><small>{p.r}</small><small>{p.l} · helped {p.h}</small></div></div>
          <button className="btn btn-secondary btn-sm" data-testid="button-hub-say-hi">Say hi</button>
        </div>)}</div>
        <p className="xs muted">"Say hi" opens your own mail app. Remy never sends it for you.</p>
      </div>
      <div className="al-prev"><span>Who sees you here</span>
        <label className="al-check"><input type="checkbox" checked={shown} onChange={(e) => setShown(e.target.checked)} data-testid="input-hub-peers" /> Show me to other alumni who help</label>
        <p className="xs muted" style={{ marginTop: 8 }}>Only alumni from your school who also turned this on. Students never see this list. Your email stays hidden until you write to someone.</p>
      </div>
    </div>
  );
}

/** Student side: what reaches students in Community. Hiring notes, this week's Ask Me Anything, and a referral door that
 *  only opens after an alum answered them. */
export function HubForStudents() {
  return (
    <section className="stack-sm" data-testid="hub-students">
      <h3 className="al-sec">From your alumni this month</h3>
      <div className="alh-strip">
        <div className="al-card" data-testid="hub-ama-card">
          <span className="op-kick">Ask Me Anything · ends Dec 21</span>
          <div className="al-top"><div className="al-av b" aria-hidden>PS</div><div><b>Priya Shah</b><small>Software Engineer · Cobalt Labs</small><small>Class of 2021 · Computer Science</small></div></div>
          <div className="alh-q mini"><div className="alh-votes"><ThumbsUp size={13} /> 14</div><span className="small">How do I get a first internship with no experience?</span></div>
          <div className="al-foot"><span>9 questions · 3 answered</span><button className="btn btn-primary btn-sm" data-testid="button-hub-ama-open">Ask or upvote</button></div>
        </div>
        <HiringCard name="Jordan Ellis" line="Class of 2022 · Finance" role="Summer Analyst, 2027" company="Northwind Partners" where="Dallas, TX" note="Small team, lots of client time. Happy to say what the interviews are like." refer={2} days={27}
          action={<button className="btn btn-secondary btn-sm" data-testid="button-hub-ask-jordan">Ask Jordan about it</button>} />
        <HiringCard name="Marcus Reed" line="Class of 2020 · Nursing" role="Nurse Residency, Summer 2027" company="Brightline Health" where="Fort Worth, TX" note="Our residency takes new grads. Ask me what the unit is like." refer={0} days={12}
          action={<button className="btn btn-secondary btn-sm" data-testid="button-hub-ask-marcus">Ask Marcus about it</button>} />
      </div>
      <div className="op-card alh-door" data-testid="hub-referral-door">
        <div><span className="op-kick">Jordan answered you</span>
          <p><b>Jordan can refer up to 2 students a month for roles on their team.</b> <span className="small muted">Apply on the public posting first, then ask. Remy drafts the note; you send it from your own mail.</span></p></div>
        <button className="btn btn-primary" data-testid="button-hub-ask-referral">Ask for a referral</button>
      </div>
    </section>
  );
}
