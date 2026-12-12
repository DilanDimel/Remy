// Student Event Graph (Dec 12 proposal): append-only rows for what the workspace doesn't already record. Writers call
// logEvent and never wait on it or fail because of it. shared/knows.ts turns these plus the workspace into a timeline.
import type { TimelineItem } from "@shared/knows";
import { q } from "./sql";

export function logEvent(userId: string, kind: string, source: string, text = "", data?: Record<string, unknown>) {
  if (!userId) return;
  q("INSERT INTO student_events (user_id, kind, source, text, data) VALUES ($1, $2, $3, $4, $5)", [userId, kind.slice(0, 60), source.slice(0, 60), text.slice(0, 300), data ? JSON.stringify(data) : null])
    .catch(() => {}); // no table yet (tests, first boot): the event is skipped, never the request
}

export async function eventsFor(userId: string, limit = 200): Promise<TimelineItem[]> {
  const rows = await q("SELECT at, kind, source, text FROM student_events WHERE user_id = $1 ORDER BY at DESC LIMIT $2", [userId, limit]).catch(() => []);
  return rows.map((r: any) => ({ at: new Date(r.at).toISOString(), kind: String(r.kind), source: String(r.source), text: String(r.text) }));
}
