import * as Haptics from "expo-haptics";
import type { ReactNode } from "react";
import type { JobFit } from "@shared/types";
import { logoSrc } from "@shared/logos";
import { API_BASE } from "@/lib/api";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, Image, Platform, Pressable, RefreshControl, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScrollView } from "react-native-gesture-handler";
import Svg, { Circle, Path, SvgXml } from "react-native-svg";
import { BUTTON_RADIUS, font, useTheme } from "@/lib/theme";
import { brand, light as lightTokens, radius } from "@/lib/tokens";
import { useRefreshAll, useSession } from "@/lib/session";
import { router } from "expo-router";
import { OUTFITS, SCHOLAR_ICON, type Outfit } from "./scholarSvg";

export const tap = () => { if (Platform.OS !== "web") Haptics.selectionAsync().catch(() => {}); };
export const success = () => { if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };

/** A tab's page: scrolls, pulls to refresh, and leaves room for the status bar and the tab bar. */
/** Widest a page's column gets (open foldables, iPhone Duo inner screen), plus its 16 pt sides. */
export const MAX_W = 720;
/** Two panes side by side (Jobs list beside the opening). */
export const MAX_W_WIDE = 1200;
/** From this width a screen has room for a list beside its detail: open foldables, iPhone Duo inside, tablets. */
export const TWO_PANE_W = 768;

/** `sheet`: inside a modal sheet that has its own header, so no status-bar room on top and no tab bar below. */
export function Screen({ children, refreshing, onRefresh, scroll = true, style, wide, sheet, testID }: { children: ReactNode; refreshing?: boolean; onRefresh?: () => void; scroll?: boolean; style?: StyleProp<ViewStyle>; wide?: boolean; sheet?: boolean; testID?: string }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  // Just enough room at the end for the last row to clear the floating fox. iPhone pages scroll under the glass tab bar;
  // Android's tab bar sits below the page, so it needs only the fox's height (180 left a screen of blank paper there).
  // Side insets keep cards out of iPhone Duo's side rail and Android camera cutouts when sideways; on open foldables the
  // column stays a readable width in the middle instead of stretching across both pages.
  const pad = sheet ? { paddingTop: 16, paddingLeft: insets.left + 16, paddingRight: insets.right + 16, paddingBottom: insets.bottom + 32, width: "100%" as const, maxWidth: MAX_W + insets.left + insets.right, alignSelf: "center" as const } : { paddingTop: insets.top + 8, paddingLeft: insets.left + 16, paddingRight: insets.right + 16, paddingBottom: Platform.OS === "ios" ? insets.bottom + 126 : 76, width: "100%" as const, maxWidth: (wide ? MAX_W_WIDE : MAX_W) + insets.left + insets.right, alignSelf: "center" as const };
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 8, paddingLeft: insets.left, paddingRight: insets.right }, style]}>{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {/* Gesture-handler's ScrollView, so on Android a vertical drag wins over a card's sideways swipe (Jobs). */}
      <ScrollView testID={testID} style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={[pad, style]} contentInsetAdjustmentBehavior="never"
        refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={c.fox} /> : undefined}>
        {children}
      </ScrollView>
      {/* Content scrolls under a paper-coloured band, not under the bare clock and battery. */}
      {!sheet && <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: insets.top, backgroundColor: c.bg }} />}
    </View>
  );
}

export function T({ children, style, kind = "body", numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; kind?: "display" | "title" | "h2" | "body" | "small" | "label" | "muted"; numberOfLines?: number }) {
  const { c } = useTheme();
  const k: Record<string, TextStyle> = {
    display: { fontFamily: font.display, fontSize: 32, lineHeight: 36, letterSpacing: -0.6, color: c.ink },
    title: { fontFamily: font.display, fontSize: 24, lineHeight: 28, letterSpacing: -0.3, color: c.ink },
    h2: { fontFamily: font.display, fontSize: 19, lineHeight: 24, color: c.ink },
    body: { fontFamily: font.body, fontSize: 16, lineHeight: 22, color: c.ink },
    small: { fontFamily: font.body, fontSize: 13.5, lineHeight: 18, color: c.mutedText },
    muted: { fontFamily: font.body, fontSize: 15, lineHeight: 21, color: c.mutedText },
    label: { fontFamily: font.bold, fontSize: 11.5, letterSpacing: 0.8, textTransform: "uppercase", color: c.foxDeep },
  };
  return <Text style={[k[kind], style]} numberOfLines={numberOfLines}>{children}</Text>;
}

