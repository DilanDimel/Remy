import { useState } from "react";
import { Image, Pressable, View } from "react-native";
import type { Workspace } from "@shared/types";
import { T, success, tap } from "@/components/ui";
import { API_BASE, api, apiForm } from "@/lib/api";
import { canPickImages } from "@/lib/pick";
import { useSession } from "@/lib/session";
import { font, useTheme } from "@/lib/theme";

const initialsOf = (s: string) => s.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase() || "?";

/** The student's photo (theirs, else Google's), or their initials: the website's Avatar. */
export function Avatar({ size = 52 }: { size?: number }) {
  const { me, ws } = useSession();
  const { c } = useTheme();
  const [bad, setBad] = useState("");
  const src = ws?.photoAt ? `${API_BASE}/api/profile/photo?v=${encodeURIComponent(ws.photoAt)}` : me?.picture || "";
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", backgroundColor: c.foxSoft, alignItems: "center", justifyContent: "center" }}>
      {src && bad !== src
        ? <Image testID="img-avatar" source={{ uri: src }} style={{ width: size, height: size }} onError={() => setBad(src)} accessibilityIgnoresInvertColors />
        : <T style={{ fontFamily: font.bold, fontSize: size * 0.35, color: c.foxDeep }}>{initialsOf(ws?.profile.name || me?.email || "")}</T>}
    </View>
  );
}

/** Photo, name and email, with Change photo / Remove. The phone's own square crop does what the website's crop modal
 *  does (PR #835: move and zoom so the face stays in), then the server keeps only real JPEG/PNG/WebP bytes. */
export function ProfilePhoto() {
  const { me, ws, setWs } = useSession();
  const { c } = useTheme();
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const pick = async () => {
    tap(); setErr("");
    if (!canPickImages()) { setErr("This needs the newest version of the Remy app. Until then, change your photo on remyai.org."); return; }
    const ImagePicker = require("expo-image-picker") as typeof import("expo-image-picker");
    // shortcut: no resize on the phone (expo-image-manipulator would need a new store build); quality 0.5 keeps a
    // square crop well under the server's 1.5 MB. Add the manipulator with the next store build to save 512 px like the website.
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.5 });
    const a = r.canceled ? undefined : r.assets[0];
    if (!a) return;
    if (/heic|heif/i.test(a.mimeType || a.fileName || "")) { setErr("That photo is in HEIC format. Choose a JPG or PNG, or set your camera to Most Compatible."); return; }
    if ((a.fileSize || 0) > 1_500_000) { setErr("That photo is too large. Zoom in a little when you crop it, or choose a smaller one."); return; }
    setBusy("up");
    try {
      const jpg = !/png|webp/i.test(a.mimeType || "");
      setWs(await apiForm<Workspace>("/api/profile/photo", { uri: a.uri, name: jpg ? "photo.jpg" : a.fileName || "photo.png", type: jpg ? "image/jpeg" : a.mimeType! }));
      success();
    } catch (e: any) { setErr(e.message); }
    setBusy("");
  };
  const remove = async () => {
    tap(); setBusy("rm"); setErr("");
    try { setWs(await api<Workspace>("DELETE", "/api/profile/photo")); success(); } catch (e: any) { setErr(e.message); }
    setBusy("");
  };
  const link = (label: string, onPress: () => void, testID: string) => (
    <Pressable testID={testID} accessibilityRole="button" hitSlop={8} disabled={!!busy} onPress={onPress} style={{ minHeight: 44, justifyContent: "center" }}>
      <T style={{ fontFamily: font.bold, fontSize: 14, color: busy ? c.faint : c.fox }}>{label}</T>
    </Pressable>
  );
  return (
    <View style={{ gap: 4 }} testID="profile-photo">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Pressable testID="button-avatar" accessibilityRole="button" accessibilityLabel="Change your photo" onPress={pick} disabled={!!busy}><Avatar size={64} /></Pressable>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T kind="h2" numberOfLines={1}>{ws?.profile.name || "Your account"}</T>
          <T kind="small" numberOfLines={1}>{me?.email}</T>
          <View style={{ flexDirection: "row", gap: 18 }}>
            {link(busy === "up" ? "Uploading…" : ws?.photoAt ? "Change photo" : "Add a photo", pick, "button-change-photo")}
            {!!ws?.photoAt && link(busy === "rm" ? "Removing…" : "Remove", remove, "button-remove-photo")}
          </View>
        </View>
      </View>
      {!!err && <T kind="small" style={{ color: c.error }}>{err}</T>}
    </View>
  );
}
