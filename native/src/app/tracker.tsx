import { useState } from "react";
import { Redirect, useLocalSearchParams } from "expo-router";
import { Share, View } from "react-native";
import type { TrackItem, Workspace } from "@shared/types";
import { trackerCsv, trackerRows } from "@shared/trackerTable";
import { Button, Chip, Group, Logo, Pill, Row, T } from "@/components/ui";
import { api } from "@/lib/api";
import { go } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";
import { TrackDetail } from "./progress";
import type { FollowUp } from "@shared/followUp";
import { FollowSheet, FollowStrip, MileSheet } from "@/components/TrackerExtras";
import { useAccess } from "@/lib/session";

/** The old Tracker sheet: Tracker is a tab now (web #877, Dec 12), so links here (You, Home's log capture) open it. */
export default function TrackerSheet() {
  const params = useLocalSearchParams<{ log?: string }>();
  return <Redirect href={{ pathname: "/calendar", params: params.log ? { tab: "log", log: params.log } : { tab: "tracker" } } as any} />;
}

/** Tracker's Applications tab: the website's Tracker table. Each row shows the stage and the one next step
 *  (shared/trackerTable.ts); tap a row to change it. */
export function TrackerBody() {
  const { ws, setWs } = useSession();
  const { c } = useTheme();
  const [only, setOnly] = useState<"all" | "step">("all");
  const [open, setOpen] = useState("");
  const [follow, setFollow] = useState<FollowUp | null>(null);
  const [mile, setMile] = useState("");
  const access = useAccess();
  if (!ws) return null;
  const rows = trackerRows(ws);
  const shown = only === "step" ? rows.filter((r) => r.needsStep) : rows;
  const save = async (value: TrackItem[]) => { try { setWs(await api<Workspace>("PUT", "/api/ws/tracker", { value })); return true; } catch { return false; } };
  const item = open ? ws.tracker.find((t) => t.id === open) : undefined;
  return (
    <View>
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
      {item && <TrackDetail t={item} ws={ws} save={save} onClose={() => setOpen("")} onFollow={setFollow} onMile={setMile} />}
      {follow && <FollowSheet f={follow} ws={ws} save={save} onClose={() => setFollow(null)} />}
      {!!mile && ws.tracker.some((t) => t.id === mile) && <MileSheet t={ws.tracker.find((t) => t.id === mile)!} ws={ws} save={save} onClose={() => setMile("")} />}
    </View>
  );
}
