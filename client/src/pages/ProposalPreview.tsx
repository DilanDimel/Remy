// PREVIEW ONLY (Dec 12 combined proposal): real-code mockups of the proposed systems, opened with ?preview=<screen>.
// Built from the site's own components and tokens so each screenshot looks like the shipped site. Not for merging.
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BadgeCheck, Bell, Briefcase, Camera, CheckCircle2, ChevronRight, Clock, Compass, Eye, GraduationCap, Hammer, Heart, Inbox, Landmark, Lock, MessageCircle, Mic, Pencil, Send, ShieldCheck, Sparkles, Trash2, Users, X } from "lucide-react";
import { api, useStore } from "../lib/store";
import { PageHead, Remy } from "../components/common";
import { roadFor, starterCertsFor } from "@shared/roads";
import type { Occ } from "../components/DailyPath";

const CSS = `
.pv-grid{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:20px;align-items:start}
.pv-col{display:flex;flex-direction:column;gap:14px;min-width:0}
.pv-card{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:18px 20px}
.pv-k{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:var(--fox-deep);text-transform:none}
.pv-h{font-size:var(--text-lg);font-weight:700;margin:6px 0 4px;color:var(--ink)}
.pv-p{color:var(--muted-text);font-size:var(--text-sm);margin:0}
.pv-why{margin-top:10px;font-size:var(--text-xs);color:var(--muted-text);display:flex;gap:6px;align-items:flex-start}
.pv-why b{color:var(--ink)}
.pv-acts{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}
.pv-brief{display:flex;flex-direction:column;gap:12px}
.pv-brief-head{display:flex;align-items:center;gap:14px;padding:16px 20px;background:var(--surface);border:1px solid color-mix(in oklab,var(--fox) 32%,var(--line));border-radius:16px}
.pv-brief-head h2{font-size:var(--text-lg);margin:0}
.pv-n{font-size:12px;font-weight:700;color:var(--muted-text)}
.pv-row{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--line)}
.pv-row:first-child{border-top:0}
.pv-row .grow{flex:1;min-width:0}
.pv-src{font-size:11px;font-weight:600;color:var(--muted-text);background:var(--lav);border-radius:999px;padding:2px 8px;white-space:nowrap}
.pv-ring{position:relative;width:min(560px,100%);aspect-ratio:1;margin:24px auto 48px}
.pv-ring svg{position:absolute;inset:0;width:100%;height:100%}
.pv-node{position:absolute;transform:translate(-50%,-50%);width:132px;min-height:64px;padding:10px 12px;border-radius:14px;background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow);text-align:center;font-size:13px;font-weight:600;color:var(--ink);cursor:pointer;transition:transform .4s cubic-bezier(.2,.8,.2,1),box-shadow .2s}
.pv-node:hover{box-shadow:0 0 0 2px var(--fox)}
.pv-node small{display:block;font-weight:500;color:var(--muted-text);font-size:11px;margin-top:3px}
.pv-node.skill{border-style:solid;background:var(--lav)}
.pv-node.cert{background:var(--fox-soft);border-color:color-mix(in oklab,var(--fox) 40%,var(--line))}
.pv-center{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:168px;height:168px;font-size:14px;line-height:1.25;overflow:hidden;border-radius:50%;background:var(--ink);color:var(--white);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:14px;font-weight:700;box-shadow:0 0 0 8px var(--fox-soft)}
.pv-center small{font-weight:500;opacity:.75;font-size:11px;margin-top:4px}
.pv-legend{display:flex;gap:14px;justify-content:center;flex-wrap:wrap;font-size:12px;color:var(--muted-text);margin-top:6px}
.pv-legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
.pv-list2{display:none}
.pv-tabs{display:flex;gap:4px;white-space:nowrap;overflow-x:auto;border-bottom:1px solid var(--line);margin-bottom:0}
.pv-tab{padding:10px 14px;font-weight:600;font-size:14px;color:var(--muted-text);border-bottom:2px solid transparent;display:inline-flex;gap:6px;align-items:center}
.pv-tab[aria-selected=true]{color:var(--ink);border-color:var(--fox)}
.pv-count{background:var(--fox);color:var(--white);font-size:11px;border-radius:999px;padding:0 6px}
.pv-inbox{display:grid;grid-template-columns:300px minmax(0,1fr);border:1px solid var(--line);border-radius:var(--radius);background:var(--surface);overflow:hidden;min-height:560px}
.pv-threads{border-right:1px solid var(--line)}
.pv-thread{display:flex;gap:10px;padding:14px 16px;border-bottom:1px solid var(--line);align-items:flex-start}
.pv-thread[aria-current=true]{background:var(--lav)}
.pv-av{width:36px;height:36px;border-radius:50%;background:var(--lav);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;color:var(--ink);flex:none}
.pv-av.alum{background:var(--blue-bg);color:var(--blue)}
.pv-chat{display:flex;flex-direction:column}
.pv-chat-head{padding:14px 18px;border-bottom:1px solid var(--line);display:flex;align-items:center;gap:10px}
.pv-msgs{flex:1;padding:18px;display:flex;flex-direction:column;gap:10px}
.pv-b{max-width:72%;padding:10px 14px;border-radius:16px;font-size:14px;line-height:1.45}
.pv-b.them{background:var(--lav);align-self:flex-start;border-bottom-left-radius:4px}
.pv-b.me{background:var(--ink);color:var(--white);align-self:flex-end;border-bottom-right-radius:4px}
.pv-hint{align-self:center;display:flex;gap:8px;align-items:center;font-size:12px;color:var(--muted-text);background:var(--fox-soft);border-radius:999px;padding:6px 12px}
.pv-compose{display:flex;gap:8px;padding:12px;border-top:1px solid var(--line)}
.pv-compose input{flex:1;border:1px solid var(--line);border-radius:12px;padding:10px 12px;font:inherit;background:var(--bg)}
.pv-meter{display:flex;flex-direction:column;gap:4px}
.pv-bar{height:8px;border-radius:999px;background:var(--lav);overflow:hidden}
.pv-bar>span{display:block;height:100%;background:var(--sage);border-radius:999px}
.pv-bar.warn>span{background:var(--fox)}
.pv-cam{aspect-ratio:16/9;max-height:440px;width:100%;border-radius:14px;background:var(--stage);color:var(--white);display:flex;align-items:flex-end;justify-content:space-between;padding:12px;position:relative;overflow:hidden}
.pv-cam .pv-src{white-space:nowrap;display:inline-flex;align-items:center;gap:6px}
.pv-cam .dot{white-space:nowrap;position:absolute;top:12px;left:12px;font-size:11px;background:color-mix(in oklab,var(--black) 55%,transparent);padding:3px 8px;border-radius:999px;display:flex;gap:6px;align-items:center}
.pv-cam .dot:before{content:"";width:7px;height:7px;border-radius:50%;background:var(--fox)}
.pv-q{font-size:var(--text-lg);font-weight:700;line-height:1.35}
.pv-tl{display:flex;height:34px;border-radius:8px;overflow:hidden;border:1px solid var(--line)}
.pv-tl span{display:block;height:100%}
.pv-swipe{max-width:620px;margin:0 auto}
.pv-fit{font-size:28px;font-weight:800;color:var(--sage)}
.pv-pick{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.pv-opt{display:flex;gap:12px;align-items:flex-start;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--surface);text-align:left}
.pv-opt[aria-pressed=true]{border-color:var(--fox);box-shadow:0 0 0 1px var(--fox);background:var(--fox-soft)}
.pv-opt svg{flex:none;margin-top:2px;color:var(--fox-deep)}
.pv-chips{display:flex;flex-wrap:wrap;gap:8px}
.pv-chip{border:1px solid var(--line);border-radius:999px;padding:7px 12px;font-size:13px;font-weight:600;background:var(--surface)}
.pv-chip[aria-pressed=true]{background:var(--ink);color:var(--white);border-color:var(--ink)}
.pv-tbl{width:100%;border-collapse:collapse;font-size:13px}
.pv-tbl th,.pv-tbl td{text-align:left;padding:9px 8px;border-bottom:1px solid var(--line);vertical-align:top}
.pv-tbl th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted-text)}
.pv-cam:after{content:"";position:absolute;left:50%;top:48%;width:120px;height:120px;border-radius:50%;transform:translate(-50%,-50%);background:color-mix(in oklab,var(--white) 9%,transparent)}
@media (max-width:690px){
  .pv-tbl thead{display:none}.pv-tbl,.pv-tbl tbody,.pv-tbl tr,.pv-tbl td{display:block;width:100%}.pv-tbl tr{padding:10px 0;border-bottom:1px solid var(--line)}.pv-tbl td{border:0!important;padding:2px 0!important}.pv-tbl td:before{content:attr(data-label) ": ";color:var(--muted-text);font-size:12px}
  .pv-keephead{flex-wrap:nowrap!important;align-items:flex-start!important}.pv-keephead .pv-av{width:40px!important;height:40px!important;flex:none}.pv-keephead h2{font-size:18px}
  .pv-keepacts{flex-wrap:nowrap!important}.pv-keepacts .btn{flex:1;min-width:0!important}
  .pv-compose{padding-right:76px}
  .pv-grid{grid-template-columns:minmax(0,1fr)}
  .pv-inbox{grid-template-columns:1fr;min-height:0}
  .pv-threads{display:none}
  .pv-b{max-width:85%}
  .pv-pick{grid-template-columns:1fr}
}
@media (max-width:440px){
  .pv-ring{display:none}
  .pv-legend{display:none}
  .pv-list2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .pv-list2 .pv-node{position:static;transform:none;width:auto}
  .pv-list2 .pv-center{position:static;transform:none;width:auto;height:auto;border-radius:16px;grid-column:1/-1;padding:14px;box-shadow:none}
}
`;

