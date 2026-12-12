// What Remy searches openings for, as the student confirmed it (Simpler Remy, Dec 3, owners first; Julio's 90-day paper:
// "rank against confirmed preferences first"). Shown as chips on Jobs and checked once in setup, website and app.
import type { ResumeDoc, Workspace } from "./types";

export type SearchChip = { key: "major" | "roles" | "types" | "regions"; label: string; missing?: boolean };

const notFourYear = (ws: Workspace) => !!ws.profile.path && !["four-year", "graduated"].includes(ws.profile.path);

/** The chips, in the order Remy weighs them. A missing major is its own chip so the student sees why matches look off. */
export function searchFor(ws: Workspace): SearchChip[] {
  const p = ws.profile, out: SearchChip[] = [];
  if (p.major.trim()) out.push({ key: "major", label: p.major.trim() });
  else if (!notFourYear(ws)) out.push({ key: "major", label: "Add your major", missing: true });
  if (p.targetRoles.trim()) out.push({ key: "roles", label: p.targetRoles.trim() });
  if (p.opportunityTypes.trim()) out.push({ key: "types", label: p.opportunityTypes.trim() });
  out.push(p.regions.trim() ? { key: "regions", label: p.regions.trim() } : { key: "regions", label: "Anywhere" });
  return out.map((c) => ({ ...c, label: c.label.length > 48 ? c.label.slice(0, 46).trimEnd() + "…" : c.label }));
}

/** The degree line as written in the student's file (the education entry that names a degree), for "Is this you?". */
export function degreeLine(doc?: ResumeDoc): string {
  const edu = (doc?.sections || []).filter((s) => /educ|academ|school/i.test(s.heading)).flatMap((s) => s.entries);
  const e = edu.find((x) => /\b(b\.?\s?[as]\.?|bachelor|bba|bfa|bsn|associate|master|m\.?[sa]\.?|mba|major|degree|minor)\b/i.test(x.role)) || edu[0];
  return e ? [e.role, e.org].filter(Boolean).join(", ") : "";
}

/** Setup's degree check needs an answer before "Looks right" (four-year path or not asked yet). */
export const needsMajor = (ws: Workspace) => !notFourYear(ws) && !ws.profile.major.trim();