export function Card({ children, style, onPress, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; testID?: string }) {
  const { c } = useTheme();
  // The website's cards have a 1 pt outline and no shadow; only floating things (the fox button, toasts) get one.
  const base: ViewStyle = { backgroundColor: c.surface, borderRadius: radius.card, padding: 16, borderWidth: 1, borderColor: c.line };
  if (!onPress) return <View style={[base, style]} testID={testID}>{children}</View>;
  return <Pressable onPress={() => { tap(); onPress(); }} style={({ pressed }) => [base, style, pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]} testID={testID} accessibilityRole="button">{children}</Pressable>;
}

export function Button({ label, onPress, kind = "ink", icon, busy, disabled, style, testID, flex }: { label: string; onPress: () => void; kind?: "ink" | "fox" | "ghost"; icon?: IconName; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; testID: string; flex?: boolean }) {
  const { c } = useTheme();
  const bg = kind === "ink" ? c.ink : kind === "fox" ? c.fox : c.surface2;
  const fg = kind === "ink" ? c.onInk : kind === "fox" ? c.onFox : c.ink;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!(busy || disabled) }} disabled={busy || disabled} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [{ height: 50, borderRadius: BUTTON_RADIUS, backgroundColor: bg, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 20, alignSelf: flex ? "stretch" : "flex-start", opacity: disabled ? 0.45 : pressed || busy ? 0.8 : 1 }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : <><Text style={{ fontFamily: font.bold, fontSize: 16, color: fg }}>{label}</Text>{icon && <Icon name={icon} size={18} color={fg} />}</>}
    </Pressable>
  );
}

export function Pill({ label, on, onPress, testID }: { label: string; on?: boolean; onPress?: () => void; testID?: string }) {
  const { c } = useTheme();
  return (
    <Pressable testID={testID} onPress={onPress ? () => { tap(); onPress(); } : undefined} disabled={!onPress}
      style={{ minHeight: 32, paddingHorizontal: 13, paddingVertical: 6, borderRadius: radius.chip, backgroundColor: on ? c.ink : c.surface2, justifyContent: "center", maxWidth: "100%" }}>
      <Text style={{ fontFamily: font.semi, fontSize: 13.5, color: on ? c.onInk : c.ink }}>{label}</Text>
    </Pressable>
  );
}

/** The same outcome chip as the website's Opportunities page (eligChip). The fit score is an internal
 * ranking (it can pass 100 or go below 0), so it is never shown as a percentage. */
export function FitBadge({ fit }: { fit?: JobFit }) {
  const { c } = useTheme();
  if (!fit) return null;
  const [label, bad] = fit.closed ? ["Closed", true] : fit.eligibility === "unlikely" ? ["Not eligible", true] : fit.checked && fit.eligibility !== "unknown" && !fit.hidden ? ["You qualify", false] : [null, false];
  if (!label) return null;
  return <View style={{ backgroundColor: bad ? c.surface2 : c.sageBg, borderRadius: 14, paddingHorizontal: 10, height: 28, justifyContent: "center" }}><Text style={{ fontFamily: font.bold, fontSize: 13, color: bad ? c.mutedText : c.sage }}>{label}</Text></View>;
}

/** A small status chip, the website's chip-live / chip-setup / chip-bad / chip-plain. */
export function Chip({ text, tone = "plain", testID }: { text: string; tone?: "live" | "soon" | "bad" | "plain"; testID?: string }) {
  const { c } = useTheme();
  const [bg, fg] = tone === "live" ? [c.sageBg, c.sage] : tone === "soon" ? [c.foxSoft, c.foxDeep] : tone === "bad" ? [c.surface2, c.error] : [c.surface2, c.mutedText];
  return <View testID={testID} style={{ backgroundColor: bg, borderRadius: 12, paddingHorizontal: 9, height: 24, justifyContent: "center" }}><Text style={{ fontFamily: font.bold, fontSize: 12.5, color: fg }}>{text}</Text></View>;
}

