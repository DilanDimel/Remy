import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import type { Contact, Workspace } from "@shared/types";
import { KIND_LABEL, addLogLine, answer, draftLine, fmtHours, linkLog, monthDay, nextQuestions, readLog, readiness, seasonNumbers, thankYouTask, type Chip, type LogEntry } from "@shared/experienceLog";
import { Button, Card, Chip as Tag, Group, Icon, Pill, Row, Sect, T, success, tap } from "@/components/ui";
import { Field, Sheet } from "@/components/TrackerExtras";
import { api } from "@/lib/api";
import { go } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { BUTTON_RADIUS, font, useTheme } from "@/lib/theme";

// The website's "Remy's log" (ExperienceLog.tsx) on the app's Tracker: say what you did in one sentence, Remy reads it
// (shared/experienceLog.ts), asks at most two questions, and says when it's ready for the resume. Nothing is added
// to the resume until the student presses Add.

const rid = (p: string) => p + Math.random().toString(36).slice(2, 10);
const iso = (d: Date) => d.toLocaleDateString("en-CA");
const STARTERS: [string, string][] = [["Volunteered", "Volunteered at "], ["Went to an event", "Went to "], ["Met someone", "Met "], ["Worked on a project", "Worked on "], ["Got a role or award", "Got "]];
// An entry with a kind this app doesn't know (newer server, old data) shows as "other" instead of breaking (web #877).
const logOf = (w: Workspace): LogEntry[] => (w.log || []).map((e) => (e.kind in KIND_LABEL ? e : { ...e, kind: "other" }));
const ctxOf = (w: Workspace) => { const saved = new Set(w.savedJobIds); return { log: logOf(w), resume: w.resume?.doc, contacts: w.contacts, calendar: w.calendar, savedCompanies: [...new Set(w.jobs.filter((j) => saved.has(j.id)).map((j) => j.company))], targetRoles: w.profile.targetRoles }; };
/** Only the newest entry at a place speaks for it; older visits are counted in its total (same rule as the website). */
const headOf = (e: LogEntry, log: LogEntry[]) => !e.org || !log.some((x) => x.id !== e.id && x.org?.toLowerCase() === e.org!.toLowerCase() && (x.at > e.at || (x.at === e.at && x.createdAt > e.createdAt)));

function useLogSave() {
  const { ws, setWs } = useSession();
  return async (key: "log" | "tasks" | "contacts", value: unknown) => { try { setWs(await api<Workspace>("PUT", `/api/ws/${key}`, { value })); return true; } catch { return false; } };
}

