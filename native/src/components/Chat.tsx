import { useEffect, useRef, useState } from "react";
import { Sheet } from "@/components/TrackerExtras";
import { Linking, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { AlumProfile, ChatInbox, ChatMessage, ChatThread } from "@shared/types";
import { CHAT, REPORT_WHY, requestProblem, shieldOf } from "@shared/scamShield";
import { Button, Icon, T, success, tap } from "@/components/ui";
import { api } from "@/lib/api";
import { font, useTheme } from "@/lib/theme";
import { radius } from "@/lib/tokens";

// Community chat in the app (Dec 12, owners-only feature "chat"; the website's components/Chat.tsx and
// server/alumni/chat.ts). Its own native design: a list of conversations, a full-screen conversation sheet with the
// keyboard-aware composer, the scam shield, Report and Block, and the 18+ question. Remy never writes for the student.
type Conv = { thread: ChatThread; messages: ChatMessage[] };
const SAFETY = "hello@remyai.org";
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
const when = (at: string) => { const d = new Date(at); return Date.now() - d.getTime() < 864e5 ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }); };
function typingNote(text: string, request: boolean) {
  const t = text.trim();
  if (!t) return { block: "", warn: "" };
  if (t.length > CHAT.max) return { block: `Keep it under ${CHAT.max} characters.`, warn: "" };
  if (request) { const r = requestProblem(t); if (r) return { block: r, warn: "" }; }
  const s = shieldOf(t);
  return { block: "", warn: s.level === "stop" ? `${s.flags[0].say} If you send it, Remy hides it from them and the team checks it.` : s.flags[0]?.say || "" };
}

function Avatar({ name }: { name: string }) {
  const { c } = useTheme();
  return <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: c.blueBg, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: font.bold, color: c.blue, fontSize: 14 }}>{initials(name)}</Text></View>;
}

function Note({ text, block }: { text: string; block?: boolean }) {
  const { c } = useTheme();
  return <View style={{ flexDirection: "row", gap: 8, backgroundColor: block ? c.errorBg : c.amberBg, borderRadius: 12, padding: 10 }}><Icon name="flag" size={15} color={block ? c.error : c.amber} /><T kind="small" style={{ flex: 1 }}>{text}</T></View>;
}

