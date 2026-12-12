import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BriefCard, BriefKind, Budget } from "@shared/arbiter";
import { localNow } from "@shared/arbiter";
import { firstName } from "@shared/names";
import { Button, Card, Icon, Loading, T, type IconName } from "@/components/ui";
import { api } from "@/lib/api";
import { go } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { font, useTheme } from "@/lib/theme";

// Morning brief (Dec 12 proposal #2, owners-only `brief`), the website's pages/Brief.tsx for a phone: the Outreach
// Arbiter's picks for today (shared/arbiter.ts, GET /api/brief), at most three cards, each with one why-line, one action
// and Not now, then how much of Remy's speaking-first budget this week used.
const ICON: Record<BriefKind, IconName> = { deadline: "flag", interview: "chat", follow: "mail", draft: "doc", match: "jobs" };
const hello = (h: number) => (h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening");
const COUNT = ["Nothing needs you today.", "One thing worth your time today. That's all.", "Two things worth your time today. That's all.", "Three things worth your time today. That's all."];

export default function Brief() {
  const { ws, saveSettings } = useSession();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [d, setD] = useState<{ cards: BriefCard[]; budget: Budget } | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { api<{ cards: BriefCard[]; budget: Budget }>("GET", "/api/brief").then(setD, (e) => setErr(e.message)); }, []);
  const later = async (card: BriefCard) => {
    const until = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
    setD((x) => x && { ...x, cards: x.cards.filter((y) => y.key !== card.key) });
    await saveSettings({ briefLater: { ...(ws?.settings.briefLater || {}), [card.key]: until } }).catch((e: any) => setErr(e.message));
  };
  if (err && !d) return <View style={{ flex: 1, padding: 16, backgroundColor: c.bg }}><T kind="muted">{err}</T></View>;
  if (!d || !ws) return <Loading />;
  const b = d.budget;
  return (
    <ScrollView testID="page-brief" style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 12 }}>
      <View style={{ gap: 4, marginBottom: 4 }}>
        <T kind="title">{hello(localNow(new Date()).hour)}, {firstName(ws) || "there"}</T>
        <T kind="muted">{COUNT[Math.min(3, d.cards.length)]}</T>
      </View>
      {!d.cards.length && (
        <Card testID="brief-empty" style={{ gap: 6 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 16, color: c.ink }}>You're caught up</Text>
          <T kind="small">No deadlines, interviews or follow-ups are close, and no new opening beats what you have. Remy will bring the next one here.</T>
        </Card>
      )}
      {d.cards.map((card) => (
        <Card key={card.key} testID={`brief-card-${card.kind}`} style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Icon name={ICON[card.kind]} size={14} color={c.foxDeep} />
            <Text style={{ fontFamily: font.bold, fontSize: 12.5, letterSpacing: 0.6, textTransform: "uppercase", color: c.foxDeep }}>{card.label}</Text>
          </View>
          <Text style={{ fontFamily: font.display, fontSize: 18, lineHeight: 23, color: c.ink }}>{card.title}</Text>
          <T kind="small">{card.body}</T>
          <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: c.ink }}><Text style={{ fontFamily: font.bold }}>Why: </Text>{card.why}</Text>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
            <Button flex label={card.action.label} icon="arrow" onPress={() => go(card.action.to)} testID={`button-brief-go-${card.kind}`} />
            <Button flex kind="ghost" label="Not now" onPress={() => later(card)} testID={`button-brief-later-${card.kind}`} />
          </View>
        </Card>
      ))}
      <Card testID="brief-budget" style={{ gap: 8, marginTop: 8 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 15, color: c.ink }}>Remy's week with you</Text>
        <T kind="small">{b.usedWeek} of {b.week} messages used</T>
        <View accessibilityLabel={`${b.usedWeek} of ${b.week} messages used`} style={{ height: 6, borderRadius: 3, backgroundColor: c.surface2, overflow: "hidden" }}>
          <View style={{ width: `${Math.min(100, (b.usedWeek / b.week) * 100)}%`, height: 6, backgroundColor: c.fox }} />
        </View>
        <T kind="small">Remy sends at most {b.day} message a day and {b.week} a week, never between {b.quietFrom - 12} PM and {b.quietTo} AM. Deadlines due today or tomorrow always get through.</T>
        <Button kind="ghost" label="Change what Remy sends" onPress={() => go("/accounts?tab=settings")} testID="button-brief-alerts" />
      </Card>
      {!!err && <T kind="small" style={{ color: c.error }}>{err}</T>}
    </ScrollView>
  );
}
