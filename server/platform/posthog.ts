import type { Workspace } from "@shared/types";
// PostHog analytics for the website (client/src/lib/analytics.ts). The project key is public by design (it can only
// send events), so it has a default; set POSTHOG_KEY="" in Render to switch analytics off without a deploy of code.
// Default host is the PostHog managed proxy on our own domain (Cloudflare CNAME), so ad blockers don't drop events.
const DEFAULT_KEY = "phc_wkAVtzPkfCLrJbTHYLRQ6ZjvzEGF2ZkduR5kye2VEg4S";

export function posthogConfig(env: Record<string, string | undefined> = process.env): { key: string; host: string } | null {
  const key = env.POSTHOG_KEY ?? DEFAULT_KEY;
  return key ? { key, host: env.POSTHOG_HOST || "https://r.remyai.org" } : null;
}

/** Who an AI call is for (set per request in routes.ts route()); null = don't report (guests, Do Not Track). */
export type AiTracking = { distinctId: string; feature: string } | null;

/** One finished AI call as a PostHog LLM-analytics event. Numbers only: never the prompt or the answer (resumes). */
export function aiEvent(t: AiTracking, call: { model: string; provider: string; ms: number; usage?: any; streamed: boolean }) {
  if (!t) return null;
  const u = call.usage || {};
  return {
    event: "$ai_generation",
    distinct_id: t.distinctId,
    properties: {
      $ai_model: call.model, $ai_provider: call.provider, $ai_latency: call.ms / 1000, $ai_stream: call.streamed,
      $ai_input_tokens: u.prompt_tokens, $ai_output_tokens: u.completion_tokens,
      $ai_cache_read_input_tokens: u.prompt_tokens_details?.cached_tokens, $ai_reasoning_tokens: u.completion_tokens_details?.reasoning_tokens,
      $ai_total_cost_usd: typeof u.cost === "number" ? u.cost : undefined,
      $ai_span_name: t.feature, feature: t.feature,
    },
  };
}

