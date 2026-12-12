import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { KnownFact, TimelineItem } from "@shared/knows";
import type { Workspace } from "@shared/types";
import { Card, Icon, Loading, Sect, T, tap } from "@/components/ui";
import { api } from "@/lib/api";
import { go } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { font, useTheme } from "@/lib/theme";
import { radius } from "@/lib/tokens";

// What Remy knows (Dec 12 proposal, owners-only `knows`), the website's pages/Knows.tsx for a phone: every fact Remy uses
// to reach out (GET /api/knows), where it came from and where to change it. AI memory facts can be forgotten here.
const when = (iso: string) => (iso ? new Date(iso.length === 10 ? iso + "T12:00" : iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "");

export default function Knows() {
  const { ws, setWs } = useSession();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [d, setD] = useState<{ facts: KnownFact[]; timeline: TimelineItem[] } | null>(null);
  const [err, setErr] = useState("");
  const load = () => api<{ facts: KnownFact[]; timeline: TimelineItem[] }>("GET", "/api/knows").then(setD, (e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  const forget = async (f: KnownFact) => {
    tap(); setErr("");
    try { setWs(await api<Workspace>("PUT", "/api/ws/memory", { value: ws!.memory.filter((m) => m.id !== f.memoryId) })); await load(); } catch (e: any) { setErr(e.message); }
  };
  if (err && !d) return <View style={{ flex: 1, padding: 16, backgroundColor: c.bg }}><T kind="muted">{err}</T></View>;
  if (!d) return <Loading />;
  const box = { backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, overflow: "hidden" as const };
  const row = (first: boolean) => ({ flexDirection: "row" as const, alignItems: "center" as const, gap: 12, paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.line });
  return (
    <ScrollView testID="page-knows" style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 10 }}>
      <T kind="muted">Everything Remy uses to reach out to you, and where each fact came from. Change or forget any of it.</T>
      <View style={box} testID="knows-list">
        {!d.facts.length ? <View style={{ padding: 16 }}><T kind="small">Nothing yet. Finish setup or add your resume, and what Remy learns shows up here.</T></View>
          : d.facts.map((f, i) => (
          <View key={f.id} style={row(i === 0)}>
            <Icon name="check" size={16} color={c.sage} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 20, color: c.ink }}>{f.text}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 12.5, color: c.mutedText }}>{f.source}{f.at ? ` · ${when(f.at)}` : ""}</Text>
            </View>
            {f.memoryId
              ? <Pressable testID={`button-knows-forget-${f.id}`} accessibilityRole="button" accessibilityLabel={`Forget: ${f.text}`} hitSlop={10} onPress={() => forget(f)} style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}><Icon name="x" size={18} color={c.mutedText} /></Pressable>
              : <Pressable testID={`button-knows-change-${f.id}`} accessibilityRole="button" hitSlop={8} onPress={() => { tap(); go(f.where); }} style={{ minHeight: 44, justifyContent: "center" }}><Text style={{ fontFamily: font.bold, fontSize: 14, color: c.fox }}>Change</Text></Pressable>}
          </View>
        ))}
      </View>
      <Card testID="knows-private" style={{ gap: 4 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 15, color: c.ink }}>Only you see this</Text>
        <T kind="small">Remy never sells or shares it, and never sends anything for you. Forget a fact and Remy stops using it right away.</T>
      </Card>
      {!!d.timeline.length && <>
        <Sect title="What happened lately" />
        <View style={box} testID="knows-timeline">
          {d.timeline.slice(0, 12).map((t, i) => (
            <View key={i} style={row(i === 0)}>
              <Text style={{ width: 52, fontFamily: font.semi, fontSize: 13, color: c.mutedText }}>{when(t.at)}</Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontFamily: font.body, fontSize: 14.5, lineHeight: 20, color: c.ink }}>{t.text}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 12.5, color: c.mutedText }}>{t.source}</Text>
              </View>
            </View>
          ))}
        </View>
      </>}
      {!!err && <T kind="small" style={{ color: c.error }}>{err}</T>}
    </ScrollView>
  );
}
