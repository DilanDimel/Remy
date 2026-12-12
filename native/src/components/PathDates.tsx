import { useState } from "react";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import { planDay, planMonth, type PlanItem } from "@shared/datedPlan";
import { INTL_GUIDE } from "@shared/intl";
import { closedNow, closesBy, monthName } from "@shared/programs";
import type { Program } from "@shared/programsData";
import type { Task } from "@shared/types";
import { Icon, Sect, T, mix, tap, type IconName } from "@/components/ui";
import { go } from "@/lib/nav";
import { font, useTheme } from "@/lib/theme";
import { radius } from "@/lib/tokens";

// My Path's dated plan, early programs and the visa guide: the website's DatedPlan, ProgramsCard and IntlGuide
// (client/src/components/) as native rows. Same data from shared/; "Add to calendar" makes a dated to-do.
type Add = (title: string, why: string, due: string, category: Task["category"]) => unknown;
const CAT: Record<PlanItem["kind"], Task["category"]> = { season: "Apply", program: "Apply", step: "Prepare", summer: "Apply", intl: "Prepare", lastmile: "Prepare" };

function useBox() {
  const { c } = useTheme();
  return { box: { backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, overflow: "hidden" as const }, line: { borderTopWidth: 1, borderTopColor: c.line } };
}

/** The date column: "by / Dec 18". */
function Day({ top, day }: { top: string; day: string }) {
  const { c } = useTheme();
  return (
    <View style={{ width: 54, alignItems: "center", paddingTop: 2 }}>
      <Text style={{ fontFamily: font.semi, fontSize: 11.5, color: c.mutedText }}>{top}</Text>
      <Text style={{ fontFamily: font.bold, fontSize: 15, color: c.ink, textAlign: "center" }}>{day}</Text>
    </View>
  );
}

function Small({ label, onPress, testID, on }: { label: string; onPress?: () => void; testID: string; on?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable testID={testID} disabled={!onPress} onPress={() => { tap(); onPress?.(); }} hitSlop={6} accessibilityRole="button"
      style={({ pressed }) => ({ minHeight: 36, paddingHorizontal: 12, borderRadius: 18, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: on ? "transparent" : pressed ? c.line : c.surface2 })}>
      {on && <Icon name="check" size={15} color={c.gemGreen} strokeWidth={2.6} />}
      <Text style={{ fontFamily: font.semi, fontSize: 13.5, color: on ? c.gemGreen : c.ink }}>{label}</Text>
    </Pressable>
  );
}