/** Chat text with **bold** shown as bold instead of raw asterisks. */
export function RichText({ text, style, boldStyle }: { text: string; style?: StyleProp<TextStyle>; boldStyle?: StyleProp<TextStyle> }) {
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return <Text selectable style={style}>{parts.map((p, i) => (i % 2 ? <Text key={i} style={[{ fontFamily: font.bold }, boldStyle]}>{p}</Text> : p))}</Text>;
}

/** Scholar Remy, the same fox as the website. Head only by default, like the website's <Remy> (Dilan, Dec 4: "head
 *  only, never full body, never cut off"). `body` draws him chest-up in the outfit the student picked (saved in
 *  `game.outfit`): only inside a round frame (RemyRing: the Ask Remy button and his chat face) or the old office. */
// The website's "happy" Remy (Dec 4, #710): the same drawing with a wider smile.
const smile = (xml: string) => xml.replace("M91 140 Q100 147 109 140", "M87 138 Q100 153 113 138");
export function Remy({ size = 64, icon, outfit, alive, body, happy }: { size?: number; icon?: boolean; outfit?: Outfit; alive?: boolean; body?: boolean; happy?: boolean }) {
  const { ws } = useSession();
  if (!body || icon) { const head = happy ? smile(SCHOLAR_ICON) : SCHOLAR_ICON; return alive ? <LiveRemy xml={head} size={size} square /> : <SvgXml xml={head} width={size} height={size} accessibilityLabel="Remy" />; }
  const saved = ws?.game?.outfit as Outfit | undefined;
  const dressed = OUTFITS[outfit || (saved && saved in OUTFITS ? saved : "suit")];
  const xml = happy ? smile(dressed) : dressed;
  if (alive) return <LiveRemy xml={xml} size={size} />;
  return <SvgXml xml={xml} width={size} height={size * 222 / 200} accessibilityLabel="Remy the fox, your career coach" />;
}

/** Remy's head in a soft tinted circle: the website's loading screen and Coming soon face (index.html .rs-face). */
export function RemyFace({ size = 88, alive }: { size?: number; alive?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: mix(c.fox, 0.12, c.bg), alignItems: "center", justifyContent: "center" }}>
      <Remy size={size * 0.72} alive={alive} />
    </View>
  );
}

/** Remy in a round frame, the same at every size and as the website's circles (index.css): head and shoulders at 84%
 *  of the circle, 6% down, cut by the circle. Before (tester, Nov 25), each circle sized the head-only icon by hand and
 *  his ears stuck out of some. */
export function RemyRing({ size, bg, happy }: { size: number; bg?: string; happy?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", alignItems: "center", backgroundColor: bg ?? c.foxSoft }}>
      <View style={{ marginTop: size * 0.06 }}><Remy size={size * 0.84} body happy={happy} /></View>
    </View>
  );
}

// Closed eyes: the pupils (ry 7) go flat and the catchlights (r 1.8) go away. Those values only appear on the eyes.
export const blinkXml = (xml: string) => xml.replace(/ry="7(\.5)?"/g, 'ry="0.9"').replace(/r="1\.8"/g, 'r="0"');

/** The website homepage's moving Remy (index.css .fox.wave): hops hello, then bobs, blinks and now and then hops or
 *  tilts his head. shortcut: moves the whole drawing, not ears/arms like the web's per-part CSS; upgrade with layered SVG. */
