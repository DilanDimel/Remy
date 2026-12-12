import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Share, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { dueLabel, followMailto, followUpsDue, markFollowed, type FollowUp } from "@shared/followUp";
import { lastMile, mileCount } from "@shared/lastMile";
import type { TrackItem, TrackStatus, Workspace } from "@shared/types";
import { Button, Card, Icon, T, success, tap } from "@/components/ui";
import { go } from "@/lib/nav";
import { BUTTON_RADIUS, font, useTheme } from "@/lib/theme";
import { radius } from "@/lib/tokens";
import { useUsualWait } from "@/components/Outcomes";

// The website's Follow-ups (FollowUps.tsx) and After the offer (LastMile.tsx) on the app's Tracker, as native sheets.
// Same rules from shared/: Remy never sends anything; the note opens in the student's own mail app.

const rid = (p: string) => p + Math.random().toString(36).slice(2, 10);
const ymd = (d: Date) => d.toLocaleDateString("en-CA");

/** A bottom sheet with a grab handle, a title and a close button (the app's TrackDetail look). */
export function Sheet({ title, sub, onClose, testID, children }: { title: string; sub?: string; onClose: () => void; testID: string; children: ReactNode }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  // Cap at 92% of the screen: a percent maxHeight resolves against the content-sized parent and cut off the last rows.
  const { height } = useWindowDimensions();
  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <Pressable onPress={() => {}} testID={testID} style={{ backgroundColor: c.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: height * 0.92, width: "100%", maxWidth: 720, alignSelf: "center" }}>
            <View style={{ alignSelf: "center", width: 36, height: 5, borderRadius: 3, backgroundColor: c.line, marginTop: 8 }} />
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: 12, paddingBottom: insets.bottom + 24, paddingLeft: 20 + insets.left, paddingRight: 20 + insets.right, gap: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                <View style={{ flex: 1 }}><T kind="h2">{title}</T>{!!sub && <T kind="small">{sub}</T>}</View>
                <Pressable testID="button-sheet-close" accessibilityLabel="Close" hitSlop={12} onPress={onClose}><Icon name="x" color={c.mutedText} /></Pressable>
              </View>
              {children}
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

/** "2 follow-ups due" above the Tracker list; opens the most overdue one. */
export function FollowStrip({ ws, onOpen }: { ws: Workspace; onOpen: (f: FollowUp) => void }) {
  const { c } = useTheme();
  const due = followUpsDue(ws, undefined, 0, useUsualWait());
  if (!due.length) return null;
  const f = due[0];
  return (
    <Card testID="followup-strip" style={{ marginTop: 14, gap: 10 }}>
      <T style={{ color: c.ink }}><Text style={{ fontFamily: font.bold }}>{due.length} follow-up{due.length === 1 ? "" : "s"} due.</Text> {f.title}{f.in < 0 ? ` (${-f.in} day${f.in === -1 ? "" : "s"} late)` : " today"}.</T>
      <Button testID="button-followup-strip" label="Write it" icon="arrow" onPress={() => { tap(); onOpen(f); }} flex />
    </Card>
  );
}

export const followText = dueLabel;

export function Field(props: React.ComponentProps<typeof TextInput> & { testID: string; label: string }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <T kind="label" style={{ color: c.mutedText }}>{props.label}</T>
      <TextInput placeholderTextColor={c.faint} accessibilityLabel={props.label} {...props}
        style={[{ minHeight: 46, borderRadius: BUTTON_RADIUS, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, paddingHorizontal: 12, paddingVertical: 10, fontFamily: font.body, fontSize: 16, color: c.ink, textAlignVertical: props.multiline ? "top" : "center" }, props.style]} />
    </View>
  );
}

