import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { MemoryFact, Workspace } from "@shared/types";
import { Button, Group, Icon, Row, Sect, T, success, tap } from "@/components/ui";
import { api } from "@/lib/api";
import { shareFromServer } from "@/lib/files";
import { go } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { BUTTON_RADIUS, font, useTheme } from "@/lib/theme";
import { radius } from "@/lib/tokens";
import { CareerTime } from "@/components/CareerTime";
import { ProfileFields } from "@/components/ProfileFields";
import { ProfilePhoto } from "@/components/ProfilePhoto";
import { PushSettings } from "@/components/PushAsk";
import { splitQA } from "@shared/remyAsks";
import { hasScreens, langOf, LANGUAGES } from "@shared/i18n";
import { myDevice, useLang, useT } from "@/lib/lang";
import { useAccess } from "@/lib/session";

/** Language (owners first, the `languages` switch): "Match my device" by default, or one of 12 languages. */
function Language() {
  const { ws, saveSettings } = useSession();
  const { c } = useTheme();
  const t = useT();
  const code = useLang();
  const [open, setOpen] = useState(false);
  if (useAccess()("languages") !== "open" || !ws) return null;
  const chosen = ws.settings.language || "auto";
  const device = langOf(myDevice());
  const name = (k: string) => (k === "auto" ? t("Match my device ({name})", { name: device.name }) : langOf(k).name);
  const pick = (k: string) => { setOpen(false); saveSettings({ language: k }).catch(() => {}); };
  return (
    <>
      <Sect title={t("Language")} />
      <Group>
        <Row first title={t("Remy talks to you in")} sub={name(chosen)} right={<Icon name="chev" color={c.mutedText} />} onPress={() => setOpen(!open)} testID="row-language" />
        {open && ["auto", ...LANGUAGES.map((l) => l.code)].map((k) => (
          <Row key={k} title={name(k)} sub={k !== "auto" && langOf(k).name !== langOf(k).english ? langOf(k).english : undefined} right={chosen === k ? <Icon name="check" color={c.fox} /> : undefined} onPress={() => pick(k)} testID={`row-language-${k}`} />
        ))}
      </Group>
      <T kind="small" style={{ marginHorizontal: 4, marginTop: 8 }}>
        {code !== "en" && !hasScreens(code)
          ? `Screens stay in English for now. Remy's chat and interview tips come in ${langOf(code).english}.`
          : t("Your resume, letters and emails to employers stay in English, which US employers expect. Interview practice stays in English, like the real interview.")}
      </T>
    </>
  );
}

const now = () => new Date().toISOString();

/** Account, native (it opened the website's /accounts in a sheet): who you are, Remy's memory (approve, remove or add
 *  what he keeps in mind, the website's AI memory tab), your sources, and your data, with the profile editor (/profile)
 *  and Delete everything native too. */
