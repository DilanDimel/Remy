import { useEffect, useRef, useState } from "react";
import { Sheet } from "@/components/TrackerExtras";
import { Linking, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { AlumProfile, ChatHelper, ChatInbox, ChatMessage, ChatNotes, ChatThread, ChatTip, Workspace } from "@shared/types";
import { CHAT, REPORT_WHY, requestProblem, shieldOf } from "@shared/scamShield";
import { Button, Icon, T, success, tap } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { font, useTheme } from "@/lib/theme";
import { radius } from "@/lib/tokens";

// Community chat in the app (Dec 12, owners-only feature "chat"; the website's components/Chat.tsx and
// server/alumni/chat.ts). Its own native design: a list of conversations, a full-screen conversation sheet with the
// keyboard-aware composer, the scam shield, Report and Block, and the 18+ question. Part 2: chat with an older student who
// helps, and Remy as a quiet third person only the asker sees (a first draft, a next question, advice saved to Tracker).
// Remy never sends anything for the student.
type Conv = { thread: ChatThread; messages: ChatMessage[] };
// Who the student is writing to: an alum (id) or an older student who helps (opaque key).
type To = { name: string; line: string; alumId?: string; helper?: string };
const replyLine = (d: number | null | undefined) => d == null ? "" : `usually replies in about ${d} day${d === 1 ? "" : "s"}`;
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
  const [picking, setPicking] = useState<"alum" | "helper" | null>(null);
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
      <View style={{ gap: 8 }}>
        <Button testID="button-chat-new" label="Message an alum" icon="chat" onPress={() => { tap(); setPicking("alum"); }} flex />
        <Button testID="button-chat-helpers" kind="ghost" label="Message a student a step ahead" icon="you" onPress={() => { tap(); setPicking("helper"); }} flex />
      </View>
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
              <T kind="small" numberOfLines={1} style={{ color: t.unread ? c.ink : c.mutedText, fontFamily: t.unread ? font.semi : font.body }}>{t.request ? (t.role === "helper" ? "Request: " : "Request sent: ") : ""}{t.last ? `${t.last.mine && !t.request ? "You: " : ""}${t.last.body}` : ""}</T>
            </View>
          </Pressable>
        )) : <View style={{ padding: 16 }}><T kind="small" style={{ color: c.mutedText }}>No messages yet. Write to an alum from your school, or a student a step ahead of you: they see it as a request and reply when they can.</T></View>}
      </View>
      <T kind="small" style={{ color: c.mutedText }}>Only you two see a chat unless someone reports it. Safety question? <Text style={{ color: c.foxDeep, fontFamily: font.semi }} onPress={() => Linking.openURL(`mailto:${SAFETY}`)}>{SAFETY}</Text></T>
      {conv && <Conversation conv={conv} setConv={setConv} onClose={() => { setConv(null); load(); }} />}
      {picking && <PickAlum mode={picking} threads={box.threads} onClose={() => setPicking(null)} onOpen={(id) => { setPicking(null); open(id); }} onStarted={(cv) => { setPicking(null); setConv(cv); load(); }} />}
    </View>
  );
}

/** Pick an alum or an older student who helps, then write the first message (a request: text only, one message until
 *  they reply). "Draft it with Remy" writes a first try from the student's own profile; words it couldn't find are shown. */