/** Messages: the 18+ question, the conversations, and "Message an alum". */
export function ChatTab() {
  const { c } = useTheme();
  const [box, setBox] = useState<ChatInbox | null>(null);
  const [conv, setConv] = useState<Conv | null>(null);
  const [picking, setPicking] = useState(false);
  const [err, setErr] = useState("");
  const load = () => api<ChatInbox>("GET", "/api/chat").then(setBox, (e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  const age = async (adult: boolean) => { tap(); try { setBox(await api<ChatInbox>("POST", "/api/chat/age", { adult })); } catch (e: any) { setErr(e.message); } };
  const open = async (id: string) => { tap(); try { setConv(await api<Conv>("GET", `/api/chat/${id}`)); } catch (e: any) { setErr(e.message); } };
  if (!box) return err ? <T kind="small" style={{ color: c.error }}>{err}</T> : null;
  const card = { backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, padding: 16, gap: 10 } as const;
  if (box.adult !== true) return (
    <View testID={box.adult === false ? "chat-under18" : "chat-age-gate"} style={card}>
      <T kind="h2">{box.adult === false ? "Chat is for students 18 and older for now." : "One question before you chat: are you 18 or older?"}</T>
      <T kind="small" style={{ color: c.mutedText }}>{box.adult === false ? "We're having a lawyer check how to keep chat safe for younger students first. You can still ask alumni a question on the People tab." : "Chat is open to students 18 and older for now. Your answer only decides whether chat is open for you."}</T>
      {box.adult === false ? <Button testID="button-chat-age-fix" kind="ghost" label="I'm actually 18 or older" onPress={() => age(true)} flex />
        : <View style={{ flexDirection: "row", gap: 8 }}><Button testID="button-chat-adult" label="I'm 18 or older" onPress={() => age(true)} flex /><Button testID="button-chat-minor" kind="ghost" label="I'm under 18" onPress={() => age(false)} flex /></View>}
    </View>
  );
  return (
    <View style={{ gap: 12 }}>
      <Button testID="button-chat-new" label="Message an alum" icon="chat" onPress={() => { tap(); setPicking(true); }} flex />
      {!!err && <T kind="small" style={{ color: c.error }}>{err}</T>}
      <View testID="chat-inbox" style={{ backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, overflow: "hidden" }}>
        {box.threads.length ? box.threads.map((t, i) => (
          <Pressable key={t.id} testID="chat-thread" accessibilityRole="button" accessibilityLabel={`${t.name}${t.unread ? `, ${t.unread} new` : ""}`} onPress={() => open(t.id)}
            style={({ pressed }) => ({ flexDirection: "row", gap: 12, padding: 14, minHeight: 64, borderTopWidth: i ? 1 : 0, borderTopColor: c.line, backgroundColor: pressed ? c.surface2 : c.surface })}>
            <Avatar name={t.name} />
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                <T style={{ fontFamily: font.bold }} numberOfLines={1}>{t.name}</T>
                {t.unread > 0 && <View style={{ minWidth: 20, height: 20, borderRadius: 10, backgroundColor: c.fox, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 }}><Text style={{ color: c.surface, fontFamily: font.bold, fontSize: 11 }}>{t.unread}</Text></View>}
              </View>
              {!!t.line && <T kind="small" style={{ color: c.mutedText }} numberOfLines={1}>{t.line}</T>}
              <T kind="small" numberOfLines={1} style={{ color: t.unread ? c.ink : c.mutedText, fontFamily: t.unread ? font.semi : font.body }}>{t.request ? "Request sent: " : ""}{t.last ? `${t.last.mine && !t.request ? "You: " : ""}${t.last.body}` : ""}</T>
            </View>
          </Pressable>
        )) : <View style={{ padding: 16 }}><T kind="small" style={{ color: c.mutedText }}>No messages yet. Write to an alum from your school: they see it as a request and reply when they can.</T></View>}
      </View>
      <T kind="small" style={{ color: c.mutedText }}>Only you two see a chat unless someone reports it. Safety question? <Text style={{ color: c.foxDeep, fontFamily: font.semi }} onPress={() => Linking.openURL(`mailto:${SAFETY}`)}>{SAFETY}</Text></T>
      {conv && <Conversation conv={conv} setConv={setConv} onClose={() => { setConv(null); load(); }} />}
      {picking && <PickAlum threads={box.threads} onClose={() => setPicking(false)} onOpen={(id) => { setPicking(false); open(id); }} onStarted={(cv) => { setPicking(false); setConv(cv); load(); }} />}
    </View>
  );
}

/** Pick an alum, then write the first message (a request: text only, one message until they reply). */
function PickAlum({ threads, onClose, onOpen, onStarted }: { threads: ChatThread[]; onClose: () => void; onOpen: (id: string) => void; onStarted: (c: Conv) => void }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [list, setList] = useState<AlumProfile[] | null>(null);
  const [to, setTo] = useState<AlumProfile | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { api<{ alumni: AlumProfile[] }>("GET", "/api/alumni").then((r) => setList(r.alumni), () => setList([])); }, []);
  const note = typingNote(text, true);
  const send = async () => { setBusy(true); setErr(""); try { const cv = await api<Conv>("POST", "/api/chat/start", { alumId: to!.id, body: text.trim() }); success(); onStarted(cv); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } };
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <ScrollView testID="chat-start" style={{ flex: 1, backgroundColor: c.bg }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 12 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <T kind="title">{to ? `Message ${to.name.split(" ")[0]}` : "Message an alum"}</T>
          <Pressable testID="button-chat-start-close" accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={12} style={{ padding: 8 }}><Icon name="x" color={c.ink} /></Pressable>
        </View>
        {!to ? (list === null ? null : list.length ? list.map((a) => {
          const had = threads.find((t) => t.alumId === a.id);
          return (
            <Pressable key={a.id} testID="chat-pick-alum" accessibilityRole="button" disabled={!had && !a.left} onPress={() => { tap(); if (had) onOpen(had.id); else setTo(a); }}
              style={{ flexDirection: "row", gap: 12, alignItems: "center", backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, padding: 14, opacity: had || a.left ? 1 : 0.55 }}>
              <Avatar name={a.name} />
              <View style={{ flex: 1 }}>
                <T style={{ fontFamily: font.bold }}>{a.name}</T>
                <T kind="small" style={{ color: c.mutedText }}>{[a.title, a.company].filter(Boolean).join(" · ")}</T>
                <T kind="small" style={{ color: c.mutedText }}>{had ? "Open your conversation" : a.left ? `${a.left} of ${a.cap} asks left this month` : "Full this month"}</T>
              </View>
              <Icon name="chev" size={18} color={c.mutedText} />
            </Pressable>
          );
        }) : <T kind="small" style={{ color: c.mutedText }}>No alumni from your school have joined yet.</T>) : <>
          <T kind="small">Say who you are and ask one thing. {to.name.split(" ")[0]} sees it as a request: text only, no links, emails or phone numbers, and you can send one message until they reply.</T>
          <TextInput testID="input-chat-first" accessibilityLabel="Your message" value={text} onChangeText={setText} multiline maxLength={CHAT.max + 50} placeholderTextColor={c.faint}
            placeholder={`Hi ${to.name.split(" ")[0]}, I'm a sophomore. Could I ask how you got your first job?`}
            style={{ minHeight: 120, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, padding: 12, fontFamily: font.body, fontSize: 16, color: c.ink, textAlignVertical: "top" }} />
          {!!(note.block || note.warn) && <Note text={note.block || note.warn} block={!!note.block} />}
          {!!err && <Note text={err} block />}
          <T kind="small" style={{ color: c.mutedText }}>This uses one of their asks this month, like an email ask.</T>
          <Button testID="button-chat-start" label="Send request" icon="mail" busy={busy} disabled={!text.trim() || !!note.block} onPress={send} flex />
          <Button testID="button-chat-start-back" kind="ghost" label="Pick someone else" onPress={() => setTo(null)} flex />
        </>}
      </ScrollView>
    </Modal>
  );
}

function Conversation({ conv, setConv, onClose }: { conv: Conv; setConv: (c: Conv) => void; onClose: () => void }) {
  const scroll = useRef<any>(null);
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [show, setShow] = useState<Record<string, boolean>>({});
  const [reporting, setReporting] = useState<string | null>(null);
  const t = conv.thread;
  const note = typingNote(text, t.request);
  const act = async (k: string, f: () => Promise<Conv>) => { setBusy(k); setErr(""); try { setConv(await f()); return true; } catch (e: any) { setErr(e.message); return false; } finally { setBusy(""); } };
  const send = async () => { tap(); if (await act("send", () => api<Conv>("POST", `/api/chat/${t.id}/send`, { body: text.trim() }))) setText(""); };
  const sub = [t.line, t.replyDays == null ? "most alumni reply within a few days" : `usually replies in about ${t.replyDays} day${t.replyDays === 1 ? "" : "s"}`].filter(Boolean).join(" · ");
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View testID="chat-conversation" style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderBottomWidth: 1, borderBottomColor: c.line, backgroundColor: c.surface }}>
          <Pressable testID="button-chat-back" accessibilityRole="button" accessibilityLabel="Back to messages" onPress={onClose} hitSlop={10} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Icon name="x" color={c.ink} /></Pressable>
          <Avatar name={t.name} />
          <View style={{ flex: 1 }}><T style={{ fontFamily: font.bold }}>{t.name}</T><T kind="small" style={{ color: c.mutedText }} numberOfLines={2}>{sub}</T></View>
        </View>
        <ScrollView ref={scroll} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })} contentContainerStyle={{ padding: 14, gap: 10 }}>
          {conv.messages.map((m) => m.shield === "stop" && !show[m.id] ? (
            <View key={m.id} testID="chat-held" style={{ backgroundColor: c.amberBg, borderRadius: 16, padding: 14, gap: 8, maxWidth: "90%" }}>
              <T style={{ fontFamily: font.bold }}>Remy's scam shield hid this message.</T>
              <T kind="small">{m.warn[0]}</T>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button testID="button-chat-show-held" kind="ghost" label="Show it anyway" onPress={() => setShow({ ...show, [m.id]: true })} flex />
                <Button testID="button-chat-report-held" kind="ghost" label="Report" icon="flag" onPress={() => setReporting(m.id)} flex />
              </View>
            </View>
          ) : (
            <View key={m.id} testID="chat-message" style={{ alignSelf: m.mine ? "flex-end" : "flex-start", maxWidth: "86%", gap: 4, alignItems: m.mine ? "flex-end" : "flex-start" }}>
              <View style={{ backgroundColor: m.mine ? c.ink : c.surface, borderWidth: m.mine ? 0 : 1, borderColor: c.line, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 }}>
                <Text selectable style={{ fontFamily: font.body, fontSize: 16, lineHeight: 22, color: m.mine ? c.surface : c.ink }}>{m.body}</Text>
              </View>
              {m.warn.length > 0 && <Note text={m.warn[0]} />}
              <Text style={{ fontSize: 11, color: c.mutedText, fontFamily: font.body }}>{when(m.at)}</Text>
            </View>
          ))}
        </ScrollView>
        <View style={{ borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.surface, padding: 12, paddingBottom: insets.bottom + 12, gap: 8 }}>
          {!!err && <Note text={err} block />}
          {t.why ? <T kind="small" style={{ color: c.mutedText, textAlign: "center" }}>{t.why}</T> : <>
            {!!(note.block || note.warn) && <Note text={note.block || note.warn} block={!!note.block} />}
            <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}>
              <TextInput testID="input-chat-message" accessibilityLabel="Write a message" placeholder="Write a message" placeholderTextColor={c.faint} value={text} onChangeText={setText} multiline maxLength={CHAT.max + 50}
                style={{ flex: 1, minHeight: 44, maxHeight: 140, borderRadius: 22, borderWidth: 1, borderColor: c.line, backgroundColor: c.bg, paddingHorizontal: 14, paddingVertical: 10, fontFamily: font.body, fontSize: 16, color: c.ink }} />
              <Pressable testID="button-chat-send" accessibilityRole="button" accessibilityLabel="Send" disabled={!text.trim() || !!note.block || !!busy} onPress={send}
                style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: !text.trim() || note.block ? c.line : c.fox, alignItems: "center", justifyContent: "center" }}><Icon name="arrow" size={20} color={c.surface} /></Pressable>
            </View>
          </>}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Button testID="button-chat-report" kind="ghost" label="Report" icon="flag" onPress={() => setReporting("")} flex />
            <Button testID="button-chat-block" kind="ghost" label={t.blocked === "me" ? "Unblock" : "Block"} disabled={!!busy || t.blocked === "them"} onPress={() => { tap(); act("block", () => api<Conv>("POST", `/api/chat/${t.id}/block`, { on: t.blocked !== "me" })); }} flex />
          </View>
        </View>
        {reporting !== null && <Report name={t.name} onClose={() => setReporting(null)} onSend={async (why, n, b) => { if (await act("report", () => api<Conv>("POST", `/api/chat/${t.id}/report`, { why, note: n, messageId: reporting, block: b }))) { success(); setReporting(null); } }} />}
      </View>
    </Modal>
  );
}

