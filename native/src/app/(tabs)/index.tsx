import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Linking, Pressable, Text, View, useWindowDimensions } from "react-native";
import type { CalItem, Job, Task, Workspace } from "@shared/types";
import { seasonFor } from "@shared/seasons";
import { yearNumber } from "@shared/roads";
import { dailyStreak, dayKey, streakDays, weekDots } from "@shared/daily";
import { remyLine } from "@shared/homeLine";
import { firstName } from "@shared/names";
import { daysFrom, nextAction } from "@shared/nextAction";
import { gettingStarted } from "@shared/progress";
import { offerFor, remyOffers } from "@shared/remyOffers";
import { ApplyNudge } from "@/components/ApplyNudge";
import { InsiderCard } from "@/components/Insider";
import { LogCapture } from "@/components/LogNative";
import { PushAsk } from "@/components/PushAsk";
import { Button, Group, HueTile, Icon, IconTile, Loading, Logo, PageHead, Remy, Row, Screen, Sect, T, mix, success, tap, useHue, type Area, type IconName } from "@/components/ui";
import { api } from "@/lib/api";
import { useJobs } from "@/lib/jobs";
import { askRemy, go, openJobs, openResumeFix } from "@/lib/nav";
import { greeting, visibleJobs } from "@/lib/next";
import { useAccess, useCanGo, useOwnerView, useRefreshAll, useSession } from "@/lib/session";
import { font, useTheme } from "@/lib/theme";
import { radius } from "@/lib/tokens";