const Why = ({ children }: { children: React.ReactNode }) => <p className="pv-why"><Sparkles size={13} aria-hidden /><span><b>Why you're getting this:</b> {children}</span></p>;

function Brief() {
  const { ws } = useStore();
  const name = ws!.profile.name?.split(" ")[0] || "there";
  const cards = [
    { k: "Opens today", icon: <Briefcase size={13} />, h: "Mayo Clinic's summer research internship opened this morning", p: "It fits you 84%. I tailored your resume for it overnight: 6 changes to look at.", act: "Look at the 6 changes", why: "you saved 3 hospital research programs, and this posting is 4 hours old. Early applicants hear back more often." },
    { k: "Day 12, no reply", icon: <Clock size={13} />, h: "Genentech usually answers within 9 days. It's day 12.", p: "Here's a two-line follow-up to the recruiter. You send it from your own mail.", act: "Read the follow-up", why: "you applied Dec 1 and marked nothing since. Based on 14 Remy students who applied there." },
    { k: "Tomorrow, 10:00 AM", icon: <Mic size={13} />, h: "Your UT Southwestern lab interview is tomorrow", p: "A 10-minute warm-up with two questions they asked last year, then your 3 best stories.", act: "Start the warm-up", why: "it's on your calendar. Practice the day before is when it helps most." },
  ];
  return (<>
    <PageHead hue="jobs" icon={<Compass size={18} />} title={`Good morning, ${name}`} line="Three things worth your time today. That's all Remy will send you today." />
    <div className="pv-grid">
      <div className="pv-brief">
        {cards.map((c, i) => (
          <section className="pv-card" key={i} data-testid={`brief-card-${i}`}>
            <span className="pv-k">{c.icon} {c.k}</span>
            <h2 className="pv-h">{c.h}</h2>
            <p className="pv-p">{c.p}</p>
            <Why>{c.why}</Why>
            <div className="pv-acts"><button className="btn btn-primary btn-sm">{c.act} <ChevronRight size={14} /></button><button className="btn btn-ghost btn-sm">Not now</button></div>
          </section>
        ))}
      </div>
      <aside className="pv-col">
        <div className="pv-card">
          <div className="row" style={{ gap: 12, alignItems: "center" }}><Remy size={44} /><div><b>Remy's week with you</b><p className="pv-p">2 of 4 messages used</p></div></div>
          <div className="pv-bar" style={{ marginTop: 12 }}><span style={{ width: "50%" }} /></div>
          <p className="pv-p" style={{ marginTop: 10 }}>Remy sends at most 1 message a day and 4 a week, never between 10 PM and 8 AM. Deadlines due today always get through.</p>
          <div className="pv-acts"><a className="btn btn-secondary btn-sm" href="/?preview=knows">What Remy knows about you</a></div>
        </div>
        <div className="pv-card">
          <b>Where Remy reaches you</b>
          {[["In Remy", "Always"], ["Phone app", "Time-sensitive only"], ["Email", "Weekly digest + deadlines"], ["Text", "Day-of deadlines (opt-in)"]].map(([a, b]) => <div className="pv-row" key={a}><span className="grow">{a}</span><span className="pv-src">{b}</span></div>)}
        </div>
      </aside>
    </div>
  </>);
}