export function DatedPlanCard({ items, task, add }: { items: PlanItem[]; task: (title: string) => Task | undefined; add: Add }) {
  const { c } = useTheme();
  const { box, line } = useBox();
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, 6);
  const months = [...new Set(shown.map((i) => planMonth(i.by)))];
  const planned = items.filter((i) => task(i.title)?.due).length;
  return <>
    <Sect title="Your dates" right={<Text style={{ fontFamily: font.semi, fontSize: 13, color: c.mutedText }}>{planned ? `${planned} of ${items.length} on your calendar` : `${items.length} coming up`}</Text>} />
    <View style={box} testID="dated-plan">
      <View style={{ padding: 16, paddingBottom: 12 }}><T kind="muted">What to do by when, for your field and year. Dates are typical, so check each posting.</T></View>
      {months.map((mo) => (
        <View key={mo}>
          <View style={[line, { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: c.surface2 }]}><Text style={{ fontFamily: font.bold, fontSize: 12.5, letterSpacing: 0.4, textTransform: "uppercase", color: c.mutedText }}>{mo}</Text></View>
          {shown.filter((i) => planMonth(i.by) === mo).map((i) => {
            const t = task(i.title), on = !!t?.due;
            return (
              <View key={i.id} testID={`row-plan-${i.kind}`} style={[line, { flexDirection: "row", gap: 8, paddingVertical: 14, paddingRight: 16, opacity: t?.done ? 0.55 : 1 }]}>
                <Day top="by" day={planDay(i.by)} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 15.5, lineHeight: 20, color: c.ink }}>{i.title}</Text>
                  <T kind="small">{i.why}{i.sure === false ? " Last year's dates. Check the site." : ""}</T>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                    {on ? <Small testID="plan-on-calendar" label="On your calendar" on /> : <Small testID="button-plan-add" label="Add to calendar" onPress={() => add(i.title, i.why, i.by, CAT[i.kind])} />}
                    {!!i.link && <Small testID="button-plan-go" label={i.link.startsWith("/resume") ? "Open resume" : i.link.startsWith("/opportunities") ? "See openings" : "Open"} onPress={() => go(i.link!)} />}
                    {!!i.source && <Small testID="link-plan-source" label="Source" onPress={() => Linking.openURL(i.source!).catch(() => {})} />}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      ))}
      {items.length > 6 && <Pressable testID="button-plan-more" onPress={() => { tap(); setAll(!all); }} style={({ pressed }) => [line, { padding: 14, alignItems: "center", backgroundColor: pressed ? c.surface2 : "transparent" }]}>
        <Text style={{ fontFamily: font.bold, fontSize: 14.5, color: c.fox }}>{all ? "Show fewer" : `Show all ${items.length}`}</Text>
      </Pressable>}
    </View>
  </>;
}

export function ProgramsCardNative({ list, more, task, add }: { list: Program[]; more?: boolean; task: (title: string) => Task | undefined; add: Add }) {
  const { c } = useTheme();
  const { box, line } = useBox();
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, 3);
  return <>
    <Sect title={more ? "More early programs" : "Early programs for you"} right={<Text style={{ fontFamily: font.semi, fontSize: 13, color: c.mutedText }}>{list.length} take your year</Text>} />
    <View style={box} testID="programs-card">
      <View style={{ padding: 16, paddingBottom: 12 }}><T kind="muted">{more ? "The ones with dates are already above. These are the rest: insight days, fellowships and government internships." : "Insight days, sophomore programs, fellowships and government internships. Many close months before summer."}</T></View>
      {shown.map((p) => {
        const title = `Apply to ${p.org}: ${p.name}`, shut = closedNow(p), by = shut ? "" : closesBy(p), t = task(title);
        const facts = [shut ? `Closed for this year (usually ${monthName(p.opens) ? `${monthName(p.opens)} to ` : ""}${monthName(p.closes)})` : p.closes ? `Usually closes in ${monthName(p.closes)}` : "No set deadline posted", p.paid ? "Paid" : "", p.who ? `Who: ${p.who}` : "", p.field === "Any field" ? "Any major" : ""].filter(Boolean).join(" · ");
        return (
          <View key={p.org + p.name} testID="row-program" style={[line, { flexDirection: "row", gap: 8, paddingVertical: 14, paddingRight: 16, opacity: shut ? 0.6 : 1 }]}>
            <Day top={shut ? "next year" : p.closes ? "closes" : "rolling"} day={p.closes ? monthName(shut && p.opens ? p.opens : p.closes).slice(0, 3) : "Any"} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontFamily: font.bold, fontSize: 15.5, lineHeight: 20, color: c.ink }}>{p.name}</Text>
              <T kind="small">{p.org} · {facts}{!p.sure ? " Dates are from last year, so check the site." : ""}</T>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                <Small testID="link-program" label="Official page" onPress={() => Linking.openURL(p.url).catch(() => {})} />
                {!!by && (t?.due ? <Small testID="program-on-calendar" label="On your calendar" on /> : <Small testID="button-program-add" label="Add deadline" onPress={() => add(title, `Usually closes in ${monthName(p.closes)}. ${p.url}`, by, "Apply")} />)}
              </View>
            </View>
          </View>
        );
      })}
      {list.length > 3 && <Pressable testID="button-programs-more" onPress={() => { tap(); setAll(!all); }} style={({ pressed }) => [line, { padding: 14, alignItems: "center", backgroundColor: pressed ? c.surface2 : "transparent" }]}>
        <Text style={{ fontFamily: font.bold, fontSize: 14.5, color: c.fox }}>{all ? "Show fewer" : `Show all ${list.length}`}</Text>
      </Pressable>}
    </View>
  </>;
}

