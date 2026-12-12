import { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Share, View } from "react-native";
import type { TrackItem, Workspace } from "@shared/types";
import { trackerCsv, trackerRows } from "@shared/trackerTable";
import { Button, Chip, Group, Icon, Logo, Pill, Row, Screen, Sect, T } from "@/components/ui";
import { api } from "@/lib/api";
import { go } from "@/lib/nav";
import { useRefreshAll, useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";
import { TrackDetail } from "./progress";
import type { FollowUp } from "@shared/followUp";
import { FollowSheet, FollowStrip, MileSheet } from "@/components/TrackerExtras";
import { useAccess } from "@/lib/session";
import { LogSection } from "@/components/LogNative";

/** Tracker (owners while it's "Not tested yet"; students see Coming soon): the website's Tracker table, opened from
 *  You. It was a tab (Dec 3); with Tracker locked for students it is a sheet, so the tabs are the five places. Each row shows
 *  the stage and the one next step (shared/trackerTable.ts); tap a row to change it. Hidden otherwise. */
export default function TrackerTab() {
  const { ws, setWs } = useSession();
  const { c } = useTheme();
  const refresh = useRefreshAll();
  const [refreshing, setRefreshing] = useState(false);
  const [only, setOnly] = useState<"all" | "step">("all");
  const [open, setOpen] = useState("");
  const [follow, setFollow] = useState<FollowUp | null>(null);
  const [mile, setMile] = useState("");
  const access = useAccess();
  const params = useLocalSearchParams<{ log?: string }>();
  if (!ws) return null;
  const rows = trackerRows(ws);
  const shown = only === "step" ? rows.filter((r) => r.needsStep) : rows;
  const mail = ws.suggestions.filter((s) => s.state === "open").length;
  const save = async (value: TrackItem[]) => { try { setWs(await api<Workspace>("PUT", "/api/ws/tracker", { value })); return true; } catch { return false; } };
  const item = open ? ws.tracker.find((t) => t.id === open) : undefined;
  return (
    <Screen sheet refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await refresh(); setRefreshing(false); }}>
      <T kind="muted">Every application, its stage and the next step.</T>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
        <Pill testID="tracker-filter-all" label={`All · ${rows.length}`} on={only === "all"} onPress={() => setOnly("all")} />
        <Pill testID="tracker-filter-step" label={`Needs a step · ${rows.filter((r) => r.needsStep).length}`} on={only === "step"} onPress={() => setOnly("step")} />
      </View>
      {!["hidden", "locked"].includes(access("followups")) && <FollowStrip ws={ws} onOpen={setFollow} />}
      {rows.length ? (
        <Group style={{ marginTop: 12 }}>
          {shown.map((r, i) => (
            <Row key={r.id} first={i === 0} testID="row-tracker" title={r.company} subLines={2} onPress={() => setOpen(r.id)}
              sub={[r.role, r.next].filter(Boolean).join(" · ")} left={<Logo company={r.company} size={32} />}
              right={<Chip text={r.stage} tone={r.needsStep ? "soon" : "plain"} />} />
          ))}
          {!shown.length && <Row first title="Nothing needs a step right now" />}
        </Group>
      ) : <T kind="small" style={{ marginTop: 12, color: c.faint }}>Nothing tracked yet. Approving tailored materials adds the opening here.</T>}
      <View style={{ flexDirection: "row", gap: 8, marginTop: 14 }}>
        <Button testID="button-add-tracking" kind="ghost" icon="plus" label="Add row" onPress={() => go("/progress", "Applications")} flex />
        {rows.length > 0 && <Button testID="button-tracker-csv" kind="ghost" label="Share as CSV" onPress={() => Share.share({ message: trackerCsv(rows), title: "Remy tracker" })} flex />}
      </View>
      {!["hidden", "locked"].includes(access("log")) && <LogSection openId={typeof params.log === "string" ? params.log : ""} />}
      <Sect title="Also here" />
      <Group>
        <Row first testID="row-tracker-email" title={`Email updates${mail ? ` (${mail})` : ""}`} sub="Paste an interview invite, offer or rejection, and confirm the update" subLines={2} left={<Icon name="chat" />} onPress={() => go("/progress?tab=email", "Email updates")} />
        <Row testID="row-tracker-calendar" title="Calendar" sub="Deadlines, interviews, to-dos and hours" left={<Icon name="book" />} onPress={() => go("/calendar", "Calendar")} />
      </Group>
      {item && <TrackDetail t={item} ws={ws} save={save} onClose={() => setOpen("")} onFollow={setFollow} onMile={setMile} />}
      {follow && <FollowSheet f={follow} ws={ws} save={save} onClose={() => setFollow(null)} />}
      {!!mile && ws.tracker.some((t) => t.id === mile) && <MileSheet t={ws.tracker.find((t) => t.id === mile)!} ws={ws} save={save} onClose={() => setMile("")} />}
    </Screen>
  );
}
