import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ALL_PATHS, PATHS, type Profile, type Workspace } from "@shared/types";
import { nameConcern } from "@shared/junk";
import { yearOptions } from "@shared/setupDefaults";
import { AUTH_OPTS } from "@shared/workAuth";
import { Button, Icon, T, success, tap } from "@/components/ui";
import { Chips, Input } from "@/components/setup/common";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { font, useTheme } from "@/lib/theme";
import { radius } from "@/lib/tokens";

type K = keyof Profile;
// The website's profile fields and groups (client/src/pages/Accounts.tsx OwnerProfile, Onboarding.tsx PROFILE_FIELDS).
const LABEL: Partial<Record<K, [string, string?]>> = {
  name: ["Full name"], preferredName: ["What should Remy call you?"], school: ["School"], major: ["Major(s)"], minors: ["Minor(s)", "Leave blank if none"], gpa: ["GPA", "e.g. 3.6 (optional)"],
  classYear: ["Class year"], path: ["Where are you right now?"], goal: ["What you're working toward", "e.g. a summer internship close to home"],
  targetRoles: ["Roles you're curious about", "e.g. pediatric nursing, marketing, software"], opportunityTypes: ["Kinds of opportunities", "e.g. Internships, Events"],
  dreamEmployers: ["Dream employers", "Any company, hospital, school or agency (searched first)"], avoid: ["Anything to leave out?", "e.g. night shifts, sales (hidden from your openings)"],
  regions: ["Where should Remy look?", "e.g. your city, another city, Remote"], location: ["Location"], graduation: ["Expected graduation", "e.g. May 2029"],
  timeline: ["When do you want to start?", "e.g. Summer 2027 (empty = open to anything)"], workAuth: ["Work authorization"], relocation: ["Open to relocating?"],
  applicationEmail: ["Email for applications", "e.g. your school email"], constraints: ["Anything that limits what you can take?", "e.g. Needs to be paid"], worries: ["What worries you most?", "e.g. Interviews"],
  goals: ["Goals", "What would a great next year look like?"],
};
export const GROUPS: [string, K[]][] = [
  ["About you", ["name", "preferredName", "school", "major", "minors", "gpa", "classYear"]],
  ["What you want", ["path", "goal", "targetRoles", "opportunityTypes", "dreamEmployers", "avoid", "goals"]],
  ["Where and when", ["regions", "location", "graduation", "timeline", "relocation", "workAuth", "applicationEmail", "constraints", "worries"]],
];
const OTHER_PATH: Partial<Record<K, string>> = { major: "Program, trade or field", classYear: "Year (if in school)", graduation: "Expected finish date" };
const RELOC = ["Yes", "For the right role", "No"];
const pathName = (v: string) => ALL_PATHS.find(([x]) => x === v)?.[1] || v;

/** Profile lines that edit in place, like the website's Account rows (PR #835): tap a line, change it, Save (or the
 *  keyboard's Done) saves just that line, Cancel puts it back. Choices save on tap. Empty lines show "Add". */
