import { router, Stack } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { achievementsOf, outfitsOf } from "@shared/achievements";
import type { Workspace } from "@shared/types";
import { Group, Icon, Row, Screen, Sect, T, success, tap } from "@/components/ui";
import { Badge, OUTFIT_ORDER, OutfitSwatch } from "@/components/Achievements";
import { OUTFIT_NAME } from "@/components/scholarSvg";
import { api } from "@/lib/api";
import { go } from "@/lib/nav";
import { useCanGo, useSession } from "@/lib/session";
import { font, useTheme } from "@/lib/theme";

// Achievements (Dec 4, the website's Rewards rework: client/src/pages/Rewards.tsx). Pins, levels, XP, the office,
// quests, the chest and streaks are gone. One short list of real career milestones (shared/achievements.ts): what
// you've earned, what's next and how, and Remy's outfits, shown as cloth swatches (one Remy face per screen).
export default function Achievements() {
  const { ws, setWs } = useSession();
  const { c } = useTheme();
  const canGo = useCanGo();
  const [err, setErr] = useState("");
  if (!ws) return null;
  const list = achievementsOf(ws), got = list.filter((a) => a.earned);
  const todo = list.filter((a) => !a.earned);
  const owned = outfitsOf(ws);
  const wearing = ws.game?.outfit && owned.includes(ws.game.outfit) ? ws.game.outfit : "suit";
  const from = (o: string) => list.find((a) => a.outfit === o);
  const wear = async (o: string) => {
    tap(); setErr("");
    try { setWs(await api<Workspace>("PUT", "/api/ws/game", { value: { ...(ws.game || { weeks: {} }), outfit: o } })); success(); } catch (e: any) { setErr(e.message); }
  };
  return (
    <Screen sheet>
      <Stack.Screen options={{ title: "Achievements" }} />
      <T kind="title">{got.length} of {list.length} earned</T>
      <T kind="muted" style={{ marginTop: 4 }}>Real steps in your search. Earned once, never lost.</T>

      <Sect title="Remy's outfit" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: "2.75%", rowGap: 10 }} testID="achievements-outfits">
        {OUTFIT_ORDER.map((o) => {
          const has = owned.includes(o), on = wearing === o, a = from(o);
          return (
            <Pressable key={o} testID={`button-outfit-${o}`} disabled={!has} onPress={() => wear(o)}
              accessibilityLabel={`${OUTFIT_NAME[o]}${on ? ", Remy is wearing it" : has ? ", put it on Remy" : a ? `, unlocks with ${a.name}` : ", locked"}`}
              style={({ pressed }) => ({ width: "31.5%", alignItems: "center", gap: 6, paddingVertical: 12, paddingHorizontal: 6, borderRadius: 16, borderWidth: on ? 2 : 1, borderColor: on ? c.fox : c.line, backgroundColor: pressed ? c.surface2 : c.surface, opacity: has ? 1 : 0.55 })}>
              <View><OutfitSwatch outfit={o} size={44} />{!has && <View style={{ position: "absolute", right: -4, bottom: -4, width: 20, height: 20, borderRadius: 10, backgroundColor: c.surface, alignItems: "center", justifyContent: "center" }}><Icon name="lock" size={12} color={c.mutedText} /></View>}</View>
              <Text numberOfLines={2} style={{ fontFamily: font.semi, fontSize: 12.5, textAlign: "center", color: c.ink }}>{OUTFIT_NAME[o]}</Text>
              <Text numberOfLines={2} style={{ fontFamily: font.body, fontSize: 11.5, textAlign: "center", color: on ? c.foxDeep : c.mutedText }}>{on ? "Wearing" : has ? "Tap to wear" : a ? a.name : "Locked"}</Text>
            </Pressable>
          );
        })}
      </View>
      {!!err && <T kind="small" style={{ color: c.error, marginTop: 8 }}>{err}</T>}

      {got.length > 0 && <>
        <Sect title="Earned" />
        <Group>{got.map((a, i) => <Row key={a.id} first={i === 0} title={a.name} sub={a.did} subLines={2} left={<Badge a={a} size={40} />} testID={`row-achievement-${a.id}`} />)}</Group>
      </>}

      {todo.length > 0 && <>
        <Sect title="Next to earn" />
        <Group>{todo.map((a, i) => {
          const open = canGo(a.link);
          return <Row key={a.id} first={i === 0} title={a.name} subLines={2} left={<Badge a={a} size={40} />} testID={`row-achievement-${a.id}`}
            sub={`${a.how}${a.outfit ? ` · unlocks ${(OUTFIT_NAME[a.outfit] || a.outfit).toLowerCase()}` : ""}${open ? "" : " · Coming soon"}`}
            onPress={open ? () => { router.back(); setTimeout(() => go(a.link), 250); } : undefined} />;
        })}</Group>
      </>}
    </Screen>
  );
}
