// Student Event Graph + "What Remy knows" (Dec 12 proposal, owners-only keys `events` and `knows`). One timeline of what
// the student did and what Remy did for them, built from what Remy already keeps (the workspace's own records, which
// backfills every account) plus student_events rows for things kept nowhere else (sign-ins, nudge answers). From it,
// about 30 plain facts, each with where it came from, so the student can see why Remy says what it says.
import type { Workspace } from "./types";
import { ALL_PATHS } from "./types";

export type TimelineItem = { at: string; kind: string; text: string; source: string };
/** One fact Remy uses. `where`: the page to change it on. `memoryId`: an AI memory fact the student can forget here. */
export type KnownFact = { id: string; text: string; source: string; at: string; where: string; memoryId?: string };

const day = (iso: string) => (iso || "").slice(0, 10);
const list = (s?: string) => (s || "").split(",").map((x) => x.trim()).filter(Boolean);
const STEP: Record<string, string> = { save: "Saved an opening", task: "Finished a to-do", start: "Started tailoring for an opening", approve: "Approved a tailored resume", outreach: "Wrote to someone", resume: "Confirmed the base resume" };

/** Everything that happened, newest first (at most 300). Stored events win over a derived one with the same kind and time. */
export function timeline(ws: Workspace, stored: TimelineItem[] = []): TimelineItem[] {
  const jobName = (id: string) => { const j = ws.jobs.find((x) => x.id === id); return j ? `${j.title} at ${j.company}` : ""; };
  const out: TimelineItem[] = [...stored];
  for (const s of ws.steps || []) out.push({ at: s.at, kind: "step:" + s.kind, text: STEP[s.kind] + (jobName(s.ref) ? `: ${jobName(s.ref)}` : ""), source: "Remy" });
  for (const t of ws.tracker || []) for (const e of t.events || []) out.push({ at: (e as any).at || (e as any).date || "", kind: "track", text: `${t.role} at ${t.company}: ${(e as any).status || (e as any).label || (e as any).text || "updated"}`, source: "Tracker" });
  for (const e of ws.emails || []) out.push({ at: e.at, kind: "email:" + e.kind, text: `Remy emailed you: ${e.subject}`, source: "Email" });
  for (const l of ws.log || []) out.push({ at: l.at, kind: "log", text: l.text, source: "Your log" });
  for (const i of ws.imports || []) out.push({ at: i.at, kind: "import", text: `Added ${i.fileName || i.kind}`, source: "Upload" });
  for (const m of ws.memory || []) if (m.status === "approved") out.push({ at: m.createdAt, kind: "memory", text: `Remy learned: ${m.text}`, source: m.source });
  // Every system's work lands here (Dec 12 "is everything connected?"): tailored resumes, practice interviews, people met.
  for (const x of ws.applications || []) out.push({ at: x.createdAt, kind: "tailor", text: `Tailored your resume${jobName(x.jobId) ? ` for ${jobName(x.jobId)}` : ""}`, source: "Resume" });
  for (const v of ws.interviews || []) if (v.finishedAt) out.push({ at: v.finishedAt, kind: "interview", text: `Practiced an interview for ${v.title} at ${v.company}`, source: "Interview" });
  for (const c of ws.contacts || []) if (c.metOn) out.push({ at: c.metOn, kind: "met", text: `Met ${c.name}${c.org ? ` (${c.org})` : ""}`, source: "Community" });
  const seen = new Set<string>();
  return out.filter((x) => x.at && x.text).filter((x) => { const k = x.kind + "|" + x.at + "|" + x.text; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 300);
}

/** The facts Remy uses to reach out, each with its source. At most 30. */
export function knownFacts(ws: Workspace, now = new Date()): KnownFact[] {
  const p = ws.profile, f: KnownFact[] = [];
  const add = (id: string, text: string, source: string, at: string, where: string, memoryId?: string) => { if (text.trim()) f.push({ id, text, source, at: day(at), where, memoryId }); };
  const setup = ws.onboarding?.done ? "Your setup" : "Your profile";
  const path = ALL_PATHS.find(([k]) => k === p.path)?.[1];
  // No class year (left college, working, a trade): "You study Finance at TCU", not "You're an in Finance" (Dec 12).
  const where = [p.major && `in ${p.major}`, p.school && `at ${p.school}`].filter(Boolean).join(" ");
  const who = p.classYear ? [p.classYear.toLowerCase(), where].filter(Boolean).join(" ") : "";
  if (who) add("who", `You're ${/^[aeiou]/i.test(who) ? "an" : "a"} ${who}`, setup, "", "/accounts?tab=profile");
  else if (where) add("who", `${path ? `${path}. ` : ""}${p.major ? `Your field: ${p.major}` : "Your school"}${p.school ? `${p.major ? ", " : ": "}${p.school}` : ""}`, setup, "", "/accounts?tab=profile");
  else if (path) add("who", `Where you are now: ${path}`, setup, "", "/accounts?tab=profile");
  if (p.goal || p.goals) add("goal", `You're working toward: ${p.goal || p.goals}`, setup, "", "/accounts?tab=profile");
  if (p.targetRoles) add("roles", `Jobs you want: ${p.targetRoles}`, setup, "", "/accounts?tab=profile");
  if (p.opportunityTypes) add("types", `Kinds of openings you want: ${p.opportunityTypes}`, setup, "", "/accounts?tab=profile");
  if (p.regions || p.location) add("where", `Where Remy looks: ${p.regions || p.location}`, setup, "", "/accounts?tab=profile");
  if (p.timeline) add("when", `When you want to start: ${p.timeline}`, setup, "", "/accounts?tab=profile");
  if (p.constraints) add("limits", `Your limits: ${p.constraints}`, setup, "", "/accounts?tab=profile");
  if (list(p.dreamEmployers).length) add("dream", `Employers you'd love: ${list(p.dreamEmployers).slice(0, 5).join(", ")}`, setup, "", "/accounts?tab=profile");
  if (list(p.avoid).length) add("avoid", `What you don't want: ${list(p.avoid).slice(0, 5).join(", ")}`, setup, "", "/accounts?tab=profile");
  if (p.workAuth) add("auth", `Work authorization: ${p.workAuth}`, setup, "", "/accounts?tab=profile");
  if (ws.resume) add("resume", "Your confirmed base resume is what every tailored version starts from", "Your resume", ws.imports?.find((i) => i.kind === "resume")?.at || "", "/resume");
  for (const m of (ws.memory || []).filter((m) => m.status === "approved").slice(-8)) add("m:" + m.id, m.text, m.source, m.updatedAt || m.createdAt, "/accounts?tab=memory", m.id);
  const active = (ws.tracker || []).filter((t) => !["rejected", "withdrawn", "offer-declined"].includes(String(t.status)));
  for (const t of active.slice(0, 5)) add("t:" + t.id, `${t.role} at ${t.company}: ${String(t.status).replace(/-/g, " ")}`, "Tracker", t.events?.[t.events.length - 1] ? String((t.events[t.events.length - 1] as any).at || "") : "", "/progress");
  if (ws.savedJobIds?.length) add("saved", `You saved ${ws.savedJobIds.length} opening${ws.savedJobIds.length === 1 ? "" : "s"}`, "Opportunities", "", "/opportunities");
  const notFor = Object.values(ws.jobFeedback || {}).filter((x: any) => x === "less" || x?.interest === "less" || x === "no").length;
  if (notFor) add("notfor", `You said "Not for me" to ${notFor} opening${notFor === 1 ? "" : "s"}, so Remy shows fewer like them`, "Opportunities", "", "/opportunities");
  const today = now.toISOString().slice(0, 10);
  for (const c of (ws.calendar || []).filter((c) => c.date >= today && (c.kind === "Interview" || c.kind === "Deadline")).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 3))
    add("c:" + c.id, `${c.kind}: ${c.title} on ${new Date(c.date + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })}${c.time ? ` at ${c.time}` : ""}`, c.source && c.source !== "manual" ? c.source : "Calendar", "", "/calendar");
  for (const c of (ws.contacts || []).filter((c) => c.metOn || c.met).slice(-3)) add("p:" + c.id, `You met ${c.name}${c.org ? ` (${c.org})` : ""}${c.met ? ` at ${c.met}` : ""}`, "Community", c.metOn || "", "/community");
  for (const l of (ws.log || []).slice(0, 3)) add("l:" + l.id, l.text, "Your log", l.at, "/progress?tab=log");
  // How Remy may reach out (Settings), so the student sees the same rules Remy's emails follow.
  const st = ws.settings, n = st?.notify;
  if (st && n) {
    const on = [n.deadlines && "deadline reminders", n.weeklyPlan && "a weekly plan", st.nudges !== "off" && `${st.nudges === "daily" ? "daily" : "weekly"} openings that fit`].filter(Boolean);
    add("reach", on.length ? `Remy may email you ${on.join(", ").replace(/, ([^,]*)$/, " and $1")}${st.timeZone ? `, timed to your clock (${st.timeZone.split("/").pop()!.replace(/_/g, " ")})` : ""}` : "You turned off Remy's emails", "Settings", "", "/accounts?tab=settings");
    if (st.quietUntil && st.quietUntil >= now.toISOString().slice(0, 10)) add("quiet", `Quiet week: Remy keeps to himself through ${new Date(st.quietUntil + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`, "Settings", "", "/accounts?tab=settings");
  }

  return f.slice(0, 30);
}
