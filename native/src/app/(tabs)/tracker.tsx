import { useState } from "react";
import { Group, Icon, Row, Screen, Sect, T } from "@/components/ui";
import { go } from "@/lib/nav";
import { useRefreshAll, useSession } from "@/lib/session";
import { Tracker } from "../progress";

/** Simpler Remy (owners first, Dec 3): applications get their own tab, like the website's Tracker. Hidden otherwise. */
export default function TrackerTab() {
  const { ws } = useSession();
  const refresh = useRefreshAll();
  const [refreshing, setRefreshing] = useState(false);
  if (!ws) return null;
  const mail = ws.suggestions.filter((s) => s.state === "open").length;
  return (
    <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await refresh(); setRefreshing(false); }}>
      <T kind="display" style={{ marginTop: 8 }}>Tracker</T>
      <T kind="muted" style={{ marginBottom: 8 }}>Every application, where it stands, and what's next.</T>
      <Tracker ws={ws} />
      <Sect title="Also here" />
      <Group>
        <Row first testID="row-tracker-email" title={`Email updates${mail ? ` (${mail})` : ""}`} sub="Paste an interview invite, offer or rejection, and confirm the update" subLines={2} left={<Icon name="chat" />} onPress={() => go("/progress?tab=email", "Email updates")} />
        <Row testID="row-tracker-calendar" title="Calendar" sub="Deadlines, interviews, to-dos and hours" left={<Icon name="book" />} onPress={() => go("/calendar", "Calendar")} />
      </Group>
    </Screen>
  );
}
