import { useEffect, useMemo, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { ROADS, roadFor, starterCertsFor, YEARS, yearNumber } from "@shared/roads";
import { recruitingFor } from "@shared/seasons";
import type { Task, Workspace } from "@shared/types";
import { Button, Group, Icon, IconTile, PageHead, Pill, Row, Sect, T, success, tap } from "@/components/ui";
import { api } from "@/lib/api";
import { askRemy, go, openJobs } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { font, useTheme } from "@/lib/theme";
import { radius } from "@/lib/tokens";

// My Path as one plan (Dec 4), the website's PathPlan (client/src/components/PathPlan.tsx) for a phone: This semester
// with dated steps, Jobs your major leads to (US Bureau of Labor Statistics), Learn on the way, and Later. Rows in
// groups instead of boxes inside boxes, the path hue (gold) for the page's tile, one main action.
type Occ = { soc: string; title: string; change: number; openings: number | null; wage: number | null };
const money = (n: number) => "$" + n.toLocaleString("en-US");
const short = (s: string) => s.split(/[;(]| — /)[0].trim();
const dayOf = (add: number) => { const d = new Date(); d.setDate(d.getDate() + add); return d.toISOString().slice(0, 10); };
const rid = (p: string) => p + Math.random().toString(36).slice(2, 10);

export function PathPlan() {
  const { ws, setWs } = useSession();
  const { c } = useTheme();
  const w = ws!, p = w.profile;
  const mine = roadFor(p.major, p.path) || roadFor([p.targetRoles, p.interests].join(" "), p.path);
  const [key, setKey] = useState(mine?.key || "");
  const [picking, setPicking] = useState(false);
  const road = ROADS.find((r) => r.key === key);
  const [careers, setCareers] = useState<{ jobs: Occ[] }[] | null>(null);
  const [err, setErr] = useState("");
  // shortcut: "Sounds like me / Not for me" and a step's "Not for me" live in this screen's state, as on the website's
  // preview; they need a saved field (and Jobs reading it) before they shape anything.
  const [like, setLike] = useState<Record<string, "yes" | "no">>({});
  const [skip, setSkip] = useState<string[]>([]);
  const field = road && road.key !== mine?.key ? road.label : "";
  useEffect(() => {
    let live = true;
    setCareers(null);
    api<{ jobs: Occ[] }[]>("GET", `/api/careers?field=${encodeURIComponent(field)}`).then((d) => live && setCareers(d), () => live && setCareers([]));
    return () => { live = false; };
  }, [field, p.major, p.targetRoles]);

  const year = Math.min(5, Math.max(1, yearNumber(p.classYear) || 1));
  const about = [p.major, p.minors, p.targetRoles].join(" ");
  const resumeText = JSON.stringify(w.resume || "").toLowerCase();
  const task = (title: string) => w.tasks.find((t) => t.title.toLowerCase() === title.toLowerCase());
  const saveTasks = async (value: Task[]) => { setErr(""); try { setWs(await api<Workspace>("PUT", "/api/ws/tasks", { value })); success(); } catch (e: any) { setErr(e.message); } };
  const add = (title: string, why: string, due = "") => saveTasks([{ id: rid("t"), title, why, due, category: "Prepare", done: false, source: "Added from My Path" }, ...w.tasks.filter((t) => t.title !== title)]);
  const toggle = (title: string, why: string) => { tap(); const t = task(title); return saveTasks(t ? w.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) : [{ id: rid("t"), title, why, due: "", category: "Prepare", done: true, source: "Added from My Path" }, ...w.tasks]); };

  const fieldName = road?.label || "your field";
  const roles = careers?.[0]?.jobs || [];
  const skills = useMemo(() => {
    const list = road?.skills?.length ? road.skills : road && /financ|account|business|econ|market|manag/i.test(road.key + road.label) ? ["Microsoft Excel", "PowerPoint"] : [];
    return list.slice(0, 4).map((k) => ({ name: k, has: resumeText.includes(k.toLowerCase()) }));
  }, [road, resumeText]);
  const cert = useMemo(() => starterCertsFor(road, about)[0], [road, about]);
  const rec = recruitingFor(road?.label || about, year);
  const later = (road?.steps || []).filter((s) => s.year > year).slice(0, 4);
  const mile = road?.steps.find((s) => s.year === year);

  const steps: { title: string; why: string; act?: { label: string; run: () => void } }[] = [];
  if (rec && year <= 4) steps.push({ title: rec.open ? `Save 3 ${rec.label.toLowerCase()} internships and apply to 1` : `Get ready for ${rec.label.toLowerCase()} internships in ${rec.opens}`, why: rec.forYear ? `${rec.forYear.split(". ")[0].replace(/\.$/, "")}.` : `They usually open ${rec.window}, ${rec.ahead}.`, act: { label: rec.open ? "See open internships" : "Polish your resume", run: () => (rec.open ? openJobs("new") : go("/resume")) } });
  // Community is still Coming soon for students, so "Find someone" asks Remy who to talk to instead.
  steps.push({ title: `Talk to one person who works in ${road ? road.label.toLowerCase() : "a field you like"}`, why: "A 20-minute chat is the fastest way to learn what the work is really like. Start warm: an upperclassman in your major.", act: { label: "Find someone", run: () => askRemy(`Who could I talk to about working in ${fieldName.toLowerCase()}, and what should I say?`) } });
  const shown = steps.filter((s) => !skip.includes(s.title)).slice(0, 3);
  const doneCount = shown.filter((s) => task(s.title)?.done).length;
  const next = shown.find((s) => !task(s.title)?.done);

  const check = (on: boolean, onPress?: () => void, label?: string) => (
    <Pressable disabled={!onPress} onPress={onPress} hitSlop={10} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label} testID={onPress ? "button-path-done" : undefined}
      style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: on ? c.gemGreen : c.line, backgroundColor: on ? c.gemGreen : "transparent", alignItems: "center", justifyContent: "center" }}>
      {on && <Icon name="check" size={15} color={c.onFox} strokeWidth={3} />}
    </Pressable>
  );
  const small = (label: string, onPress: () => void, testID: string, quiet?: boolean) => (
    <Pressable testID={testID} onPress={() => { tap(); onPress(); }} hitSlop={6} style={({ pressed }) => ({ height: 32, paddingHorizontal: 12, borderRadius: 16, justifyContent: "center", backgroundColor: quiet ? "transparent" : pressed ? c.line : c.surface2 })}>
      <Text style={{ fontFamily: font.semi, fontSize: 13.5, color: quiet ? c.mutedText : c.ink }}>{label}</Text>
    </Pressable>
  );
  const box = { backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, overflow: "hidden" as const };
  const line = { borderTopWidth: 1, borderTopColor: c.line };

  return (
    <View testID="path-plan">
      <PageHead title="My Path" sub="Your plan for this semester, the jobs your major leads to, and what comes later." />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
        <Pill testID="button-path-year" label={YEARS[year]} onPress={() => go("/accounts?tab=profile", "Account")} />
        <Pill testID="select-path-field" label={`${road?.label || "Not sure yet"} ▾`} on={picking} onPress={() => setPicking((x) => !x)} />
      </View>
      {picking && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
          {[{ key: "", label: "Not sure yet" }, ...ROADS].map((r) => <Pill key={r.key || "none"} testID="option-path-field" label={r.label} on={r.key === key} onPress={() => { tap(); setKey(r.key); setPicking(false); }} />)}
        </View>
      )}
      {!!err && <T kind="small" style={{ color: c.error, marginTop: 8 }}>{err}</T>}

      {!road ? <NotSure year={year} /> : <>
        <Sect title="This semester" right={<Text style={{ fontFamily: font.semi, fontSize: 13, color: c.mutedText }}>{doneCount} of {shown.length} done</Text>} />
        <View style={box}>
          <View style={{ padding: 16, paddingBottom: 12 }}>
            <T kind="muted">Steps most {fieldName.toLowerCase()} {YEARS[year].toLowerCase()}s take now. Pick when you'll do each one.</T>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surface2, marginTop: 12, overflow: "hidden" }}><View style={{ width: `${(doneCount / Math.max(1, shown.length)) * 100}%`, height: 6, backgroundColor: c.gemGreen }} /></View>
          </View>
          {shown.map((s) => {
            const t = task(s.title), done = !!t?.done;
            return (
              <View key={s.title} style={[line, { flexDirection: "row", gap: 12, padding: 16 }]}>
                {check(done, () => toggle(s.title, s.why), done ? `Mark "${s.title}" not done` : `Mark "${s.title}" done`)}
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 16, lineHeight: 21, color: done ? c.mutedText : c.ink, textDecorationLine: done ? "line-through" : "none" }}>{s.title}</Text>
                  {!done && <T kind="small">{s.why}</T>}
                  {!done && <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 8 }}>
                    {t?.due ? <T kind="small" style={{ color: c.ink }}>On your calendar {new Date(t.due + "T12:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</T> : <>
                      {small("This week", () => add(s.title, s.why, dayOf(2)), "button-path-when")}
                      {small("Next week", () => add(s.title, s.why, dayOf(9)), "button-path-when-next")}
                    </>}
                    {small("Not for me", () => setSkip((x) => [...x, s.title]), "button-path-skip", true)}
                  </View>}
                  {!done && s.act && <Button testID="button-path-move" kind={s === next ? "fox" : "ghost"} label={s.act.label} icon={s === next ? "arrow" : undefined} onPress={s.act.run} style={{ marginTop: 10, height: 44 }} />}
                </View>
              </View>
            );
          })}
        </View>

        <Sect title="Jobs your major leads to" />
        <View style={box}>
          <View style={{ padding: 16, paddingBottom: 12 }}><T kind="muted">Tell Remy which sound like you. Pay and growth from the US Bureau of Labor Statistics.</T></View>
          {!careers ? <View style={[line, { padding: 16 }]}><T kind="small">Loading jobs…</T></View> : roles.slice(0, 5).map((o) => (
            <View key={o.soc} style={[line, { padding: 16, gap: 8 }]}>
              <Text style={{ fontFamily: font.bold, fontSize: 16, color: c.ink }}>{o.title}</Text>
              <T kind="small">{o.wage ? `${money(o.wage)} median` : "Pay not listed"}{o.change ? ` · ${o.change > 0 ? "+" : ""}${o.change}% by 2035` : ""}{o.openings ? ` · ${Math.round(o.openings * 1000).toLocaleString("en-US")} openings a year` : ""}</T>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                <Pill testID="button-path-like" label="Sounds like me" on={like[o.soc] === "yes"} onPress={() => { tap(); setLike((x) => ({ ...x, [o.soc]: "yes" })); }} />
                <Pill testID="button-path-unlike" label="Not for me" on={like[o.soc] === "no"} onPress={() => { tap(); setLike((x) => ({ ...x, [o.soc]: "no" })); }} />
                {small("Openings", () => openJobs("new"), "button-path-openings", true)}
              </View>
            </View>
          ))}
          {careers && !roles.length && <View style={[line, { padding: 16 }]}><T kind="small">No job data for this field right now.</T></View>}
          <Pressable testID="button-path-whatis" onPress={() => { tap(); askRemy("What does this job actually do: "); }} style={({ pressed }) => [line, { flexDirection: "row", alignItems: "center", gap: 10, padding: 16, backgroundColor: pressed ? c.surface2 : "transparent" }]}>
            <Icon name="compass" size={18} color={c.mutedText} />
            <Text style={{ flex: 1, fontFamily: font.semi, fontSize: 14.5, color: c.mutedText }}>Heard of a job but not sure what it is? e.g. FP&A, actuary</Text>
          </Pressable>
        </View>

        <Sect title="Learn on the way" right={<Text style={{ fontFamily: font.semi, fontSize: 13, color: c.mutedText }}>{skills.filter((s) => s.has).length} of {skills.length} on your resume</Text>} />
        <Group>
          {skills.map((s, i) => <Row key={s.name} first={i === 0} title={s.name} sub={s.has ? "Already on your resume" : "Asked for in most postings. Not on your resume yet."} subLines={2} left={check(s.has)}
            right={!s.has && !task(`Learn: ${s.name}`) ? small("Add step", () => add(`Learn: ${s.name}`, "Postings in your field ask for it"), "button-path-skill") : undefined} testID="row-path-skill" />)}
          {cert && <Row first={!skills.length} title={cert.name} sub={cert.when} subLines={2} left={<IconTile area="path" icon="award" size={28} />} onPress={() => Linking.openURL(cert.source)} testID="row-path-cert" />}
        </Group>
        {mile && <T kind="small" style={{ marginTop: 8, marginHorizontal: 4 }}>Optional this year: {mile.what}</T>}

        <Sect title="Later" />
        <Group>
          {later.length ? later.map((s, i) => <Row key={s.what} first={i === 0} title={YEARS[s.year]} sub={short(s.what)} subLines={2} left={<View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: i === 0 ? c.gemGold : c.line, marginHorizontal: 9 }} />} testID="row-path-later" />)
            : <Row first title="After college" sub="Your first full-time role" />}
        </Group>
      </>}
    </View>
  );
}

