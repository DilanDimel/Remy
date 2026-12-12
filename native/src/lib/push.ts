import Constants from "expo-constants";
import { requireOptionalNativeModule } from "expo";
import { router } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";
import { api } from "@/lib/api";

// App push (the `push` switch, owners first). Notifications came after the Dec 12 store build, so an older build that
// gets this code as an update has no such native module: everything here checks first and does nothing without it.
export const canPush = () => Platform.OS !== "web" && !!requireOptionalNativeModule("ExpoPushTokenManager");
const N = () => require("expo-notifications") as typeof import("expo-notifications");

/** Asks the phone (once; after that the phone's Settings decide), then sends this phone's token to the server.
 *  Returns the token, or null when the student said no or the phone can't. */
export async function turnOnPush(): Promise<string | null> {
  if (!canPush()) return null;
  const n = N();
  let { status } = await n.getPermissionsAsync();
  if (status !== "granted") ({ status } = await n.requestPermissionsAsync());
  if (status !== "granted") return null;
  if (Platform.OS === "android") await n.setNotificationChannelAsync("default", { name: "Deadlines and reminders", importance: n.AndroidImportance.DEFAULT });
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  const { data } = await n.getExpoPushTokenAsync({ projectId });
  await api("POST", "/api/push/token", { token: data });
  return data;
}

/** Off: the server forgets this phone (or every phone when the token can't be read). */
export async function turnOffPush() {
  let token = "";
  try { if (canPush()) token = (await N().getExpoPushTokenAsync({ projectId: Constants.expoConfig?.extra?.eas?.projectId })).data; } catch {}
  await api("DELETE", "/api/push/token", { token });
}

/** Is this phone on? Permission granted and its token among the account's. */
export async function pushOnHere(tokens: string[] | undefined): Promise<boolean> {
  if (!canPush() || !tokens?.length) return false;
  try {
    const n = N();
    if ((await n.getPermissionsAsync()).status !== "granted") return false;
    return tokens.includes((await n.getExpoPushTokenAsync({ projectId: Constants.expoConfig?.extra?.eas?.projectId })).data);
  } catch { return false; }
}

/** Root layout: show pushes while the app is open, and open the page a tapped push points at. */
export function usePushTaps() {
  useEffect(() => {
    if (!canPush()) return;
    const n = N();
    n.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
    const open = (r: import("expo-notifications").NotificationResponse | null) => {
      const url = r?.notification.request.content.data?.url;
      if (typeof url === "string" && url.startsWith("/")) router.push(url as any);
    };
    open(n.getLastNotificationResponse());
    const sub = n.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);
}
