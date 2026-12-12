import { useEffect, useState } from "react";
import { Switch, View } from "react-native";
import { Button, Group, Icon, Row, Sect, T, success, tap } from "@/components/ui";
import { api } from "@/lib/api";
import { canPush, pushOnHere, turnOffPush, turnOnPush } from "@/lib/push";
import { useAccess, useOwnersOnly, useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";
import { radius } from "@/lib/tokens";

const DAY = 864e5;
/** The nearest deadline in the next 14 days: the moment a phone heads-up is clearly useful (the proposal's rule:
 *  ask after something useful, never at launch). */
const nextDeadline = (cal: { kind: string; date: string; title: string }[]) => {
  const today = new Date().toISOString().slice(0, 10), end = new Date(Date.now() + 14 * DAY).toISOString().slice(0, 10);
  return cal.filter((e) => e.kind === "Deadline" && e.date >= today && e.date <= end).sort((a, b) => a.date.localeCompare(b.date))[0];
};

/** Home: asks once, beside a real deadline, whether Remy may tap them on the phone before it closes. No face here:
 *  Home's offer card already shows Remy's (one face per screen). */
export function PushAsk() {
  const { ws, refresh } = useSession();
  const { c } = useTheme();
  const [state, setState] = useState<"checking" | "ask" | "hide">("checking");
  const [busy, setBusy] = useState(false);
  const open = useAccess()("push") === "open";
  const due = ws ? nextDeadline(ws.calendar) : undefined;
  const later = ws?.push?.laterAt && Date.now() - Date.parse(ws.push.laterAt) < 30 * DAY;
  useEffect(() => {
    if (!open || !due || later || !canPush()) { setState("hide"); return; }
    const n = require("expo-notifications") as typeof import("expo-notifications");
    // Only phones never asked: after a yes or a no, the phone's own Settings decide.
    n.getPermissionsAsync().then((p) => setState(p.status === "undetermined" ? "ask" : "hide"), () => setState("hide"));
  }, [open, !!due, later]);
  if (state !== "ask" || !due) return null;
  const yes = async () => {
    tap(); setBusy(true);
    try { if (await turnOnPush()) success(); } catch {} finally { setBusy(false); setState("hide"); refresh(); }
  };
  const no = () => { tap(); setState("hide"); api("POST", "/api/push/later").then(refresh, () => {}); };
  return (
    <View testID="push-ask" style={{ marginTop: 12, gap: 10, backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, padding: 14 }}>
      <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
        <Icon name="flag" color={c.fox} />
        <T style={{ flex: 1 }}>Want a heads-up on your phone the day before {due.title} closes? Only for deadlines, at most one a day, never at night.</T>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button testID="button-push-yes" label="Turn on" onPress={yes} busy={busy} style={{ height: 40, paddingHorizontal: 14 }} />
        <Button testID="button-push-later" kind="ghost" label="Not now" onPress={no} style={{ height: 40, paddingHorizontal: 14 }} />
      </View>
    </View>
  );
}

/** Account → Phone notifications: one switch for this phone, and a test send for owners. */
export function PushSettings() {
  const { ws, refresh } = useSession();
  const { c } = useTheme();
  const owners = useOwnersOnly();
  const [on, setOn] = useState<boolean | null>(null);
  const [note, setNote] = useState("");
  const open = useAccess()("push") === "open";
  useEffect(() => { if (open) pushOnHere(ws?.push?.tokens).then(setOn); }, [open, ws?.push?.tokens?.join()]);
  if (!open || !ws) return null;
  const flip = async (v: boolean) => {
    tap(); setNote(""); setOn(v);
    try {
      if (v && !(await turnOnPush())) { setOn(false); setNote("Your phone said no. Turn notifications on for Remy in your phone's Settings, then try again."); }
      if (!v) await turnOffPush();
      refresh();
    } catch (e: any) { setOn(!v); setNote(e?.message || "That didn't work. Try again."); }
  };
  const test = async () => {
    tap(); setNote("");
    try { const r = await api<{ sent: number }>("POST", "/api/push/test"); setNote(r.sent ? "Sent. It should arrive in a few seconds." : "Apple or Google didn't take it. The app's push keys may not be set up yet."); }
    catch (e: any) { setNote(e?.message || "That didn't send."); }
  };
  return (
    <>
      <Sect title="Phone notifications" hue={c.fox} icon="mail" />
      <Group>
        <Row first title="Deadline heads-ups" sub={canPush() ? "The day before and the day of, 8am to 10pm" : "Needs the newest version of the Remy app"}
          right={<Switch testID="switch-push" value={!!on} disabled={!canPush() || on === null} onValueChange={flip} />} />
        {owners && on && <Row title="Send a test" sub="Owners: checks Apple and Google end to end" onPress={test} testID="row-push-test" />}
      </Group>
      {!!note && <T kind="small" style={{ marginTop: 6 }}>{note}</T>}
    </>
  );
}
