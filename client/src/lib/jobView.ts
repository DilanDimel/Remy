// How a job's Details open on desktop (owners, Dec 3): a panel beside the list (default), summary-first inside the card,
// or a page of its own. Dilan wants the panel as the default to test, with the other two to pick. Kept per device.
export const JOB_VIEWS = [["panel", "Side panel"], ["card", "In the card"], ["page", "Full page"]] as const;
export type JobView = (typeof JOB_VIEWS)[number][0];
const KEY = "remy.jobview";
export function getJobView(): JobView {
  try { const v = localStorage.getItem(KEY); return JOB_VIEWS.some(([k]) => k === v) ? v as JobView : "panel"; } catch { return "panel"; }
}
export function setJobView(v: JobView) { try { localStorage.setItem(KEY, v); } catch { /* private window: this visit only */ } }
