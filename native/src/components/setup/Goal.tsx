import { useRef, useState } from "react";
import { Pressable, Switch, Text, View } from "react-native";
import { PATHS, type SetupFocus } from "@shared/types";
import { firstName } from "@shared/names";
import { splitList } from "@shared/words";
import { Button, Icon, T, tap, type IconName } from "@/components/ui";
import { useAccess, useSession } from "@/lib/session";
import { font, useTheme } from "@/lib/theme";
import { radius } from "@/lib/tokens";
import { Chips, Input, Nav, Q, Say, useSave } from "./common";

// The website's first setup screen (client/src/pages/Onboarding.tsx FocusPick): tap one or write your own.
// "Not sure yet" is a real answer: Remy starts from exploring.
const GOALS: [string, SetupFocus][] = [["Land an internship", "openings"], ["Find a full-time job", "openings"], ["Make my resume stronger", "resume"], ["Get ready for an interview", "interview"], ["Switch to a new field", "direction"], ["Not sure yet", "direction"]];

/** Where the student is and what they're working toward, so everything Remy suggests starts from their goal. */
export function Goal() {
  return useAccess()("everyone") === "open" ? <WhereNow /> : <GoalNow />;
}

// "Where are you right now?" (Dec 12 proposal, owners first, key `everyone`): the website's WhereNow (Onboarding.tsx, PR #862).
const WHERE: [string, string, string, IconName][] = [
  ["four-year", "In college", "Two- or four-year, any year", "book"], ["graduated", "Just graduated", "Finished in the last two years", "award"],
  ["some-college", "Left college", "Took some classes, didn't finish", "compass"], ["working", "Didn't go to college", "Working, or looking for a first job", "jobs"],
  ["trade", "In a trade or apprenticeship program", "Electrician, welding, nursing aide and more", "zap"], ["military", "Leaving the military", "Turning service into a civilian job", "flag"],
];
// Same list as the website's KINDS_OF_WORK (client/src/pages/Onboarding.tsx); saved to opportunityTypes.
export const KINDS_OF_WORK = ["Internship", "Full-time entry level", "Apprenticeship", "Part-time", "Government", "Fellowship or rotational program", "Co-op", "Seasonal"];
const whereOf = (path: string) => path === "community-college" ? "four-year" : path === "apprenticeship" ? "trade" : path;
const COLLEGE: [string, string][] = [["four-year", "Four-year"], ["community-college", "Two-year (community college)"]];