/** No field yet, or "Not sure yet": three directions to try, then a two-step semester (the website's NotSure). */
function NotSure({ year }: { year: number }) {
  const [tried, setTried] = useState("");
  const dirs = [
    { k: "data", area: "jobs" as const, t: "Working with data", s: "Analyst, research, audit · Free 2-hour job simulation from a real employer" },
    { k: "people", area: "cal" as const, t: "Helping people decide", s: "Advising, HR, sales · Read one person's path, then a 20-minute task" },
    { k: "build", area: "int" as const, t: "Building things", s: "Product, design, IT · Free 3-hour simulation" },
  ];
  return <>
    <Sect title="Try 3 directions before you pick one" />
    <T kind="muted" style={{ marginBottom: 10, marginHorizontal: 4 }}>Lots of {YEARS[year].toLowerCase()}s aren't sure yet. Trying the work tells you more than any quiz.</T>
    <Group>
      {dirs.map((d, i) => <Row key={d.k} first={i === 0} title={d.t} sub={d.s} subLines={2} left={<IconTile area={d.area} icon="compass" size={32} />}
        right={tried === d.k ? <Icon name="check" size={18} /> : undefined} onPress={() => { tap(); setTried(d.k); askRemy(`I want to try "${d.t}" (${d.s.split(" · ")[0]}). What's a free way to try the work this week?`); }} testID="button-path-try" />)}
    </Group>
    <Sect title="This semester" />
    <Group>
      <Row first title="Try one direction above" sub="Pick a day and Remy puts it on your Calendar." subLines={2} />
      <Row title="Ask one upperclassman how they chose" sub="Remy writes a short note you send from your own account." subLines={2} />
    </Group>
  </>;
}