/** The one box, shared by Tracker and Home. */
export function LogCapture({ onLogged, compact, bar }: { onLogged?: (e: LogEntry) => void; compact?: boolean; bar?: boolean }) {
  const { ws } = useSession();
  const { c } = useTheme();
  const put = useLogSave();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const today = iso(new Date());
  const asked = useMemo(() => {
    if (!ws) return undefined;
    const logged = (ws.log || []).map((e) => e.text.toLowerCase());
    return [...ws.calendar].filter((x) => x.date < today && x.date >= iso(new Date(Date.now() - 2 * 864e5)) && (x.kind === "Event" || x.kind === "Interview") && !logged.some((t) => t.includes(x.title.toLowerCase())))
      .sort((a, b) => b.date.localeCompare(a.date))[0];
  }, [ws, today]);
  if (!ws) return null;
  const submit = async () => {
    setBusy(true);
    const e = readLog(text, today, rid("lg"));
    const ok = await put("log", [e, ...(ws.log || [])]);
    const t = thankYouTask(e);
    if (ok && t) await put("tasks", [...ws.tasks, t]);
    setBusy(false);
    if (ok) { success(); setText(""); onLogged?.(e); }
  };
  // Home's greeting (web #877, Dilan Dec 12): one line that asks, not a big box mid-page. Remy's read opens in Tracker.
  if (bar) return (
    <View testID="log-capture" style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: c.surface, borderRadius: BUTTON_RADIUS + 4, borderWidth: 1, borderColor: c.line, paddingLeft: 14, paddingRight: 5, minHeight: 50 }}>
      <TextInput testID="input-log" accessibilityLabel={asked ? `How did ${asked.title} go?` : "What did you do today?"} value={text} onChangeText={setText} maxLength={2000} returnKeyType="send"
        onSubmitEditing={() => { if (text.trim().length >= 6 && !busy) submit(); }} placeholderTextColor={c.mutedText}
        placeholder={asked ? `How did ${asked.title} go?` : "What did you do today?"} style={{ flex: 1, minHeight: 44, fontFamily: font.body, fontSize: 15.5, color: c.ink }} />
      <Pressable testID="button-log-add" accessibilityRole="button" accessibilityLabel="Log it" disabled={text.trim().length < 6 || busy} onPress={submit} hitSlop={6}
        style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: text.trim().length < 6 ? c.surface2 : c.ink }}>
        {busy ? <ActivityIndicator color={c.onInk} /> : <Icon name="arrow" size={18} color={text.trim().length < 6 ? c.faint : c.onInk} />}
      </Pressable>
    </View>
  );
  return (
    <Card testID="log-capture" style={{ gap: 10 }}>
      <T kind="h2">{asked ? `How did ${asked.title} go?` : "What did you do today?"}</T>
      <T kind="small">{asked ? `It was on your calendar ${monthDay(asked.date)}.` : "One sentence is enough. Volunteering, an event, someone you met, a project, a shift."}</T>
      <Field testID="input-log" label="What you did" value={text} onChangeText={setText} maxLength={2000} multiline style={{ minHeight: 70 }}
        placeholder={asked ? "Who you met, what you learned, anything" : "e.g. Volunteered at the food bank for 3 hours with my chapter"} />
      {!text && !compact && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }} testID="log-starters">
        {STARTERS.map(([l, s]) => <Pill key={l} testID={`chip-log-start-${l.split(" ")[0].toLowerCase()}`} label={l} onPress={() => { tap(); setText(s); }} />)}
      </View>}
      <Button testID="button-log-add" label="Log it" icon="arrow" busy={busy} disabled={text.trim().length < 6} onPress={submit} />
      {!compact && <T kind="small" style={{ color: c.faint }}>You can say it out loud with your keyboard's mic.</T>}
    </Card>
  );
}

