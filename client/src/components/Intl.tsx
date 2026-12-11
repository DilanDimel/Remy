// Owners (Dec 11, competitor gap 4): international student mode. Shown only to students on F-1 (now or needing
// sponsorship later): each employer's H-1B filing history on jobs, a "Sponsored visas before" filter, and the visa
// guide on My Path. Guide text and dates live in shared/intl.ts; the employer data in server/intl/sponsors.ts.
import { useEffect, useState } from "react";
import { INTL_GUIDE, needsVisaHelp } from "@shared/intl";
import type { Job } from "@shared/types";
import { api, useStore } from "../lib/store";
import { useAccess } from "./ComingSoon";

export type Sponsor = { name: string; filings: number; lastYear: number; firstYear: number } | null;
const cache = new Map<string, Sponsor>();
let source = "";

/** International student mode is on for this student. */
export function useVisaMode() {
  const { ws } = useStore();
  return useAccess()("intl") === "open" && needsVisaHelp(ws?.profile.workAuth);
}

/** Each company's H-1B filing history, looked up once per company. */
export function useSponsors(companies: string[]) {
  const [, bump] = useState(0);
  const want = [...new Set(companies.filter((c) => c && !cache.has(c)))].slice(0, 600);
  const key = want.join("|");
  useEffect(() => {
    if (!want.length) return;
    api<{ sponsors: Record<string, Sponsor>; source: string }>("POST", "/api/intl/sponsors", { companies: want })
      .then((r) => { source = r.source; for (const c of want) cache.set(c, r.sponsors[c] ?? null); bump((n) => n + 1); }, () => {});
  }, [key]);
  return (company: string): Sponsor | undefined => cache.get(company);
}

const n = (x: number) => x.toLocaleString("en-US");

/** On a job's "What they ask for": has this employer filed for H-1B visas before? */
export function VisaHistory({ j }: { j: Job }) {
  const on = useVisaMode();
  const get = useSponsors(on ? [j.company] : []);
  if (!on) return null;
  const s = get(j.company);
  if (s === undefined) return null;
  return (
    <div className="visa-hist" data-testid="visa-history">
      <span className="jd-sub">Visa sponsorship history</span>
      {s ? <p className="small"><b>{s.name}</b> filed {n(s.filings)} H-1B work-visa applications from {s.firstYear} to {s.lastYear}. Past filings don't promise this role will sponsor, so ask the recruiter.</p>
        : <p className="small">Remy found no H-1B filings under “{j.company}”. Smaller and newer employers may still sponsor, so ask the recruiter. Universities and research groups can hire any time of year.</p>}
      <span className="xs muted">Filings with the US Department of Labor, a step before the visa. {source || "DOL data via h1b.report (CC BY 4.0)"}</span>
    </div>
  );
}

/** My Path: the visa guide, one line each, open for the details. */
export function IntlGuide() {
  if (!useVisaMode()) return null;
  return (
    <section className="card mp-card" aria-labelledby="intl-h" data-testid="intl-guide">
      <div className="mp-ch"><h2 id="intl-h">Working in the US on a student visa</h2><span className="mp-meta">Confirm with your school's DSO</span></div>
      <p className="mp-lead">The rules that decide which internships and jobs you can take, and when. Your dates above include them.</p>
      <div className="jd-secs intl-secs">{INTL_GUIDE.map((g) => (
        <details key={g.id} data-testid={`intl-${g.id}`}><summary><b>{g.title}</b></summary>
          <p className="small">{g.body}</p><a className="xs muted" href={g.source} target="_blank" rel="noreferrer">Source</a>
        </details>
      ))}</div>
    </section>
  );
}