export default function Account() {
  const { me, ws, setWs, signOut } = useSession();
  const { c } = useTheme();
  const access = useAccess(); // Today's brief and What Remy knows (owners-only `brief` / `knows`), like the website's profile menu
  const insets = useSafeAreaInsets();
  const [adding, setAdding] = useState("");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [gone, setGone] = useState("");
  if (!ws) return null;
  const p = ws.profile;
  const suggested = ws.memory.filter((m) => m.status === "suggested");
  const approved = ws.memory.filter((m) => m.status === "approved");
  const own = approved.filter((m) => /you|setup|answer|interview|tailor/i.test(m.source)).length; // the website's count
  const run = async (key: string, f: () => Promise<Workspace>) => {
    tap(); setBusy(key); setErr("");
    try { setWs(await f()); success(); } catch (e: any) { setErr(e.message); }
    setBusy("");
  };
  const put = (key: string, list: MemoryFact[]) => run(key, () => api<Workspace>("PUT", "/api/ws/memory", { value: list }));
  const add = () => { const text = adding.trim(); if (!text) return; setAdding(""); put("add", [...ws.memory, { id: "f" + Math.random().toString(36).slice(2, 10), text, category: "other", source: "Added by you", status: "approved", createdAt: now(), updatedAt: now() }]); };
  const download = async () => {
    tap(); setBusy("data"); setErr("");
    try { await shareFromServer("/api/export/data", "Remy-data.json", "application/json"); } catch (e: any) { setErr(e.message); }
    setBusy("");
  };
  const card = { backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, padding: 14, gap: 10 } as const;
  const resumeAt = ws.resume ? new Date(ws.resume.editedAt || ws.resume.uploadedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";

  return (
    <ScrollView testID="account-screen" style={{ flex: 1, backgroundColor: c.bg }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}>
      <View style={{ marginTop: 4 }}><ProfilePhoto /></View>

      <Sect title="Profile" right={<Pressable testID="button-edit-profile" hitSlop={8} onPress={() => { tap(); router.push("/profile" as any); }} style={{ minHeight: 44, justifyContent: "center" }}><Text style={{ fontFamily: font.bold, fontSize: 14, color: c.fox }}>All details</Text></Pressable>} />
      <ProfileFields keys={["school", "major", "classYear", "targetRoles"]} testID="account-profile" />

      {(access("brief") === "open" || access("knows") === "open") && (
        <Group style={{ marginTop: 16 }}>
          {access("brief") === "open" && <Row first title="Today's brief" sub="What Remy thinks is worth your time today" left={<Icon name="sun" color={c.mutedText} />} right={<Icon name="chev" color={c.mutedText} />} onPress={() => router.push("/brief" as any)} testID="row-brief" />}
          {access("knows") === "open" && <Row first={access("brief") !== "open"} title="What Remy knows" sub="Every fact Remy uses, and where it came from" left={<Icon name="eye" color={c.mutedText} />} right={<Icon name="chev" color={c.mutedText} />} onPress={() => router.push("/knows" as any)} testID="row-knows" />}
        </Group>
      )}

      <Language />

      <Sect title={`Remy's memory · ${approved.length}`} />
      {/* Option D (Dec 12 proposal, key `setup2`): one line says how many and how many are in the student's own words. */}
      {access("setup2") === "open" && approved.length > 0 && <T kind="small" style={{ marginHorizontal: 4, marginBottom: 4, color: c.ink }}><Text testID="memory-count" style={{ fontFamily: font.bold }}>{approved.length} {approved.length === 1 ? "fact" : "facts"}</Text>{own ? `, ${own} in your own words` : ""}.</T>}
      <T kind="small" style={{ marginHorizontal: 4, marginBottom: 10 }}>What Remy keeps in mind when he helps you. Remove anything that's wrong.</T>
      {suggested.map((m) => (
        <View key={m.id} style={[card, { borderColor: c.fox, marginBottom: 10 }]} testID="memory-suggested">
          <T kind="label" style={{ color: c.foxDeep }}>Remy wants to remember</T>
          {(() => { const q = splitQA(m.text); return q ? <View><T style={{ fontFamily: font.bold }}>{q[1]}</T><T kind="small">You answered: {q[0]}</T></View> : <T>{m.text}</T>; })()}
          {!!m.conflict && <T kind="small" style={{ color: c.foxDeep }}>{m.conflict}</T>}
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            {m.conflict ? <>
              <Button testID="button-memory-resume-right" label="My resume is right" busy={busy === m.id + "r"} onPress={() => run(m.id + "r", () => api<Workspace>("POST", `/api/memory/${m.id}/resolve`, { right: "resume" }))} style={{ height: 40, paddingHorizontal: 14 }} />
              <Button testID="button-memory-source-right" kind="ghost" label="This is right" busy={busy === m.id + "s"} onPress={() => run(m.id + "s", () => api<Workspace>("POST", `/api/memory/${m.id}/resolve`, { right: "source" }))} style={{ height: 40, paddingHorizontal: 14 }} />
            </> : <>
              <Button testID="button-approve-memory" label="Yes, remember" busy={busy === m.id} onPress={() => put(m.id, ws.memory.map((x) => (x.id === m.id ? { ...x, status: "approved", updatedAt: now() } : x)))} style={{ height: 40, paddingHorizontal: 14 }} />
              <Button testID="button-reject-memory" kind="ghost" label="No" onPress={() => put(m.id + "x", ws.memory.filter((x) => x.id !== m.id))} style={{ height: 40, paddingHorizontal: 14 }} />
            </>}
          </View>
        </View>
      ))}
      <Group>
        {approved.map((m, i) => (
          <Row key={m.id} first={i === 0} title={splitQA(m.text)?.[1] || m.text} sub={splitQA(m.text) ? `You answered: ${splitQA(m.text)![0]}` : m.source} testID="row-memory"
            right={<Pressable testID="button-delete-memory" accessibilityLabel={`Remove ${m.text}`} hitSlop={10} onPress={() => put(m.id, ws.memory.filter((x) => x.id !== m.id))}><Icon name="x" size={18} color={c.faint} /></Pressable>} />
        ))}
      </Group>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
        <TextInput testID="input-add-memory" value={adding} onChangeText={setAdding} onSubmitEditing={add} placeholder="Add something Remy should know" placeholderTextColor={c.faint} returnKeyType="done"
          style={{ flex: 1, height: 46, borderRadius: BUTTON_RADIUS, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, paddingHorizontal: 12, fontFamily: font.body, fontSize: 15.5, color: c.ink }} />
        <Button testID="button-add-memory" label="Add" busy={busy === "add"} disabled={!adding.trim()} onPress={add} />
      </View>

      <Sect title="Career time" />
      <View style={card}><CareerTime intro /></View>

      <PushSettings />

      <Sect title="Sources" />
      <Group>
        <Row first title="Resume" sub={ws.resume ? `${ws.resume.fileName || "Your resume"} · ${resumeAt}` : "Not uploaded"} left={<Icon name="doc" color={c.mutedText} />} onPress={() => { tap(); router.navigate("/resume"); }} testID="row-source-resume" />
        <Row title="LinkedIn and other sources" sub="Import facts for Remy to suggest" left={<Icon name="you" color={c.mutedText} />} onPress={() => { tap(); router.push("/sources" as any); }} testID="row-source-more" />
      </Group>

      <Sect title="Your data" />
      <Group>
        <Row first title="Download my data" sub="Everything Remy keeps, as a file" left={<Icon name="up" color={c.mutedText} />} onPress={download} right={busy === "data" ? <T kind="small">Preparing…</T> : undefined} testID="row-download-data" />
        <Row title="Delete everything" sub="Your account and all its data, for good" left={<Icon name="x" color={c.error} />} onPress={() => { tap(); setConfirm(!confirm); }} testID="row-delete-account" />
      </Group>
      {/* The website's DeleteModal, as a card under the row: what goes, then one red button. */}
      {confirm && (
        <View style={[card, { marginTop: 10, borderColor: c.error }]} testID="delete-confirm">
          <T style={{ fontFamily: font.bold }}>Delete everything?</T>
          <T kind="small">This permanently deletes your resume, applications, approved versions, memory, tracker, calendar, verified school email, your sign-in record and your Remy account (name, email, photo), deletes the "Remy" calendar from your Google Calendar if you connected it, then signs you out. Remy keeps nothing that identifies you. Files saved on your phone aren't affected.</T>
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            <Pressable testID="button-confirm-delete" accessibilityRole="button" disabled={busy === "delete"} onPress={async () => {
              tap(); setBusy("delete"); setErr("");
              try {
                const r = await api<{ deleted: boolean; loginRemoved: boolean; calendarRemoved: boolean }>("DELETE", "/api/ws");
                const left = [!r.loginRemoved && "your sign-in record couldn't be removed automatically (email the Remy team and we'll remove it)", !r.calendarRemoved && "Google wouldn't let Remy delete its calendar, so delete \"Remy\" in Google Calendar yourself"].filter(Boolean);
                if (left.length) { setGone(`Your Remy data was deleted, but ${left.join(", and ")}.`); setTimeout(signOut, 6000); } else await signOut();
              } catch (e: any) { setErr(e.message); }
              setBusy("");
            }} style={{ height: 44, paddingHorizontal: 16, borderRadius: BUTTON_RADIUS, backgroundColor: c.error, alignItems: "center", justifyContent: "center", opacity: busy === "delete" ? 0.7 : 1 }}>
              <Text style={{ fontFamily: font.bold, fontSize: 15, color: c.onFox }}>{busy === "delete" ? "Deleting…" : "Delete permanently"}</Text>
            </Pressable>
            <Button testID="button-cancel-delete" kind="ghost" label="Cancel" onPress={() => setConfirm(false)} style={{ height: 44 }} />
          </View>
          {!!gone && <T kind="small" style={{ color: c.foxDeep }}>{gone}</T>}
        </View>
      )}
      {!!err && <T kind="small" style={{ color: c.error, marginTop: 10 }}>{err}</T>}
    </ScrollView>
  );
}