function LiveRemy({ xml, size, square }: { xml: string; size: number; square?: boolean }) {
  const h = square ? size : size * 222 / 200;
  const bob = useRef(new Animated.Value(0)).current, hop = useRef(new Animated.Value(0)).current, tilt = useRef(new Animated.Value(0)).current;
  const [shut, setShut] = useState(false);
  useEffect(() => {
    let off = false, timers: ReturnType<typeof setTimeout>[] = [];
    const later = (fn: () => void, ms: number) => { timers.push(setTimeout(() => { if (!off) fn(); }, ms)); };
    const t = (v: Animated.Value, to: number, ms: number, ease = Easing.inOut(Easing.sin)) => Animated.timing(v, { toValue: to, duration: ms, easing: ease, useNativeDriver: true });
    const hops = (n: number) => Animated.sequence(Array.from({ length: n }, () => Animated.sequence([t(hop, 1, 360, Easing.out(Easing.quad)), t(hop, 0, 300, Easing.in(Easing.quad))])));
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || off) return;
      hops(3).start();
      Animated.loop(Animated.sequence([t(bob, 1, 1700), t(bob, 0, 1700)])).start();
      const blink = () => later(() => { setShut(true); later(() => { setShut(false); blink(); }, 140); }, 3200 + Math.random() * 2600);
      blink();
      const act = () => later(() => {
        (Math.random() < 0.5 ? hops(2) : Animated.sequence([t(tilt, 1, 500), t(tilt, -1, 700), t(tilt, 0, 500)])).start();
        act();
      }, 8000 + Math.random() * 8000);
      act();
    }).catch(() => {});
    return () => { off = true; timers.forEach(clearTimeout); [bob, hop, tilt].forEach((v) => v.stopAnimation()); };
  }, [bob, hop, tilt]);
  const shown = shut ? blinkXml(xml) : xml;
  return (
    <Animated.View style={{ width: size, height: h, transform: [
      { translateY: Animated.add(bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.02] }), hop.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.05] })) },
      { rotate: tilt.interpolate({ inputRange: [-1, 1], outputRange: ["-4deg", "4deg"] }) },
      { scaleX: hop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) },
      { scaleY: hop.interpolate({ inputRange: [0, 1], outputRange: [1, 0.98] }) },
    ] }}>
      <SvgXml xml={shown} width={size} height={h} accessibilityLabel="Remy the fox, your career coach" />
    </Animated.View>
  );
}

/** The company's logo on a white tile with a thin outline, like the website's OrgLogo (shared/logos.ts). Initials only
 *  when there's no logo: no domain, the image fails, or the favicon service answered an unknown domain with its 16 px globe. */
export function Logo({ company, url, size = 40 }: { company: string; url?: string; size?: number }) {
  const { c } = useTheme();
  const { src, sure } = logoSrc(company, url || "", API_BASE);
  const [bad, setBad] = useState(false);
  // Always a white tile, also in dark mode: a black logo (TPG) disappeared on the dark surface.
  const box = { width: size, height: size, borderRadius: radius.tile, backgroundColor: brand.white, borderWidth: 1, borderColor: c.line, alignItems: "center", justifyContent: "center", overflow: "hidden" } as const;
  if (!src || bad) return <View style={box} accessibilityLabel={company}><Text style={{ fontFamily: font.display, fontSize: size * 0.38, color: lightTokens.mutedText }}>{initials(company)}</Text></View>;
  return (
    <View style={box} accessibilityLabel={`${company} logo`}>
      <Image source={{ uri: src }} style={{ width: size * 0.62, height: size * 0.62 }} resizeMode="contain" onError={() => setBad(true)}
        onLoad={(e) => { if (!sure && (e.nativeEvent.source?.width ?? 64) <= 16) setBad(true); }} />
    </View>
  );
}
const initials = (name: string) => name.replace(/[^A-Za-z0-9 ]/g, " ").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

/** How long a first load may spin before Remy says so (the website's boot and the app's web sheets use 25 s too, #526/#528). */
const STUCK_MS = 25_000;

const LOAD_LINES = ["Pulling up your plan…", "Checking for new openings…", "Getting your notes ready…"];
/** The loading screen while the account or the feature releases load: the website's calm one (index.html #splash),
 *  Remy's head in a soft circle, his name and one line at a time. Nothing shows for the first 0.3 s, so a fast load
 *  doesn't flash. After 25 s it says the page isn't loading, with Try again (asks for both again). */
