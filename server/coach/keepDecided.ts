import type { Application, BulletChange, ResumeDoc } from "@shared/types";

/** A redo of a tailoring (e.g. after the draft-first questions) keeps every bullet the student already decided on:
 *  a change they accepted, kept their own for, or edited replaces the new suggestion for that bullet, and stays
 *  even when the new draft doesn't touch that bullet. Undecided suggestions are simply replaced. */
export function keepDecided(before: BulletChange[] | undefined, after: BulletChange[]): BulletChange[] {
  const decided = (before || []).filter((c) => c.status !== "pending" || c.edited);
  const byBullet = new Map(decided.map((c) => [c.bulletId, c]));
  const out = after.map((c) => byBullet.get(c.bulletId) ?? c);
  const used = new Set(out.map((c) => c.id));
  return [...out, ...decided.filter((c) => !used.has(c.id))];
}

/** The base resume changed (new upload, builder, or an edit): a tailored change is only kept while its line still reads
 *  exactly as it did when Remy drafted it. Otherwise the export would silently skip it (line gone) or overwrite the
 *  student's newer wording with a rewrite of the old line. `replaced` = a whole new base resume, which also flags every
 *  approved version for review; a plain edit flags only applications that lost a change. Returns how many were dropped. */
export function reconcileWithBase(apps: Application[], doc: ResumeDoc, why: string, replaced: boolean): number {
  const now = new Map(doc.sections.flatMap((s) => s.entries.flatMap((e) => e.bullets.map((b) => [b.id, b.text] as const))));
  let dropped = 0;
  for (const a of apps) {
    const keep = a.changes.filter((c) => now.get(c.bulletId) === c.original);
    const lost = a.changes.length - keep.length;
    a.changes = keep;
    dropped += lost;
    if ((replaced && a.versions.length) || (lost && a.generatedAt)) {
      a.staleReason = lost ? `${why} ${lost} suggested change${lost === 1 ? " was" : "s were"} for lines you've since changed or removed, so Remy took ${lost === 1 ? "it" : "them"} out. Tailor again to get suggestions for your new lines.` : `${why} Approved versions were kept as they were — regenerate if you want them to use the new resume.`;
    }
  }
  return dropped;
}