/** One follow-up: who to, the draft (editable), "Open in my mail app", "I sent it", or remind me later. */
export function FollowSheet({ f, ws, save, onClose }: { f: FollowUp; ws: Workspace; save: (v: TrackItem[]) => Promise<boolean>; onClose: () => void }) {
  const { c } = useTheme();
  const [subject, setSubject] = useState(f.subject);
  const [body, setBody] = useState(f.body);
  const t = ws.tracker.find((x) => x.id === f.trackId);
  if (!t) return null;
  const put = (next: TrackItem) => save(ws.tracker.map((x) => (x.id === t.id ? next : x))).then((ok) => { if (ok) { success(); onClose(); } });
  const status = (s: TrackStatus): TrackItem => ({ ...t, status: s, events: [...t.events, { id: rid("ev"), at: new Date().toISOString(), status: s, source: "Manual correction" }] });
  const later = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); put({ ...t, followOn: ymd(d) }); };
  const close = f.kind === "close";
  return (
    <Sheet title={f.title} sub={dueLabel(f)} onClose={onClose} testID="followup-sheet">
      <T kind="small">{f.why}</T>
      {!close && <>
        <T style={{ color: c.ink }}>{f.to ? <>To <Text style={{ fontFamily: font.bold }}>{f.to.name}</Text>{f.to.email ? ` (${f.to.email})` : ", no email saved yet"}.</> : `No one saved at ${f.company} yet. A recruiter or someone on the team is best.`}</T>
        {!f.to && <Button testID="button-followup-find" kind="ghost" label="Find who to write to" onPress={() => { onClose(); setTimeout(() => go(t.jobId ? `/opportunities?id=${t.jobId}` : "/community", "Who to write to"), 250); }} flex />}
        <Field testID="input-followup-subject" label="Subject" value={subject} onChangeText={setSubject} />
        <Field testID="input-followup-body" label="Note" value={body} onChangeText={setBody} multiline style={{ minHeight: 170 }} />
        <T kind="small">Fill in the parts in [brackets] in your own words. Remy doesn't send anything: it opens in your mail app.</T>
        <Button testID="button-followup-mail" label="Open in my mail app" icon="mail" onPress={() => { tap(); Linking.openURL(followMailto({ ...f, subject, body })).catch(() => {}); }} flex />
        <Button testID="button-followup-sent" kind="ghost" label="I sent it" icon="check" onPress={() => put(markFollowed(t))} flex />
      </>}
      {close && <View style={{ gap: 8 }}>
        <Button testID="button-followup-noreply" label="Mark No reply" onPress={() => put(status("No reply"))} flex />
        <Button testID="button-followup-wait" kind="ghost" label="Keep waiting" onPress={() => put(markFollowed(t))} flex />
      </View>}
      <T kind="label" style={{ color: c.mutedText, marginTop: 6 }}>Not yet? Remind me</T>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {([[3, "In 3 days"], [7, "Next week"], [14, "In 2 weeks"]] as const).map(([d, l]) => <Button key={d} testID={`button-followup-later-${d}`} kind="ghost" label={l} onPress={() => later(d)} flex />)}
      </View>
    </Sheet>
  );
}

const groupsFor = (t: TrackItem, ws: Workspace) => lastMile({ company: t.company, role: t.role, name: ws.profile.name, workAuth: ws.profile.workAuth });
export const mileLabel = (t: TrackItem, ws: Workspace) => { const n = mileCount(t, groupsFor(t, ws)); return `After the offer · ${n.done} of ${n.total}`; };

/** After the offer: deciding, moving, day one, the return offer and taxes; ticks saved on the row. */
export function MileSheet({ t, ws, save, onClose }: { t: TrackItem; ws: Workspace; save: (v: TrackItem[]) => Promise<boolean>; onClose: () => void }) {
  const { c } = useTheme();
  const [open, setOpen] = useState<string | null>(null);
  const groups = groupsFor(t, ws), done = t.lastMile || [], n = mileCount(t, groups);
  const tick = (id: string) => { tap(); save(ws.tracker.map((x) => (x.id === t.id ? { ...x, lastMile: done.includes(id) ? done.filter((d) => d !== id) : [...done, id] } : x))); };
  return (
    <Sheet title={`After the offer: ${t.company}`} sub={`${n.done} of ${n.total} done. Tick each one as you go, from deciding to your first weeks.`} onClose={onClose} testID="lastmile-sheet">
      {groups.filter((g) => g.steps.length).map((g) => (
        <View key={g.id} style={{ gap: 8 }}>
          <T kind="label" style={{ color: c.foxDeep, marginTop: 6 }}>{g.title}</T>
          <View style={{ backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line }}>
            {g.steps.map((s, i) => {
              const on = done.includes(s.id);
              return (
                <View key={s.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: c.line, paddingHorizontal: 14, paddingVertical: 12, gap: 8 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <Pressable testID={`check-lastmile-${s.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={s.title} onPress={() => tick(s.id)} hitSlop={10}
                      style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: on ? c.fox : c.line, backgroundColor: on ? c.fox : "transparent", alignItems: "center", justifyContent: "center" }}>
                      {on && <Icon name="check" size={14} color={c.onFox} strokeWidth={3} />}
                    </Pressable>
                    <T style={{ flex: 1, fontFamily: font.semi, textDecorationLine: on ? "line-through" : "none", color: on ? c.mutedText : c.ink }}>{s.title}</T>
                    <Pressable testID="button-lastmile-more" accessibilityRole="button" accessibilityState={{ expanded: open === s.id }} hitSlop={10} onPress={() => { tap(); setOpen(open === s.id ? null : s.id); }} style={{ minHeight: 44, justifyContent: "center" }}>
                      <Text style={{ fontFamily: font.bold, fontSize: 14, color: c.fox }}>{open === s.id ? "Less" : "How"}</Text>
                    </Pressable>
                  </View>
                  {open === s.id && <View style={{ gap: 8, paddingLeft: 36 }}>
                    <T kind="small" style={{ color: c.ink }}>{s.body}</T>
                    {!!s.script && <>
                      <View style={{ backgroundColor: c.surface2, borderRadius: 12, padding: 12 }}><T kind="small" style={{ color: c.ink }}>{s.script}</T></View>
                      <Button testID="button-lastmile-copy" kind="ghost" label="Copy or share the message" onPress={() => Share.share({ message: s.script! })} flex />
                    </>}
                    <Pressable onPress={() => Linking.openURL(s.source).catch(() => {})} hitSlop={8}><Text style={{ fontFamily: font.semi, fontSize: 13, color: c.mutedText, textDecorationLine: "underline" }}>Source</Text></Pressable>
                  </View>}
                </View>
              );
            })}
          </View>
        </View>
      ))}
    </Sheet>
  );
}