/** Fire-and-forget send from the server; production only, so tests and local runs never report. */
export function capture(e: { event: string; distinct_id: string; properties: Record<string, unknown> } | null) {
  const cfg = posthogConfig();
  if (!e || !cfg || process.env.NODE_ENV !== "production") return;
  fetch(cfg.host + "/i/v0/e/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ api_key: cfg.key, ...e }), signal: AbortSignal.timeout(5000) }).catch(() => {});
}

// ---------- named moments (Dec 4 plan: https://claude.ai/artifact/4yrrQQAFVnoRN9Un3pnhQ7) ----------
// Routes become plain event names so funnels read "saved a job", not "PUT /api/ws/:section". Never content.
const ROUTE_EVENTS: Record<string, string> = {
  "POST /api/resume/upload": "resume_upload",
  "POST /api/import/profile": "profile_import",
  "POST /api/builder/save": "resume_build_save",
  "POST /api/resume/story": "story_to_bullets",
  "POST /api/jobs/discover": "jobs_search",
  "POST /api/jobs/import": "job_import",
  "PUT /api/jobs/:id/interest": "job_rate",
  "POST /api/applications/:id/generate": "application_tailor",
  "POST /api/ai/outreach": "outreach_draft",
  "POST /api/ai/plan": "plan_make",
  "POST /api/ai/chat": "remy_ask",
  "POST /api/remy/ask": "remy_ask",
  "POST /api/interviews": "interview_start",
  "POST /api/feedback": "feedback_send",
};
// ws.steps (shared/progress.ts) already records each real career step once; each new one is a moment.
const STEP_EVENTS: Record<string, string> = { save: "job_save", start: "application_create", approve: "application_approve", outreach: "outreach_ready", resume: "resume_ready", task: "task_done" };

/** The parts of a workspace a request can move forward, read before and after it. */
export type Progress = { steps: number; setupStep: number; setupDone: boolean; exploring: boolean };
export const progressOf = (ws: Workspace): Progress => ({ steps: ws.steps?.length || 0, setupStep: ws.onboarding?.step || 0, setupDone: !!ws.onboarding?.done, exploring: !!ws.onboarding?.exploring });

/** Broad field only (never the major itself), so charts can split by it without naming anyone. */
export function fieldGroup(major: string): string {
  const m = major.toLowerCase();
  if (!m.trim()) return "not set";
  const groups: [string, RegExp][] = [
    ["Computer science", /comput|software|data sci|informat|cyber|\bit\b|\bcs\b/],
    ["Engineering", /engineer/],
    ["Business", /business|financ|account|market|manage|econ|supply|entrepren|\bbis\b|real estate/],
    ["Health", /nurs|health|pre-?med|medic|kinesi|pharm|nutrit|dent|therap|public health/],
    ["Science", /biolog|chemist|physic|math|statist|neuro|environment|geolog|science/],
    ["Education", /educat|teach/],
    ["Social science", /psych|sociol|politic|criminal|anthrop|international|government|social/],
    ["Arts & communication", /art|design|music|film|journal|communic|english|histor|philos|languag|theat|media|writ/],
    ["Undecided", /undecid|undeclar|explor/],
  ];
  return groups.find(([, re]) => re.test(m))?.[0] || "Other";
}

/** Facts PostHog keeps on the person (no name, email or resume text), refreshed with every moment. */
export function personFacts(ws: Workspace, owner: boolean): Record<string, unknown> {
  return {
    owner, school_year: ws.profile?.classYear || "not set", path: ws.profile?.path || "not set", field_group: fieldGroup(ws.profile?.major || ""),
    has_resume: !!ws.resume, setup_done: !!ws.onboarding?.done, jobs_saved_count: ws.savedJobIds?.length || 0, applications_count: ws.applications?.length || 0,
  };
}

/** The moments one finished request produced: its route's name, new career steps, and setup progress. */
export function momentsOf(method: string, routePath: string, before: Progress, ws: Workspace, extra: { section?: string } = {}): { event: string; properties: Record<string, unknown> }[] {
  const out: { event: string; properties: Record<string, unknown> }[] = [];
  const named = ROUTE_EVENTS[`${method} ${routePath}`];
  if (named) out.push({ event: named, properties: {} });
  for (const s of (ws.steps || []).slice(before.steps)) if (STEP_EVENTS[s.kind]) out.push({ event: STEP_EVENTS[s.kind], properties: {} });
  const now = progressOf(ws);
  if (extra.section === "onboarding") {
    if (now.setupStep > before.setupStep) out.push({ event: "setup_step_complete", properties: { step: before.setupStep } });
    if (now.setupDone && !before.setupDone) out.push({ event: "setup_complete", properties: { focus: ws.onboarding?.focus || "none" } });
    if (now.exploring && !before.exploring) out.push({ event: "explore_without_resume_start", properties: {} });
  }
  return out;
}

/** Signed in for the first time (signup_complete) or again (login). method: google, linkedin, email_code. */
export function signinEvent(userId: string, fresh: boolean, method: string, headers: { dnt?: string; gpc?: string }) {
  if (headers.dnt === "1" || headers.gpc === "1") return null;
  const now = new Date().toISOString();
  return { event: fresh ? "signup_complete" : "login", distinct_id: userId, properties: { method, ...(fresh ? { $set_once: { signup_date: now.slice(0, 10), signup_method: method } } : {}) } };
}

/** "Delete my account" also deletes the student's PostHog person, events and replays. Needs a personal API key with
 *  person:write (POSTHOG_PERSONAL_KEY in the DigitalOcean settings); without it nothing is sent and we log it. */
export async function deletePosthogPerson(userIds: string[], env: Record<string, string | undefined> = process.env, send: typeof fetch = fetch): Promise<"sent" | "no-key" | "failed" | "skipped"> {
  if (env.NODE_ENV !== "production") return "skipped";
  const key = env.POSTHOG_PERSONAL_KEY;
  if (!key) { console.warn("posthog: account deleted but POSTHOG_PERSONAL_KEY isn't set, so its analytics stay"); return "no-key"; }
  const app = env.POSTHOG_APP_HOST || "https://us.posthog.com", project = env.POSTHOG_PROJECT_ID || "758687";
  try {
    const r = await send(`${app}/api/projects/${project}/persons/bulk_delete/`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ distinct_ids: userIds, delete_events: true, delete_recordings: true }), signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) { console.warn("posthog: person delete failed", r.status); return "failed"; }
    return "sent";
  } catch (e: any) { console.warn("posthog: person delete failed", e?.message); return "failed"; }
}