function Report({ name, onClose, onSend }: { name: string; onClose: () => void; onSend: (why: string, note: string, block: boolean) => Promise<void> }) {
  const { c } = useTheme();
  const [why, setWhy] = useState<string>(REPORT_WHY[0]);
  const [note, setNote] = useState("");
  const [blockToo, setBlockToo] = useState(true);
  const [busy, setBusy] = useState(false);
  return (
    <Sheet testID="chat-report" title={`Report ${name}`} onClose={onClose}>
        <T kind="small" style={{ color: c.mutedText }}>The Remy team reads this conversation to check what happened. {name} isn't told who reported them.</T>
        {REPORT_WHY.map((w, i) => (
          <Pressable key={w} testID={`radio-report-${i}`} accessibilityRole="radio" accessibilityState={{ selected: why === w }} onPress={() => { tap(); setWhy(w); }} style={{ flexDirection: "row", gap: 10, alignItems: "center", minHeight: 40 }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: why === w ? c.fox : c.line, alignItems: "center", justifyContent: "center" }}>{why === w && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.fox }} />}</View>
            <T kind="small" style={{ flex: 1 }}>{w}</T>
          </Pressable>
        ))}
        <TextInput testID="input-report-note" accessibilityLabel="Anything to add" placeholder="Anything to add? (optional)" placeholderTextColor={c.faint} value={note} onChangeText={setNote} maxLength={500} multiline
          style={{ minHeight: 64, borderRadius: 12, borderWidth: 1, borderColor: c.line, padding: 10, fontFamily: font.body, fontSize: 16, color: c.ink, textAlignVertical: "top" }} />
        <Pressable testID="check-report-block" accessibilityRole="checkbox" accessibilityState={{ checked: blockToo }} onPress={() => setBlockToo(!blockToo)} style={{ flexDirection: "row", gap: 10, alignItems: "center", minHeight: 40 }}>
          <View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: 2, borderColor: blockToo ? c.fox : c.line, backgroundColor: blockToo ? c.fox : "transparent", alignItems: "center", justifyContent: "center" }}>{blockToo && <Icon name="check" size={14} color={c.surface} />}</View>
          <T kind="small">Also block {name}</T>
        </Pressable>
        <T kind="small" style={{ color: c.mutedText }}>In danger or being threatened? Contact local police first.</T>
        <Button testID="button-report-send" label="Send report" busy={busy} onPress={async () => { setBusy(true); try { await onSend(why, note, blockToo); } finally { setBusy(false); } }} flex />
    </Sheet>
  );
}
