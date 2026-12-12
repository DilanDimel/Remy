import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Share, Text, TextInput, View } from "react-native";
import { assembleLetter, checkLetter, checkPart, guideFor, LETTER_PARTS, starterFor, STYLES, styleForJob, styleOf, type CoachNote, type LetterPart, type LetterParts, type LetterStyle } from "@shared/coverLetter";
import type { ClaimFlag, Workspace } from "@shared/types";
import { Button, Icon, Pill, Screen, Sect, T, success, tap } from "@/components/ui";
import { api } from "@/lib/api";
import { useConfig } from "@/lib/config";
import { useJobs } from "@/lib/jobs";
import { useSession } from "@/lib/session";
import { BUTTON_RADIUS, font, useTheme } from "@/lib/theme";
import { radius } from "@/lib/tokens";

// Write your cover letter with Remy (website LetterCoach.tsx, #810/#814): the student writes each paragraph; Remy gives
// the questions, a template to start from and notes. He never writes it. Saved as they type; same server routes.
type Feedback = { good: string; fixes: string[]; question: string; flags: ClaimFlag[] };

function Notes({ notes, testID }: { notes: CoachNote[]; testID: string }) {
  const { c } = useTheme();
  if (!notes.length) return null;
  const col = { fix: c.foxDeep, tip: c.mutedText, good: c.gemGreen } as const;
  return (
    <View testID={testID} style={{ gap: 6 }}>
      {notes.map((n, i) => (
        <View key={i} style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
          <View style={{ marginTop: 2 }}><Icon name={n.level === "good" ? "check" : n.level === "fix" ? "flag" : "zap"} size={15} color={col[n.level]} /></View>
          <T kind="small" style={{ flex: 1, color: n.level === "fix" ? c.ink : c.mutedText }}>{n.text}</T>
        </View>
      ))}
    </View>
  );
}

function RemySays({ f }: { f: Feedback }) {
  const { c } = useTheme();
  return (
    <View testID="letter-coach-feedback" accessibilityLiveRegion="polite" style={{ backgroundColor: c.foxSoft, borderRadius: 14, padding: 12, gap: 6 }}>
      <T kind="label" style={{ color: c.foxDeep }}>Remy's notes</T>
      {!!f.good && <T kind="small" style={{ color: c.ink }}><Text style={{ fontFamily: font.bold }}>Works: </Text>{f.good}</T>}
      {f.fixes.map((x, i) => <T key={i} kind="small" style={{ color: c.ink }}>{i + 1}. {x}</T>)}
      {!!f.question && <T kind="small" style={{ color: c.ink }}><Text style={{ fontFamily: font.bold }}>Ask yourself: </Text>{f.question}</T>}
      {f.flags.map((g, i) => <T key={i} kind="small" style={{ color: c.ink }}><Text style={{ fontFamily: font.bold }}>"{g.term}": </Text>{g.message}</T>)}
      {!f.good && !f.fixes.length && !f.question && !f.flags.length && <T kind="small">Nothing to change here.</T>}
    </View>
  );
}