/** Working in the US on a student visa: one row each, tap to open. Only for F-1 students (the caller checks). */
export function IntlGuideCard() {
  const { c } = useTheme();
  const { box, line } = useBox();
  const [open, setOpen] = useState("");
  return <>
    <Sect title="Working in the US on a student visa" />
    <View style={box} testID="intl-guide">
      <View style={{ padding: 16, paddingBottom: 12 }}><T kind="muted">The rules that decide which internships and jobs you can take, and when. Confirm with your school's DSO.</T></View>
      {INTL_GUIDE.map((g) => (
        <View key={g.id} style={line}>
          <Pressable testID={`intl-${g.id}`} accessibilityRole="button" accessibilityState={{ expanded: open === g.id }} onPress={() => { tap(); setOpen(open === g.id ? "" : g.id); }}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, minHeight: 52, backgroundColor: pressed ? c.surface2 : "transparent" })}>
            <Text style={{ flex: 1, fontFamily: font.bold, fontSize: 15, color: c.ink }}>{g.title}</Text>
            <View style={{ transform: [{ rotate: open === g.id ? "90deg" : "0deg" }] }}><Icon name="chev" size={18} color={c.mutedText} /></View>
          </Pressable>
          {open === g.id && <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 6 }}>
            <T kind="small" style={{ color: c.ink }}>{g.body}</T>
            <Pressable onPress={() => Linking.openURL(g.source).catch(() => {})} hitSlop={8}><Text style={{ fontFamily: font.semi, fontSize: 13, color: c.mutedText, textDecorationLine: "underline" }}>Source</Text></Pressable>
          </View>}
        </View>
      ))}
    </View>
  </>;
}

// One gem hue per kind of date, so the road reads at a glance (web PathRoad, #877).
const ROAD_KIND: Record<PlanItem["kind"], { hue: "gemBlue" | "gemViolet" | "gemTeal" | "gemGold" | "gemPink"; label: string; icon: IconName }> = {
  season: { hue: "gemBlue", label: "Openings", icon: "jobs" },
  program: { hue: "gemViolet", label: "Programs", icon: "award" },
  summer: { hue: "gemTeal", label: "Summer", icon: "sun" },
  step: { hue: "gemGold", label: "Your steps", icon: "flag" },
  lastmile: { hue: "gemGold", label: "Your steps", icon: "flag" },
  intl: { hue: "gemPink", label: "Visa", icon: "flag" },
};
const roadShort = (s: string) => s.replace(/^Apply to (your first )?/, "").replace(/^[^:]{0,60}: /, "");

/** My Path's dates on the path itself (Dilan, Dec 12: "people won't scroll down for the dates"): one road from Today,
 *  one stop per day in its kind's hue, a stop's detail with "Add to calendar" under it, and a last stop that opens the
 *  full lists. Sits at the top of the path card. */