function PickAlum({ mode, threads, onClose, onOpen, onStarted }: { mode: "alum" | "helper"; threads: ChatThread[]; onClose: () => void; onOpen: (id: string) => void; onStarted: (c: Conv) => void }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [alumni, setAlumni] = useState<AlumProfile[] | null>(null);
  const [helpers, setHelpers] = useState<ChatHelper[] | null>(null);
  const [to, setTo] = useState<To | null>(null);
  const [text, setText] = useState("");
  const [flags, setFlags] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    if (mode === "helper") api<{ helpers: ChatHelper[] }>("GET", "/api/chat/helpers").then((r) => setHelpers(r.helpers), (e) => { setErr(e.message); setHelpers([]); });
    else api<{ alumni: AlumProfile[] }>("GET", "/api/alumni").then((r) => setAlumni(r.alumni), () => setAlumni([]));
  }, [mode]);
  const note = typingNote(text, true);
  const first = to?.name.split(" ")[0] || "";
  const send = async () => { setBusy("send"); setErr(""); try { const cv = await api<Conv>("POST", "/api/chat/start", to!.helper ? { helper: to!.helper, body: text.trim() } : { alumId: to!.alumId, body: text.trim() }); success(); onStarted(cv); } catch (e: any) { setErr(e.message); } finally { setBusy(""); } };
  const draft = async () => {
    tap(); setBusy("draft"); setErr("");
    try { const r = await api<{ draft: string; flags: string[] }>("POST", "/api/chat/draft", { to: `${to!.name}${to!.line ? `, ${to!.line}` : ""}${to!.helper ? " (an older student at their school)" : " (an alum of their school)"}`, ask: text.trim() }); setText(r.draft); setFlags(r.flags); }
    catch (e: any) { setErr(e.message); } finally { setBusy(""); }
  };
  const row = { flexDirection: "row", gap: 12, alignItems: "center", backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, padding: 14 } as const;
  const list = mode === "helper" ? helpers : alumni;
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <ScrollView testID="chat-start" style={{ flex: 1, backgroundColor: c.bg }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 12 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <T kind="title" style={{ flex: 1 }}>{to ? `Message ${first}` : mode === "helper" ? "Students a step ahead" : "Message an alum"}</T>
          <Pressable testID="button-chat-start-close" accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={12} style={{ padding: 8 }}><Icon name="x" color={c.ink} /></Pressable>
        </View>
        {!to ? <>
          {mode === "helper" && <T kind="small" style={{ color: c.mutedText }}>Students from your school who are further along and said they're happy to help. Ask about classes, clubs, recruiting or a first internship.</T>}
          {list === null ? null : !list.length ? <View testID={mode === "helper" ? "chat-helpers-none" : undefined}><T kind="small" style={{ color: c.mutedText }}>{mode === "helper" ? "No students further along from your school have offered to help yet." : "No alumni from your school have joined yet."}</T></View>
            : mode === "helper" ? helpers!.map((h) => (
              <Pressable key={h.key} testID="chat-helper" accessibilityRole="button" onPress={() => { tap(); if (h.had) onOpen(h.had); else setTo({ name: h.name, line: h.line, helper: h.key }); }} style={row}>
                <Avatar name={h.name} />
                <View style={{ flex: 1 }}>
                  <T style={{ fontFamily: font.bold }}>{h.name}</T>
                  <T kind="small" style={{ color: c.mutedText }}>{[h.line, replyLine(h.replyDays)].filter(Boolean).join(" · ")}</T>
                  {!!h.had && <T kind="small" style={{ color: c.mutedText }}>Open your conversation</T>}
                </View>
                <Icon name="chev" size={18} color={c.mutedText} />
              </Pressable>
            )) : alumni!.map((a) => {
              const had = threads.find((t) => t.alumId === a.id);
              return (
                <Pressable key={a.id} testID="chat-pick-alum" accessibilityRole="button" disabled={!had && !a.left} onPress={() => { tap(); if (had) onOpen(had.id); else setTo({ name: a.name, line: [a.title, a.company].filter(Boolean).join(" · "), alumId: a.id }); }}
                  style={{ ...row, opacity: had || a.left ? 1 : 0.55 }}>
                  <Avatar name={a.name} />
                  <View style={{ flex: 1 }}>
                    <T style={{ fontFamily: font.bold }}>{a.name}</T>
                    <T kind="small" style={{ color: c.mutedText }}>{[a.title, a.company].filter(Boolean).join(" · ")}</T>
                    <T kind="small" style={{ color: c.mutedText }}>{had ? "Open your conversation" : a.left ? `${a.left} of ${a.cap} asks left this month` : "Full this month"}</T>
                  </View>
                  <Icon name="chev" size={18} color={c.mutedText} />
                </Pressable>
              );
            })}
          {!!err && <Note text={err} block />}
        </> : <>
          <T kind="small">Say who you are and ask one thing. {first} sees it as a request: text only, no links, emails or phone numbers, and you can send one message until they reply.</T>
          <TextInput testID="input-chat-first" accessibilityLabel="Your message" value={text} onChangeText={(v) => { setText(v); setFlags([]); }} multiline maxLength={CHAT.max + 50} placeholderTextColor={c.faint}
            placeholder={`Hi ${first}, I'm a sophomore. Could I ask how you got your first ${to.helper ? "internship" : "job"}?`}
            style={{ minHeight: 200, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, padding: 12, fontFamily: font.body, fontSize: 16, color: c.ink, textAlignVertical: "top" }} />
          {flags.length > 0 && <View testID="chat-draft-flags"><Note text={`Check these before sending: Remy couldn't find ${flags.slice(0, 4).join(", ")} in your profile or resume.`} /></View>}
          {!!(note.block || note.warn) && <Note text={note.block || note.warn} block={!!note.block} />}
          {!!err && <Note text={err} block />}
          {!to.helper && <T kind="small" style={{ color: c.mutedText }}>This uses one of their asks this month, like an email ask.</T>}
          <Button testID="button-chat-draft" kind="ghost" label={text.trim() ? "Polish with Remy" : "Draft it with Remy"} icon="zap" busy={busy === "draft"} disabled={!!busy} onPress={draft} flex />
          <Button testID="button-chat-start" label="Send request" icon="mail" busy={busy === "send"} disabled={!text.trim() || !!note.block || !!busy} onPress={send} flex />
          <Button testID="button-chat-start-back" kind="ghost" label="Pick someone else" onPress={() => { setTo(null); setText(""); setFlags([]); }} flex />
        </>}
      </ScrollView>
    </Modal>
  );
}

