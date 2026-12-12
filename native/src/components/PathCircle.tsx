import { useEffect, useState } from "react";
import { BackHandler, Linking, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { circleTiles, type CircleJob, type CircleTile } from "@shared/pathCircle";
import type { Road } from "@shared/roads";
import type { Task } from "@shared/types";
import { shortJob } from "@shared/words";
import { Button, Icon, type IconName, Pill, Sect, T, tap } from "@/components/ui";
import { api } from "@/lib/api";
import { openJobs } from "@/lib/nav";
import { font, useTheme } from "@/lib/theme";
import { radius } from "@/lib/tokens";

// My Path circle in the app (Julio's idea, the `circle` switch, owners first): the website's PathCircle.tsx for a phone.
// Two levels, never more: You on top with the jobs your major leads to in a 2-column grid; tap a job and it takes the
// top with what it takes around it (shared/pathCircle.ts, the same tiles and plan steps as the website). Back to you is
// a button and Android's back button.
export type CircleOcc = CircleJob & { wage: number | null; change: number };
type Duties = { duties: string[]; dutiesSource: { url: string } | null };
const ICON: Record<CircleTile["kind"], IconName> = { duty: "jobs", cert: "award", skill: "zap", degree: "book" };
const KICK = { duty: "What you'd do", cert: "A certificate that fits this job", skill: "A skill these postings ask for", degree: "The degree people start with" };
const payOf = (w: number | null) => (w ? `$${Math.round(w / 1000)}K a year` : "Pay not listed");

export function PathCircle({ jobs, field, year, road, about, has, inCollege, school, liked, passed, rate, task, add, toggle }: {
  jobs: CircleOcc[]; field: string; year: string; road?: Road; about: string; has: (name: string) => boolean; inCollege: boolean; school: string;
  liked: string[]; passed: string[]; rate: (title: string, v: "yes" | "no") => void;
  task: (title: string) => Task | undefined; add: (title: string, why: string) => void; toggle: (title: string, why: string) => void;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [soc, setSoc] = useState<string>();
  const [tile, setTile] = useState<CircleTile>();
  const [duties, setDuties] = useState<Record<string, Duties | null>>({});
  const job = jobs.find((j) => j.soc === soc);

  useEffect(() => {
    if (!soc || soc in duties) return;
    api<Duties>("GET", `/api/occupation/${encodeURIComponent(soc)}` as `/api/${string}`).then((d) => setDuties((m) => ({ ...m, [soc]: d })), () => setDuties((m) => ({ ...m, [soc]: null })));
  }, [soc]);
  useEffect(() => {
    if (!soc) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { setSoc(undefined); return true; });
    return () => sub.remove();
  }, [soc]);

  const d = soc ? duties[soc] : undefined;
  const tiles = job ? circleTiles(job, { road, about, duties: d?.duties, has, inCollege }) : [];
  const done = (t: CircleTile) => !!t.have || (!!t.step && !!task(t.step)?.done);
  const one = job ? shortJob(job.title).toLowerCase().replace(/s$/, "") : "";
  const why = job ? `For ${shortJob(job.title).toLowerCase()}` : "";

  const card = { backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line } as const;
  const cell = (key: string, onPress: () => void, testID: string, icon: IconName | null, label: string, sub: string, state: "" | "on" | "off" = "", a11y?: string) => (
    <Pressable key={key} testID={testID} onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={a11y}
      style={({ pressed }) => ({ width: "48.5%", minHeight: 84, padding: 12, gap: 4, borderRadius: radius.tile, borderWidth: state === "on" ? 1.5 : 1, borderColor: state === "on" ? c.gemGreen : c.line, backgroundColor: pressed ? c.surface2 : c.surface, opacity: state === "off" ? 0.6 : 1 })}>
      {icon && <Icon name={icon} size={18} color={state === "on" ? c.gemGreen : c.gemGold} />}
      <Text numberOfLines={2} style={{ fontFamily: font.bold, fontSize: 14.5, lineHeight: 19, color: c.ink }}>{label}</Text>
      <Text numberOfLines={1} style={{ fontFamily: font.semi, fontSize: 12.5, color: c.mutedText }}>{sub}</Text>
    </Pressable>
  );

  return (
    <View testID="path-circle">
      <Sect title={job ? "What it takes" : "You and your jobs"} />
      {/* The middle: You, or the job you tapped. */}
      <View testID="circle-middle" style={[card, { padding: 16, gap: 4, alignItems: "center", borderColor: c.gemGold, borderWidth: 1.5 }]}>
        <Text style={{ fontFamily: font.display, fontSize: 20, color: c.ink, textAlign: "center" }}>{job ? shortJob(job.title) : "You"}</Text>
        <T kind="small" style={{ textAlign: "center" }}>{job ? `${payOf(job.wage)}${job.change ? ` · ${job.change > 0 ? "+" : ""}${job.change}% by 2035` : ""}` : [year, field].filter(Boolean).join(" · ")}</T>
      </View>
      <T kind="muted" style={{ marginTop: 10, marginHorizontal: 4 }}>{job ? "Everything below is part of getting this job. Tap any to see how to get it." : `Around you are jobs ${field} leads to. Tap any to look closer.`}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8, marginTop: 10 }}>
        {job
          ? tiles.map((t) => cell(t.id, () => setTile(t), `button-circle-${t.kind}`, done(t) ? "check" : ICON[t.kind], t.label, done(t) && t.kind !== "skill" ? "Done" : t.sub, done(t) ? "on" : ""))
          : jobs.map((j) => {
            const k = liked.includes(j.title), no = passed.includes(j.title);
            return cell(j.soc, () => { setSoc(j.soc); setTile(undefined); }, "button-circle-job", k ? "check" : null, shortJob(j.title), no ? "Not for me" : payOf(j.wage), k ? "on" : no ? "off" : "",
              `${j.title}, ${payOf(j.wage)}${k ? ", sounds like you" : no ? ", not for you" : ""}. See what it takes.`);
          })}
      </View>
      {!jobs.length && <T kind="small" style={{ marginTop: 8 }}>Remy is still finding the jobs for {field}. Pick a field above to look around meanwhile.</T>}
      {job && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12 }}>
          <Pill testID="button-circle-like" label="Sounds like me" on={liked.includes(job.title)} onPress={() => rate(job.title, "yes")} />
          <Pill testID="button-circle-unlike" label="Not for me" on={passed.includes(job.title)} onPress={() => rate(job.title, "no")} />
          <Pill testID="button-circle-openings" label="See openings" onPress={() => { tap(); openJobs("new"); }} />
          <Pill testID="button-circle-meet" label={`Talk to ${/^[aeiou]/.test(one) ? "an" : "a"} ${one}`} onPress={() => { tap(); Linking.openURL(`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent([shortJob(job.title), school].filter(Boolean).join(" "))}`); }} />
        </View>
      )}
      {job && <Button testID="button-circle-back" kind="ghost" label="Back to you" flex onPress={() => { tap(); setSoc(undefined); }} style={{ marginTop: 12, height: 44 }} />}
      <T kind="small" style={{ marginTop: 8, marginHorizontal: 4 }}>Jobs and pay: U.S. Bureau of Labor Statistics. What you'd do: O*NET.</T>

      <Modal visible={!!tile} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setTile(undefined)}>
        {tile && job && (
          <View testID="circle-panel" style={{ flex: 1, backgroundColor: c.bg }}>
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, paddingTop: 16, paddingHorizontal: 16 }}>
              <View style={{ flex: 1, gap: 2 }}><T kind="label" style={{ color: c.foxDeep }}>{KICK[tile.kind]}</T><T kind="h2">{tile.title}</T></View>
              <Pressable testID="button-circle-close" accessibilityLabel="Close" hitSlop={10} onPress={() => setTile(undefined)}><Icon name="x" size={22} color={c.mutedText} /></Pressable>
            </View>
            <ScrollView contentContainerStyle={{ gap: 12, padding: 16, paddingBottom: insets.bottom + 24 }}>
              <View style={[card, { padding: 14 }]}><T>{tile.how}</T></View>
              {tile.step && !tile.have && <>
                {tile.kind === "cert" && tile.source && <Button testID="link-circle-cert" kind="ghost" icon="award" label="See how to get it" flex onPress={() => Linking.openURL(tile.source!)} />}
                {!task(tile.step) && <Button testID="button-circle-add" label="Add to my plan" flex onPress={() => add(tile.step!, why)} />}
                <Button testID="button-circle-done" kind="ghost" label={task(tile.step)?.done ? "Mark not done" : "I've done it"} flex onPress={() => toggle(tile.step!, why)} />
              </>}
              {tile.source && tile.kind !== "cert" && (tile.kind === "duty" && d?.dutiesSource
                ? <Pressable testID="link-circle-source" onPress={() => Linking.openURL(d.dutiesSource!.url)}><T kind="small" style={{ color: c.fox }}>Source: {tile.source}</T></Pressable>
                : <T kind="small">Source: {tile.source}</T>)}
            </ScrollView>
          </View>
        )}
      </Modal>
    </View>
  );
}