/** Remy's read of one entry, as a sheet. */
function ReadSheet({ e, head, onClose }: { e: LogEntry; head: boolean; onClose: () => void }) {
  const { ws, setWs } = useSession();
  const { c } = useTheme();
  const put = useLogSave();
  const [typing, setTyping] = useState<{ q: string; chip: Chip } | null>(null);
  const [typed, setTyped] = useState("");
  const [line, setLine] = useState<string | null>(null);
  if (!ws) return null;
  const log = logOf(ws);
  const l = linkLog(e, ctxOf(ws));
  const r = head ? readiness(e, l) : { state: "log" as const, why: `Counted in your ${e.org} total. The newest visit carries the resume suggestion.`, left: undefined };
  const qs = nextQuestions(e);
  const d = draftLine(e, l);
  const change = (next: LogEntry) => put("log", log.map((x) => (x.id === next.id ? next : x)));
  const addIt = async () => {
    if (!ws.resume) { onClose(); go("/resume", "Resume"); return; }
    try {
      setWs(await api<Workspace>("PUT", "/api/resume/doc", { doc: addLogLine(ws.resume.doc, e, l, line ?? d.line), base: ws.resume.editedAt || ws.resume.uploadedAt }));
      await change({ ...e, resume: "added" }); success();
    } catch { /* the api layer shows the error */ }
  };
  const addContact = async (i: number) => {
    const p = e.people![i];
    const ct: Contact = { id: rid("ct"), name: p.name, title: p.title || "", org: p.org || "", email: e.answers?.reach?.v.includes("@") ? e.answers.reach.v : "", why: e.answers?.talked?.v || "", tags: ["From your log"], label: "Student provided", met: e.org || "", metOn: e.at };
    if (await put("contacts", [ct, ...ws.contacts])) await change({ ...e, contactId: ct.id });
  };
  const facts = [KIND_LABEL[e.kind], e.org, e.at === iso(new Date()) ? "Today" : monthDay(e.at), e.hours ? fmtHours(e.hours) : "", e.count || "",
    ...Object.entries(e.answers || {}).filter(([q, x]) => x.v && q !== "hours" && x.sure !== "unknown" && x.sure !== "na").map(([, x]) => (x.sure === "about" ? `about ${x.v}` : x.v))].filter(Boolean) as string[];
  const links = [
    l.thread.length > 1 && `Time ${l.thread.length} at ${e.org}. ${l.hours ? `${fmtHours(l.hours)} since ${monthDay(l.since)}.` : `Since ${monthDay(l.since)}.`}`,
    l.onResume && `Already on your resume under ${l.onResume.section}${l.onResume.role ? ` as ${l.onResume.role}` : ""}.`,
    l.calendar && `Matches ${l.calendar.title} on your calendar.`,
    l.company && `You saved an opening at ${l.company}. This counts when you apply there.`,
    l.skills.length > 0 && `Shows ${l.skills.join(", ")}, from the skills employers ask for most (NACE).`,
  ].filter(Boolean) as string[];
  const task = ws.tasks.find((t) => t.id === `t-${e.id}`);
  return (
    <Sheet testID="log-read" title={`“${e.text}”`} onClose={onClose}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }} testID="log-facts">{facts.map((f, i) => <Tag key={i} text={f} />)}</View>
      {links.map((x, i) => <T key={i} kind="small" style={{ color: c.ink }}>{x}</T>)}
      {(e.people || []).map((p, i) => (
        <Card key={i} testID="log-person" style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ flex: 1 }}><T style={{ fontFamily: font.bold }}>{p.name}</T><T kind="small">{[p.title, p.org].filter(Boolean).join(" at ") || "Add where they work later"}</T></View>
          {e.contactId || l.knownPeople.includes(p.name) ? <Tag text="In Community" tone="live" />
            : <Button testID="button-log-add-contact" kind="ghost" icon="plus" label="Save to Community" onPress={() => addContact(i)} />}
        </Card>
      ))}
      {e.kind === "person" && <T kind="small">Sending {e.people?.[0]?.name.split(" ")[0] || "them"} a thank-you is in your To-dos{task ? ` for ${monthDay(task.due)}` : ""}. Nothing is sent for you.</T>}
      {qs.map((q) => (
        <Card key={q.id} testID={`log-q-${q.id}`} style={{ gap: 8 }}>
          <T style={{ fontFamily: font.bold }}>{q.q}</T><T kind="small">{q.why}</T>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {q.chips.map((ch) => <Pill key={ch.label} testID={`chip-log-${q.id}-${ch.sure}`} label={ch.label} on={typing?.q === q.id && typing.chip.label === ch.label}
              onPress={() => { tap(); if (ch.type) { setTyping({ q: q.id, chip: ch }); setTyped(""); } else change(answer(e, q.id, ch)); }} />)}
          </View>
          {typing?.q === q.id && <>
            <Field testID="input-log-answer" label={typing.chip.sure === "about" ? "Your best guess" : "Type it"} value={typed} onChangeText={setTyped} autoFocus />
            <Button testID="button-log-answer" label="Add" disabled={!typed.trim()} onPress={() => { change(answer(e, q.id, typing.chip, typed)); setTyping(null); }} />
          </>}
        </Card>
      ))}
      {e.kind !== "person" && <Card testID="log-verdict" style={{ gap: 8 }}>
        {r.state === "ready" ? <>
          <T style={{ fontFamily: font.bold }}>That might be good to add to your resume</T><T kind="small">{r.why}</T>
          {e.resume === "added" ? <T kind="small">Added to {d.where}. You can change it any time on Resume.</T> : e.resume === "dismissed" ? <T kind="small">Kept in your log only.</T> : <>
            {d.entry && <T kind="small" style={{ color: c.ink }}>{[d.entry.role, d.entry.org].filter(Boolean).join(", ")} · {d.entry.dates}</T>}
            <Field testID="input-log-line" label={l.onResume ? `New line for ${d.where}` : `New entry in ${d.where}`} value={line ?? d.line} onChangeText={setLine} multiline />
            <T kind="small" style={{ color: c.faint }}>Only your words and the numbers you gave. Nothing is added until you press Add.</T>
            <Button testID="button-log-resume-add" kind="fox" label={ws.resume ? "Add to my resume" : "Add a resume first"} disabled={!(line ?? d.line).trim()} onPress={addIt} />
            <Button testID="button-log-resume-no" kind="ghost" label="Keep it in my log" onPress={() => change({ ...e, resume: "dismissed" })} />
          </>}
        </> : r.state === "growing" ? <><T style={{ fontFamily: font.bold }}>Not on your resume yet: {r.left}</T><T kind="small">{r.why} I'll tell you the moment it's ready.</T></>
          : <><T style={{ fontFamily: font.bold }}>Kept in your log</T><T kind="small">{r.why}</T></>}
      </Card>}
      <Button testID="button-log-delete" kind="ghost" icon="x" label="Delete" onPress={async () => { if (await put("log", log.filter((x) => x.id !== e.id))) onClose(); }} />
    </Sheet>
  );
}