/** Remy, the quiet third person: only the asker sees this card. One idea for what to ask next; the student decides. */
function RemyTip({ id, onUse, onSave }: { id: string; onUse: (ask: string) => void; onSave?: () => void }) {
  const { c } = useTheme();
  const [tip, setTip] = useState<ChatTip | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const get = async () => { tap(); setBusy(true); setErr(""); try { setTip(await api<ChatTip>("POST", `/api/chat/${id}/tip`)); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } };
  return (
    <View testID="chat-remy" style={{ borderWidth: 1, borderStyle: "dashed", borderColor: c.fox, backgroundColor: c.foxSoft, borderRadius: 14, padding: 10, gap: 6 }}>
      <T kind="small" style={{ fontFamily: font.semi, color: c.foxDeep }}>Remy · only you see this</T>
      {tip ? <>
        <T style={{ fontFamily: font.semi }}>{tip.ask}</T>
        {!!tip.why && <T kind="small" style={{ color: c.mutedText }}>{tip.why}</T>}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button testID="button-chat-tip-use" kind="ghost" label="Use it" onPress={() => { tap(); onUse(tip.ask); }} flex />
          <Button testID="button-chat-tip-again" kind="ghost" label="Another idea" busy={busy} onPress={get} flex />
        </View>
      </> : <Button testID="button-chat-tip" kind="ghost" label="What could I ask next?" icon="zap" busy={busy} onPress={get} flex />}
      {onSave && <Button testID="button-chat-notes" kind="ghost" label="Save their advice to Tracker" icon="book" onPress={() => { tap(); onSave(); }} flex />}
      {!!err && <T kind="small" style={{ color: c.error }}>{err}</T>}
    </View>
  );
}

