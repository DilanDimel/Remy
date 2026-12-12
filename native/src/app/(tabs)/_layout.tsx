import { useEffect, useState } from "react";
import { Keyboard, Platform, Pressable, Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Loading, RemyRing, tap } from "@/components/ui";
import { Moments } from "@/components/Moments";
import { BigUpgrade } from "@/components/BigUpgrade";
import { gateRoute, useGate } from "@/lib/gate";
import { aboveTabs, font, useTheme } from "@/lib/theme";
import { shadow } from "@/lib/tokens";
import { useOffline } from "@/lib/net";
import { useSession } from "@/lib/session";
import { useDeviceLanguage, useT } from "@/lib/lang";

/** Remy isn't a tab: like the website, he is a floating fox button above the tab bar that opens his chat from any page.
 *  Not while the keyboard is up. It is the screen's one Remy face. */
function RemyButton({ hidden }: { hidden: boolean }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { ws } = useSession();
  const t = useT();
  if (hidden) return null;
  const bottom = aboveTabs(insets.bottom);
  // Dec 4 (#710, like the phone website): one round smiling Remy, no label; a dot when he wrote first and waits for you.
  const last = ws?.chat[ws.chat.length - 1];
  const waiting = last?.role === "assistant" && !!last.replies?.length;
  return (
    <Pressable testID="button-remy" accessibilityRole="button" accessibilityLabel={waiting ? "Remy wrote to you" : t("Ask Remy")} onPress={() => { tap(); router.push("/remy"); }} hitSlop={8}
      style={({ pressed }) => [{ position: "absolute", right: insets.right + 16, bottom, width: 56, height: 56, borderRadius: 28, backgroundColor: c.surface, borderWidth: 2, borderColor: c.fox, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.94 : 1 }] }, shadow.floating]}>
      <RemyRing size={50} bg={c.surface} happy />
      {waiting && <View testID="remy-waiting-dot" style={{ position: "absolute", top: -1, right: -1, width: 14, height: 14, borderRadius: 7, backgroundColor: c.fox, borderWidth: 2, borderColor: c.surface }} />}
    </Pressable>
  );
}

/** A slim strip under the status bar while the last call couldn't reach Remy. It goes by itself once a call gets through.
 *  Owners first: it's new. */
function OfflineBanner() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const off = useOffline();
  if (!off) return null; // everyone, like the website (Nov 28)
  return (
    <View testID="banner-offline" accessibilityRole="alert" pointerEvents="none" style={{ position: "absolute", top: insets.top + 4, left: insets.left + 16, right: insets.right + 16, backgroundColor: c.ink, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12 }}>
      <Text style={{ fontFamily: font.semi, fontSize: 13.5, color: c.onInk, textAlign: "center" }}>You're offline. Remy will try again when you pull down or tap something.</Text>
    </View>
  );
}

export default function Tabs() {
  const gate = useGate();
  const { c } = useTheme();
  const t = useT();
  useDeviceLanguage();
  // Dec 4: the website's five places are the five tabs (Home, My Path, Resume, Jobs, Tracker; Calendar is Tracker's first tab since Dec 12). Account, Achievements
  // and What's new sit behind the student's initial (top right of every tab); Tracker, Interview and Community are
  // locked "Coming soon" rows there. Achievements say "earned" once, in a short corner pop-up (Moments).
  // Android: the window shrinks for the keyboard, so the tab bar would sit on top of the keys; hide it meanwhile.
  const [kb, setKb] = useState(false);
  useEffect(() => {
    const a = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setKb(true));
    const b = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setKb(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  if (gate === "loading") return <Loading />;
  // The website's order: sign-in, the beta list, the beta terms, setup, then the app (src/lib/rules.ts).
  if (gate !== "tabs") return <Redirect href={gateRoute(gate) as any} />;
  // The website's phone bar, with Remy as the floating fox instead of a tab (handoff 02 §2.0).
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {/* The bar follows the app theme, not only the phone setting (it stayed light in dark mode on Android). */}
      <NativeTabs tintColor={c.fox} backgroundColor={c.surface} iconColor={{ default: c.mutedText, selected: c.fox }} minimizeBehavior="onScrollDown" labelStyle={{ default: { fontFamily: font.semi, color: c.mutedText }, selected: { fontFamily: font.semi, color: c.fox } }} labelVisibilityMode="labeled" indicatorColor={c.foxSoft} hidden={kb && Platform.OS === "android"}>
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Icon sf={{ default: "house", selected: "house.fill" }} md="home" />
          <NativeTabs.Trigger.Label>{t("Home")}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="path">
          <NativeTabs.Trigger.Icon sf={{ default: "safari", selected: "safari.fill" }} md="explore" />
          <NativeTabs.Trigger.Label>{t("My Path")}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="resume">
          <NativeTabs.Trigger.Icon sf={{ default: "doc.text", selected: "doc.text.fill" }} md="description" />
          <NativeTabs.Trigger.Label>{t("Resume")}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="jobs">
          <NativeTabs.Trigger.Icon sf={{ default: "briefcase", selected: "briefcase.fill" }} md="work" />
          <NativeTabs.Trigger.Label>{t("Jobs")}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="calendar">
          {/* Tracker took Calendar's spot (web #877); the route stays /calendar and Calendar is its first tab. */}
          <NativeTabs.Trigger.Icon sf={{ default: "chart.bar", selected: "chart.bar.fill" }} md="bar_chart" />
          <NativeTabs.Trigger.Label>{t("Tracker")}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      </NativeTabs>
      <RemyButton hidden={kb} />
      <OfflineBanner />
      {/* A new pin, a first interview or offer, or a new level: said once, the moment it happens (owners). */}
      <Moments />
      <BigUpgrade />
    </View>
  );
}