export function Loading() {
  const { c } = useTheme();
  const refreshAll = useRefreshAll();
  const [stuck, setStuck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(false);
  const [line, setLine] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setStuck(true), STUCK_MS), s = setTimeout(() => setShown(true), 300), l = setInterval(() => setLine((n) => (n + 1) % LOAD_LINES.length), 2200);
    return () => { clearTimeout(t); clearTimeout(s); clearInterval(l); };
  }, []);
  const retry = async () => { setBusy(true); await refreshAll().catch(() => {}); setBusy(false); };
  return (
    <View testID="loading-screen" accessibilityRole="progressbar" accessibilityLabel="Loading Remy" style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: c.bg, padding: 24 }}>
      {stuck ? <View testID="boot-stuck" style={{ alignItems: "center", gap: 10, maxWidth: 340 }}>
        <RemyFace size={88} />
        <T kind="h2" style={{ textAlign: "center", marginTop: 6 }}>This page isn't loading</T>
        <T kind="muted" style={{ textAlign: "center" }}>Remy's page is taking longer than it should. Check your connection, then try again.</T>
        <Button testID="button-boot-retry" label="Try again" onPress={retry} busy={busy} style={{ alignSelf: "center", paddingHorizontal: 28, marginTop: 6 }} />
      </View> : shown ? <View style={{ alignItems: "center", gap: 10 }}>
        <RemyFace size={88} alive />
        <Text style={{ marginTop: 6, fontFamily: font.display, fontSize: 22, letterSpacing: -0.6, color: c.ink }}>Remy</Text>
        <Text style={{ fontFamily: font.body, fontSize: 14, color: c.mutedText }}>{LOAD_LINES[line]}</Text>
        <View style={{ width: 120, height: 3, borderRadius: 2, marginTop: 6, overflow: "hidden", backgroundColor: mix(c.fox, 0.18, c.bg) }}><LoadBar /></View>
      </View> : null}
    </View>
  );
}
/** The thin bar under the loading line: a short orange piece sliding across, still for reduced motion. */
function LoadBar() {
  const { c } = useTheme();
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    AccessibilityInfo.isReduceMotionEnabled().then((r) => { if (r) return; loop = Animated.loop(Animated.timing(x, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true })); loop.start(); }).catch(() => {});
    return () => loop?.stop();
  }, [x]);
  return <Animated.View style={{ width: 48, height: 3, borderRadius: 2, backgroundColor: c.fox, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-48, 120] }) }] }} />;
}

export function Sect({ title, right, hue, icon }: { title: string; right?: ReactNode; hue?: string; icon?: IconName }) {
  const { c } = useTheme();
  return <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 24, marginBottom: 8, marginHorizontal: 4 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 }}>
      {hue && icon && <HueTile color={hue} icon={icon} size={22} />}
      <Text style={{ fontFamily: font.bold, fontSize: 12, letterSpacing: 0.8, textTransform: "uppercase", color: c.mutedText }}>{title}</Text>
    </View>{right}</View>;
}

/** A small icon tile in one hue (web #878): solid with a white icon, or `soft` (a light tint with the icon in the hue). */
export function HueTile({ color, icon, size = 30, soft }: { color: string; icon: IconName; size?: number; soft?: boolean }) {
  const { c } = useTheme();
  return <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: soft ? mix(color, 0.14, c.surface) : color, alignItems: "center", justifyContent: "center" }}><Icon name={icon} size={size * 0.58} color={soft ? color : c.onFox} strokeWidth={2.2} /></View>;
}

/** A grouped list row, iOS-settings style. */
export function Row({ title, sub, subLines = 1, left, right, onPress, first, testID }: { title: string; sub?: string; subLines?: number; left?: ReactNode; right?: ReactNode; onPress?: () => void; first?: boolean; testID?: string }) {
  const { c } = useTheme();
  return (
    <Pressable testID={testID} disabled={!onPress} onPress={onPress ? () => { tap(); onPress(); } : undefined} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 13, paddingHorizontal: 16, backgroundColor: pressed ? c.surface2 : c.surface })}>
      {!first && <View style={{ position: "absolute", top: 0, left: left ? 52 : 16, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: c.line }} />}
      {left}
      <View style={{ flex: 1 }}><T numberOfLines={3}>{title}</T>{!!sub && <T kind="small" numberOfLines={subLines}>{sub}</T>}</View>
      {right ?? (onPress ? <Icon name="chev" size={18} color={c.faint} /> : null)}
    </Pressable>
  );
}
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return <View style={[{ backgroundColor: c.surface, borderRadius: radius.card, overflow: "hidden", borderWidth: 1, borderColor: c.line }, style]}>{children}</View>;
}