/** After the chat: Remy turns only the other person's words into prep notes; the student edits them and picks the row. */
function SaveAdvice({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const { c } = useTheme();
  const { setWs } = useSession();
  const [n, setN] = useState<ChatNotes | null>(null);
  const [text, setText] = useState("");
  const [row, setRow] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const first = name.split(" ")[0];
  useEffect(() => { api<ChatNotes>("POST", `/api/chat/${id}/notes`).then((r) => { setN(r); setText(r.lines.join("\n")); setRow(r.trackId || r.rows[0]?.id || ""); }, (e) => setErr(e.message)); }, [id]);
  const save = async () => {
    setBusy(true); setErr("");
    try { const r = await api<{ ws: Workspace }>("POST", `/api/chat/${id}/notes/save`, { trackId: row, lines: text.split("\n").map((l) => l.replace(/^[•\-*]\s*/, "").trim()).filter(Boolean) }); setWs(r.ws); success(); onClose(); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Sheet testID="chat-notes" title={`Save ${first}'s advice`} onClose={onClose}>
      {!n && !err && <T kind="small" style={{ color: c.mutedText }}>Remy is reading what {first} said…</T>}
      {n && <>
        <T kind="small">Remy pulled these from {first}'s own messages. Edit them, then pick where they go. Nothing is saved until you press Save.</T>
        <TextInput testID="input-chat-notes" accessibilityLabel="Your notes, one per line" value={text} onChangeText={setText} multiline maxLength={2400}
          style={{ minHeight: 110, borderRadius: 12, borderWidth: 1, borderColor: c.line, padding: 10, fontFamily: font.body, fontSize: 16, color: c.ink, textAlignVertical: "top" }} />
        {n.rows.length ? <>
          <T kind="small" style={{ fontFamily: font.semi }}>On your Tracker</T>
          {n.rows.map((r) => (
            <Pressable key={r.id} testID="radio-chat-notes-row" accessibilityRole="radio" accessibilityState={{ selected: row === r.id }} onPress={() => { tap(); setRow(r.id); }} style={{ flexDirection: "row", gap: 10, alignItems: "center", minHeight: 40 }}>
              <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: row === r.id ? c.fox : c.line, alignItems: "center", justifyContent: "center" }}>{row === r.id && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.fox }} />}</View>
              <T kind="small" style={{ flex: 1 }}>{r.label}</T>
            </Pressable>
          ))}
        </> : <T kind="small" style={{ color: c.mutedText }}>Your Tracker is empty. Save an opening first, then come back to add these notes to it.</T>}
      </>}
      {!!err && <Note text={err} block />}
      <Button testID="button-chat-notes-save" label="Save to Tracker" busy={busy} disabled={!n || !row || !text.trim()} onPress={save} flex />
    </Sheet>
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
  const [noting, setNoting] = useState(false);
  const t = conv.thread;
  // The one who received the request (an older student who helps) can say no; the one who asked gets Remy's help.
  const asker = t.role !== "helper";
  const note = typingNote(text, asker && t.request);
  const act = async (k: string, f: () => Promise<Conv>) => { setBusy(k); setErr(""); try { setConv(await f()); return true; } catch (e: any) { setErr(e.message); return false; } finally { setBusy(""); } };
  const send = async () => { tap(); if (await act("send", () => api<Conv>("POST", `/api/chat/${t.id}/send`, { body: text.trim() }))) setText(""); };
  const sub = [t.line, asker ? replyLine(t.replyDays) || `most ${t.peer === "student" ? "students" : "alumni"} reply within a few days` : ""].filter(Boolean).join(" · ");
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View testID="chat-conversation" style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderBottomWidth: 1, borderBottomColor: c.line, backgroundColor: c.surface }}>
          <Pressable testID="button-chat-back" accessibilityRole="button" accessibilityLabel="Back to messages" onPress={onClose} hitSlop={10} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Icon name="x" color={c.ink} /></Pressable>
          <Avatar name={t.name} />
          <View style={{ flex: 1 }}><T style={{ fontFamily: font.bold }}>{t.name}</T><T kind="small" style={{ color: c.mutedText }} numberOfLines={2}>{sub}</T></View>
        </View>
        {!asker && t.request && !t.blocked && (
          <View testID="chat-request" style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, backgroundColor: c.surface2, borderBottomWidth: 1, borderBottomColor: c.line }}>
            <T kind="small" style={{ flex: 1 }}><Text style={{ fontFamily: font.bold }}>{t.name} wants to chat.</Text> Reply to accept, or say no. They only learn you can't chat right now.</T>
            <Button testID="button-chat-decline" kind="ghost" label="Say no" busy={busy === "decline"} disabled={!!busy} onPress={() => { tap(); act("decline", () => api<Conv>("POST", `/api/chat/${t.id}/decline`)); }} />
          </View>
        )}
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
          {asker && !t.why && !t.blocked && <RemyTip id={t.id} onUse={setText} onSave={conv.messages.some((m) => !m.mine && m.shield !== "stop") ? () => setNoting(true) : undefined} />}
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
        {noting && <SaveAdvice id={t.id} name={t.name} onClose={() => setNoting(false)} />}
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