function WhereNow() {
  const { ws } = useSession();
  const { c } = useTheme();
  const w = ws!, p = w.profile;
  const save = useSave();
  const first = firstName(w);
  // Local copies so a tap shows at once; each one is saved as it's made.
  const [path, setPath] = useState(p.path || "");
  const [degreeFirst, setDegreeFirst] = useState(p.degreeFirst === "yes");
  const [kinds, setKinds] = useState(splitList(p.opportunityTypes || "").filter((k) => KINDS_OF_WORK.includes(k)));
  const [goal, setGoal] = useState(p.goal || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Quick taps save before the last save comes back, so each one builds on the one before (not a stale profile).
  const latest = useRef(p);
  const keep = (patch: Partial<typeof p>) => save("profile", (latest.current = { ...latest.current, ...patch })).catch(() => {});
  const pick = (k: string) => { tap(); const v = k === "four-year" && path === "community-college" ? path : k; setPath(v); keep({ path: v }); };
  const ready = !!whereOf(path) && kinds.length > 0;
  const next = async () => {
    setBusy(true); setError("");
    try {
      const after = await save("profile", { ...latest.current, path, degreeFirst: degreeFirst ? "yes" : "", opportunityTypes: kinds.join(", "), goal: goal.trim().slice(0, 300) });
      await save("onboarding", { ...after.onboarding, focus: "openings" });
    } catch (e: any) { setError(e.message); }
    setBusy(false);
  };
  return (
    <View style={{ flexGrow: 1, gap: 16 }} testID="where-now">
      <Say title={`Hi${first ? ` ${first}` : ""}! Where are you right now?`}>Remy works for anyone starting a career. This changes what Remy shows, not who it's for.</Say>
      <View style={{ gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Where are you right now">
        {WHERE.map(([k, label, sub, icon]) => {
          const on = whereOf(path) === k;
          return (
            <Pressable key={k} testID={`where-${k}`} onPress={() => pick(k)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${label}. ${sub}`}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingHorizontal: on ? 13 : 14, paddingVertical: on ? 9 : 10, borderRadius: radius.card, borderWidth: on ? 2 : 1, borderColor: on ? c.fox : c.line, backgroundColor: c.surface, opacity: pressed ? 0.9 : 1 })}>
              <Icon name={icon} size={20} color={on ? c.foxDeep : c.mutedText} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontFamily: font.bold, fontSize: 15.5, color: c.ink }}>{label}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 13, color: c.mutedText }}>{sub}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {whereOf(path) === "four-year" && (
        <Chips options={COLLEGE.map(([, l]) => l)} value={COLLEGE.filter(([k]) => k === path).map(([, l]) => l)} multi={false} testID="where-college"
          onChange={([l]) => { const k = COLLEGE.find(([, x]) => x === l)?.[0] || "four-year"; setPath(k); keep({ path: k }); }} />
      )}
      <Q title="What kinds of work are you looking for?">
        <T kind="small">Pick any. You can change this anytime.</T>
        <Chips options={KINDS_OF_WORK} value={kinds} testID="kind" onChange={(v) => { setKinds(v); keep({ opportunityTypes: v.join(", ") }); }} />
        <Input testID="input-goal" value={goal} onChangeText={setGoal} maxLength={300} placeholder="What you're working toward (optional)" />
      </Q>
      <View testID="degree-first" style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface }}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 15, color: c.ink }}>No degree needed?</Text>
          <T kind="small">Remy reads each posting for "degree required". Turn this on to see jobs that hire on skills first.</T>
        </View>
        <Switch testID="switch-degree-first" accessibilityLabel="Show me jobs that don't require a degree first" value={degreeFirst} onValueChange={(on) => { setDegreeFirst(on); keep({ degreeFirst: on ? "yes" : "" }); }} />
      </View>
      <Nav note={error || (!whereOf(path) ? "Pick where you are right now." : !kinds.length ? "Pick at least one kind of work." : undefined)}
        next={<Button testID="button-goal-next" label="Continue" icon="arrow" onPress={next} busy={busy} disabled={!ready} flex />} />
    </View>
  );
}

function GoalNow() {
  const { ws } = useSession();
  const w = ws!;
  const save = useSave();
  const first = firstName(w);
  const [path, setPath] = useState(w.profile.path || "");
  const [goal, setGoal] = useState(w.profile.goal || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const chip = GOALS.find(([g]) => g === goal);
  const ready = !!path && goal.trim().length > 1;
  const next = async () => {
    setBusy(true); setError("");
    try {
      const after = await save("profile", { ...w.profile, path, goal: goal.trim().slice(0, 300) });
      // One save for focus and "still exploring", so neither overwrites the other.
      await save("onboarding", { ...after.onboarding, focus: chip ? chip[1] : "openings", ...(goal === "Not sure yet" ? { exploring: true } : {}) });
    } catch (e: any) { setError(e.message); }
    setBusy(false);
  };
  return (
    <View style={{ flexGrow: 1, gap: 16 }} testID="focus-pick">
      <Say title={`Hi${first ? ` ${first}` : ""}! Let's start with you.`}>Two quick answers. Everything Remy suggests starts from these, so be as specific as you like. "Not sure yet" is a fine answer.</Say>
      <Q title="Where are you right now?">
        <Chips options={PATHS.map(([, l]) => l)} value={PATHS.filter(([k]) => k === path).map(([, l]) => l)} multi={false} testID="path"
          onChange={([l]) => setPath(PATHS.find(([, x]) => x === l)?.[0] || "")} />
      </Q>
      <Q title="What are you working toward?">
        <Chips options={GOALS.map(([g]) => g)} value={chip ? [goal] : []} multi={false} testID="goal" onChange={([g]) => { setGoal(g || ""); if (g) save("profile", { ...w.profile, ...(path ? { path } : {}), goal: g }).catch(() => {}); }} />
        <Input testID="input-goal" value={chip ? "" : goal} onChangeText={setGoal} maxLength={300} placeholder="Or in your own words" />
      </Q>
      <Nav note={error || (!path ? "Pick where you are right now." : !goal.trim() ? "Tap a goal or write your own." : undefined)}
        next={<Button testID="button-goal-next" label="Continue" icon="arrow" onPress={next} busy={busy} disabled={!ready} flex />} />
    </View>
  );
}
