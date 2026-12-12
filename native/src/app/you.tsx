import Constants from "expo-constants";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Group, HueTile, Icon, IconTile, Row, Screen, Sect, Segmented, T, success, type Area, type IconName } from "@/components/ui";
import { go } from "@/lib/nav";
import { unseenNews } from "@/lib/news";
import { useAccess, useOwnerView, useOwnersOnly, useRefreshAll, useSession } from "@/lib/session";
import { font, useTheme, type ThemeChoice } from "@/lib/theme";

// You (Dec 4): opened from the student's initial at the top right of every tab, like Account on iOS and Google apps.
// The five places are the tabs; everything else lives here. The places still being tested (Tracker, Interview,
// Community) are one group: "Coming soon" with a lock for students, "Not tested yet" and open for owners, as on the
// website's side bar (Admin → Students → Feature releases).
type Link = { title: string; sub?: string; path: string; icon: IconName; area: Area; feature?: string; testID: string };
const MINE: Link[] = [
  { title: "Achievements", sub: "What you've earned and the outfits they unlock", path: "/rewards", icon: "flag", area: "path", feature: "rewards", testID: "row-rewards" },
  { title: "Account", sub: "Your profile, what Remy remembers, your data", path: "/accounts", icon: "you", area: "home", testID: "row-account" },
];
const SOON: Link[] = [
  { title: "Tracker", sub: "Every application, its next step and follow-ups", path: "/tracker", icon: "trend", area: "track", feature: "tracker", testID: "row-tracker" },
  { title: "Interview", path: "/interview", icon: "chat", area: "int", feature: "interview", testID: "row-interview" },
  { title: "Community", sub: "Ask alumni and students from your school", path: "/community", icon: "you", area: "people", feature: "community", testID: "row-people" },
];

export default function You() {
  const { me, ws, signOut, saveSettings } = useSession();
  const owners = useOwnersOnly();
  const access = useAccess();
  const redesign = useOwnerView();
  const fresh = unseenNews(ws?.settings.newsSeen, owners, redesign).length;
  const refresh = useRefreshAll();
  const { c } = useTheme();
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(""), 3500); return () => clearTimeout(t); }, [note]);
  const save = async (patch: Parameters<typeof saveSettings>[0], said?: string) => {
    setErr("");
    try { await saveSettings(patch); success(); if (said) setNote(said); } catch (e: any) { setErr(e.message); }
  };
  const theme = (ws?.settings.themeChosen || (ws?.settings.theme && ws.settings.theme !== "system") ? ws?.settings.theme : "system") as ThemeChoice;
  const open = (l: Link) => {
    if (l.feature && access(l.feature) === "locked") return router.push({ pathname: "/soon", params: { key: l.feature } });
    if (l.path === "/tracker") return router.push("/tracker" as any);
    go(l.path, l.title);
  };
  const row = (l: Link, i: number) => {
    const locked = !!l.feature && access(l.feature) === "locked";
    return <Row key={l.path} first={i === 0} title={l.title} sub={l.sub} subLines={2} left={<IconTile area={l.area} icon={l.icon} size={32} />} testID={l.testID}
      right={locked ? <Icon name="lock" size={18} color={c.faint} /> : undefined} onPress={() => open(l)} />;
  };
  // Places that are open (Tracker and Community since Dec 10) sit with the student's own rows; only the still-locked
  // ones (Interview) are under "Coming soon", so an open place never looks unfinished.
  const live = SOON.filter((l) => access(l.feature!) === "open");
  const mine = [...live, ...MINE.filter((l) => !l.feature || access(l.feature) !== "hidden")];
  const soon = SOON.filter((l) => access(l.feature!) !== "hidden" && access(l.feature!) !== "open");
  const anyLocked = soon.some((l) => access(l.feature!) === "locked");
  const name = (ws?.profile.preferredName || ws?.profile.name || me?.email || "?").trim();

  return (
    <Screen sheet refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await refresh(); setRefreshing(false); }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.ink, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: font.display, fontSize: 24, color: c.onInk }}>{name[0]?.toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <T kind="title" numberOfLines={1}>{ws?.profile.name || name}</T>
          <T kind="muted" numberOfLines={2}>{[ws?.profile.major, ws?.profile.school].filter(Boolean).join(" · ") || me?.email}</T>
        </View>
      </View>

      <Group style={{ marginTop: 20 }}>
        {mine.map(row)}
        {/* The website's What's new button, with its count of notes not seen yet. */}
        <Row title="What's new" sub="What changed in Remy lately" left={<IconTile area="cal" icon="zap" size={32} />} testID="row-whats-new" onPress={() => router.push("/news" as any)}
          right={fresh ? <View accessibilityLabel={`${fresh} new`} style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: c.fox, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: font.bold, fontSize: 12.5, color: c.onFox }}>{fresh}</Text></View> : undefined} />
      </Group>

      {soon.length > 0 && <>
        <Sect title={anyLocked ? "Coming soon" : "Not tested yet"} />
        <Group>{soon.map(row)}</Group>
      </>}

      {/* Owners only, in both views, so they can always switch back (the website's OwnerTools). Saved on the account,
          so switching here switches the website too, and the other way round. */}
      {me?.owner && <>
        <Sect title="Owner tools" />
        <Segmented testID="button-view" value={owners ? "owner" : "student"} options={[{ key: "owner", label: "Owner" }, { key: "student", label: "Student" }]}
          onChange={(v) => save({ ownerView: v === "owner" }, v === "owner" ? "Owner view is on" : "Student view: you see Remy like a student")} />
        {/* The line keeps its height when it clears, so the rows below don't jump under a finger. */}
        <T kind="small" style={{ marginTop: 8, marginHorizontal: 4, minHeight: 18 }}>{note}</T>
        <Group style={{ marginTop: 4 }}>
          <Row first title="Owners' dashboard" sub="Feature releases, beta and signals" left={<IconTile area="home" icon="list" size={32} />} onPress={() => router.push("/admin" as any)} testID="row-admin" />
        </Group>
      </>}

      <Sect title="Theme" hue={c.gemPink} icon="moon" />
      <Segmented testID="button-theme" value={theme} options={[{ key: "system", label: "System" }, { key: "light", label: "Light" }, { key: "dark", label: "Dark" }]}
        onChange={(t) => save({ theme: t, themeChosen: true })} />
      {!!err && <T kind="small" style={{ color: c.error, marginTop: 8 }}>{err}</T>}

      <Group style={{ marginTop: 24 }}>
        <Row first title="Send feedback" left={<Icon name="chat" color={c.mutedText} />} testID="row-feedback" onPress={() => router.push("/feedback" as any)} />
        <Row title="About Remy" left={<HueTile color={c.gemSky} icon="compass" />} testID="row-about" onPress={() => go("/about", "About Remy")} />
        <Row title="Privacy & terms" left={<HueTile color={c.gemViolet} icon="doc" />} testID="row-policies" onPress={() => go("/policies", "Privacy & terms")} />
      </Group>
      <Group style={{ marginTop: 24 }}>
        <Row first title="Sign out" onPress={signOut} right={<View />} testID="button-sign-out" />
        {/* The stores require deleting the account from inside the app: this opens the website's Account & data, where "Delete everything" is. */}
        <Row title="Delete account" sub="Download your data or delete everything" onPress={() => go("/accounts?tab=data", "Account")} testID="row-delete-account" />
      </Group>
      <T kind="small" style={{ textAlign: "center", marginTop: 18 }}>Remy app {Constants.expoConfig?.version} · Free during beta{me?.owner && !owners ? " · student view" : ""}</T>
    </Screen>
  );
}