export function ProfileFields({ keys, testID }: { keys: K[]; testID?: string }) {
  const { ws, setWs } = useSession();
  const { c } = useTheme();
  const saved = ws!.profile;
  const [open, setOpen] = useState<K | "">("");
  const [p, setP] = useState<Profile>(saved);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const begin = (k: K) => { tap(); setErr(""); setP(saved); setOpen(open === k ? "" : k); };
  const commit = async (next: Profile) => {
    if (JSON.stringify(next) === JSON.stringify(saved)) { setOpen(""); return; }
    setBusy(true); setErr("");
    try { setWs(await api<Workspace>("PUT", "/api/ws/profile", { value: next })); success(); setOpen(""); } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  const view = open ? p : saved;
  const hidden = (k: K) => (k === "classYear" && !view.classYear && !yearOptions(view.path).length) || (k === "minors" && !view.minors && view.path === "high-school");
  const choices = (k: K): string[] | null =>
    // The two "Where are you right now?" paths only show once someone has one, like the website (PR #862).
    k === "path" ? (PATHS.some(([v]) => v === view.path) || !view.path ? PATHS : ALL_PATHS).map(([, l]) => l)
    : k === "classYear" ? [...yearOptions(view.path), ...(view.classYear && !yearOptions(view.path).includes(view.classYear) ? [view.classYear] : [])]
    : k === "workAuth" ? [...AUTH_OPTS, ...(view.workAuth && !AUTH_OPTS.includes(view.workAuth) ? [view.workAuth] : [])]
    : k === "relocation" ? RELOC : null;
  const shown = (q: Profile, k: K) => (k === "path" ? pathName(q.path || "") : String(q[k] ?? "")).trim();
  const withVal = (k: K, v: string): Profile => ({ ...p, [k]: k === "path" ? ALL_PATHS.find(([, l]) => l === v)?.[0] || v : v });

  return (
    <View testID={testID} style={{ backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, overflow: "hidden" }}>
      {keys.filter((k) => !hidden(k)).map((k, i) => {
        const [label0, ph] = LABEL[k]!;
        const label = (view.path && view.path !== "four-year" && OTHER_PATH[k]) || label0;
        const opts = choices(k);
        const editing = open === k;
        const warn = (k === "name" || k === "preferredName") && !editing ? nameConcern(String(saved[k] || ""), k === "preferredName") : "";
        return (
          <View key={k} style={{ paddingVertical: 12, paddingHorizontal: 16, gap: 8, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderColor: c.line }}>
            <Pressable testID={`row-profile-${k}`} accessibilityRole="button" accessibilityLabel={`${label}: ${shown(saved, k) || "Not added"}. ${editing ? "Tap to close." : "Tap to change."}`} onPress={() => begin(k)} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }}>
              <View style={{ flex: 1 }}><T kind="small" style={{ fontFamily: font.semi }}>{label}</T>{!editing && <T numberOfLines={2} style={shown(saved, k) ? undefined : { color: c.fox, fontFamily: font.semi }}>{shown(saved, k) || "Add"}</T>}</View>
              <View style={{ transform: [{ rotate: editing ? "90deg" : "0deg" }] }}><Icon name="chev" size={16} color={c.faint} /></View>
            </Pressable>
            {editing && (opts
              ? <Chips testID={`chips-profile-${k}`} options={opts} value={shown(p, k) ? [shown(p, k)] : []} multi={false} onChange={(v) => commit(withVal(k, v[0] || ""))} />
              : <>
                  <Input testID={`input-profile-${k}`} value={String(p[k] ?? "")} placeholder={ph} maxLength={600} autoFocus multiline={k === "goals"} style={k === "goals" ? { minHeight: 80 } : undefined}
                    onChangeText={(v) => setP(withVal(k, v))} onSubmitEditing={k === "goals" ? undefined : () => commit(p)} returnKeyType={k === "goals" ? "default" : "done"} submitBehavior={k === "goals" ? undefined : "submit"}
                    autoCapitalize={k === "applicationEmail" ? "none" : "sentences"} keyboardType={k === "applicationEmail" ? "email-address" : k === "gpa" ? "decimal-pad" : "default"} />
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <Button testID={`button-save-${k}`} label="Save" busy={busy} disabled={shown(p, k) === shown(saved, k)} onPress={() => commit(p)} flex />
                    <Button testID={`button-cancel-${k}`} kind="ghost" label="Cancel" onPress={() => { tap(); setP(saved); setOpen(""); setErr(""); }} flex />
                  </View>
                </>)}
            {editing && !!err && <T kind="small" style={{ color: c.error }}>{err}</T>}
            {!!warn && <T kind="small" style={{ color: c.foxDeep }}>{warn}</T>}
          </View>
        );
      })}
    </View>
  );
}