function Knows() {
  const facts: [string, string, string][] = [
    ["You're a sophomore in Biology, thinking about research or medicine", "Your setup", "Dec 1"],
    ["You want a paid summer research internship, anywhere in Texas or remote", "Your setup", "Dec 1"],
    ["You ran 200+ PCR samples in your professor's lab", "Your resume, line 7", "Dec 3"],
    ["You prefer emails in the evening", "You changed it in Settings", "Dec 6"],
    ["You applied to Genentech on Dec 1 and haven't heard back", "Tracker", "Dec 1"],
    ["You talked to Priya Shah (alum, UT Southwestern) at the science career fair", "Your Granola notes", "Dec 9"],
    ["Your UT Southwestern lab interview is Dec 13 at 10 AM", "Google Calendar", "Dec 10"],
  ];
  return (<>
    <PageHead hue="acct" icon={<Eye size={18} />} title="What Remy knows" line="Everything Remy uses to reach out to you, and where each fact came from. Change or delete any of it." />
    <div className="pv-grid">
      <section className="pv-card" data-testid="knows-list">
        {facts.map(([f, src, at]) => (
          <div className="pv-row" key={f}>
            <CheckCircle2 size={16} color="var(--sage)" aria-hidden />
            <span className="grow">{f}<br /><span className="pv-src">{src} · {at}</span></span>
            <button className="icon-btn" aria-label="Edit"><Pencil size={15} /></button>
            <button className="icon-btn" aria-label="Forget"><Trash2 size={15} /></button>
          </div>
        ))}
      </section>
      <aside className="pv-col">
        <div className="pv-card"><ShieldCheck size={18} color="var(--sage)" /><h3 className="pv-h">Only you see this</h3><p className="pv-p">Remy never sells or shares it, and never sends anything for you. Delete a fact and Remy stops using it right away.</p></div>
        <div className="pv-card"><b>Messages this week</b>{[["Mon", "Mayo Clinic internship opened", "You opened it"], ["Wed", "Deadline: NIH summer program, Friday", "You applied"], ["Thu", "Follow up with Genentech?", "Not now (quiet 14 days)"]].map(([d, m, r]) => <div className="pv-row" key={d}><span className="pv-n">{d}</span><span className="grow">{m}<br /><span className="pv-src">{r}</span></span></div>)}</div>
      </aside>
    </div>
  </>);
}

