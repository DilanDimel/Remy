import { useEffect, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { coachQuestion, QUESTION_TOPICS, ROUTE } from "@shared/alumQuestion";
import type { AlumQuestion, RoutedQuestion } from "@shared/types";
import { Button, Card, Chip, Icon, Pill, T, success, tap } from "@/components/ui";
import { Field } from "@/components/TrackerExtras";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { font, useTheme } from "@/lib/theme";

// The website's one alumni card (AlumniQuestions.tsx, Dec 12 "Community looks confusing"): one line to ask a question,
// it opens with topics and Remy's tips as they type, then the quieter ways to grow your people in one row underneath.
// Only the student's first name, year and major go with a question; never their email.
type Data = { questions: AlumQuestion[]; helper: boolean; forMe: RoutedQuestion[] };
const ago = (d: number) => (d === 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`);

export function AlumniAsk({ alumni, more }: { alumni: number; more?: ReactNode }) {
  const { ws } = useSession();
  const { c } = useTheme();
  const [data, setData] = useState<Data | null>(null);
  const [topic, setTopic] = useState<string>(QUESTION_TOPICS[0]);
  const [body, setBody] = useState("");
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState("");
  const [polish, setPolish] = useState<{ polished: string; flags: string[] } | null>(null);
  const [reply, setReply] = useState<Record<string, string>>({});
  useEffect(() => { api<Data>("GET", "/api/alumni/questions").then(setData, () => setData({ questions: [], helper: false, forMe: [] })); }, []);
  if (!data || !ws) return null;
  const year = (ws.profile.classYear || "").toLowerCase(), major = ws.profile.major || "";
  const example = `I'm a ${year || "student"}${major ? ` in ${major}` : ""} and I've applied to three summer programs. What should I focus on to land one for next summer?`;
  const coach = coachQuestion(body);
  const open = opened || !!body.trim();
  const canHelp = data.helper || (!!ws.profile.classYear && ws.profile.classYear !== "First-year");
  const call = async <R,>(key: string, f: () => Promise<R>) => { setBusy(key); try { return await f(); } catch { return null; } finally { setBusy(""); } };
  const send = async () => { const r = await call("send", () => api<{ questions: AlumQuestion[] }>("POST", "/api/alumni/questions", { topic, body })); if (r) { success(); setData({ ...data, questions: r.questions }); setBody(""); setOpened(false); } };
  const tidy = async () => { const r = await call("polish", () => api<{ polished: string; flags: string[] }>("POST", "/api/alumni/questions/polish", { topic, body })); if (r) setPolish(r); };
  const close = async (id: string, state: "answered" | "closed") => { const r = await call(id, () => api<{ questions: AlumQuestion[] }>("POST", `/api/alumni/questions/${id}`, { state })); if (r) setData({ ...data, questions: r.questions }); };
  const helper = async () => { const r = await call("helper", () => api<{ helper: boolean; forMe: RoutedQuestion[] }>("POST", "/api/alumni/helper", { on: !data.helper })); if (r) setData({ ...data, ...r }); };
  const answer = async (id: string, skip: boolean) => { const r = await call(id, () => api<{ forMe: RoutedQuestion[] }>("POST", "/api/alumni/helper/reply", skip ? { id, skip: true } : { id, answer: reply[id] })); if (r) setData({ ...data, forMe: r.forMe }); };
  const shown = data.questions.filter((x) => x.state === "open" || x.days <= 30).slice(0, 4);
  const kick = { fontFamily: font.bold, fontSize: 12, letterSpacing: 0.6, textTransform: "uppercase" as const, color: c.foxDeep };
  return (
    <>
      <Card testID="community-alumni" style={{ gap: 10, marginTop: 14 }}>
        <Text style={kick}>Ask the people who've done it</Text>
        <T style={{ fontFamily: font.bold }}>Ask one question. Remy finds {alumni >= ROUTE.fanout ? `the ${ROUTE.fanout} alumni` : "the alumni and older students"} who fit it best.</T>
        {open && <T kind="small">If nobody answers in {ROUTE.days} days, Remy passes it to the next person. Answers come back here.</T>}
        {open && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }} accessibilityRole="radiogroup">
          {QUESTION_TOPICS.map((t) => <Pill key={t} testID="button-question-topic" label={t} on={topic === t} onPress={() => { tap(); setTopic(t); }} />)}
        </View>}
        <Field testID="input-question" label="Your question" value={body} onChangeText={setBody} onFocus={() => setOpened(true)} maxLength={1200} multiline
          style={{ minHeight: open ? 110 : 48 }} placeholder={open ? example : "e.g. how did you land your first internship?"} />
        {!!body.trim() && <View testID="question-coach" style={{ gap: 4 }}>
          {coach.tips.length ? coach.tips.map((t) => <T key={t.id} kind="small" style={{ color: t.block ? c.error : c.mutedText }}>{t.say}</T>)
            : <T kind="small" style={{ color: c.sage }}>Clear and specific. Good to send.</T>}
        </View>}
        {polish && <View style={{ gap: 8 }}>
          <T kind="label">Remy's version</T><T>{polish.polished}</T>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Button testID="button-polish-use" label="Use this" onPress={() => { setBody(polish.polished); setPolish(null); }} flex />
            <Button testID="button-polish-keep" kind="ghost" label="Keep mine" onPress={() => setPolish(null)} flex />
          </View>
        </View>}
        {open && <>
          <T kind="small" style={{ color: c.faint }}>Only your first name, year and major go with it. Never your email.</T>
          {body.trim().split(/\s+/).length >= 6 && !polish && <Button testID="button-question-polish" kind="ghost" label="Polish with Remy" busy={busy === "polish"} onPress={tidy} />}
          <Button testID="button-question-send" kind="fox" label="Send my question" busy={busy === "send"} disabled={!coach.ready} onPress={send} />
        </>}
        <View testID="community-more" style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 6, gap: 2 }}>
          {more}
          {canHelp && <QuietLink testID="button-helper-toggle" label={busy === "helper" ? "One moment…" : data.helper ? "Helping younger students: turn off" : "Help younger students"} onPress={helper} />}
        </View>
      </Card>
      {shown.length > 0 && <Card testID="alumni-your-questions" style={{ gap: 12, marginTop: 14 }}>
        <Text style={kick}>Your questions</Text>
        {shown.map((x) => (
          <View key={x.id} testID="alumni-your-question" style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
              <View style={{ flex: 1 }}><T style={{ fontFamily: font.semi }}>{x.body.length > 90 ? x.body.slice(0, 88) + "…" : x.body}</T><T kind="small">{x.topic} · {ago(x.days)}</T></View>
              <Chip tone={x.answers.length ? "live" : "plain"} text={x.state === "answered" ? "Helped" : x.state === "closed" ? "Closed" : x.state === "reported" ? "Being checked" : x.answers.length ? `${x.answers.length} answer${x.answers.length === 1 ? "" : "s"}` : x.waiting ? `With ${x.waiting}` : "Looking"} />
            </View>
            {x.state === "open" && !x.answers.length && <T kind="small">{x.waiting ? `Passes to the next person in ${x.passesIn || 1} day${x.passesIn === 1 ? "" : "s"} if nobody answers.` : "Everyone who fits has seen it. Remy sends it to new alumni as they join."} Asked {x.tried} so far.</T>}
            {x.answers.map((a, i) => <View key={i} testID="alumni-answer" style={{ backgroundColor: c.surface2, borderRadius: 12, padding: 12, gap: 4 }}><T>{a.answer}</T><T kind="small">{[a.name, a.line, a.kind === "alum" ? "Alum" : "Student"].filter(Boolean).join(" · ")}</T></View>)}
            {x.state === "open" && <View style={{ flexDirection: "row", gap: 8 }}>
              {x.answers.length > 0 && <Button testID="button-question-helped" label="This helped" busy={busy === x.id} onPress={() => close(x.id, "answered")} flex />}
              <Button testID="button-question-close" kind="ghost" label={x.answers.length ? "Close" : "Don't need it"} onPress={() => close(x.id, "closed")} flex />
            </View>}
          </View>
        ))}
      </Card>}
      {data.helper && data.forMe.length > 0 && <Card testID="alumni-helper" style={{ gap: 12, marginTop: 14 }}>
        <Text style={kick}>Questions from younger students</Text>
        {data.forMe.map((q) => (
          <View key={q.id} style={{ gap: 6 }}>
            <T style={{ fontFamily: font.semi }}>{q.body}</T><T kind="small">{q.student} · {q.topic} · {q.state === "answered" ? "Answered" : `${q.left} day${q.left === 1 ? "" : "s"} left`}</T>
            {q.state === "answered" ? <T kind="small" style={{ color: c.ink }}>{q.answer}</T> : <>
              <Field testID="input-helper-answer" label="Your answer" value={reply[q.id] || ""} onChangeText={(v) => setReply({ ...reply, [q.id]: v })} multiline style={{ minHeight: 80 }} />
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button testID="button-helper-send" label="Send answer" busy={busy === q.id} disabled={!(reply[q.id] || "").trim()} onPress={() => answer(q.id, false)} flex />
                <Button testID="button-helper-skip" kind="ghost" label="Skip" onPress={() => answer(q.id, true)} flex />
              </View>
            </>}
          </View>
        ))}
      </Card>}
    </>
  );
}

/** One quiet row under the ask card (the website's .al-more links): a full-width 44pt tap with a chevron. */
export function QuietLink({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  const { c } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ flex: 1, fontFamily: font.semi, fontSize: 15, color: c.mutedText }}>{label}</Text>
      <Icon name="chev" size={16} color={c.faint} />
    </Pressable>
  );
}