export type IconName = "arrow" | "chev" | "check" | "flame" | "doc" | "jobs" | "chat" | "you" | "book" | "flag" | "trend" | "compass" | "x" | "heart" | "up" | "undo" | "plus" | "list" | "lock" | "sun" | "moon" | "gift" | "snow" | "award" | "eye" | "zap" | "search" | "mail";
const paths: Record<IconName, string> = {
  arrow: "M5 12h14M13 6l6 6-6 6", chev: "M9 6l6 6-6 6", check: "M5 12l5 5 9-10",
  gift: "M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0", snow: "M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9",
  award: "M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.5 14l-1.5 7 5-3 5 3-1.5-7", eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", zap: "M13 2L4 14h7l-1 8 9-12h-7z",
  flame: "M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-7 1 2 2 3 3 3 0-3 0-5 0-7z",
  doc: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6", jobs: "M3 7h18v13H3zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2", chat: "M4 5h16v11H9l-5 4z",
  you: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6", book: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5",
  flag: "M5 21V4h11l-2 4 2 4H5", trend: "M3 17l6-6 4 4 8-8M15 7h6v6", compass: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z",
  x: "M6 6l12 12M18 6L6 18", heart: "M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z", up: "M12 19V5M6 11l6-6 6 6",
  undo: "M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3", plus: "M12 5v14M5 12h14", list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  lock: "M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3", sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4",
  moon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4", mail: "M3 5h18v14H3zM3 6l9 7 9-7",
};
export function Icon({ name, size = 22, color, strokeWidth = 1.9 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  const { c } = useTheme();
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color || c.ink} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"><Path d={paths[name]} /></Svg>;
}
export function Ring({ done, total, size = 64 }: { done: number; total: number; size?: number }) {
  const { c } = useTheme();
  const r = size / 2 - 5, len = 2 * Math.PI * r, frac = total ? done / total : 0;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}><Circle cx={size / 2} cy={size / 2} r={r} stroke={c.surface2} strokeWidth={7} fill="none" /><Circle cx={size / 2} cy={size / 2} r={r} stroke={c.fox} strokeWidth={7} fill="none" strokeLinecap="round" strokeDasharray={`${len}`} strokeDashoffset={len * (1 - frac)} transform={`rotate(-90 ${size / 2} ${size / 2})`} /></Svg>
      <Text style={{ fontFamily: font.display, fontSize: 14, color: c.ink }}>{done}/{total}</Text>
    </View>
  );
}


/** Two or three choices side by side (Owner | Student, System | Light | Dark), like iOS's segmented control. */
export function Segmented<K extends string>({ options, value, onChange, testID }: { options: { key: K; label: string }[]; value: K; onChange: (k: K) => void; testID: string }) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: "row", backgroundColor: c.lav, borderRadius: BUTTON_RADIUS, padding: 3, gap: 3 }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable key={o.key} testID={`${testID}-${o.key}`} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={o.label} onPress={() => { if (!on) { tap(); onChange(o.key); } }}
            style={{ flex: 1, minHeight: 38, paddingHorizontal: 6, paddingVertical: 4, borderRadius: BUTTON_RADIUS - 2, alignItems: "center", justifyContent: "center", backgroundColor: on ? c.foxSoft : "transparent", borderWidth: on ? 1 : 0, borderColor: c.fox }}>
            <Text style={{ textAlign: "center", fontFamily: on ? font.bold : font.semi, fontSize: 14, color: on ? c.foxDeep : c.mutedText }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A locked feature (Admin → Feature releases says "locked"): the website's Coming soon card (ComingSoon.tsx, Dec 4),
 *  one calm card with Remy's head (no full body), the "Coming soon" kicker the menu uses, the teaser from
 *  shared/features.ts, the reassurance that saved work stays, and a way on to openings so the tap never dead-ends. */
export function ComingSoon({ label, teaser, featureKey, onFind }: { label: string; teaser: string; featureKey: string; onFind: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: 24, borderWidth: 1, borderColor: c.line, paddingVertical: 28, paddingHorizontal: 22, alignItems: "center", gap: 12 }} testID={`card-soon-${featureKey}`}>
      <RemyFace size={96} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: c.foxSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, marginTop: 4 }}>
        <Icon name="lock" size={12} color={c.foxDeep} strokeWidth={2.4} />
        <Text style={{ fontFamily: font.bold, fontSize: 12, letterSpacing: 0.7, textTransform: "uppercase", color: c.foxDeep }}>Coming soon</Text>
      </View>
      <T kind="title" style={{ textAlign: "center" }}>{label}</T>
      <T kind="muted" style={{ textAlign: "center", maxWidth: 320 }}>{teaser}</T>
      <T kind="small" style={{ textAlign: "center" }}>We're testing it now. Anything you've saved is still here.</T>
      <Button testID={`button-soon-${featureKey}`} label="Find openings meanwhile" icon="arrow" onPress={onFind} style={{ marginTop: 6 }} flex />
    </View>
  );
}