export function PathRoadNative({ items, task, add, onAll }: { items: PlanItem[]; task: (title: string) => Task | undefined; add: Add; onAll: () => void }) {
  const { c } = useTheme();
  const [openDay, setOpenDay] = useState("");
  if (!items.length) return null;
  const days = [...new Set(items.map((i) => i.by))].sort().slice(0, 7);
  const stops = days.map((by) => ({ by, list: items.filter((i) => i.by === by) }));
  const shown = stops.find((s) => s.by === openDay);
  const kinds = [...new Map(items.map((i) => [ROAD_KIND[i.kind].label, ROAD_KIND[i.kind]])).values()];
  const planned = items.filter((i) => task(i.title)?.due).length;
  const left = items.length - stops.reduce((n, s) => n + s.list.length, 0);
  const pin = (bg: string, child: React.ReactNode, on?: boolean) => (
    <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: on ? c.gemGreen : bg, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: c.surface }}>{child}</View>
  );
  const stop = (key: string, top: string, label: string, p: React.ReactNode, onPress: (() => void) | undefined, testID: string, sel?: boolean) => (
    <Pressable key={key} testID={testID} disabled={!onPress} onPress={() => { tap(); onPress?.(); }} accessibilityRole={onPress ? "button" : undefined} accessibilityState={onPress ? { expanded: !!sel } : undefined}
      style={({ pressed }) => ({ width: 92, alignItems: "center", gap: 4, paddingVertical: 6, borderRadius: 12, backgroundColor: sel ? c.surface2 : pressed ? c.surface2 : "transparent" })}>
      {p}
      <Text style={{ fontFamily: font.semi, fontSize: 11.5, color: c.mutedText }}>{top}</Text>
      <Text numberOfLines={2} style={{ fontFamily: font.bold, fontSize: 12.5, lineHeight: 16, color: c.ink, textAlign: "center" }}>{label}</Text>
    </Pressable>
  );
  return (
    <View testID="path-road" style={{ paddingTop: 14, paddingBottom: 6, gap: 8 }}>
      <View style={{ paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <Icon name="book" size={17} color={c.gemGold} />
        <Text style={{ fontFamily: font.bold, fontSize: 15, color: c.ink, flex: 1 }}>Your dates on the way</Text>
        <Text style={{ fontFamily: font.semi, fontSize: 12.5, color: c.mutedText }}>{planned ? `${planned} of ${items.length} on your calendar` : `${items.length} ${items.length === 1 ? "date" : "dates"} coming up`}</Text>
      </View>
      <View accessibilityLabel="Key" style={{ paddingHorizontal: 16, flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {kinds.map((k) => <View key={k.label} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c[k.hue] }} /><Text style={{ fontFamily: font.semi, fontSize: 12, color: c.mutedText }}>{k.label}</Text></View>)}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 10 }}>
        <View>
          {/* The road: one line behind the pins, from Today to the last stop. */}
          <View style={{ position: "absolute", left: 46, right: 46, top: 24, height: 4, borderRadius: 2, backgroundColor: c.line }} />
          <View style={{ flexDirection: "row" }}>
            {stop("now", "Today", "You are here", pin(c.fox, <Icon name="zap" size={17} color={c.onFox} />), undefined, "road-now")}
            {stops.map((s) => {
              const first = s.list[0]!, k = ROAD_KIND[first.kind], on = s.list.every((i) => !!task(i.title)?.due);
              return stop(s.by, `by ${planDay(s.by)}`, s.list.length > 1 ? `${s.list.length} ${k.label.toLowerCase()} close` : roadShort(first.title),
                pin(c[k.hue], on ? <Icon name="check" size={17} color={c.onFox} strokeWidth={3} /> : s.list.length > 1 ? <Text style={{ fontFamily: font.bold, fontSize: 14, color: c.onFox }}>{s.list.length}</Text> : <Icon name={k.icon} size={16} color={c.onFox} />, on),
                () => setOpenDay(openDay === s.by ? "" : s.by), "button-road-stop", openDay === s.by);
            })}
            {stop("more", left > 0 ? "Later" : "Every date", "All dates and programs", pin(c.ink, left > 0 ? <Text style={{ fontFamily: font.bold, fontSize: 13, color: c.onInk }}>+{left}</Text> : <Icon name="list" size={16} color={c.onInk} />), onAll, "button-road-more")}
          </View>
        </View>
      </ScrollView>
      {shown && (
        <View testID="road-detail" style={{ marginHorizontal: 12, gap: 8 }}>
          {shown.list.map((i) => {
            const t = task(i.title), on = !!t?.due, k = ROAD_KIND[i.kind];
            return (
              <View key={i.id} style={{ borderRadius: 12, borderWidth: 1, borderColor: mix(c[k.hue], 0.25, c.line), backgroundColor: mix(c[k.hue], 0.07, c.surface), padding: 12, gap: 4 }}>
                <Text style={{ fontFamily: font.bold, fontSize: 15, lineHeight: 20, color: c.ink }}>{i.title}</Text>
                <T kind="small">{i.why}{i.sure === false ? " Last year's dates. Check the site." : ""}</T>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                  {on ? <Small testID="road-on-calendar" label="On your calendar" on /> : <Small testID="button-road-add" label="Add to calendar" onPress={() => add(i.title, i.why, i.by, CAT[i.kind])} />}
                  {!!i.link && <Small testID="button-road-go" label={i.link.startsWith("/opportunities") ? "See openings" : "Open"} onPress={() => go(i.link!)} />}
                  {!!i.source && <Small testID="link-road-source" label="Source" onPress={() => Linking.openURL(i.source!).catch(() => {})} />}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}
