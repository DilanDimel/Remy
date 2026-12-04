import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { achievementsSeen, newAchievements, type AchievementState } from "@shared/achievements";
import type { Workspace } from "@shared/types";
import { Icon, success, tap } from "@/components/ui";
import { Badge } from "@/components/Achievements";
import { OUTFIT_NAME } from "@/components/scholarSvg";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { aboveTabs, font, useTheme } from "@/lib/theme";
import { shadow } from "@/lib/tokens";

// "New achievement" (Dec 4, the website's PinMoment): a small card above the tab bar, gone after 6 seconds, one at a
// time and at most two a visit (the rest wait on Achievements). The first run only records what the student already
// has, so nobody gets a pile of pop-ups for old steps. Seen ones are kept in game.pins, like the website.
const shown = { n: 0 };
export function Moments() {
  const { ws, setWs } = useSession();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [queue, setQueue] = useState<AchievementState[]>([]);
  const fresh = ws ? newAchievements(ws) : [];
  const first = !!ws && !ws.game?.pins;
  const sig = fresh.map((a) => a.id).join(",") + (first ? "+first" : "");
  useEffect(() => {
    if (!ws || (!fresh.length && !first)) return;
    api<Workspace>("PUT", "/api/ws/game", { value: { ...(ws.game || { weeks: {} }), pins: { ...(ws.game?.pins || {}), ...achievementsSeen(ws) } } }).then(setWs).catch(() => {});
    if (!first && fresh.length) { success(); setQueue((q) => [...q, ...fresh].slice(0, Math.max(0, 2 - shown.n))); }
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  const a = queue[0];
  const y = useRef(new Animated.Value(0)).current;
  const next = () => { shown.n++; setQueue((q) => q.slice(1)); };
  useEffect(() => {
    if (!a) return;
    y.setValue(0);
    Animated.spring(y, { toValue: 1, useNativeDriver: true, damping: 18, stiffness: 180 }).start();
    AccessibilityInfo.announceForAccessibility?.(`New achievement: ${a.name}`);
    const t = setTimeout(next, 6000);
    return () => clearTimeout(t);
  }, [a?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!a) return null;
  const gift = a.outfit ? (OUTFIT_NAME[a.outfit] || a.outfit).toLowerCase() : "";
  return (
    <Animated.View testID="achievement-toast" accessibilityRole="alert" style={[{ position: "absolute", left: insets.left + 12, right: insets.right + 12, bottom: aboveTabs(insets.bottom) + 64, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.surface, borderRadius: 18, borderWidth: 1, borderColor: c.line, padding: 12, opacity: y, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }, shadow.floating]}>
      <Badge a={a} size={44} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 11.5, letterSpacing: 0.8, textTransform: "uppercase", color: c.foxDeep }}>New achievement</Text>
        <Text style={{ fontFamily: font.bold, fontSize: 15.5, color: c.ink }}>{a.name}</Text>
        <Text numberOfLines={2} style={{ fontFamily: font.body, fontSize: 13, color: c.mutedText }}>{a.did}{gift ? ` Remy's ${gift} is unlocked.` : ""}</Text>
      </View>
      <Pressable testID="button-achievement-see" onPress={() => { tap(); next(); router.push("/rewards" as any); }} hitSlop={6} style={{ height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: c.surface2, justifyContent: "center" }}>
        <Text style={{ fontFamily: font.semi, fontSize: 13.5, color: c.ink }}>See</Text>
      </Pressable>
      <Pressable testID="button-achievement-close" accessibilityLabel="Close" onPress={next} hitSlop={10}><Icon name="x" size={16} color={c.mutedText} /></Pressable>
    </Animated.View>
  );
}
