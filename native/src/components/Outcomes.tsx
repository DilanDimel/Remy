// Outcome graph and ghost predictor in the app (owners first, Dec 12, key "outcomes"): the website's
// client/src/components/Outcomes.tsx in native form. Wording and rules come from shared/outcomes.ts.
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { companyLine, postingLine, similarOpenings, usualWait, waitLine, type PublicOutcomes } from "@shared/outcomes";
import type { UsualWait } from "@shared/followUp";
import type { Job, TrackItem, Workspace } from "@shared/types";
import { Card, T, tap } from "@/components/ui";
import { api } from "@/lib/api";
import { useJobs } from "@/lib/jobs";
import { useAccess } from "@/lib/session";
import { font, useTheme } from "@/lib/theme";

let outcomes: PublicOutcomes | null = null;
let loading: Promise<void> | null = null;
const ages = new Map<string, number | null>();

function useOutcomes(): PublicOutcomes | null {
  const open = useAccess()("outcomes") === "open";
  const [, bump] = useState(0);
  useEffect(() => {
    if (!open || outcomes) return;
    loading ||= api<PublicOutcomes>("GET", "/api/outcomes").then((o) => { outcomes = o; }, () => { loading = null; });
    loading.then(() => bump((n) => n + 1));
  }, [open]);
  return open ? outcomes : null;
}

/** For follow-up dates: the usual wait at each company, or undefined while closed or loading (the standard 8 days). */
export function useUsualWait(): UsualWait | undefined {
  const o = useOutcomes();
  return useMemo(() => (o ? (t: TrackItem) => usualWait(t, o) : undefined), [o]);
}

/** Tracker detail: the usual wait at this company, and once it has passed, a nudge and three similar open roles. */
export function WaitCard({ t, ws }: { t: TrackItem; ws: Workspace }) {
  const { c } = useTheme();
  const { jobs } = useJobs();
  const w = waitLine(t, useOutcomes());
  if (!w) return null;
  const like = w.past ? similarOpenings(t, jobs || [], ws) : [];
  return (
    <Card testID="track-wait" style={{ gap: 4 }}>
      <Text style={{ fontFamily: font.bold, fontSize: 14, color: w.past ? c.fox : c.ink }}>{w.past ? `Past the usual ${w.usual} days` : `Usually answers within ${w.usual} days`}</Text>
      <T kind="small">{w.text}</T>
      {like.length > 0 && <View style={{ gap: 8, marginTop: 8 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 14, color: c.ink }}>{like.length === 1 ? "A similar opening" : `${like.length} similar openings`} you could apply to now</Text>
        {like.map((j) => (
          <Pressable key={j.id} testID="button-wait-similar" accessibilityRole="link" hitSlop={6} style={{ minHeight: 44, justifyContent: "center" }} onPress={() => { tap(); router.push({ pathname: "/job", params: { id: j.id } }); }}>
            <Text style={{ fontFamily: font.bold, fontSize: 14, color: c.fox }}>{j.title}</Text>
            <T kind="small">{j.company}{j.location ? ` · ${j.location}` : ""}</T>
          </Pressable>
        ))}
      </View>}
    </Card>
  );
}

/** Job screen: how long the posting has been up, and how students on Remy fared at the company. */
export function JobOutcomes({ j }: { j: Job }) {
  const open = useAccess()("outcomes") === "open";
  const o = useOutcomes();
  const url = (j.sourceUrl || j.applyUrl || "").trim();
  const [, bump] = useState(0);
  useEffect(() => {
    if (!open || !url || ages.has(url)) return;
    api<{ days: Record<string, number> }>("POST", "/api/outcomes/postings", { urls: [url] })
      .then((r) => { ages.set(url, r.days[url] ?? null); bump((n) => n + 1); }, () => {});
  }, [open, url]);
  if (!open) return null;
  const lines = [postingLine(ages.get(url)), companyLine(j.company, o)].filter((x): x is string => !!x);
  if (!lines.length) return null;
  return <Card testID="job-outcomes" style={{ gap: 6 }}>{lines.map((l) => <T key={l} kind="small">{l}</T>)}</Card>;
}