/** How long the one thing takes, from where its button goes (the website's etaFor). */
const etaFor = (link: string, interview: boolean) => interview ? "about 15 min" : link === "/resume?tab=base" ? "about 4 min · unlocks Tailor" : link.startsWith("/resume?tab=tailor") ? "about 5 min" : link.startsWith("/interview") ? "about 10 min" : link.startsWith("/opportunities") ? "about 2 min" : "";
const clock = (t: string) => { const [h, m] = t.split(":").map(Number); return h === undefined || isNaN(h) ? t : `${h % 12 || 12}:${String(m || 0).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
const shortDate = (d: string) => new Date(d.slice(0, 10) + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** Home: the website's Home (client/src/pages/Home.tsx) laid out for a phone. Remy's offer, the greeting with Remy's
 *  line, the streak, Remy's one thing (rules shared with the website in shared/nextAction.ts), what's coming up, and
 *  the openings that fit best. */
export default function Home() {
  const { ws, setWs, saveSettings } = useSession();
  const ownerView = useOwnerView();
  // Simpler Remy (owners first, Dec 3), like the website: one Remy note on Home ("your one thing"), no Remy line or
  // offer above it, and the streak only when Extras is on.
  const access = useAccess();
  const simple = access("simple") === "open";
  const refreshAll = useRefreshAll();
  const { jobs, fits, reload } = useJobs();
  const { c } = useTheme();
  // Under 390 pt the seven day dots and Today's round don't fit on one line (they spilled out at 360): the button gets its own line.
  const narrow = useWindowDimensions().width < 390;
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [gone, setGone] = useState<string[]>([]); // offers answered, hidden before the server replies
  const [doneNow, setDoneNow] = useState<string[]>([]); // to-dos ticked here, kept in the list for a moment
  // "Since you were last here": the previous visit is read once per launch, and the new one saved.
  const since = useRef(ws?.settings.lastSeenAt || "").current;
  // Owners first (Nov 27): Remy speaks first after setup, like the website's useRemyReachOut. His words wait in his
  // chat, and the "Ask Remy" button shows a dot (app/(tabs)/_layout.tsx).
  const reached = useRef(false);
  useEffect(() => {
    if (!ws || !ownerView || reached.current || !ws.onboarding.done) return;
    reached.current = true;
    api<{ said: string; ws?: Workspace }>("POST", "/api/remy/reachout").then((r) => { if (r.said && r.ws) setWs(r.ws); }).catch(() => {});
  }, [ws ? 1 : 0, ownerView]);
  useEffect(() => { if (ws && (!since || Date.now() - Date.parse(since) > 30 * 60_000)) saveSettings({ lastSeenAt: new Date().toISOString() }).catch(() => {}); }, []);
  const canGo = useCanGo();
  const interviewOpen = canGo("/interview");
  const next = useMemo(() => (ws ? nextAction(ws, jobs, fits, { ownerView, interviewOpen }) : null), [ws, jobs, fits, ownerView, interviewOpen]);
  if (!ws || !next) return <Loading />;

  const today = dayKey();
  const name = firstName(ws);
  // Steps on a locked page (Interview, Community for students) are left out, so the card can always be finished.
  const steps = gettingStarted(ws).filter((s) => canGo(s.link));
  const doneSteps = steps.filter((s) => s.done).length;
  const current = steps.find((s) => !s.done);
  const from = since || new Date(Date.now() - 7 * 864e5).toISOString();
  const newJobs = jobs.filter((j) => (j.foundAt || "") > from && !ws.hiddenJobIds.includes(j.id) && !fits[j.id]?.excluded && fits[j.id]?.regionMatch !== false).length;
  const deadlines = ws.calendar.filter((x) => x.kind === "Deadline" && (daysFrom(x.date) ?? -1) >= 0 && (daysFrom(x.date) ?? 99) <= 7).length;
  const pending = ws.applications.filter((a) => a.changes.some((x) => x.status === "pending")).length;
  const line = remyLine({ day: today, hour: new Date().getHours(), interviewSoon: !!next.interview, cheer: false, done: doneSteps, total: steps.length, newJobs, deadlines, pending });

  const days = streakDays(ws);
  const streak = dailyStreak(days);
  const dots = weekDots(days);
  const roundDone = (["openings", "role", "forecast"] as const).every((k) => ws.game?.days?.[today]?.includes(k));
  // Owner view only, like the website ({ownerView && <RemyOffer />} in client/src/App.tsx): /api/remy/act is owners-only too.
  const offer = ownerView && !simple ? offerFor(remyOffers(ws, today, new Date().getHours(), { interview: interviewOpen }).filter((o) => !gone.includes(o.id)), "/") : undefined;

  const todos = ws.tasks.filter((t) => !t.done || doneNow.includes(t.id)).sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999")).slice(0, ownerView ? 6 : 3);
  // Coming up (web #877, Dec 12): calendar entries for the next three weeks sit with the to-dos, soonest first. It said
  // "Nothing due yet" with a deadline 3 days out, because it only read to-dos.
  const upcoming = ws.calendar.filter((x) => (daysFrom(x.date) ?? -1) >= 0 && (daysFrom(x.date) ?? 99) <= 21 && !ws.tasks.some((t) => t.title === x.title)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const coming = [...upcoming.map((x) => ({ key: x.id, at: x.date, cal: x as CalItem | undefined, task: undefined as Task | undefined })), ...todos.map((t) => ({ key: t.id, at: t.due || "9999", cal: undefined, task: t }))].sort((a, b) => a.at.localeCompare(b.at)).slice(0, ownerView ? 6 : 3);
  const inPlay = ws.tracker.filter((x) => !["Saved", "Rejected", "Withdrawn"].includes(x.status)).length;
  // New openings only: one already kept or passed is in Jobs, not "for you" again. Most matched skills first, like the website.
  const fresh = visibleJobs(ws, jobs, fits).filter((j) => !ws.savedJobIds.includes(j.id) && !ws.jobFeedback?.[j.id]);
  const top = [...fresh].sort((a, b) => (fits[b.id]?.matched?.length || 0) - (fits[a.id]?.matched?.length || 0)).slice(0, 3);

  const onRefresh = async () => { setRefreshing(true); await Promise.all([refreshAll(), reload()]); setRefreshing(false); };
  const run = async (f: () => Promise<void>) => { setErr(""); try { await f(); } catch (e: any) { setErr(e.message); } };
  const toggle = (t: Task) => run(async () => {
    if (!t.done) { success(); setDoneNow((d) => [...d, t.id]); setTimeout(() => setDoneNow((d) => d.filter((x) => x !== t.id)), 1500); }
    setWs(await api<Workspace>("PATCH", `/api/tasks/${t.id}`, { done: !t.done }));
  });
  // The interview prep plan: three to-dos due on the interview day (the website's addPrep).
  const addPrep = () => run(async () => {
    const iv = next.interview!;
    const who = iv.title.replace(/^interview( with)?:?\s*/i, "");
    const prep = [
      [`Research ${who}: what they do, recent news, the team`, "Ten minutes of reading gives you a better question to ask at the end."],
      ["Pick two true stories from your resume for this role", "One about a challenge, one about a result. Say what you did, not just the team."],
      ["Test your setup: link, camera, mic, quiet spot", "Or plan your route and arrive 10 minutes early if it's in person."],
    ].filter(([t]) => !ws.tasks.some((x) => x.title === t)).map(([title, why]) => ({ id: "t" + Math.random().toString(36).slice(2, 10), title, why, due: iv.date, category: "Prepare" as const, done: false, source: "Interview prep" }));
    if (prep.length) { setWs(await api<Workspace>("PUT", "/api/ws/tasks", { value: [...prep, ...ws.tasks] })); success(); }
    router.navigate("/calendar"); // to-dos with a date show on Tracker's Calendar tab
  });
  const openNext = () => {
    if (next.interview) return addPrep();
    const base = next.link.split("?")[0];
    // A plan step with no page of its own: Remy helps with it in chat.
    if (!next.link || base === "/path") return askRemy(`Help me with this: ${next.title}`);
    if (base === "/opportunities") return openJobs(fresh.length ? "new" : "kept");
    go(next.link, next.cta);
  };
  const doOffer = () => run(async () => {
    if (!offer) return;
    setBusy(true);
    try {
      const w = await api<Workspace>("POST", "/api/remy/act", { action: offer.action, offerId: offer.id });
      setGone((g) => [...g, offer.id]); setWs(w); success();
      // "Let's fix them" starts the fixing (the website's startResumeFix in client/src/lib/remyDoes.ts): Resume opens
      // on Remy's fixes. Anything else he did shows in his chat, with Undo.
      const said = w.chat[w.chat.length - 1];
      if (said?.did?.some((d) => d.kind === "start" && d.ref === "resumeFix" && !d.undone)) return openResumeFix();
      router.push("/remy");
    } finally { setBusy(false); }
  });
  const notNow = () => { if (!offer) return; tap(); setGone((g) => [...g, offer.id]); saveSettings({ offersSeen: [...(ws.settings.offersSeen || []), offer.id].slice(-200) }).catch(() => {}); };
  const openJob = (j: Job) => { tap(); router.push({ pathname: "/job", params: { id: j.id } }); };

  const check = (t: Task) => (
    <Pressable testID="checkbox-task" accessibilityRole="checkbox" accessibilityState={{ checked: t.done }} accessibilityLabel={`Mark ${t.title} done`} onPress={() => toggle(t)} hitSlop={10}
      style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: t.done ? c.fox : c.line, backgroundColor: t.done ? c.fox : "transparent", alignItems: "center", justifyContent: "center" }}>
      {t.done && <Icon name="check" size={14} color={c.onFox} strokeWidth={3} />}
    </Pressable>
  );
  const dueChip = (d: string) => {
    const n = daysFrom(d);
    const late = n !== null && n < 0, close = n !== null && n <= 2;
    return <View style={{ borderRadius: radius.chip, paddingHorizontal: 9, height: 24, justifyContent: "center", backgroundColor: late ? c.errorBg : close ? c.foxSoft : c.surface2 }}><Text style={{ fontFamily: font.bold, fontSize: 12, color: late ? c.error : close ? c.foxDeep : c.mutedText }}>{late ? `Overdue · ${shortDate(d)}` : n === 0 ? "Today" : n === 1 ? "Tomorrow" : shortDate(d)}</Text></View>;
  };

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      {/* Remy reaches out first: one offer at most, with his face, a live dot and two answers. */}
      {offer && (
        <View testID="remy-offer" style={{ marginTop: 8, flexDirection: "row", gap: 12, backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1.5, borderColor: c.fox, padding: 14 }}>
          <Remy size={40} icon />
          <View style={{ flex: 1, gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: c.error }} /><T kind="label">Remy noticed something</T></View>
            <T>{offer.text}</T>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Button testID="button-offer-do" label={offer.label} onPress={doOffer} busy={busy} style={{ height: 40, paddingHorizontal: 14 }} />
              <Button testID="button-offer-not-now" kind="ghost" label="Not now" onPress={notNow} style={{ height: 40, paddingHorizontal: 14 }} />
            </View>
          </View>
        </View>
      )}

      {!offer && <PushAsk />}

      {/* The greeting (web #877, Dec 12): today's date, three real counts as ways in, the page's tools as labelled
          buttons, and "What did you do today?" as one line, instead of a big box mid-page. */}
      <PageHead area="home" eyebrow={new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} title={`${greeting()}${name ? `, ${name}` : ""}.`} sub={simple ? undefined : line}>
        <View testID="home-glance" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Glance testID="button-glance-dates" area="cal" icon="book" n={upcoming.filter((x) => (daysFrom(x.date) ?? 99) <= 7).length} label={upcoming.filter((x) => (daysFrom(x.date) ?? 99) <= 7).length === 1 ? "date this week" : "dates this week"} onPress={() => router.navigate("/calendar")} />
          <Glance testID="button-glance-new" area="jobs" icon="jobs" n={newJobs} label={newJobs === 1 ? "new opening" : "new openings"} onPress={() => openJobs("new")} />
          {!["hidden", "locked"].includes(access("tracker")) && <Glance testID="button-glance-apps" area="track" icon="trend" n={inPlay} label={inPlay === 1 ? "application in play" : "applications in play"} onPress={() => router.navigate({ pathname: "/calendar", params: { tab: "tracker" } } as any)} />}
        </View>
        {(access("knows") === "open" || access("brief") === "open") && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {access("knows") === "open" && <Button testID="button-home-knows-head" kind="ghost" icon="eye" label="What Remy knows" onPress={() => router.push("/account")} style={{ height: 40, paddingHorizontal: 12, backgroundColor: c.surface, flexGrow: 1 }} />}
          {access("brief") === "open" && <Button testID="button-home-brief-head" kind="ghost" icon="sun" label="Today's brief" onPress={() => router.push("/brief")} style={{ height: 40, paddingHorizontal: 12, backgroundColor: c.surface, flexGrow: 1 }} />}
        </View>}
        {access("log") === "open" && <LogCapture bar onLogged={(e) => router.navigate({ pathname: "/calendar", params: { tab: "log", log: e.id } } as any)} />}
      </PageHead>

      {/* The streak: flame (orange once today's round is done), the number, the last seven days, and today's round. */}
      {!simple && <Pressable testID="row-streak" onPress={() => { tap(); router.navigate("/path"); }} style={{ marginTop: 16, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12, backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, paddingVertical: 12, paddingHorizontal: 14 }}>
        <Icon name="flame" size={26} color={roundDone ? c.fox : c.faint} />
        <View style={{ flex: 1, gap: 5 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 15, color: c.ink }}>{streak.days ? `${streak.days} day streak` : "Start a streak today"}<Text style={{ fontFamily: font.body, color: c.mutedText }}>{streak.days && streak.days >= streak.best ? " · your best yet" : streak.best ? ` · best ${streak.best}` : ""}</Text></Text>
          <View style={{ flexDirection: "row", gap: 5 }} accessibilityLabel="The last seven days">
            {dots.map((d) => <View key={d.key} style={{ width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: d.status === "done" ? c.fox : d.status === "freeze" ? c.blueBg : c.surface2, borderWidth: d.status === "today" ? 1.5 : 0, borderColor: c.fox }}><Text style={{ fontFamily: font.bold, fontSize: 9, color: d.status === "done" ? c.onFox : c.mutedText }}>{d.label}</Text></View>)}
          </View>
        </View>
        <Button testID="button-todays-round" kind={roundDone ? "ghost" : "ink"} label={roundDone ? "Done for today" : "Today's round"} onPress={() => go("/path?play=1", "Today's round")} style={[{ height: 38, paddingHorizontal: 12 }, narrow && { flexBasis: "100%" }]} />
      </Pressable>}

      {/* Remy's one thing, content first (web #883): one slim row, a spark tile, the title in two lines at most, a
          one-line why, then the button. No face here: the Ask Remy button is the screen's one Remy (Dec 4). */}
      <View testID="card-one-thing" style={{ backgroundColor: mix(c.fox, 0.1, c.surface), borderRadius: radius.card, borderWidth: 1, borderColor: mix(c.fox, 0.25, c.line), padding: 14, marginTop: 14, gap: 12 }}>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
          <HueTile color={c.fox} icon="zap" size={34} />
          <View style={{ flex: 1, gap: 3 }}>
            <T kind="label" style={{ color: c.foxDeep }}>Your one thing</T>
            <Text numberOfLines={2} style={{ fontFamily: font.bold, fontSize: 17, lineHeight: 22, color: c.ink }}>{next.title}</Text>
            {!!next.why && <T kind="small" numberOfLines={1} style={{ color: c.ink }}>{next.why}</T>}
          </View>
        </View>
        <Button testID="button-next-action" label={next.cta} icon="arrow" onPress={openNext} style={{ height: 44 }} flex />
        {!!etaFor(next.link, !!next.interview) && <T kind="small" style={{ textAlign: "center", marginTop: -6 }}>{etaFor(next.link, !!next.interview)}</T>}
      </View>
      {/* Remy's log (the website's Home box): say what you did; Remy's read opens in Tracker. */}
      {/* Getting started: a compact five-part bar and the current step (the website lists all five). */}
      {current && (
        <Pressable testID="button-getting-started" onPress={() => go(current.link, current.label)} style={{ marginTop: 12, marginHorizontal: 4, gap: 6 }}>
          <View style={{ flexDirection: "row", gap: 4 }}>{steps.map((s, i) => <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: s.done ? c.fox : c.line }} />)}</View>
          <Text style={{ fontFamily: font.semi, fontSize: 13.5, color: c.mutedText }}>Getting started {doneSteps} of {steps.length} · <Text style={{ color: c.ink }}>{current.label}</Text></Text>
        </Pressable>
      )}
      {!!err && <T kind="small" style={{ color: c.error, marginTop: 10 }}>{err}</T>}
      <InsiderCard />

      <Sect title="Coming up" right={<Pressable testID="button-all-todos" hitSlop={8} onPress={() => { tap(); router.navigate("/calendar"); }}><Text style={{ fontFamily: font.bold, fontSize: 14, color: c.foxDeep }}>Tracker</Text></Pressable>} />
      <Group>
        {coming.length ? coming.map((x, i) => x.task
          ? <Row key={x.key} first={i === 0} title={x.task.title} sub={x.task.why || x.task.category} left={check(x.task)} right={x.task.due ? dueChip(x.task.due) : undefined} onPress={x.task.link ? () => go(x.task!.link!, x.task!.title) : undefined} testID="row-task" />
          : <Row key={x.key} first={i === 0} title={x.cal!.title} sub={`${x.cal!.kind}${x.cal!.time ? ` · ${clock(x.cal!.time)}` : ""}`} left={<DateTile date={x.cal!.date} kind={x.cal!.kind} />} right={dueChip(x.cal!.date)} onPress={() => { tap(); router.navigate("/calendar"); }} testID="button-home-cal" />)
          : <Row first title="Nothing due yet" sub="Deadlines and interviews you add show up here" subLines={2} left={<IconTile area="cal" icon="book" size={32} />} onPress={() => router.navigate("/calendar")} testID="button-home-quest" />}
      </Group>

      {top.length > 0 && <>
        <Sect title="Openings for you" right={<Pressable testID="button-all-openings" hitSlop={8} onPress={() => { tap(); openJobs(fresh.length ? "new" : "kept"); }}><Text style={{ fontFamily: font.bold, fontSize: 14, color: c.foxDeep }}>See all</Text></Pressable>} />
        <SeasonLine ws={ws} />
        <Group>
          {top.map((j, i) => {
            const n = fits[j.id]?.matched?.length || 0;
            // A real count of the posting's skills that are on the resume, never a score.
            return <Row key={j.id} first={i === 0} title={j.title} sub={[j.company, j.location].filter(Boolean).join(" · ")} left={<Logo company={j.company} url={j.applyUrl} size={36} />}
              right={n ? <Text style={{ fontFamily: font.semi, fontSize: 13, color: c.mutedText }}><Text style={{ fontFamily: font.display, fontSize: 16, color: c.ink }}>{n}</Text> {n === 1 ? "skill" : "skills"}</Text> : undefined}
              onPress={() => openJob(j)} testID="row-opening" />;
          })}
        </Group>
      </>}
      {/* "Did you apply?" / "Follow up?", one question at a time (the website's ApplyNudge). Under what's due and what's
          open (Dilan, Dec 12). */}
      <View style={{ marginTop: 12 }}><ApplyNudge /></View>
    </Screen>
  );
}

/** One of the greeting's three counts: a tinted chip in its area's hue that opens the place it counts. */
function Glance({ area, icon, n, label, onPress, testID }: { area: Area; icon: IconName; n: number; label: string; onPress: () => void; testID: string }) {
  const { c } = useTheme();
  const h = useHue(area);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${n} ${label}`} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36, paddingHorizontal: 11, borderRadius: 18, backgroundColor: mix(h, pressed ? 0.2 : 0.12, c.surface), borderWidth: 1, borderColor: mix(h, 0.25, c.line) })}>
      <Icon name={icon} size={15} color={h} />
      <Text style={{ fontFamily: font.semi, fontSize: 13.5, color: c.ink }}><Text style={{ fontFamily: font.bold }}>{n}</Text> {label}</Text>
    </Pressable>
  );
}