/** a mixed with b: the website's color-mix(in oklab, a pct, b), done in plain RGB (close enough at 12-20%). */
export function mix(a: string, pct: number, b: string) {
  const n = (h: string) => { const x = h.replace("#", ""); const f = x.length === 3 ? x.split("").map((ch) => ch + ch).join("") : x.slice(0, 6); return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16)); };
  const [p, q] = [n(a), n(b)];
  return "#" + p.map((v, i) => Math.round(v * pct + q[i]! * (1 - pct)).toString(16).padStart(2, "0")).join("");
}

/** Each place's own hue, the website's --hue-* (index.css, Dec 4 polish): a small tinted tile, never a big block. */
export type Area = "home" | "jobs" | "resume" | "track" | "cal" | "path" | "int" | "people";
export function useHue(area: Area) {
  const { c } = useTheme();
  return ({ home: c.fox, jobs: c.gemBlue, resume: c.gemRuby, track: c.gemGreen, cal: c.gemViolet, path: c.gemGold, int: c.gemTeal, people: c.gemPink } as Record<Area, string>)[area];
}
/** A rounded square in the place's hue at 12%, with its icon in the full hue (the website's .mp-tile / area tiles). */
export function IconTile({ area, icon, size = 36 }: { area: Area; icon: IconName; size?: number }) {
  const { c } = useTheme();
  const h = useHue(area);
  return <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: mix(h, 0.14, c.surface), alignItems: "center", justifyContent: "center" }}><Icon name={icon} size={size * 0.55} color={h} strokeWidth={2.1} /></View>;
}

/** The student's own initial in a circle, top right of every tab (the iOS and Google pattern for your account): opens
 *  You, where Account, Achievements, What's new and the Coming soon places live. A dot when there's news not seen. */
export function YouButton() {
  const { c } = useTheme();
  const { ws, me } = useSession();
  const name = (ws?.profile.preferredName || ws?.profile.name || me?.email || "?").trim();
  return (
    <Pressable testID="button-you" accessibilityRole="button" accessibilityLabel="You: account, achievements and settings" hitSlop={8} onPress={() => { tap(); router.push("/you" as any); }}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, backgroundColor: c.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
      <Text style={{ fontFamily: font.bold, fontSize: 16, color: c.onInk }}>{name[0]?.toUpperCase()}</Text>
    </Pressable>
  );
}

/** A tab's head (web #877, Dec 12): a soft band tinted with the area's hue, a solid icon tile, the big title, one quiet
 *  line, You on the right, and anything the page puts inside it (Home's glance chips, buttons and log bar). With no
 *  area it is the plain title, as before. */
const AREA_ICON: Record<Area, IconName> = { home: "sun", jobs: "jobs", resume: "doc", track: "trend", cal: "book", path: "compass", int: "chat", people: "you" };
export function PageHead({ title, sub, area, right, eyebrow, icon, children }: { title: string; sub?: string; area?: Area; right?: ReactNode; eyebrow?: string; icon?: IconName; children?: ReactNode }) {
  const { c } = useTheme();
  const h = useHue(area || "home");
  return (
    <View testID="page-head" style={[{ marginTop: 8, marginBottom: 4, gap: 12 }, area && { backgroundColor: mix(h, 0.09, c.surface), borderWidth: 1, borderColor: mix(h, 0.2, c.line), borderRadius: 18, padding: 14 }]}>
      <View style={{ flexDirection: "row", alignItems: area ? "center" : "flex-start", gap: 12 }}>
        {area && <View testID="page-head-tile" style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: h, alignItems: "center", justifyContent: "center" }}><Icon name={icon || AREA_ICON[area]} size={22} color={c.onFox} strokeWidth={2.2} /></View>}
        <View style={{ flex: 1 }}>
          {!!eyebrow && <T kind="label" style={{ color: area ? h : c.mutedText }}>{eyebrow}</T>}
          <T kind="display" numberOfLines={3} style={area ? { fontSize: 26, lineHeight: 31 } : undefined}>{title}</T>
          {!!sub && <T kind="muted" style={{ marginTop: 4 }} numberOfLines={area ? undefined : 2}>{sub}</T>}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, alignSelf: "flex-start" }}>{right}<YouButton /></View>
      </View>
      {children}
    </View>
  );
}
