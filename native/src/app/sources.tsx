import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Me, Workspace } from "@shared/types";
import { Button, Group, Icon, Row, Sect, T, success, tap } from "@/components/ui";
import { Input } from "@/components/setup/common";
import { GoogleCalendarCard } from "@/components/GoogleCalendar";
import { api, apiForm } from "@/lib/api";
import { useConfig } from "@/lib/config";
import { canPickFiles, pickResume } from "@/lib/pick";
import { useAccess, useSession } from "@/lib/session";
import { font, useTheme } from "@/lib/theme";
import { radius } from "@/lib/tokens";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** Sources, native (it opened the website's Account → Sources): the resume, a LinkedIn PDF Remy reads for facts to
 *  suggest (POST /api/import/profile, the website's ProfileImport), the school email check (the website's
 *  SchoolVerify) and what was imported. Google Calendar connects
 *  in Google's sign-in sheet (GoogleCalendarCard). */
export default function Sources() {
  const { me, ws, setWs, refresh } = useSession();
  const { config } = useConfig();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  // Options B and C (Dec 12 proposal, key `setup2`): every source is one row with the same three states (Off, Added,
  // Needs a look) and opens in place, and LinkedIn gets setup's step-by-step guide instead of a bare uploader.
  const one = useAccess()("setup2") === "open";
  const [show, setShow] = useState<"" | "cal" | "school">("");
  const [cal, setCal] = useState<boolean | null>(null);
  useEffect(() => {
    if (one && config?.googleCalendar && me) api<{ connected: boolean }>("GET", "/api/calendar/google").then((r) => setCal(r.connected), () => setCal(false));
  }, [one, !!config?.googleCalendar, me?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ws) return null;
  const linkedin = ws.imports.find((i) => /linkedin/i.test(i.kind));
  const card = { backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, padding: 14, gap: 10 } as const;
  const run = async (key: string, f: () => Promise<void>) => { tap(); setBusy(key); setErr(""); try { await f(); } catch (e: any) { setErr(e.message); } setBusy(""); };
  const imported = (r: { workspace: Workspace; added: number }) => {
    setWs(r.workspace); setText(""); setOpen(false); success();
    setNote(r.added ? `Remy found ${r.added} fact${r.added === 1 ? "" : "s"}. Approve them in Remy's memory on Account.` : "Read. Remy found nothing new to suggest.");
  };
  const upload = () => run("file", async () => { const f = await pickResume(); if (f) imported(await apiForm<{ workspace: Workspace; added: number }>("/api/import/profile", f, { kind: "LinkedIn profile (PDF)" })); });
  const paste = () => run("text", async () => imported(await api<{ workspace: Workspace; added: number }>("POST", "/api/import/profile", { kind: "LinkedIn profile (PDF)", text })));
  const domains = config?.schoolEmail.domains || ["tcu.edu"];
  const verified = me?.schoolEmail || (domains.some((d) => (me?.email || "").toLowerCase().endsWith("@" + d)) ? me?.email : "");
  const school = (f: () => Promise<{ me?: Me; sent?: boolean; email?: string }>, key: string, after?: (r: { sent?: boolean; email?: string }) => void) =>
    run(key, async () => { const r = await f(); after?.(r); if (r.me) await refresh(); });
  const ai = !!config?.ai.available;
  const liLook = one && ws.memory.some((m) => m.status === "suggested" && /linkedin/i.test(m.source));
  // Only where it unlocks something: verified already, no school known yet, or the school with the alumni list (website's offerSchoolEmail).
  const offerSchool = !!verified || !ws.profile.school.trim() || /\bTCU\b|texas christian/i.test(ws.profile.school);
  const st = (on: boolean, onLabel = "Added", look = false) => {
    const [bg, fg, label] = look ? [c.foxSoft, c.foxDeep, "Needs a look"] : on ? [c.sageBg, c.sage, onLabel] : [c.surface2, c.mutedText, "Off"];
    return <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ fontFamily: font.bold, fontSize: 12, color: fg }}>{label}</Text></View>;
  };
  const toggle = (k: "cal" | "school") => setShow(show === k ? "" : k);
  const importBox = (
    <>
      {canPickFiles() && <Button testID="button-import-upload" label={linkedin ? "Replace with a new PDF" : "Upload the PDF"} icon="up" busy={busy === "file"} disabled={!ai} onPress={upload} />}
      <Input testID="input-import-linkedin" value={text} onChangeText={setText} placeholder="Or paste the text here…" multiline style={{ minHeight: 90 }} />
      {text.trim().length > 0 && <Button testID="button-import-linkedin" kind="ghost" label="Read the pasted text" busy={busy === "text"} disabled={!ai || text.trim().length < 40} onPress={paste} />}
      {!ai && <T kind="small" style={{ color: c.foxDeep }}>Remy's reader is resting right now. Try again in a little while.</T>}
    </>
  );
  const STEPS: [string, string][] = [
    ["Open your LinkedIn profile on a computer", "The LinkedIn phone app doesn't have this option, so use a laptop or desktop: Me → View profile."],
    ["Tap “Resources” under your name", "It's in the row of buttons under your headline. On some profiles it's called More."],
    ["Choose “Save to PDF”", "LinkedIn downloads Profile.pdf. Send it to your phone (email, Drive or Files), or copy its text."],
  ];
  const guide = (
    <View style={[card, { marginTop: 10, gap: 14 }]} testID="sources-linkedin-guide">
      <T kind="h2">Add your LinkedIn</T>
      <T kind="small">LinkedIn doesn't let apps read profiles, so it takes three clicks on LinkedIn and one upload here. Remy adds anything that isn't on your resume as facts you approve.</T>
      {STEPS.map(([title, body], i) => (
        <View key={i} style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: c.foxSoft, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: font.bold, fontSize: 13, color: c.foxDeep }}>{i + 1}</Text></View>
          <View style={{ flex: 1, gap: 2 }}><T style={{ fontFamily: font.bold }}>{title}</T><T kind="small">{body}</T></View>
        </View>
      ))}
      <Button testID="button-open-linkedin" kind="ghost" label="Open my LinkedIn profile" onPress={() => { tap(); Linking.openURL("https://www.linkedin.com/in/me/"); }} />
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: c.foxSoft, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: font.bold, fontSize: 13, color: c.foxDeep }}>4</Text></View>
        <View style={{ flex: 1, gap: 2 }}><T style={{ fontFamily: font.bold }}>Upload Profile.pdf here</T><T kind="small">Only the file you add is used. Remy never signs in to LinkedIn for you.</T></View>
      </View>
      {importBox}
    </View>
  );
  const schoolCard = (
      <View style={card} testID={verified ? "school-verified" : "school-verify"}>
        {verified ? <>
          <T><T style={{ fontWeight: "700" }}>Verified student</T> · {verified}</T>
          {!!me?.schoolEmail && <Button testID="button-remove-school-email" kind="ghost" label="Remove" busy={busy === "rm"} onPress={() => school(() => api("DELETE", "/api/school-email"), "rm")} style={{ height: 40 }} />}
        </> : !config?.schoolEmail.ready ? <T kind="small">Verifying your school email is coming soon. Everything else in Remy works without it.</T>
        : !sentTo ? <>
          <T kind="small">Optional. Remy emails a 6-digit code to your {domains.map((d) => "@" + d).join(" or ")} address, which unlocks your school's tools.</T>
          <Input testID="input-school-email" value={email} onChangeText={setEmail} placeholder={`name@${domains[0]}`} autoCapitalize="none" keyboardType="email-address" />
          <Button testID="button-send-school-code" label="Send the code" busy={busy === "start"} disabled={!email.includes("@")} onPress={() => school(() => api("POST", "/api/school-email/start", { email }), "start", (r) => { if (r.sent) setSentTo(r.email || email); })} />
        </> : <>
          <T kind="small">We sent a code to {sentTo}. It expires in 10 minutes.</T>
          <Input testID="input-school-code" value={code} onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit code" keyboardType="number-pad" textContentType="oneTimeCode" maxLength={6} />
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            <Button testID="button-verify-school-code" label="Verify" busy={busy === "verify"} disabled={code.length !== 6} onPress={() => school(() => api("POST", "/api/school-email/verify", { code }), "verify")} />
            <Button testID="button-school-other" kind="ghost" label="Use a different email" onPress={() => { setSentTo(""); setCode(""); }} />
          </View>
        </>}
      </View>
  );

  return (
    <ScrollView testID="sources-screen" style={{ flex: 1, backgroundColor: c.bg }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}>
      <T kind="muted">Facts Remy finds in an import are only suggestions. Nothing is used until you approve it.</T>

      <Sect title="Your sources" />
      {one ? <>
        <Group>
          <Row first title="Resume" sub={ws.resume ? `${ws.resume.fileName || "Your resume"} · ${day(ws.resume.uploadedAt)}` : "Not uploaded yet"} left={<Icon name="doc" color={c.mutedText} />} right={st(!!ws.resume)} onPress={() => { router.back(); router.navigate("/resume"); }} testID="row-source-resume" />
          <Row title="LinkedIn" sub={linkedin ? `${linkedin.fileName} · ${day(linkedin.at)}` : "Not added yet"} left={<Icon name="you" color={c.mutedText} />} right={st(!!linkedin, "Added", liLook)} onPress={() => { tap(); if (liLook) router.back(); else setOpen(!open); }} testID="button-source-linkedin" />
          {!!config?.googleCalendar && <Row title="Google Calendar" sub={cal ? "A calendar called “Remy”" : "Not connected"} left={<Icon name="book" color={c.mutedText} />} right={st(!!cal, "Connected")} onPress={() => toggle("cal")} testID="row-source-calendar" />}
          {offerSchool && <Row title="School email" sub={verified || "Not verified"} left={<Icon name="award" color={c.mutedText} />} right={st(!!verified, "Verified")} onPress={() => toggle("school")} testID="row-source-school" />}
        </Group>
        {liLook && <T kind="small" style={{ marginHorizontal: 4, marginTop: 8 }}>Remy found facts in your LinkedIn. Approve them in Remy's memory on Account.</T>}
        {open && guide}
        {show === "cal" && <View style={{ marginTop: 10 }}><GoogleCalendarCard onChange={setCal} /></View>}
        {show === "school" && <View style={{ marginTop: 10 }}>{schoolCard}</View>}
      </> : <>
      <Group>
        <Row first title="Resume" sub={ws.resume ? `${ws.resume.fileName || "Your resume"} · ${day(ws.resume.uploadedAt)}` : "Not uploaded yet"} left={<Icon name="doc" color={c.mutedText} />} onPress={() => { router.back(); router.navigate("/resume"); }} testID="row-source-resume" />
        <Row title="LinkedIn" sub={linkedin ? `${linkedin.fileName} · ${day(linkedin.at)}` : "Not added yet"} left={<Icon name="you" color={c.mutedText} />} onPress={() => { tap(); setOpen(!open); }} testID="button-source-linkedin" />
      </Group>

      {open && (
        <View style={[card, { marginTop: 10 }]} testID="linkedin-import">
          <T kind="small">LinkedIn doesn't let apps read profiles, so Remy uses the PDF you download: on LinkedIn, open your profile → Resources → Save to PDF.</T>
          {importBox}
        </View>
      )}
      </>}
      {!!note && <View style={[card, { marginTop: 10, borderColor: c.fox }]} testID="import-note"><T kind="small">{note}</T>
        <Button testID="button-import-memory" kind="ghost" label="Open Remy's memory" onPress={() => router.back()} style={{ height: 40 }} /></View>}

      {!one && config?.googleCalendar ? <><Sect title="Google Calendar" /><GoogleCalendarCard /></> : null}

      {!one && offerSchool && <>
      <Sect title="School email" />
      {schoolCard}
      </>}

      <Sect title={`Import history · ${ws.imports.length}`} />
      {ws.imports.length ? (
        <Group>
          {[...ws.imports].reverse().slice(0, 6).map((i, n) => <Row key={i.id} first={n === 0} title={i.kind} sub={`${i.fileName}${i.factsAdded ? ` · ${i.factsAdded} fact${i.factsAdded === 1 ? "" : "s"} suggested` : ""} · ${day(i.at)}`} testID="row-import" />)}
        </Group>
      ) : <T kind="small" style={{ marginHorizontal: 4 }}>Nothing imported yet. Your LinkedIn PDF shows up here.</T>}
      {!!err && <T kind="small" style={{ color: c.error, marginTop: 10 }}>{err}</T>}
    </ScrollView>
  );
}