export default function Letter() {
  const { app } = useLocalSearchParams<{ app?: string }>();
  const { ws, setWs } = useSession();
  const { jobs } = useJobs();
  const { config } = useConfig();
  const { c } = useTheme();
  const a = ws?.applications.find((x) => x.id === app);
  const job = a ? jobs.find((j) => j.id === a.jobId) : undefined;
  const facts = useMemo(() => ({ company: job?.company || "", role: job?.title || "", name: ws?.resume?.doc.contact.name || ws?.profile.name, school: ws?.profile.school, major: ws?.profile.major, year: ws?.profile.classYear?.toLowerCase() }), [job, ws?.profile, ws?.resume?.doc.contact.name]);
  const [style, setStyle] = useState<LetterStyle>((a?.coach?.style as LetterStyle) || (job ? styleForJob(job.title, `${job.summary} ${job.requirements.map((r) => r.quote).join(" ")}`) : "general"));
  const [parts, setParts] = useState<LetterParts>(a?.coach?.parts || {});
  const [fb, setFb] = useState<Partial<Record<LetterPart | "all", Feedback>>>({});
  const [busy, setBusy] = useState<LetterPart | "all" | "use" | "">("");
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const first = useRef(true);
  useEffect(() => {
    if (first.current || !a) { first.current = false; return; }
    const t = setTimeout(() => { api("PUT", `/api/applications/${a.id}/coach`, { style, parts }).catch(() => {}); }, 1200);
    return () => clearTimeout(t);
  }, [style, parts, a?.id]);
  if (!a || !job) return <Screen sheet><T kind="muted">This application isn't here any more. Open it again from Resume → Tailor.</T></Screen>;
  const whole = checkLetter(parts, style, job.requirements, facts);
  const letter = assembleLetter(parts, facts);
  const aiOn = !!config?.ai.available;
  const unwritten = whole.notes.some((n) => n.level === "fix" && /^Still to write/.test(n.text));
  const ask = async (part: LetterPart | "all") => {
    tap(); setBusy(part); setErr("");
    try {
      const r = await api<{ feedback: Omit<Feedback, "flags">; flags: ClaimFlag[]; workspace: Workspace }>("POST", `/api/applications/${a.id}/coach/feedback`, { style, parts, part });
      setFb((m) => ({ ...m, [part]: { ...r.feedback, flags: r.flags } })); setWs(r.workspace);
    } catch (e: any) { setErr(e.message); }
    setBusy("");
  };
  const use = async () => {
    setBusy("use"); setErr("");
    try { const r = await api<{ workspace: Workspace }>("PUT", `/api/applications/${a.id}/letter`, { letter }); setWs(r.workspace); success(); setNote("Your letter is now your cover letter, checked against your resume."); } catch (e: any) { setErr(e.message); }
    setBusy("");
  };
  const box = { backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, padding: 16, gap: 10 } as const;

  return (
    <Screen sheet testID="letter-coach">
      <T kind="h2">Write it with Remy</T>
      <T kind="muted" style={{ marginTop: 4 }}>For {job.title} at {job.company}. You write each paragraph. Remy gives you the questions, a template to start from, and notes. He won't write it for you.</T>
      <Sect title="Letter style for your field" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {STYLES.map((s) => <Pill key={s.key} testID={`select-letter-style-${s.key}`} label={s.label} on={style === s.key} onPress={() => { tap(); setStyle(s.key); }} />)}
      </View>
      <T kind="small" style={{ marginTop: 8 }}>{styleOf(style).lead} About {styleOf(style).words[0]}-{styleOf(style).words[1]} words.</T>

      {LETTER_PARTS.map((p, i) => {
        const g = guideFor(p, style), text = parts[p] || "", f = fb[p];
        return (
          <View key={p} style={[box, { marginTop: 16 }]} testID={`letter-part-${p}`}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: c.ink, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: font.bold, fontSize: 13, color: c.onInk }}>{i + 1}</Text></View>
              <T style={{ flex: 1, fontFamily: font.bold, fontSize: 16.5 }}>{g.title}{p === "more" ? " (optional)" : ""}</T>
            </View>
            <T kind="small" style={{ color: c.ink }}>{g.job}</T>
            {!!g.tip && <T kind="small"><Text style={{ fontFamily: font.bold }}>In your field: </Text>{g.tip}</T>}
            <T kind="label" style={{ color: c.mutedText }}>Answer these in your paragraph</T>
            {g.ask.map((q) => <T key={q} kind="small">• {q}</T>)}
            <TextInput testID={`input-letter-${p}`} value={text} onChangeText={(v) => setParts((m) => ({ ...m, [p]: v }))} multiline placeholder="Write it in your own words." placeholderTextColor={c.faint} accessibilityLabel={g.title}
              style={{ minHeight: 120, borderRadius: BUTTON_RADIUS, borderWidth: 1, borderColor: c.line, backgroundColor: c.bg, padding: 12, fontFamily: font.body, fontSize: 16, lineHeight: 22, color: c.ink, textAlignVertical: "top" }} />
            <Notes notes={checkPart(p, text, facts)} testID={`letter-notes-${p}`} />
            <View style={{ flexDirection: "row", gap: 8 }}>
              {!text.trim() && <Button testID={`button-letter-template-${p}`} kind="ghost" label="Use the template" onPress={() => { tap(); setParts((m) => ({ ...m, [p]: starterFor(p, facts) })); }} flex />}
              <Button testID={`button-letter-feedback-${p}`} kind="ghost" label="Ask Remy" icon="chat" busy={busy === p} disabled={!!busy || !text.trim() || !aiOn} onPress={() => ask(p)} flex />
            </View>
            {f && <RemySays f={f} />}
          </View>
        );
      })}

      <Sect title="Check against the posting" />
      <View style={box} testID="letter-coach-check">
        <Notes notes={whole.notes} testID="letter-notes-all" />
        {job.requirements.length > 0 && <>
          <T kind="label" style={{ color: c.mutedText }}>What {job.company} asks for ({whole.covered.length} of {whole.covered.length + whole.missing.length} in your letter)</T>
          <View testID="letter-coverage" style={{ gap: 6 }}>
            {[...whole.covered.map((r) => [r, true] as const), ...whole.missing.map((r) => [r, false] as const)].map(([r, ok]) => (
              <View key={r.id} style={{ flexDirection: "row", gap: 8 }}>
                {ok ? <Icon name="check" size={15} color={c.gemGreen} /> : <View style={{ width: 8, height: 8, borderRadius: 4, borderWidth: 1.5, borderColor: c.faint, marginTop: 5, marginHorizontal: 3.5 }} />}
                <T kind="small" style={{ flex: 1, color: ok ? c.ink : c.mutedText }}>{r.quote}</T>
              </View>
            ))}
          </View>
          {whole.missing.length > 0 && <T kind="small">You don't need all of them. Show the two or three you can back up best; don't claim the rest.</T>}
        </>}
        <Button testID="button-letter-feedback-all" kind="ghost" label="Ask Remy about the whole letter" busy={busy === "all"} disabled={!!busy || !letter || !aiOn} onPress={() => ask("all")} flex />
        {fb.all && <RemySays f={fb.all} />}
        {a.generatedAt
          ? <><Button testID="button-letter-use" label="Use this as my cover letter" busy={busy === "use"} disabled={!!busy || !letter || unwritten} onPress={use} flex />
            <T kind="small">It replaces Remy's draft, goes through the same honesty check, and is what you approve and download.</T></>
          : <><Button testID="button-letter-copy" label="Share or copy my letter" disabled={!letter || unwritten} onPress={() => Share.share({ message: letter })} flex />
            <T kind="small">Paste it into the application. Want files with a tailored resume? Tailor it first; your paragraphs stay here.</T></>}
        {!!note && <T kind="small" style={{ color: c.gemGreen }}>{note}</T>}
        {!!err && <T kind="small" style={{ color: c.error }}>{err}</T>}
      </View>
    </Screen>
  );
}