/** A calendar entry's day in Coming up: weekday over the date, in the kind's hue (deadlines orange, interviews teal). */
function DateTile({ date, kind }: { date: string; kind: CalItem["kind"] }) {
  const { c } = useTheme();
  const hue = useHue(kind === "Interview" ? "int" : kind === "Event" ? "people" : "cal");
  const h = kind === "Deadline" ? c.fox : hue;
  const d = new Date(date + "T12:00");
  return (
    <View style={{ width: 36, paddingVertical: 3, borderRadius: 10, alignItems: "center", backgroundColor: mix(h, 0.14, c.surface) }}>
      <Text style={{ fontFamily: font.bold, fontSize: 10, color: h, textTransform: "uppercase" }}>{d.toLocaleDateString("en-US", { weekday: "short" })}</Text>
      <Text style={{ fontFamily: font.display, fontSize: 15, color: c.ink }}>{d.getDate()}</Text>
    </View>
  );
}

/** When the student's field usually recruits interns, as one line at the top of Openings (web SeasonCard inline). */
function SeasonLine({ ws }: { ws: Workspace }) {
  const { c } = useTheme();
  const h = useHue("jobs");
  if (["trade", "apprenticeship", "high-school", "working", "military", "some-college"].includes(ws.profile.path || "")) return null;
  if (/certificate|apprentic|weld|hvac|plumb|electrician|cosmetolog|lineworker|cdl\b/i.test(`${ws.profile.major} ${ws.profile.targetRoles}`)) return null;
  const year = yearNumber(ws.profile.classYear || "");
  const s = seasonFor(ws.profile.targetRoles, undefined, year) || seasonFor([ws.profile.major, ws.profile.interests].join(" "), undefined, year);
  if (!s) return null;
  return (
    <View testID="season-card" style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: mix(h, 0.09, c.surface) }}>
      <Icon name="book" size={16} color={s.open ? c.gemGreen : h} />
      <Text style={{ flex: 1, fontFamily: font.body, fontSize: 13.5, lineHeight: 19, color: c.ink }}>
        <Text style={{ fontFamily: font.bold }}>{s.open ? `${s.label} internships are recruiting now.` : `${s.label} internships open in ${s.opens}.`}</Text> {s.forYear || `Usually ${s.window}.`}{" "}
        <Text testID="link-season-source" accessibilityRole="link" style={{ color: c.foxDeep, fontFamily: font.semi }} onPress={() => Linking.openURL(s.source).catch(() => {})}>Source</Text>
      </Text>
      {!s.open && <Pressable testID="button-season-go" hitSlop={8} onPress={() => { tap(); router.navigate("/resume"); }}><Text style={{ fontFamily: font.bold, fontSize: 13.5, color: c.foxDeep }}>Get ready</Text></Pressable>}
    </View>
  );
}