function Circle() {
  const { ws } = useStore();
  const w = ws!;
  const [jobs, setJobs] = useState<Occ[]>([]);
  const [pick, setPick] = useState<Occ | null>(null);
  useEffect(() => { api<{ jobs: Occ[] }[]>("GET", "/api/careers?field=").then((d) => setJobs((d?.[0]?.jobs || []).slice(0, 6)), () => setJobs([])); }, []);
  const road = roadFor(w.profile.major || "") || undefined;
  const [duties, setDuties] = useState<string[]>([]);
  useEffect(() => { setDuties([]); if (pick) api<{ duties: string[] }>("GET", `/api/occupation/${encodeURIComponent(pick.soc)}`).then((d) => setDuties(d.duties), () => {}); }, [pick?.soc]);
  // The picked job's own certificates and O*NET duties, not the major's (a biology student was shown Excel).
  const certs = useMemo(() => pick ? starterCertsFor(road, w.profile.major, [pick.soc]).slice(0, 3) : [], [road, pick]);
  const short = (d: string) => { const w = d.split(/[,;:(]/)[0].split(" "); const cut = w.findIndex((x, i) => i >= 2 && /^(when|for|to|using|by|in|on|with|that|or|and)$/i.test(x)); return w.slice(0, cut > 0 ? cut : 5).join(" "); };
  const nodes = pick
    ? [...duties.slice(0, 6 - Math.min(certs.length, 3)).map((d) => ({ t: short(d), sub: "What you'd do", kind: "skill" })), ...certs.map((c) => ({ t: c.name.replace(/ \(.*\)$/, ""), sub: c.when.split(".")[0], kind: "cert" }))]
    : jobs.map((j) => ({ t: j.title, sub: j.wage ? `$${Math.round(j.wage / 1000)}K a year` : "Pay varies", kind: "job", occ: j }));
  const pos = (i: number, n: number) => { const a = (-90 + (360 / n) * i) * Math.PI / 180; return { left: `${50 + 38 * Math.cos(a)}%`, top: `${50 + 38 * Math.sin(a)}%` }; };
  const center = pick ? <div className="pv-center">{pick.title}<small>{pick.education || "Bachelor's degree"}</small></div> : <div className="pv-center">You<small>{w.profile.major || "Your major"} · {w.profile.classYear || "Sophomore"}</small></div>;
  return (<>
    <PageHead hue="path" icon={<Compass size={18} />} title="My Path" line={pick ? "What it takes, and how to get each one. Tap any to add it to your plan." : "You in the middle, the jobs your major leads to around you. Tap a job to see what it takes."}
      actions={pick ? <button className="btn btn-secondary btn-sm" onClick={() => setPick(null)} data-testid="circle-back"><ArrowLeft size={14} /> Back to you</button> : undefined} />
    <section className="pv-card" style={{ paddingBottom: 24 }}>
      <div className="pv-ring" data-testid="circle-ring">
        <svg viewBox="0 0 100 100" aria-hidden>{nodes.map((_, i) => { const a = (-90 + (360 / nodes.length) * i) * Math.PI / 180; return <line key={i} x1="50" y1="50" x2={50 + 38 * Math.cos(a)} y2={50 + 38 * Math.sin(a)} stroke="var(--line)" strokeWidth=".4" strokeDasharray="1.2 1" />; })}</svg>
        {center}
        {nodes.map((n, i) => <button key={n.t} className={`pv-node ${n.kind}`} style={pos(i, nodes.length)} onClick={() => "occ" in n && n.occ && setPick(n.occ as Occ)} data-testid={`circle-node-${i}`}>{n.t}<small>{n.sub}</small></button>)}
      </div>
      <div className="pv-list2">{center}{nodes.map((n, i) => <button key={n.t} className={`pv-node ${n.kind}`} onClick={() => "occ" in n && n.occ && setPick(n.occ as Occ)} data-testid={`circle-list-${i}`}>{n.t}<small>{n.sub}</small></button>)}</div>
      <div className="pv-legend">{pick ? <><span><i style={{ background: "var(--lav)" }} />What the job does (O*NET)</span><span><i style={{ background: "var(--fox-soft)" }} />Certificates you can earn now</span></> : <span>Jobs from the official major-to-job list, with U.S. pay data</span>}</div>
    </section>
  </>);
}

function CommunityInbox() {
  const threads = [
    { n: "Priya Shah", s: "Alum · UT Southwestern, Class of 2022", m: "Happy to look at your resume before Friday.", alum: true, on: true },
    { n: "Jordan Patel", s: "Junior · Nursing", m: "Did you hear back from Genentech?", alum: false },
    { n: "Sam Rivera", s: "Alum · Electrician apprentice, left college 2021", m: "Request: wants to ask about trade schools", alum: true },
  ];
  return (<>
    <PageHead hue="people" icon={<Users size={18} />} title="Community" line="Alumni and students from your school. Only people who chose to be here." />
    <div className="pv-tabs" role="tablist">
      <span className="pv-tab" role="tab" aria-selected="true"><Inbox size={15} /> Messages <span className="pv-count">2</span></span>
      <span className="pv-tab" role="tab" aria-selected="false"><Users size={15} /> People</span>
      <span className="pv-tab" role="tab" aria-selected="false"><GraduationCap size={15} /> From alumni</span>
    </div>
    <div className="pv-inbox" style={{ marginTop: 14 }} data-testid="inbox">
      <div className="pv-threads">{threads.map((t) => <div className="pv-thread" key={t.n} aria-current={t.on ? true : undefined}><span className={`pv-av ${t.alum ? "alum" : ""}`}>{t.n.split(" ").map((x) => x[0]).join("")}</span><div style={{ minWidth: 0 }}><b>{t.n}</b><div className="xs muted">{t.s}</div><div className="small" style={{ marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.m}</div></div></div>)}</div>
      <div className="pv-chat">
        <div className="pv-chat-head"><span className="pv-av alum">PS</span><div className="grow"><b>Priya Shah</b><div className="xs muted">Research associate at UT Southwestern · Class of '22 · usually replies in a day</div></div><span className="pv-src"><Lock size={11} /> Only you two</span></div>
        <div className="pv-msgs">
          <div className="pv-b me">Hi Priya, I'm a sophomore in biology. Could I ask how you got your first lab job at UT Southwestern?</div>
          <div className="pv-b them">Of course! Mine came from their summer undergraduate research program. Applications open in January, so you're right on time.</div>
          <div className="pv-b them">Happy to look at your resume before Friday.</div>
          <div className="pv-hint"><Sparkles size={13} /> Remy: UT Southwestern's summer research program opened yesterday. Want to save it to Tracker?</div>
        </div>
        <div className="pv-compose"><input placeholder="Write a message" aria-label="Message" /><button className="btn btn-primary btn-sm" aria-label="Send"><Send size={14} /></button></div>
      </div>
    </div>
  </>);
}

function InterviewWatch() {
  return (<>
    <PageHead hue="int" icon={<Mic size={18} />} title="Practice interview" line="UT Southwestern · Research internship · Question 2 of 5" />
    <div className="pv-grid">
      <div className="pv-col">
        <section className="pv-card">
          <span className="pv-k"><Mic size={13} /> Behavioral</span>
          <p className="pv-q" style={{ marginTop: 8 }}>Tell me about a time you had to change a plan at the last minute.</p>
          <div className="pv-cam" style={{ marginTop: 14 }} data-testid="cam"><span className="dot">Recording on this device only</span><span className="small">You · 1:12</span><span className="pv-src" style={{ background: "color-mix(in oklab,var(--black) 55%,transparent)", color: "var(--white)" }}><Camera size={11} /> Camera stays on your computer</span></div>
          <div className="pv-acts"><button className="btn btn-primary btn-sm">I'm done answering</button><button className="btn btn-ghost btn-sm">Hear the question again</button></div>
        </section>
      </div>
      <aside className="pv-col">
        <div className="pv-card">
          <b>Live, only for you</b>
          {[["Pace", "148 words a minute", 70, false, "Good: 130 to 160"], ["Filler words", "4 so far (um, like)", 35, true, "Try a short pause instead"], ["Looking at the camera", "72% of the time", 72, false, "Good"], ["Answer shape", "Situation, Task, Action…", 60, false, "Say the result next"]].map(([a, b, v, warn, tip]) => (
            <div className="pv-meter" key={a as string} style={{ marginTop: 14 }}><div className="row-between small"><span>{a}</span><b>{b}</b></div><div className={`pv-bar ${warn ? "warn" : ""}`}><span style={{ width: `${v}%` }} /></div><span className="xs muted">{tip}</span></div>
          ))}
        </div>
        <div className="pv-card"><ShieldCheck size={18} color="var(--sage)" /><p className="pv-p" style={{ marginTop: 6 }}>Remy reads your face and voice on your own computer. No video is uploaded or kept, and there's no "confidence score" about you. Turn the camera off anytime.</p></div>
      </aside>
    </div>
  </>);
}

function InterviewReport() {
  const tl: [string, number][] = [["var(--sage)", 18], ["var(--sage)", 22], ["var(--fox)", 6], ["var(--sage)", 30], ["var(--lav)", 8], ["var(--sage)", 16]];
  return (<>
    <PageHead hue="int" icon={<Mic size={18} />} title="How your practice went" line="UT Southwestern · 5 questions · 11 minutes" />
    <div className="pv-grid">
      <div className="pv-col">
        <section className="pv-card">
          <b>Question 2: changing a plan at the last minute</b>
          <div className="pv-tl" style={{ marginTop: 12 }} aria-label="Answer timeline">{tl.map(([c, w], i) => <span key={i} style={{ background: c, width: `${w}%` }} />)}</div>
          <div className="xs muted" style={{ marginTop: 6, display: "flex", justifyContent: "space-between" }}><span>0:00</span><span>1:48</span></div><div className="xs muted" style={{ marginTop: 4 }}>Situation · Task · Action · <b style={{ color: "var(--fox-deep)" }}>3 fillers at 0:41</b> · Result missing</div>
          <p className="pv-p" style={{ marginTop: 14 }}><b style={{ color: "var(--ink)" }}>What worked:</b> you set the scene in two sentences and named your own action clearly.</p>
          <p className="pv-p" style={{ marginTop: 8 }}><b style={{ color: "var(--ink)" }}>One thing to try:</b> end with the result and a number. Your resume says the event still raised $3,200, so say that.</p>
          <div className="pv-acts"><button className="btn btn-primary btn-sm">Try this answer again</button><button className="btn btn-ghost btn-sm">Hear a strong example</button></div>
        </section>
      </div>
      <aside className="pv-col">
        <div className="pv-card"><b>Across all 5 answers</b>{[["Pace", "146 wpm", "Good"], ["Filler words", "11 (2 a minute)", "Down from 19 last time"], ["Eye contact", "70%", "Good"], ["Stories with a result", "3 of 5", "Add results"]].map(([a, b, c]) => <div className="pv-row" key={a}><span className="grow">{a}<br /><span className="xs muted">{c}</span></span><b>{b}</b></div>)}</div>
      </aside>
    </div>
  </>);
}

function KeepPass() {
  return (<>
    <PageHead hue="jobs" icon={<Briefcase size={18} />} title="Jobs" line="One at a time: keep the ones worth applying to. 12 new since Monday." />
    <div className="pv-swipe">
      <section className="pv-card" data-testid="keep-card">
        <div className="row-between"><span className="pv-k"><Sparkles size={13} /> 1 of 12</span><span className="pv-src">Posted 6 hours ago</span></div>
        <div className="row pv-keephead" style={{ gap: 14, marginTop: 12, alignItems: "center" }}><span className="pv-av" style={{ width: 52, height: 52, borderRadius: 12 }}>B</span><div className="grow"><h2 className="pv-h" style={{ margin: 0 }}>Summer Research Intern, 2027</h2><div className="pv-p">Baylor Scott & White · Temple, TX · $18/hr</div></div><div style={{ textAlign: "right" }}><div className="pv-fit">84%</div><div className="xs muted">fits you</div></div></div>
        <div className="pv-row" style={{ marginTop: 12 }}><BadgeCheck size={16} color="var(--sage)" /><span className="grow small">You have 5 of the 6 skills it lists. Missing: cell culture.</span></div>
        <div className="pv-row"><Users size={16} /><span className="grow small">Students in biology kept 31% of postings like this one. An alum from your school works there.</span></div>
        <div className="pv-row"><Landmark size={16} /><span className="grow small">Baylor Scott & White answered 9 of 10 checks this month, so this posting is live.</span></div>
        <Why>it's a paid research internship in Texas, your top state, and it's new.</Why>
        <div className="pv-acts pv-keepacts" style={{ justifyContent: "center" }}><button className="btn btn-secondary" style={{ minWidth: 140 }}><X size={16} /> Pass</button><button className="btn btn-primary" style={{ minWidth: 140 }}><Heart size={16} /> Keep</button></div>
      </section>
      <p className="xs muted" style={{ textAlign: "center", marginTop: 10 }}>Keyboard: ← pass, → keep. Passing asks one quick "why" so the next ones fit better.</p>
    </div>
  </>);
}

function WhereNow() {
  const [now, setNow] = useState("college");
  const [kinds, setKinds] = useState(["Internship", "Full-time, entry level"]);
  const opts = [
    ["college", <GraduationCap size={18} />, "In college", "Two- or four-year, any year"],
    ["grad", <BadgeCheck size={18} />, "Just graduated", "Finished in the last two years"],
    ["left", <Compass size={18} />, "Left college", "Took some classes, didn't finish"],
    ["never", <Briefcase size={18} />, "Didn't go to college", "Working, or looking for a first job"],
    ["trade", <Hammer size={18} />, "In a trade or apprenticeship program", "Electrician, welding, nursing aide and more"],
    ["military", <ShieldCheck size={18} />, "Leaving the military", "Turning service into a civilian job"],
  ] as const;
  const all = ["Internship", "Full-time, entry level", "Apprenticeship", "Part-time", "Government", "Fellowship or rotational program", "Co-op", "Seasonal"];
  return (<>
    <div style={{ maxWidth: 760, margin: "0 auto" }}>
      <span className="pv-n">Step 1 of 5</span>
      <h1 style={{ fontSize: "var(--text-xl)", margin: "6px 0 4px" }}>Where are you right now?</h1>
      <p className="pv-p">Remy works for anyone starting a career. This changes what Remy shows, not who it's for.</p>
      <div className="pv-pick" style={{ marginTop: 18 }}>{opts.map(([k, icon, t, s]) => <button key={k} className="pv-opt" aria-pressed={now === k} onClick={() => setNow(k)} data-testid={`where-${k}`}>{icon}<span><b>{t}</b><br /><span className="xs muted">{s}</span></span></button>)}</div>
      <h2 className="pv-h" style={{ marginTop: 26 }}>What kinds of work are you looking for?</h2>
      <p className="pv-p">Pick any. You can change this anytime.</p>
      <div className="pv-chips" style={{ marginTop: 12 }}>{all.map((k) => <button key={k} className="pv-chip" aria-pressed={kinds.includes(k)} onClick={() => setKinds(kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k])}>{k}</button>)}</div>
      <div className="pv-card" style={{ marginTop: 20 }}><b>No degree needed?</b><p className="pv-p" style={{ marginTop: 4 }}>Remy reads each posting for "degree required". Turn this on to see only jobs that hire on skills, and shows how many are open near you.</p><label className="row small" style={{ marginTop: 10, gap: 8 }}><input type="checkbox" /> Show me jobs that don't require a degree first</label></div>
      <div className="pv-acts" style={{ justifyContent: "flex-end" }}><button className="btn btn-primary">Continue <ChevronRight size={14} /></button></div>
    </div>
  </>);
}

function ArbiterAdmin() {
  const rows: [string, string, string, string, string][] = [
    ["Student 3 (biology)", "Match: Mayo Clinic research internship", "Sent (in-app + push)", "Opened, reviewed 6 changes", "1 of 1 today"],
    ["Student 41", "Deadline: nursing externship closes today", "Sent (urgent lane)", "Applied", "urgent, counted"],
    ["Student 41", "Weekly digest", "Held to tomorrow", "–", "daily cap reached"],
    ["Student 17 (no degree)", "Follow up with IBEW apprenticeship", "Skipped", "–", "'Not now' 3 days ago (14-day snooze)"],
    ["Student 9", "Alumni reply waiting", "Held to 8 AM", "–", "quiet hours (11:40 PM local)"],
  ];
  return (<>
    <PageHead hue="acct" icon={<Bell size={18} />} title="Outreach (owners)" line="Every message Remy proposed today, what it picked, and why. 214 proposed, 61 sent, 38 acted on within 48 hours (62%)." />
    <section className="pv-card"><table className="pv-tbl" data-testid="arbiter-table"><thead><tr><th>Student</th><th>Proposed</th><th>Decision</th><th>Outcome</th><th>Why</th></tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} data-label={["Student", "Proposed", "Decision", "Outcome", "Why"][j]}>{c}</td>)}</tr>)}</tbody></table></section>
  </>);
}

const SCREENS: Record<string, () => JSX.Element> = { brief: Brief, knows: Knows, circle: Circle, inbox: CommunityInbox, interview: InterviewWatch, report: InterviewReport, keep: KeepPass, where: WhereNow, arbiter: ArbiterAdmin };

export default function ProposalPreview({ which }: { which: string }) {
  const S = SCREENS[which] || Brief;
  return <div className="page" data-testid={`preview-${which}`}><style>{CSS}</style><S /></div>;
}