/** Tracker's Log section: the box, this term in numbers, and entries by week. */
export function LogSection({ openId = "" }: { openId?: string }) {
  const { ws } = useSession();
  const { c } = useTheme();
  const [open, setOpen] = useState(openId);
  if (!ws) return null;
  const log = logOf(ws);
  const today = iso(new Date());
  const n = seasonNumbers(log, today.slice(5) >= "08-01" ? `${today.slice(0, 4)}-08-01` : `${today.slice(0, 4)}-01-01`);
  const ctx = ctxOf(ws);
  const ready = log.filter((e) => headOf(e, log) && !e.resume && readiness(e, linkLog(e, ctx)).state === "ready");
  const sorted = [...log].sort((a, b) => b.at.localeCompare(a.at) || b.createdAt.localeCompare(a.createdAt));
  const item = log.find((e) => e.id === open);
  return (
    <View testID="page-log">
      <Sect title="Remy's log" />
      <T kind="small" style={{ marginBottom: 10 }}><Text style={{ fontFamily: font.bold, color: c.ink }}>{n.entries ? `${n.entries} thing${n.entries === 1 ? "" : "s"} logged this term.` : "Everything you do, in one place."}</Text> {ready.length ? `${ready.length} ${ready.length === 1 ? "is" : "are"} ready for your resume.` : "I'll tell you when something is ready for your resume."}</T>
      <LogCapture onLogged={(e) => setOpen(e.id)} />
      {n.entries > 0 && <View testID="log-numbers" style={{ flexDirection: "row", marginTop: 12, gap: 8 }}>
        {([[Math.round(n.hours * 4) / 4, "hours"], [n.people, "people met"], [n.events, "events"], [n.places, "places"]] as const).map(([v, k]) => (
          <Card key={k} style={{ flex: 1, alignItems: "center", paddingHorizontal: 4 }}><T kind="h2">{String(v)}</T><T kind="small" numberOfLines={1}>{k}</T></Card>
        ))}
      </View>}
      {sorted.length > 0 && <Group style={{ marginTop: 12 }}>
        {sorted.map((e, i) => {
          const l = linkLog(e, ctx); const head = headOf(e, log); const r = readiness(e, l); const q = nextQuestions(e).length;
          const chip = !head ? <Tag text="In total" /> : e.resume === "added" ? <Tag text="On resume" tone="live" /> : r.state === "ready" ? <Tag text="Ready" tone="soon" /> : r.state === "growing" ? <Tag text={`${l.thread.length} of 3`} /> : q ? <Tag text={`${q} question${q === 1 ? "" : "s"}`} /> : undefined;
          return <Row key={e.id} first={i === 0} testID="button-log-item" title={e.text} subLines={1} onPress={() => { tap(); setOpen(e.id); }}
            sub={[new Date(e.at + "T12:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }), e.hours ? fmtHours(e.hours) : "", e.people?.length ? `${e.people.length} ${e.people.length === 1 ? "person" : "people"}` : ""].filter(Boolean).join(" · ")} right={chip} />;
        })}
      </Group>}
      {!log.length && <T kind="small" style={{ marginTop: 10, color: c.faint }}>More counts than you think: a volunteer shift, a club meeting you ran, a career fair, a coffee with an alum. Say it here the day it happens and I'll keep the hours, names and dates.</T>}
      {item && <ReadSheet e={item} head={headOf(item, log)} onClose={() => setOpen("")} />}
    </View>
  );
}
