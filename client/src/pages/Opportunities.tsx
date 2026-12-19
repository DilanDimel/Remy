import { createContext, useContext, useEffect, useRef, useState, Fragment } from "react";
import { foundWhen, matchesSearch } from "@shared/jobSearch";
import { createPortal, flushSync } from "react-dom";
import { useAccess, useCanGo } from "../components/ComingSoon";
import { searchFor } from "@shared/searchFor";
import { dreamWithoutOpenings } from "@shared/org";
import { decodeEntities, eligibilityRules, postingField, postingLines, postingUrl, quotesBySentence } from "@shared/postingText";
import { jobPay } from "@shared/pay";
import { degreeNeed } from "@shared/degree";
import { authKind } from "@shared/workAuth";
import { ArrowDown, ArrowUp, ArrowRight, ArrowUpRight, Bookmark, BookmarkCheck, CalendarPlus, Check, X, ChevronDown, ChevronUp, Link2, MapPin, Mic, RefreshCw, Search, Sparkles, Trash2, Briefcase } from "lucide-react";
import { openingRanker, reasonLine } from "@shared/order";
import type { Job, JobCheck, JobFit, JobRanking, Workspace } from "@shared/types";
import { api, daysUntil, fmtDate, rid, useDraft, useOwnerView, useOwnersOnly, useStore } from "../lib/store";
import { ApplyLink } from "../components/ApplyLink";
import { go } from "../lib/router";
import { kindLabel, reloadJobs, sameOrg, shortPlace, useJobs } from "../lib/jobs";
import { OP_TYPES, opLabel, opType as readType, type OpType } from "@shared/opportunityType";
import { shortTitle } from "@shared/org";
import { screeningFor } from "@shared/screening";
import { postingSkills, skillsIn } from "@shared/requirements";
import { isRoleOpening } from "@shared/roleMatch";
import { Empty, Modal, Remy, RemyNext, Spinner, StatusChip, WorkingSteps, AreaTile } from "../components/common";
import { MID_QUERY, SPANNED_QUERY, useIsMobile, useMedia } from "../hooks/use-mobile";
import { getJobView, type JobView } from "../lib/jobView";
import { OrgLogo } from "../components/OrgLogo";
import { JobPeople, peopleCount, useJobPeople } from "../components/JobPeople";
import { useSponsors, useVisaMode, VisaHistory } from "../components/Intl";
import { KeepRound, KeepRoundStart, roundOf, useKeepRound } from "../components/KeepRound";
import { JobOutcomes } from "../components/Outcomes";
import { TryNewSwitch, useTryNew } from "../components/TryNew";

type Kind = "all" | "jobs" | OpType;
// The opening that's open: a phone's bottom sheet, or the right-hand pane on an open foldable or small tablet. One shared
// pick, so folding or unfolding the phone keeps the same job open (foldables, Nov 28).
type Pick = { id: string | null; set: (id: string | null) => void; pane: HTMLElement | null; shown?: string };
const PickCtx = createContext<Pick | null>(null);
// Owners on a computer (Dec 3): how Details opens (lib/jobView.ts). Panel: the job beside a short list; card: summary first
// inside the card; page: a page of its own. `next` is the job after this one, so Pass moves the panel along.
type Panel = { mode: JobView; id: string | null; set: (id: string | null) => void; next: (id: string) => string | null };
const PanelCtx = createContext<Panel | null>(null);
// Opening, switching or closing the side panel swaps the list between full cards and short rows (Dilan, Dec 8: "the
// transition looks weird"). The job you clicked stays where it was on screen instead of jumping (on close it landed a page
// below). Where the browser can (View Transitions, full motion tier only), each card on screen shrinks into its row and the
// panel slides in; on lite/still motion or older browsers the list simply swaps in place.
function swapPanel(anchorId: string | null, change: () => void) {
  const find = () => (anchorId ? document.getElementById("job-" + anchorId) : null);
  const was = find()?.getBoundingClientRect().top;
  const hold = () => {
    const el = find();
    if (!el || was === undefined) return;
    let box: HTMLElement | null = el.parentElement;
    while (box && !(/(auto|scroll)/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight)) box = box.parentElement;
    // A few passes: page zoom (Night look) makes screen pixels and scroll pixels differ slightly.
    for (let i = 0, d = 2; i < 4 && Math.abs(d) > 1; i++) { d = el.getBoundingClientRect().top - was; (box || document.scrollingElement!).scrollTop += d; }
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) el.scrollIntoView({ block: "center" });
  };
  const vt = (document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> } }).startViewTransition;
  if (!vt || document.documentElement.dataset.motion !== "full") { flushSync(change); hold(); return; }
  // Only what's on screen gets a name: each job's card and row share one. The job you clicked morphs from one into the
  // other; the rest fade out, then back in at their new places (never both at once, so no doubled text).
  let named: HTMLElement[] = [];
  const name = (on: boolean) => {
    named.forEach((e) => { e.style.viewTransitionName = ""; e.style.removeProperty("view-transition-class"); });
    named = [];
    if (!on) return;
    const aside = document.querySelector<HTMLElement>(".job-panel");
    if (aside) { aside.style.viewTransitionName = "job-panel"; aside.style.animation = "none"; named.push(aside); }
    // Whole items only, inside the list's own scroll box: a name lifts an item out of that box's clipping.
    const list = document.querySelector<HTMLElement>(".op-cols > .stack");
    const box = list && list.scrollHeight > list.clientHeight && /(auto|scroll)/.test(getComputedStyle(list).overflowY) ? list.getBoundingClientRect() : null;
    const top = Math.max(0, box?.top ?? 0), bottom = Math.min(innerHeight, box?.bottom ?? innerHeight);
    document.querySelectorAll<HTMLElement>(".op-cols :is(.job-card, .job-row)[id^='job-']").forEach((e) => {
      const r = e.getBoundingClientRect();
      if (r.top >= top - 1 && r.bottom <= bottom + 1) { e.style.viewTransitionName = "jv-" + e.id.slice(4).replace(/[^\w-]/g, "_"); e.style.setProperty("view-transition-class", e.id === "job-" + anchorId ? "jv on" : "jv"); named.push(e); }
    });
  };
  name(true);
  document.documentElement.classList.add("job-vt");
  const t = vt.call(document, () => { name(false); flushSync(change); hold(); name(true); });
  t.ready.catch(() => {}); // dropped when the window resizes mid-move (router.ts): not an error
  t.finished.catch(() => {}).finally(() => { name(false); document.documentElement.classList.remove("job-vt"); });
}
// Campus jobs include student-worker jobs filed as internships ("Student Worker ... Internship"), for everyone.
// Each opening's kind is read from its posting text once, not again on every card and every filter pass (jobs here are
// replaced, never edited, when they reload).
const typeSeen = new WeakMap<Job, ReturnType<typeof readType>>();
const opType = (j: Job) => { let t = typeSeen.get(j); if (!t) { t = readType(j); typeSeen.set(j, t); } return t; };
const matchKind = (j: Job, k: Kind) => k === "all" || (k === "jobs" ? !["campus", "event"].includes(opType(j).type) : opType(j).type === k);

export default function Opportunities({ query }: { query: URLSearchParams }) {
  const { ws, setWs, run, toast } = useStore();
  const w = ws!;
  const owner = useOwnerView(); // tabs redesign (Nov 22), owners first
  const simple = useAccess()("simple") === "open";
  const roundOn = useKeepRound(); // Keep or Pass round (Dec 12 proposal #15), owners-only behind `keeppass`
  const everyone = useAccess()("everyone") === "open"; // "Where are you right now?" (owners first): no-degree-first order
  const pageName = simple ? "Jobs" : "Opportunities"; // Simpler Remy: same name as the menu
  const byType = useOwnerView(); // tabs per kind of opening (Nov 27): brand-new, owners in owner view only
  const { jobs, fits, interest, interestEnabled, needsProfile, refreshing, fieldEmployers } = useJobs();
  // Explore for now (owners first): without a resume, matches are rough (major, year, places), and say so.
  const rough = useAccess()("explore") === "open" && !w.resume;
  // Remy's employer list is mostly business, tech and engineering; for other fields it says so instead of blaming filters.
  // An undecided student has no field, so "few employers hire in your field" would be untrue for them.
  const noField = !w.profile.targetRoles.trim() && (!w.profile.major.trim() || /undecided|undeclared|not sure|exploring/i.test(w.profile.major));
  const fewInField = !noField && fieldEmployers !== undefined && fieldEmployers < 20;
  const field = w.profile.targetRoles || w.profile.major || "your field";
  const kind = (query.get("kind") as Kind) || "all";
  const focus = query.get("id");
  // Dual-screen phones opened flat use the same split: the list on the left screen, the opening on the right one.
  const spanned = useMedia(SPANNED_QUERY);
  const split = (useMedia(MID_QUERY) || spanned) && owner;
  const [pickId, setPickId] = useState<string | null>(focus);
  const [pane, setPane] = useState<HTMLElement | null>(null);
  // Both hooks run every render: a short-circuit skipped useMedia on phones and crashed resizing across the breakpoint.
  const mobile = useIsMobile(), mid = useMedia(MID_QUERY);
  const desk = !mobile && !mid;
  const jobView = byType && desk ? getJobView() : null;
  const [panelId, setPanelId] = useState<string | null>(jobView === "panel" ? focus : null);
  useEffect(() => { if (jobView === "panel" && focus) setPanelId(focus); }, [focus]);
  const pageId = jobView === "page" ? query.get("job") : null;
  // From My Path: only openings of that kind of job (same rule as the count there, shared/roleMatch.ts).
  const role = query.get("role") || "";
  // From Home's "New openings" / "Saved openings that closed": those cards come first.
  const show = query.get("show"), since = query.get("since") || "";
  const pinned = (j: Job) => show === "new" ? (j.foundAt || "") > since
    : show === "closed" ? (w.savedJobIds.includes(j.id) || w.applications.some((a) => a.jobId === j.id)) && !!j.checks?.[0] && j.checks[0].at > since && (j.checks[0].result === "closed-signal" || j.checks[0].httpStatus === 404 || j.checks[0].httpStatus === 410)
    : false;
  // Filters stay as the student left them (this browser only).
  const kept = (() => { try { return JSON.parse(localStorage.getItem("remy.opps") || "{}"); } catch { return {}; } })();
  const [savedOnly, setSavedOnly] = useState<boolean>(!!kept.savedOnly);
  const [q, setQ] = useState("");
  const [showImport, setShowImport] = useState(query.get("import") === "1");
  const tryNew = useTryNew(), [moreFilters, setMoreFilters] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const [showIneligible, setShowIneligible] = useState(false);
  // Owners (Dec 11): international students can keep only employers that have filed for H-1B visas before.
  const visa = useVisaMode();
  const [sponsoredOnly, setSponsoredOnly] = useState(false);
  const sponsor = useSponsors(visa ? (jobs || []).map((j) => j.company) : []);
  const regions = w.profile.regions.trim();
  // Not remembered: "Show all locations" lasts this visit, so the student's places always apply when they come back.
  const [myRegions, setMyRegions] = useState<boolean>(!!regions && !regions.split(/[,;/]+/).some((r) => /^\s*anywhere\b/i.test(r) && !/^\s*anywhere in (?!the\b|us\b|usa\b|u\.s|united|america)[a-z]+\s*$/i.test(r)));
  useEffect(() => { try { localStorage.setItem("remy.opps", JSON.stringify({ savedOnly })); } catch {} }, [savedOnly]);
  // "See kept" after a Keep (Demetre, Nov 24) lands here with ?kept=1.
  const keptLink = query.get("kept");
  useEffect(() => { if (keptLink) setSavedOnly(keptLink === "1"); }, [keptLink]);
  // The best 10 first, then 10 more at a time (99 cards were 40 phone screens long); a new search or filter starts over.
  const [shown, setShown] = useState(10);
  useEffect(() => { setShown(10); }, [kind, q, savedOnly, myRegions, showHidden, showIneligible, role, sponsoredOnly]);
  const setKind = (k: Kind) => go(`/opportunities?kind=${k}${role ? `&role=${encodeURIComponent(role)}` : ""}`);
  const [finding, setFinding] = useState(false);
  // Dream employers with nothing in the list: say so instead of staying silent. Only once the list has loaded
  // and no search is running, so it never claims "nothing" about openings that are still on their way.
  const dreams = (w.profile.dreamEmployers || "").split(/[,;]+/).map((x) => x.trim()).filter((x) => x.length > 1).slice(0, 5);
  const noDream = jobs && !refreshing && !finding && w.lastSearch?.at ? dreamWithoutOpenings(w.profile.dreamEmployers, jobs.map((j) => j.company)) : [];
  const discover = async () => {
    setFinding(true);
    const r = await run(() => api<{ added: number; reached: string[]; workspace: Workspace }>("POST", "/api/jobs/discover", {}));
    if (r) {
      setWs(r.workspace);
      await reloadJobs();
      toast(r.added ? `Found ${r.added} new opening${r.added > 1 ? "s" : ""} from ${r.reached.length} employer job boards` : fewInField ? `Checked ${r.reached.length} employer job boards. Remy reads few employers in ${field} yet, so import postings you find elsewhere and Remy will tailor your resume to them.` : `Checked ${r.reached.length} employer job boards: nothing new that fits you right now. Remy checks again by itself.`);
    }
    setFinding(false);
  };
  // The ordering itself lives in shared/order.ts (tested in server/order.test.ts).
  const { group, compare } = openingRanker(w, jobs || [], fits, interest, interestEnabled);
  const base = (jobs || [])
    .filter((j) => matchKind(j, kind))
    .filter((j) => (showHidden ? true : !w.hiddenJobIds.includes(j.id)))
    // From My Path the list is exactly what was counted there, so a remembered "Saved only" doesn't apply.
    .filter((j) => !savedOnly || !!role || w.savedJobIds.includes(j.id))
    .filter((j) => !q || matchesSearch(j, q))
    .filter((j) => !role || isRoleOpening(role, j))
    .filter((j) => !visa || !sponsoredOnly || !!sponsor(j.company));
  // Postings that definitely rule the student out are hidden; elsewhere-only ones too, if asked.
  // Owners (Nov 23 PM review): "All 21", 7 cards, "Hiding 10", "14 more outside DFW" didn't add up. With "Only where I
  // want to work" on, the tab counts and the hidden line count only your places, so cards + hidden = the tab count.
  // "Only where I want to work" means only there (Dilan, Nov 27): "Worth relocating for" shows once it's off.
  // A search looks everywhere Remy found openings, not only the student's places (Dec 10 walkthrough).
  const inArea = (j: { id: string }) => !myRegions || !!q.trim() || fits[j.id]?.regionMatch !== false;
  const ineligible = base.filter((j) => fits[j.id]?.excluded && (!owner || inArea(j)));
  // Outside the student's places with no reason from their relocation answer: behind the "N more" link.
  const elsewhere = base.filter((j) => !fits[j.id]?.excluded && fits[j.id]?.regionMatch === false);
  // Nothing in the student's places but some elsewhere (300-account test, Dec 5: 12 small-town students saw "Nothing
  // matches" above "25 more are outside"): the empty card says so and shows them, instead of a dead end.
  const onlyElsewhere = myRegions && elsewhere.length > 0 && kind !== "campus" && !q && !savedOnly && !role;
  const list = base
    .filter((j) => showIneligible || !fits[j.id]?.excluded)
    .filter(inArea)
    // The student's own places first, then "Worth relocating for" (their relocation answer), then other places (only
    // when they show all locations); pinned and ranked within each group, so a group never splits (skeptic review).
    .sort(compare(pinned))
    // "Show me jobs that don't require a degree first" (setup, owners first): a stable sort keeps the ranking inside each half.
    .sort((a, b) => everyone && w.profile.degreeFirst === "yes" ? Number(degreeNeed(a) === "required") - Number(degreeNeed(b) === "required") : 0);
  const visible = (jobs || []).filter((j) => !w.hiddenJobIds.includes(j.id) && !fits[j.id]?.excluded);
  // The tab counts follow "Show anyway" / "Show ones I'm not interested in", like the list under them (Nov 23).
  const counted = (jobs || []).filter((j) => (showHidden || !w.hiddenJobIds.includes(j.id)) && (showIneligible || !fits[j.id]?.excluded) && inArea(j));
  const rest = list; // Dilan Nov 22: no "Remy's pick" card on owner Opportunities, it was doing too much
  // The round takes every ranked opening the student could apply to in their places, whatever tab or search is on.
  const round = roundOn && jobs ? roundOf(w, (jobs || []).filter((j) => !fits[j.id]?.excluded && inArea(j)).sort(compare(pinned))) : null;
  if (round && query.get("round") === "1") return (
    <>
      <div className="page-head" data-hue="jobs" style={{ "--h": "var(--hue-jobs)" } as React.CSSProperties}><div><span className="eyebrow">{pageName}</span><h1><AreaTile hue="jobs"><Briefcase /></AreaTile><span className="title-plain">{pageName}</span></h1></div></div>
      <KeepRound jobs={round.jobs} fresh={round.fresh} fits={fits} />
    </>
  );
  const pageJob = pageId ? (jobs || []).find((j) => j.id === pageId) : undefined;
  if (pageJob) return <JobPage j={pageJob} fit={fits[pageJob.id]} moved={interest[pageJob.id]} canRate={interestEnabled} />;
  const panel: Panel | null = jobView ? { mode: jobView, id: panelId && rest.some((j) => j.id === panelId) ? panelId : null, set: (id) => swapPanel(id || panelId, () => setPanelId(id)), next: (id) => { const i = rest.findIndex((j) => j.id === id); return rest[i + 1]?.id ?? null; } } : null;
  // Only a job still in the list: switching tabs, "Hide them" or "Kept only" left the panel open on one that had gone (Dec 4).
  const panelJob = panel?.mode === "panel" && panelId ? rest.find((j) => j.id === panelId) : undefined;
  return (
    <>
      {needsProfile && <div className="notice" data-testid="needs-profile">{needsProfile}</div>}
      {rough && <div className="notice row-between" data-testid="notice-rough"><span><b>Rough matches</b>, picked by your major, year and the places you chose. Add your resume to see how your experience matches each role.</span><button className="btn btn-secondary btn-sm" onClick={() => go("/resume?tab=base")} data-testid="button-rough-add-resume">Add your resume</button></div>}
      {role && <div className="notice row-between" data-testid="role-filter"><span>Showing {list.length} <b>{role}</b> opening{list.length === 1 ? "" : "s"}, from My Path.</span><button className="btn btn-ghost btn-sm" onClick={() => go("/opportunities")}>Show all openings</button></div>}
      {refreshing && <div className="notice" data-testid="openings-refreshing"><Spinner /> Remy is checking employers' career sites for new openings that fit you. They'll appear here in a moment.</div>}
      <TryNewSwitch />
      {owner && <JobsSeg at={savedOnly ? "saved" : "for"} onSaved={setSavedOnly} />}
      <div className="page-head" data-hue="jobs" style={{ "--h": "var(--hue-jobs)" } as React.CSSProperties}>
        <div>
          <span className="eyebrow">{pageName}</span>
          <h1><span className="title-slogan">Openings worth your time.</span><AreaTile hue="jobs"><Briefcase /></AreaTile><span className="title-plain">{pageName}</span></h1>
          {owner ? (simple ? null : <OppLine visible={list} any={visible.length > 0} fits={fits} />) : <p className="hide-phone">Ranked for you: openings you're eligible for and that match your background come first.</p>}
          {(() => {
            // A quiet status line instead of a button to press: when Remy last looked, and what's new this week.
            const at = w.lastSearch?.at || w.openingsCheckedAt;
            if (!at || refreshing) return null;
            const h = Math.max(0, Math.round((Date.now() - Date.parse(at)) / 3600_000));
            const d = Math.round(h / 24);
            const ago = h < 1 ? "less than an hour ago" : h < 24 ? `${h}h ago` : `${d} day${d === 1 ? "" : "s"} ago`;
            const week = new Date(Date.now() - 7 * 864e5).toISOString();
            const fresh = (jobs || []).filter((j) => (j.foundAt || "") > week && !fits[j.id]?.excluded && fits[j.id]?.regionMatch !== false && !w.hiddenJobIds.includes(j.id)).length;
            return <p className="xs muted" data-testid="openings-status">Updated {ago}{fresh && !owner ? ` · ${fresh} new this week` : ""}<span className="opp-status-extra"> · Remy checks again by itself</span></p>;
          })()}
          <SearchFor />
        </div>
        <div className="row opp-actions">
          <button className="btn btn-secondary" onClick={discover} disabled={finding} data-testid="button-discover">{finding ? <Spinner /> : <Search size={16} />} {finding ? <><span className="hide-phone">Remy is checking job boards…</span><span className="opp-phone-only">Checking…</span></> : "Find more openings"}</button>
          <button className="btn btn-secondary" onClick={() => setShowImport((s) => !s)} data-testid="button-toggle-import"><Link2 size={16} /> <span className="hide-phone">Import a posting</span><span className="opp-phone-only">Import</span></button>
        </div>
      </div>
      {round && !role && <KeepRoundStart count={round.jobs.length} fresh={round.fresh} />}
      {/* Content first (Dilan, Dec 12): the next step was "tailor for the top opening", the same button the first card has. Keep or Pass stays the one notice. */}
      {owner && simple && !(round && !role) && <JobsNext list={list} fits={fits} />}
      {finding && <div className="notice small fade-up"><Remy size={28} mood="think" /><div className="stack-sm"><span>Remy is reading live job boards from employers that fit {w.profile.targetRoles || "your interests"}{w.profile.regions ? ` in ${w.profile.regions}` : ""}.</span><WorkingSteps steps={["Picking employers that fit you", "Reading their career sites", "Keeping internships and entry-level roles", "Ranking by how well they fit"]} every={3500} /></div></div>}
      {showImport && <ImportPanel onDone={() => setShowImport(false)} />}
      {tryNew && <button className="btn btn-secondary tn-filter" aria-expanded={moreFilters} onClick={() => setMoreFilters((v) => !v)} data-testid="button-more-filters">{moreFilters ? "Hide filters" : "Filters and search settings"}</button>}
      <div className="row-between opp-filters">
        <div className={"seg" + (byType ? " opp-types" : "")} role="group" aria-label="Category">
          {(byType
            // Brand-new (Nov 27), owners first: a tab per kind of opening (shared/opportunityType.ts), empty kinds left out.
            ? ([["all", "All", "All"], ...OP_TYPES.map((o) => [o.type, o.label, o.label])] as [Kind, string, string][]).filter(([k]) => k === "all" || k === kind || counted.some((j) => matchKind(j, k)))
            : ([["all", "All", "All"], ["jobs", "Jobs & internships", "Jobs"], ["campus", "Campus jobs", "Campus"], ["event", "Events", "Events"]] as [Kind, string, string][])).map(([k, l, short]) => (
            <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)} aria-label={l} data-testid={`filter-${k}`}><span className="opp-kind-long">{l}</span><span className="opp-kind-short" aria-hidden>{short}</span>{owner && <em className="op-n">{counted.filter((j) => matchKind(j, k)).length}</em>}</button>
          ))}
        </div>
        <div className="row">
          <input className="input opp-search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search openings" data-testid="input-search-jobs" />
          <label className={"row small" + (owner ? " hide-phone" : "")}><input type="checkbox" checked={savedOnly} onChange={(e) => setSavedOnly(e.target.checked)} data-testid="checkbox-saved-only" /> {owner ? `Kept only${w.savedJobIds.length ? ` (${w.savedJobIds.length})` : ""}` : "Saved only"}</label>
          {visa && <label className="row small"><input type="checkbox" checked={sponsoredOnly} onChange={(e) => setSponsoredOnly(e.target.checked)} data-testid="checkbox-sponsored" /> Sponsored visas before</label>}
          {regions && <label className="row small" title={`Your regions: ${regions}`}><input type="checkbox" checked={myRegions} onChange={(e) => setMyRegions(e.target.checked)} data-testid="checkbox-my-regions" /> {regions.length <= 28 ? `Only ${regions}` : "Only where I want to work"}</label>}
          {w.hiddenJobIds.length > 0 && <label className="row small"><input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} /> Show ones I'm not interested in</label>}
        </div>
      </div>
      {/* Dream employers at a glance (ranking council, Nov 19): how many openings each has right now; tap to see them. */}
      {dreams.length > 0 && w.lastSearch?.at && (
        <div className="row small" style={{ gap: 8, flexWrap: "wrap" }} data-testid="dream-row">
          <b>Your dream employers</b>
          {dreams.map((d) => { const n = (jobs || []).filter((j) => sameOrg(d, j.company) && !w.hiddenJobIds.includes(j.id)).length; return (
            <button key={d} className={"chip " + (n ? "chip-live" : "chip-plain")} disabled={!n} onClick={() => setQ(d)} title={n ? `Show ${d}'s openings` : "Remy checks their career site each time it searches"} data-testid="dream-chip">{d}<span className="dream-long"> · {n ? `${n} open` : "none open now"}</span><span className="dream-short" aria-hidden> · {n}</span></button>
          ); })}
          {noDream.length > 0 && <span className="xs muted">Found one yourself? <button className="btn btn-ghost btn-sm" onClick={() => setShowImport(true)}>Import it</button></span>}
        </div>
      )}
      {(ineligible.length > 0 || (myRegions && elsewhere.length > 0 && list.length > 0)) && (
        <div className="notice small" data-testid="notice-filtered">
          <div>
            {ineligible.length > 0 && <>{showIneligible ? "Showing" : "Hiding"} <strong>{ineligible.length}</strong> opening{ineligible.length > 1 ? "s" : ""} you can't apply to or that {ineligible.length > 1 ? "don't" : "doesn't"} fit your choices. <button className="btn btn-ghost btn-sm" onClick={() => setShowIneligible((v) => !v)} data-testid="button-toggle-ineligible">{showIneligible ? "Hide them" : "Show anyway"}</button></>}
            {myRegions && elsewhere.length > 0 && list.length > 0 && <div>{elsewhere.length} more {elsewhere.length > 1 ? "are" : "is"} outside {regions}. <button className="btn btn-ghost btn-sm" onClick={() => setMyRegions(false)}>Show all locations</button></div>}
            {!w.profile.classYear && !w.profile.graduation && <div>Add your class year in <a href="/accounts" style={{ fontWeight: 700 }}>Accounts</a> and Remy will check every opening's eligibility for you.</div>}
          </div>
        </div>
      )}
      {(() => { const listBlock = (!jobs ? <div className="stack">{[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 120 }} />)}</div> : list.length ? (
        (() => {
          // A link to one opening (?id=) shows the list down to it.
          const count = role ? rest.length : Math.max(shown, rest.findIndex((j) => j.id === focus) + 1); // from My Path: all of them
          return (
            <div className="stack">
              {rest.slice(0, count).map((j, i, shownList) => (
                <Fragment key={j.id}>
                  {/* Openings outside the student's places come after theirs, under a line saying why (their relocation answer). */}
                  {group(j) > 0 && (i === 0 || group(shownList[i - 1]) !== group(j)) && (
                    <div className="row small muted" style={{ gap: 8, margin: "6px 2px 0" }} data-testid={group(j) === 1 ? "worth-relocating" : "other-places"}><b style={{ color: "var(--text)" }}>{group(j) === 1 ? "Worth relocating for" : "Other places"}</b><span>outside {regions}</span></div>
                  )}
                  <JobCard j={j} fit={fits[j.id]} moved={interest[j.id]} canRate={interestEnabled} defaultOpen={focus === j.id} showPassed={showHidden} />
                </Fragment>
              ))}
              {rest.length > count && (
                <button className="btn btn-secondary" style={{ alignSelf: "center" }} onClick={() => {
                  setShown(count + 10);
                  // Keyboard users land on the first new card, not past it.
                  setTimeout(() => { const el = document.querySelectorAll<HTMLElement>(".job-card")[count]; if (el) { el.setAttribute("tabindex", "-1"); el.focus(); } }, 50);
                }} data-testid="button-show-more-jobs">
                  Show {Math.min(10, rest.length - count)} more <span className="muted">({rest.length - count} left)</span>
                </button>
              )}
            </div>
          );
        })()
      ) : (
        <div className="card" style={{ "--h": "var(--hue-jobs)" } as React.CSSProperties}>
          <Empty
            icon={<Search size={20} />}
            title={kind === "campus" ? "No campus jobs added yet" : onlyElsewhere ? `Nothing in ${regions} right now` : jobs.length ? "Nothing matches" : "No openings yet"}
            body={kind === "campus" ? "Campus jobs are posted on your school's career site (often Handshake), which requires your login. Copy a posting's text and import it here — Remy will pull out the requirements."
              : onlyElsewhere ? `Remy found ${elsewhere.length} opening${elsewhere.length > 1 ? "s" : ""} outside ${regions}. Have a look, or import a posting you found nearby.`
              : fewInField ? `Remy checks over 85,000 employers' career sites and found few ${field} openings that fit you right now. That's a gap in Remy, not in you. Import postings you find on Handshake, your career center or an employer's own site, and Remy will check your eligibility and tailor your resume to each one.`
              : jobs.length && (q || savedOnly || kind !== "all") ? `Nothing here matches ${q ? `"${q}"` : savedOnly ? "your saved openings" : "this filter"}. Clear the search or pick All to see everything Remy found.`
              : jobs.length ? nothingFits(w.profile) : "Remy searches employers' own career sites for openings that fit you. Run a search, or import a posting you found."}
            action={onlyElsewhere ? <button className="btn btn-primary" onClick={() => setMyRegions(false)} data-testid="button-show-elsewhere">Show {elsewhere.length} in other places</button>
              : kind !== "campus" && !jobs.length && !fewInField ? <button className="btn btn-primary" onClick={discover} disabled={finding}>{finding ? <Spinner /> : <Search size={16} />} {finding ? "Remy is checking job boards…" : "Find openings"}</button> : <button className="btn btn-secondary" onClick={() => setShowImport(true)}>Import a posting</button>}
          />
        </div>
      ));
        // Owners: the list beside a rail with their search counts and what closes soon; the season band closes the page.
        const pick: Pick = { id: pickId, set: setPickId, pane, shown: rest.some((j) => j.id === pickId) ? pickId! : rest[0]?.id };
        // Open foldables and small tablets: the list on the left, the opening you tapped on the right (Mockup 1, Nov 28).
        if (owner && panelJob) return <PanelCtx.Provider value={panel}><div className="op-cols op-panel"><div className="stack">{listBlock}<OppRail jobs={jobs || []} /></div><aside className="job-panel" aria-label={`${panelJob.company}: ${panelJob.title}`} data-testid="job-panel"><JobDetail key={panelJob.id} j={panelJob} fit={fits[panelJob.id]} moved={interest[panelJob.id]} canRate={interestEnabled} /></aside></div></PanelCtx.Provider>;
        if (owner && split) return <PickCtx.Provider value={pick}><div className="op-cols op-split"><div className="stack">{listBlock}<OppRail jobs={jobs || []} /></div><div className="op-pane" ref={setPane} data-testid="job-pane" /></div></PickCtx.Provider>;
        return <PanelCtx.Provider value={panel}><PickCtx.Provider value={pick}>{owner ? <><div className="op-cols"><div className="stack">{listBlock}</div><OppRail jobs={jobs || []} /></div></> : listBlock}</PickCtx.Provider></PanelCtx.Provider>; // season band lives on Home only (it showed on both, Nov 23 review)
      })()}
    </>
  );
}

/** Phones (Dilan, Nov 25): Jobs holds For you, Saved and Applied (the Progress page), like the phone app's Jobs tab. */
export function JobsSeg({ at, onSaved }: { at: "for" | "saved" | "applied"; onSaved?: (saved: boolean) => void }) {
  const w = useStore().ws!;
  // Simpler Remy: applications have their own Tracker tab, so Jobs holds only For you and Saved.
  const simple = useAccess()("simple") === "open";
  const trackerOpen = useCanGo()("/progress");
  if (simple && at === "applied") return null;
  const pick = (k: "for" | "saved" | "applied") => k === "applied" ? go("/progress") : onSaved ? onSaved(k === "saved") : go(`/opportunities?kept=${k === "saved" ? 1 : 0}`);
  return (
    <div className="seg jobs-seg" role="group" aria-label="Openings">
      {([["for", "For you", 0], ["saved", "Saved", w.savedJobIds.length], ["applied", "Applied", w.tracker.length]] as const).filter(([k]) => !((simple || !trackerOpen) && k === "applied")).map(([k, l, n]) => (
        <button key={k} aria-pressed={at === k} onClick={() => pick(k)} data-testid={`jobs-seg-${k}`}>{l}{n ? <em className="op-n">{n}</em> : null}</button>
      ))}
    </div>
  );
}

/** Owners: Remy's line under the title, from real counts (never a made-up number). */
// Counts what the filters show (Nov 23 review: "32 new, you qualify for 10" sat above 2 cards).
function OppLine({ visible, any, fits }: { visible: Job[]; any: boolean; fits: Record<string, JobFit> }) {
  const week = new Date(Date.now() - 7 * 864e5).toISOString();
  const fresh = visible.filter((j) => (j.foundAt || "") > week).length;
  const qualify = visible.filter((j) => fits[j.id]?.checked && fits[j.id]?.eligibility !== "unlikely" && !fits[j.id]?.closed).length;
  const soon = visible.map((j) => ({ j, d: daysUntil(j.deadline) })).filter((x) => x.d !== null && x.d >= 0 && x.d <= 14).sort((a, b) => a.d! - b.d!)[0];
  if (!visible.length) return <p className="op-say">{any ? "No openings match these filters." : "Remy is looking for openings that fit you."}</p>;
  return (
    <p className="op-say" data-testid="opp-line">
      <b>{fresh ? `${fresh} new this week.` : `${visible.length} opening${visible.length === 1 ? "" : "s"} ranked for you.`}</b>
      {qualify ? ` You qualify for ${qualify}.` : ""}
      {soon ? ` ${soon.j.company} closes ${soon.d === 0 ? "today" : soon.d === 1 ? "tomorrow" : `in ${soon.d} days`}.` : ""}
    </p>
  );
}

// Owners: a posting listing four cities reads "West Palm Beach, FL + 3 more" (hover shows them all).

/** One design (Dec 5): Jobs' "Remy's next step" is the best opening not tailored yet, with why it fits. Replaces the
 *  "N new this week" line under the title (OppLine), which moves to the count on the right. */
function JobsNext({ list, fits }: { list: Job[]; fits: Record<string, JobFit> }) {
  const { ws } = useStore();
  const [later, setLater] = useState<string[]>([]);
  const j = list.find((x) => x.kind !== "event" && fits[x.id]?.why && !fits[x.id]?.closed && !later.includes(x.id) && !ws!.applications.some((a) => a.jobId === x.id));
  if (!j) return null;
  const week = new Date(Date.now() - 7 * 864e5).toISOString();
  const fresh = list.filter((x) => (x.foundAt || "") > week).length;
  return <RemyNext testid="jobs-next" title={`Tailor your resume for ${j.title}`} why={fits[j.id]!.why} label={<>Tailor resume <ArrowRight size={16} /></>} onDo={() => go(`/resume?tab=tailor&job=${j.id}&go=1`)} onNotNow={() => setLater((x) => [...x, j.id])} count={fresh ? { n: `${fresh} new`, of: "this week" } : undefined} />;
}

/** Owners: where their search stands and the deadlines coming up, beside the list. */
function OppRail({ jobs }: { jobs: Job[] }) {
  const canGo = useCanGo();
  const { ws } = useStore();
  const w = ws!;
  const sent = w.tracker.filter((t) => !["Saved", "Withdrawn"].includes(t.status));
  const tiles: [string, number][] = [["Saved", w.savedJobIds.length], ["Tailored", w.applications.length], ["Applied", sent.length], ["Interview", sent.filter((t) => t.status === "Interview" || t.status === "Offer").length]];
  const soon = jobs.filter((j) => !w.hiddenJobIds.includes(j.id)).map((j) => ({ j, d: daysUntil(j.deadline) }))
    .filter((x) => x.d !== null && x.d >= 0 && x.d <= 30)
    .sort((a, b) => Number(w.savedJobIds.includes(b.j.id)) - Number(w.savedJobIds.includes(a.j.id)) || a.d! - b.d!).slice(0, 3);
  return (
    <aside className="op-rail" data-testid="opp-rail">
      <div className="op-card">
        <div className="op-ch"><h3>Your search</h3>{canGo("/progress") && <button className="op-link" onClick={() => go("/progress")} data-testid="button-rail-progress">Tracker →</button>}</div>
        <div className="op-stats" data-testid="opp-search-line">{tiles.map(([l, n]) => <span key={l}><b>{n}</b>{l}</span>)}</div>
      </div>
      <div className="op-card">
        <div className="op-ch"><h3>Closing soon</h3><button className="op-link" onClick={() => go("/calendar")} data-testid="button-rail-calendar">Calendar →</button></div>
        {soon.length ? <ul className="op-dl">{soon.map(({ j }) => (
          <li key={j.id}><span className="op-date"><small>{new Date(j.deadline.slice(0, 10) + "T12:00").toLocaleDateString("en-US", { month: "short" })}</small><b>{new Date(j.deadline.slice(0, 10) + "T12:00").getDate()}</b></span>
            <button onClick={() => go(`/opportunities?kind=all&id=${j.id}`)}><strong>{shortTitle(j.title, j.company)}</strong><span>{j.company}{w.savedJobIds.includes(j.id) ? " · saved" : ""}</span></button></li>
        ))}</ul> : <p className="small muted">No deadlines in the next 30 days. Remy adds them here as openings post dates.</p>}
      </div>
    </aside>
  );
}

/** Why a student might see nothing, from what they told Remy, and what to try next. */
function nothingFits(p: Workspace["profile"]) {
  const tips = [
    /first|fresh|soph/i.test(p.classYear) && !/program|insight/i.test(p.opportunityTypes) && "Internships that take first-years and sophomores are rare; add \"Programs & insight days\" to what you're looking for.",
    authKind(p.workAuth) === "sponsor" && "Fewer postings work when you need sponsorship. Your school's international student office can tell you which roles you can take.",
    p.regions && !/remote|anywhere/i.test(p.regions) && "Widening where you'll look (Remote or Anywhere in the US) usually finds more.",
  ].filter(Boolean);
  return [...(tips.length ? tips : ["Try another filter."]), "You can also import a posting you found yourself, or change these choices in Account → Profile."].join(" ");
}

function ImportPanel({ onDone }: { onDone: () => void }) {
  const { setWs, run, config, toast } = useStore();
  const [url, setUrl] = useState("");
  const [text, setText] = useDraft("import-posting");
  const [mode, setMode] = useState<"url" | "text">("url");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      const r = await api<{ job: Job; workspace: Workspace; droppedQuotes: number }>("POST", "/api/jobs/import", mode === "url" ? { url } : { text, url: url || undefined });
      setWs(r.workspace);
      await reloadJobs();
      toast(`Imported ${r.job.company} — ${r.job.title}${r.droppedQuotes ? ` (${r.droppedQuotes} unverifiable quote(s) dropped)` : ""}`);
      setUrl(""); setText("");
      onDone();
      go(`/opportunities?kind=all&id=${r.job.id}`);
    } catch (e: any) {
      toast(e.message, true);
      if (e.code === "needs-text" || e.code === "login-wall" || e.status === 422) setMode("text");
    }
    setBusy(false);
  };
  return (
    <div className="card card-pad stack">
      <div className="row-between"><h3>Import any public posting</h3><div className="seg opp-import-seg"><button aria-pressed={mode === "url"} onClick={() => setMode("url")}>From a link</button><button aria-pressed={mode === "text"} onClick={() => setMode("text")} data-testid="button-import-mode-text">Paste text</button></div></div>
      <p className="xs muted">Remy reads one public page you choose and quotes requirements exactly. It doesn't read pages behind logins (LinkedIn, Handshake) — paste their text instead.</p>
      <input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://careers.example.com/job/…" aria-label="Posting link" data-testid="input-import-url" />
      {mode === "text" && <textarea className="textarea" style={{ minHeight: 160 }} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the full posting text" aria-label="Posting text" data-testid="input-import-text" />}
      <div className="row"><button className="btn btn-primary" onClick={submit} disabled={busy || !config?.ai.available || (mode === "url" ? !url : text.length < 150)} data-testid="button-import-submit">{busy ? <Spinner /> : <Sparkles size={16} />} {busy ? "Reading posting…" : "Import"}</button>
        {!config?.ai.available && <span className="xs" style={{ color: "var(--warn)" }}>Importing needs AI, which isn't configured on this server.</span>}</div>
    </div>
  );
}

function eligChip(f?: JobFit) {
  if (!f) return null;
  if (f.closed) return <span className="chip chip-bad" title={f.closed}>Closed</span>;
  // Remy decides eligibility itself; students only see the outcome. Unknown shows nothing (the page asks once for what's missing).
  if (f.eligibility === "unknown") return null;
  if (f.eligibility === "unlikely") return <span className="chip chip-bad" title={f.eligibilityNote}>Not eligible</span>;
  // "You qualify" only when the posting states a rule Remy checked and you meet it; "no limits stated" isn't proof.
  if (f.hidden) return <span className="chip chip-plain" title={f.hidden}>Hidden</span>;
  return f.checked ? <span className="chip chip-live" title={f.eligibilityNote}>You qualify</span> : null;
}

/** The posting as readable lines, "Label: value" lines as a small table, long text behind "Show more". */
export function PostingText({ text }: { text: string }) {
  const [all, setAll] = useState(false);
  const tidy = useOwnerView(); // owners first (Dilan, Dec 3): a lone link reads as a link, not a "Label: value" row
  const lines = postingLines(text);
  const shown = all ? lines : lines.slice(0, 6);
  if (!lines.length) return null;
  return (
    <div className="posting-text small" data-testid="posting-text">
      {shown.map((l, i) => {
        const f = postingField(l), href = tidy ? postingUrl(f ? f[1] : l) : null;
        if (href) return <p key={i}>{f ? `${f[0]}: ` : ""}<a href={href} target="_blank" rel="noreferrer" className="op-link" data-testid="link-posting-url">{href.replace(/^https?:\/\/(www\.)?/, "")} ↗</a></p>;
        // A short line with no full stop is a section heading ("Internship Overview", "What you'll do").
        if (tidy && !f && l.length <= 48 && l.split(" ").length <= 6 && /^[A-Z]/.test(l) && !/[.!?:,;]$/.test(l)) return <p key={i} className="posting-h">{l}</p>;
        return f ? <p key={i} className="posting-field"><b>{f[0]}</b><span>{f[1]}</span></p> : <p key={i}>{l}</p>; })}
      {lines.length > 6 && <button type="button" className="op-link link-btn" onClick={() => setAll(!all)} aria-expanded={all} data-testid="button-posting-more">{all ? "Show less" : "Show the full posting"}</button>}
    </div>
  );
}

function JobCard({ j, fit, moved, canRate, defaultOpen, showPassed }: { j: Job; fit?: JobFit; moved?: JobRanking; canRate: boolean; defaultOpen: boolean; showPassed: boolean }) {
  const keepPass = useOwnerView(); // redesign stage 3, owners first
  const byType = useOwnerView(); // kind tag (Nov 27), owners first
  const practice = useCanGo()("/interview"); // Interview is locked for students until it's released
  const { ws, save, setWs, run, config } = useStore();
  const w = ws!;
  const rough = useAccess()("explore") === "open" && !w.resume;
  // "Degree required?" read from the posting (Remy for everyone, owners first): someone without a degree sees which they can get.
  const need = useAccess()("everyone") === "open" && j.kind !== "event" ? degreeNeed(j) : "";
  const degreeChip = need ? <span className={"chip " + (need === "not" ? "chip-live" : "chip-plain")} data-testid="chip-degree">{need === "not" ? "No degree needed" : "Degree required"}</span> : null;
  const roughChip = rough && fit && !fit.closed ? <span className="chip chip-plain" title="Picked by your major, year and city. Add your resume to see how your experience matches." data-testid="chip-rough">Rough match</span> : null;
  const panel = useContext(PanelCtx);
  const [open, setOpen] = useState(defaultOpen && panel?.mode !== "panel");
  const acts = useJobActs(j);
  // Phones (Dilan, Nov 25): a short row in the list; tapping it opens the whole card as a sheet from the bottom.
  const pick = useContext(PickCtx);
  const inPane = !!pick?.pane && keepPass; // list beside the job (open foldables)
  const phone = (useIsMobile() && keepPass) || inPane;
  const contacts = useAccess()("contacts") === "open";
  const [ownSheet, setOwnSheet] = useState(defaultOpen);
  const sheet = pick ? (inPane ? pick.shown === j.id : pick.id === j.id) : ownSheet;
  const setSheet = (on: boolean) => pick ? pick.set(on ? j.id : null) : setOwnSheet(on);
  // Pass (Demetre, Nov 24): the card swipes aside and fades, then the gap closes, instead of vanishing when the server answers.
  const card = useRef<HTMLElement>(null);
  const [gone, setGone] = useState(false);
  const leaving = useRef(false);
  // Resolves once the card is out of sight; the Pass is saved after that, so the card can't vanish before it moves.
  const swipeAway = async () => {
    const el = card.current;
    if (showPassed || leaving.current) return; // the list keeps passed cards, so it stays put and shows "Passed · undo"
    leaving.current = true;
    if (el && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      await el.animate([{ transform: "none", opacity: 1 }, { transform: "translateX(56px) rotate(1.5deg)", opacity: 0 }], { duration: 260, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" }).finished;
      await el.animate([{ height: `${el.offsetHeight}px` }, { height: "0px", paddingTop: "0px", paddingBottom: "0px", borderWidth: "0px" }], { duration: 200, easing: "ease-out", fill: "forwards" }).finished;
    }
    setGone(true);
    leaving.current = false;
  };
  useEffect(() => { if (defaultOpen) document.getElementById("job-" + j.id)?.scrollIntoView({ block: "center" }); }, [defaultOpen]);
  const saved = w.savedJobIds.includes(j.id);
  const hidden = w.hiddenJobIds.includes(j.id);
  const d = daysUntil(j.deadline);
  const last: JobCheck | undefined = j.checks[0];
  const { busy, recheck, explain, onCal, addCal } = acts;
  if (gone) return null;
  // Pay as the posting states it (shared/pay.ts), for everyone like the app (#572); jobs say "Pay not listed" when it isn't.
  const pay = jobPay(j);
  const type = opType(j); // what kind of opening, and the posting's words that say so
  const due = j.deadline && d !== null && d >= 0 && d <= 14 ? `closes ${fmtDate(j.deadline)}` : "";
  const row = (
    <button className="job-row" onClick={() => setSheet(true)} id={"job-" + j.id} aria-current={inPane && sheet ? "true" : undefined} data-testid="job-row">
      <OrgLogo company={j.company} url={j.applyUrl} />
      <span className="job-row-main"><b>{shortTitle(j.title, j.company)}</b><span>{[j.company, byType ? opLabel(type.type) : kindLabel[j.kind], due || shortPlace(j.location), pay, need === "not" && "No degree needed"].filter(Boolean).join(" · ")}</span></span>
      {roughChip || eligChip(fit)}
    </button>
  );
  if (phone && !sheet) return row;
  // Side panel open: the list is short rows; the one in the panel is marked.
  if (panel?.mode === "panel" && panel.id) return (
    <button className="job-row" onClick={() => panel.set(j.id)} id={"job-" + j.id} aria-current={panel.id === j.id ? "true" : undefined} data-testid="job-row">
      <OrgLogo company={j.company} url={j.applyUrl} />
      <span className="job-row-main"><b>{shortTitle(j.title, j.company)}</b><span>{[j.company, due || shortPlace(j.location), pay, need === "not" && "No degree needed"].filter(Boolean).join(" · ")}</span></span>
      {roughChip || eligChip(fit)}
    </button>
  );
  const details = () => panel?.mode === "panel" ? panel.set(j.id) : panel?.mode === "page" ? go(`${location.pathname}?${(() => { const p = new URLSearchParams(location.search); p.set("job", j.id); return p; })()}`) : setOpen((o) => !o);
  const full = (
    <article ref={card} id={inPane ? undefined : "job-" + j.id} className={"card card-pad stack-sm job-card" + (open ? " open" : "")} style={defaultOpen ? { borderColor: "var(--plum)" } : undefined} data-testid="card-job">
      <div className="row-between job-top" style={{ alignItems: "flex-start" }}>
        <OrgLogo company={j.company} url={j.applyUrl} />
        <div className="stack-sm" style={{ minWidth: 0, flex: 1 }}>
          <div className="row"><span className="xs muted">{j.company}{byType ? "" : ` · ${kindLabel[j.kind]}`}</span>{byType && <span className="op-type" data-kind={type.type} title={type.why ? `Remy: ${type.why}` : undefined} data-testid="job-type">{opLabel(type.type)}{type.why && <em> · {type.why}</em>}</span>}<StatusChip label={j.label} />{roughChip}{eligChip(fit)}{degreeChip}</div>
          <h3 title={shortTitle(j.title, j.company) !== j.title ? j.title : undefined}>{shortTitle(j.title, j.company)}</h3>
          <div className="row small muted"><span className="row" style={{ gap: 4 }} title={j.location}><MapPin size={14} style={{ flex: "none" }} />{keepPass ? shortPlace(j.location) : j.location || "Location not stated"}</span>{j.dates && <span>· {j.dates}</span>}{j.kind !== "event" && <span data-testid="job-pay" style={pay ? { color: "var(--ink)", fontWeight: 700 } : undefined}>· {pay ? `Pay: ${pay}` : "Pay not listed"}</span>}{foundWhen(j.foundAt) && <span data-testid="job-found">· {foundWhen(j.foundAt)}</span>}</div>
        </div>
        {j.deadline && <span className={"chip " + (d !== null && d < 0 ? "chip-bad" : d !== null && d <= 7 ? "chip-setup" : "chip-plain")}>{d !== null && d < 0 ? "Deadline passed" : `Due ${fmtDate(j.deadline)}${d === 0 ? " · today" : d !== null ? ` · ${d}d` : ""}`}</span>}
      </div>
      {fit && (rough
        ? <p className="small job-why" data-testid="job-rough"><strong>Rough match: </strong>Remy picked it from your major, year and the places you chose. Add your resume to see how your experience matches this role. <button type="button" className="op-link link-btn" onClick={() => go("/resume?tab=base")} data-testid="button-job-add-resume">Add your resume</button></p>
        : <p className="why-line job-why"><b>Why it fits</b> {fit.why}</p>)}
      {(() => { const r = reasonLine(ws!, j, fit, keepPass); return r.length ? <p className="xs muted" data-testid="job-reasons">{r.join(" · ")}</p> : null; })()}
      {fit?.regionMatch === false && <p className="xs muted" data-testid="job-outside">Outside the places you chose{fit.relocate ? `, shown because ${fit.relocate}` : ""}.</p>}
      {(() => { const known = w.contacts.filter((c) => sameOrg(c.org, j.company)); return known.length > 0 && <button className="xs job-contact" style={{ textAlign: "left", color: "var(--fox)", fontWeight: 700 }} onClick={() => go("/community")} data-testid="job-known-contact">You know {known.map((c) => c.name).join(", ")} here: ask about the team before you apply →</button>; })()}
      {/* These wait under Details on every screen, so a closed card is short (audit section 6). */}
      {panel?.mode !== "card" && <div className="job-more stack-sm">
      {postingSkills(j.requirements).length > 0 && (
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }} data-testid="job-keywords">
          <span className="xs muted" style={{ fontWeight: 700 }}>Looking for:</span>
          {postingSkills(j.requirements).slice(0, 5).map((k) => <span key={k} className={"chip " + (fit?.matched.includes(k) ? "chip-live" : "chip-plain")} title={j.requirements.find((r) => r.keyword === k || skillsIn(r.quote).includes(k))?.quote}>{fit?.matched.includes(k) ? "✓ " : ""}{k}</span>)}
        </div>
      )}
      {fit && fit.eligibility !== "unknown" && <p className="xs muted"><strong>{fit.eligibility === "unlikely" ? "Why not: " : fit.checked && !fit.hidden ? "Why you qualify: " : "Eligibility: "}</strong>{fit.eligibilityNote}</p>}
      {fit?.hidden && <p className="xs muted"><strong>Why it's hidden: </strong>{fit.hidden}</p>}
      {moved && moved.adjustment !== 0 && <p className="xs muted row" style={{ gap: 4 }} data-testid="text-interest-moved">{moved.adjustment > 0 ? <ArrowUp size={12} /> : <ArrowDown size={12} />}{moved.reasons[0]}</p>}
      {fit && fit.gaps.length > 0 && <p className="small muted"><strong>Gaps: </strong>{fit.gaps.slice(0, 3).join("; ")}</p>}
      </div>}
      {phone && contacts && <PhonePeople j={j} />}
      {open && panel?.mode === "card" && <JobSummary j={j} fit={fit} acts={acts} canRate={canRate} />}
      {open && panel?.mode !== "card" && (
        <div className="stack" style={{ borderTop: "1px solid var(--line)", paddingTop: 12, marginTop: 4 }}>
          {shortTitle(j.title, j.company) !== j.title && <p className="xs muted" data-testid="job-full-title"><strong>Full title: </strong>{j.title}</p>}
          <JobOutcomes j={j} />
          <PostingText text={j.postingText || j.summary} />
          {byType ? (() => { const rules = eligibilityRules(j.eligibility); return (
          <div className="grid-2 job-asks">
            <div className="stack-sm" data-testid="job-eligibility"><span className="eyebrow">Eligibility</span>{rules.length ? rules.map((e, i) => <span key={i} className="quote">“{e}”</span>) : <span className="small muted">No class year, degree or work authorization rule in the posting.</span>}
              {fit && fit.eligibility !== "unknown" && <span className="xs muted">{fit.eligibilityNote}</span>}</div>
            <div className="stack-sm" data-testid="job-asks"><span className="eyebrow">What they ask for</span>{quotesBySentence(j.requirements).map((q) => <span key={q.quote} className="quote"><strong>{q.keywords.join(", ")}:</strong> “{q.quote}”</span>)}</div>
          </div>); })() : (
          <div className="grid-2">
            <div className="stack-sm"><span className="eyebrow">Eligibility (quoted)</span>{j.eligibility.length ? j.eligibility.map((e, i) => <span key={i} className="quote">{decodeEntities(e)}</span>) : <span className="small muted">Not stated</span>}
              {fit && <span className="xs muted">{fit.eligibilityNote}</span>}</div>
            <div className="stack-sm"><span className="eyebrow">Requirements (quoted)</span>{j.requirements.map((r) => <span key={r.id} className="quote"><strong>{r.keyword}:</strong> {decodeEntities(r.quote)}</span>)}</div>
          </div>)}
          {(() => { const sc = screeningFor(j); return sc && (
            <details className="notice stack-sm" data-testid="screening">
              <summary className="small" style={{ cursor: "pointer" }}><b>How {j.company} reviews applications</b> <span className="muted">· {sc.system}</span></summary>
              <div className="small stack-sm" style={{ marginTop: 6 }}>
                <ul style={{ margin: 0, paddingLeft: 18 }}>{sc.steps.map((s) => <li key={s}>{s}</li>)}</ul>
                <b>What to do</b>
                <ul style={{ margin: 0, paddingLeft: 18 }}>{sc.tips.map((s) => <li key={s}>{s}</li>)}</ul>
                <span className="xs muted">This is how {sc.system} works in general. Remy can't see {j.company}'s own settings or who reads your application.</span>
              </div>
            </details>
          ); })()}
          <dl className="kv">
            <dt>Format</dt><dd>{j.format || "—"}</dd>
            {/* A deadline the board doesn't give isn't shown, like the app (Demetre, Nov 24); a rolling one still is. */}
            {!!j.deadlineText && !/^not stated/i.test(j.deadlineText) && <><dt>Deadline</dt><dd>{j.deadlineText}</dd></>}
            <dt>Source</dt><dd><a href={j.sourceUrl} target="_blank" rel="noreferrer" style={{ color: "var(--plum)" }}>{j.sourceName}</a></dd>
            {byType ? <><dt>Still open</dt><dd data-testid="job-still-open">{!last ? `Checked ${fmtDate(j.checkedAt)}` : last.result === "reachable" ? `Yes, checked ${fmtDate(last.at)}` : last.result === "closed-signal" ? `The page suggests it closed (checked ${fmtDate(last.at)})` : `Couldn't reach the page (checked ${fmtDate(last.at)})`}</dd></>
              : <><dt>Freshness</dt><dd>Checked {fmtDate(j.checkedAt)}{last ? ` · re-checked ${fmtDate(last.at)}: ${last.note}` : ""}</dd></>}
          </dl>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn btn-secondary btn-sm" onClick={recheck} disabled={!!busy} data-testid="button-recheck">{busy === "check" ? <Spinner /> : <RefreshCw size={14} />} Re-check it's still open</button>
            {keepPass && practice && !saved && j.kind !== "event" && <button className="btn btn-ghost btn-sm" onClick={() => go(`/interview?job=${j.id}`)} data-testid="button-mock-interview-details"><Mic size={14} /> Mock interview</button>}
            <button className="btn btn-ghost btn-sm" onClick={explain} disabled={!!busy || !config?.ai.available || !w.resume}>{busy === "fit" ? <Spinner /> : <Sparkles size={14} />} Explain fit</button>
            {!(canRate && j.kind !== "event") && <button className="btn btn-ghost btn-sm" onClick={() => save("hiddenJobIds", hidden ? w.hiddenJobIds.filter((x) => x !== j.id) : [...w.hiddenJobIds, j.id])}>{hidden ? "Show it again" : "Not interested"}</button>}
            {/* Only postings the student added can be removed; a live one would come back on the next search. */}
            {j.origin === "imported" && !/job board/i.test(j.sourceName || "") && <button className="btn btn-ghost btn-sm" style={{ color: "var(--error)" }} onClick={async () => { const r = await run(() => api<Workspace>("DELETE", `/api/jobs/${j.id}`)); if (r) { setWs(r); reloadJobs(); } }}><Trash2 size={14} /> Remove</button>}
          </div>
        </div>
      )}
      <div className="row job-acts" style={{ marginTop: 4 }}>
        {j.kind !== "event" && <button className="btn btn-primary btn-sm" onClick={() => go(`/resume?tab=tailor&job=${j.id}&go=1`)} data-testid="button-tailor-job">Tailor resume</button>}
        <ApplyLink j={j} />
        {canRate && j.kind !== "event" ? <KeepPass j={j} saved={saved} hidden={hidden} onPass={swipeAway} onUndo={() => { leaving.current = false; setGone(false); }} /> : (
        <button className="btn btn-ghost btn-sm" onClick={() => save("savedJobIds", saved ? w.savedJobIds.filter((x) => x !== j.id) : [...w.savedJobIds, j.id])} data-testid="button-save-job">{saved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />} {saved ? "Saved" : "Save"}</button>)}
        {keepPass && practice && saved && j.kind !== "event" && <button className="btn btn-ghost btn-sm" onClick={() => go(`/interview?job=${j.id}`)} data-testid="button-mock-interview"><Mic size={14} /> Mock interview</button>}
        {j.deadline && <button className="btn btn-ghost btn-sm" onClick={addCal} disabled={onCal} data-testid="button-add-calendar"><CalendarPlus size={14} /> {onCal ? "On calendar" : "Add to calendar"}</button>}
        <button className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }} onClick={details} aria-expanded={panel?.mode === "card" || !panel ? open : undefined} data-testid="button-job-details">{open ? <ChevronUp size={14} /> : <ChevronDown size={14} />} Details</button>
      </div>
      {last && open && !panel && !byType && <span className={"xs " + (last.result === "reachable" ? "pass" : "fail")} data-testid="text-last-check">Last re-check {new Date(last.at).toLocaleString()}: {last.result === "reachable" ? "reachable" : last.result === "closed-signal" ? "page suggests it's closed" : "couldn't reach"}{last.httpStatus ? ` (HTTP ${last.httpStatus})` : ""}</span>}
    </article>
  );
  if (inPane) return <>{row}{createPortal(<div className="job-sheet">{full}</div>, pick!.pane!)}</>;
  return phone ? <Modal title={shortTitle(j.title, j.company)} onClose={() => setSheet(false)}><div className="job-sheet">{full}</div></Modal> : full;
}

/** Re-check, Explain fit and Add to calendar for one opening, shared by the card and the job details. */
function useJobActs(j: Job) {
  const { ws, save, setWs, run } = useStore();
  const w = ws!;
  const [busy, setBusy] = useState("");
  const recheck = async () => {
    setBusy("check");
    const r = await run(() => api<{ check: JobCheck; workspace: Workspace }>("POST", `/api/jobs/${j.id}/check`));
    if (r) { setWs(r.workspace); await reloadJobs(); }
    setBusy("");
  };
  const explain = async () => {
    setBusy("fit");
    const r = await run(() => api("POST", `/api/jobs/${j.id}/fit`));
    if (r) await reloadJobs();
    setBusy("");
  };
  const onCal = w.calendar.some((c) => c.linkedId === j.id);
  const addCal = () => run(() => save("calendar", [...w.calendar, { id: rid("cal"), title: `${j.company}: ${j.kind === "event" ? "event" : "deadline"}`, date: j.deadline, time: "", kind: j.kind === "event" ? "Event" : "Deadline", source: j.label === "Live" ? "From verified posting" : "From imported posting", linkedId: j.id, notes: j.deadlineText }]), "Added to your Remy calendar");
  return { busy, recheck, explain, onCal, addCal };
}
type JobActs = ReturnType<typeof useJobActs>;

/** "Yes, checked Dec 1" instead of "Page reachable; no 'closed' wording detected (HTTP 200)". */
function stillOpen(j: Job) {
  const last = j.checks[0];
  if (!last) return `Checked ${fmtDate(j.checkedAt)}`;
  return last.result === "reachable" ? `Yes, checked ${fmtDate(last.at)}` : last.result === "closed-signal" ? `The page suggests it closed (checked ${fmtDate(last.at)})` : `Couldn't reach the page (checked ${fmtDate(last.at)})`;
}
const eligWord = (f: JobFit) => f.eligibility === "unlikely" ? "You probably can't apply" : f.checked && !f.hidden ? "You can apply" : "No limits stated";

/** Why it fits, the skills it asks for, and whether you can apply: what decides a click, before any posting text. */
function JobFitBox({ j, fit, moved }: { j: Job; fit?: JobFit; moved?: JobRanking }) {
  const { ws } = useStore();
  const w = ws!;
  const rough = useAccess()("explore") === "open" && !w.resume;
  if (!fit) return null;
  const skills = postingSkills(j.requirements);
  const known = w.contacts.filter((c) => sameOrg(c.org, j.company));
  return (
    <div className="jd-fit stack-sm" data-testid="job-fit">
      <span className="jd-fit-h">{rough ? "Rough match" : "Why it fits you"}</span>
      {rough
        ? <p className="small">Remy picked it from your major, year and the places you chose. <button type="button" className="op-link link-btn" onClick={() => go("/resume?tab=base")} data-testid="button-job-add-resume">Add your resume</button> to see how your experience matches.</p>
        : <p className="small">{fit.why}</p>}
      {!rough && skills.length > 0 && <div className="row jd-chips">{skills.slice(0, 6).map((k) => <span key={k} className={"chip " + (fit.matched.includes(k) ? "chip-live" : "chip-plain")}>{fit.matched.includes(k) ? "✓ " : ""}{k}</span>)}</div>}
      {fit.eligibility !== "unknown" && <p className="small jd-line" data-testid="job-can-apply">{fit.eligibility === "unlikely" ? <X size={15} className="jd-no" /> : <Check size={15} className="jd-yes" />}<span><b>{eligWord(fit)}.</b> <span className="muted">{fit.eligibilityNote}</span></span></p>}
      {fit.hidden && <p className="xs muted"><b>Why it's hidden: </b>{fit.hidden}</p>}
      {!rough && fit.gaps.length > 0 && <p className="xs muted"><b>Gaps: </b>{fit.gaps.slice(0, 3).join("; ")}</p>}
      {moved && moved.adjustment !== 0 && <p className="xs muted row" style={{ gap: 4 }}>{moved.adjustment > 0 ? <ArrowUp size={12} /> : <ArrowDown size={12} />}{moved.reasons[0]}</p>}
      {known.length > 0 && <button className="xs job-contact" style={{ textAlign: "left", color: "var(--fox)", fontWeight: 700 }} onClick={() => go("/community")}>You know {known.map((c) => c.name).join(", ")} here: ask about the team before you apply →</button>}
    </div>
  );
}

function JobOverview({ j }: { j: Job }) {
  return (
    <div className="stack-sm">
      {shortTitle(j.title, j.company) !== j.title && <p className="xs muted"><strong>Full title: </strong>{j.title}</p>}
      <JobOutcomes j={j} />
      <PostingText text={j.postingText || j.summary} />
    </div>
  );
}

/** Each skill once, with the sentence it came from, and the posting's real eligibility rules. */
function JobAsks({ j }: { j: Job }) {
  const rules = eligibilityRules(j.eligibility);
  return (
    <div className="stack-sm job-asks" data-testid="job-asks">
      {quotesBySentence(j.requirements).map((q) => <div key={q.quote} className="quote stack-sm"><span className="row jd-chips">{q.keywords.map((k) => <span key={k} className="chip chip-plain">{k}</span>)}</span><span>“{q.quote}”</span></div>)}
      {!j.requirements.length && <p className="small muted">Remy couldn't pick out skills from this posting.</p>}
      <span className="jd-sub">Eligibility</span>
      {rules.length ? rules.map((e, i) => <div key={i} className="quote">“{e}”</div>) : <p className="small muted">No class year, degree or work authorization rule in the posting.</p>}
      <VisaHistory j={j} />
    </div>
  );
}

function JobHowTo({ j, acts, canRate }: { j: Job; acts: JobActs; canRate: boolean }) {
  const { ws, save, setWs, run, config } = useStore();
  const w = ws!;
  const practice = useCanGo()("/interview");
  const hidden = w.hiddenJobIds.includes(j.id);
  const sc = screeningFor(j);
  return (
    <div className="stack" data-testid="job-howto">
      {sc && (
        <div className="stack-sm small" data-testid="screening">
          <span className="jd-sub">How {j.company} reviews applications <span className="muted">· {sc.system}</span></span>
          <ul className="jd-list">{sc.steps.map((x) => <li key={x}>{x}</li>)}</ul>
          <span className="jd-sub">What to do</span>
          <ul className="jd-list">{sc.tips.map((x) => <li key={x}>{x}</li>)}</ul>
          <span className="xs muted">This is how {sc.system} works in general. Remy can't see {j.company}'s own settings or who reads your application.</span>
        </div>
      )}
      <dl className="kv">
        <dt>Format</dt><dd>{j.format || "Not stated"}</dd>
        {!!j.deadlineText && !/^not stated/i.test(j.deadlineText) && <><dt>Deadline</dt><dd>{j.deadlineText}</dd></>}
        <dt>Still open</dt><dd data-testid="job-still-open">{stillOpen(j)} <button className="op-link link-btn" onClick={acts.recheck} disabled={!!acts.busy} data-testid="button-recheck">{acts.busy === "check" ? "Checking…" : "Re-check"}</button></dd>
        <dt>From</dt><dd><a href={j.sourceUrl} target="_blank" rel="noreferrer" className="op-link">{j.sourceName} ↗</a></dd>
      </dl>
      <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
        <button className="btn btn-ghost btn-sm" onClick={acts.explain} disabled={!!acts.busy || !config?.ai.available || !w.resume} data-testid="button-explain-fit">{acts.busy === "fit" ? <Spinner /> : <Sparkles size={14} />} Explain fit</button>
        {j.deadline && <button className="btn btn-ghost btn-sm" onClick={acts.addCal} disabled={acts.onCal} data-testid="button-add-calendar-details"><CalendarPlus size={14} /> {acts.onCal ? "On calendar" : "Add to calendar"}</button>}
        {practice && j.kind !== "event" && <button className="btn btn-ghost btn-sm" onClick={() => go(`/interview?job=${j.id}`)} data-testid="button-mock-interview-details"><Mic size={14} /> Mock interview</button>}
        {!(canRate && j.kind !== "event") && <button className="btn btn-ghost btn-sm" onClick={() => save("hiddenJobIds", hidden ? w.hiddenJobIds.filter((x) => x !== j.id) : [...w.hiddenJobIds, j.id])} data-testid="button-not-interested">{hidden ? "Show it again" : "Not interested"}</button>}
        {j.origin === "imported" && !/job board/i.test(j.sourceName || "") && <button className="btn btn-ghost btn-sm" style={{ color: "var(--error)" }} onClick={async () => { const r = await run(() => api<Workspace>("DELETE", `/api/jobs/${j.id}`)); if (r) { setWs(r); reloadJobs(); } }} data-testid="button-remove-job"><Trash2 size={14} /> Remove</button>}
      </div>
    </div>
  );
}

/** Title, place and pay, and the actions, at the top of the panel and the page. */
function JobHead({ j, fit, canRate, onPass, onClose }: { j: Job; fit?: JobFit; canRate: boolean; onPass: () => Promise<void>; onClose?: () => void }) {
  const { ws, save } = useStore();
  const w = ws!;
  const saved = w.savedJobIds.includes(j.id), hidden = w.hiddenJobIds.includes(j.id);
  const pay = jobPay(j), type = opType(j), d = daysUntil(j.deadline);
  return (
    <div className="jd-head stack-sm">
      <div className="jd-top">
        <OrgLogo company={j.company} url={j.applyUrl} />
        <div className="stack-sm" style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <div className="row jd-co"><span>{j.company}</span><span className="op-type">{opLabel(type.type)}</span><StatusChip label={j.label} />{eligChip(fit)}</div>
          <h2 className="jd-title">{j.title}</h2>
          <p className="small muted">{[shortPlace(j.location) || "Location not stated", j.dates, j.kind !== "event" ? (pay ? `Pay: ${pay}` : "Pay not listed") : "", j.deadline ? (d !== null && d < 0 ? "Deadline passed" : `Due ${fmtDate(j.deadline)}`) : ""].filter(Boolean).join(" · ")}</p>
        </div>
        {onClose && <button className="btn btn-ghost btn-sm jd-close" onClick={onClose} aria-label="Close details" data-testid="button-close-panel"><X size={16} /></button>}
      </div>
      <div className="row jd-acts">
        {j.kind !== "event" && <button className="btn btn-primary btn-sm" onClick={() => go(`/resume?tab=tailor&job=${j.id}&go=1`)} data-testid="button-tailor-job">Tailor resume</button>}
        <ApplyLink j={j} />
        {canRate && j.kind !== "event" ? <KeepPass j={j} saved={saved} hidden={hidden} onPass={onPass} onUndo={() => {}} /> : (
          <button className="btn btn-ghost btn-sm" onClick={() => save("savedJobIds", saved ? w.savedJobIds.filter((x) => x !== j.id) : [...w.savedJobIds, j.id])} data-testid="button-save-job">{saved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />} {saved ? "Saved" : "Save"}</button>)}
      </div>
    </div>
  );
}

const JD_TABS = [["over", "Overview"], ["asks", "What they ask for"], ["apply", "How to apply"], ["people", "Who to contact"]] as const;
/** Side panel (owners, default on a computer): fit first, the posting one tab away (Dec 3 mockup A). */
function JobDetail({ j, fit, moved, canRate }: { j: Job; fit?: JobFit; moved?: JobRanking; canRate: boolean }) {
  const panel = useContext(PanelCtx)!;
  const acts = useJobActs(j);
  const [tab, setTab] = useState<(typeof JD_TABS)[number][0]>("over");
  const asks = quotesBySentence(j.requirements).length;
  // Who to contact (Dec 10, Julio's ask): owners first behind the "contacts" release.
  const contacts = useAccess()("contacts") === "open";
  const people = peopleCount(useJobPeople(j));
  return (
    <div className="stack jd" data-testid="job-detail">
      <JobHead j={j} fit={fit} canRate={canRate} onPass={async () => panel.set(panel.next(j.id))} onClose={() => panel.set(null)} />
      <div className="jd-body stack">
        <JobFitBox j={j} fit={fit} moved={moved} />
        <div className="jd-tabs" role="tablist" aria-label="Job details">
          {JD_TABS.filter(([k]) => k !== "people" || contacts).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} data-testid={`tab-job-${k}`}>{l}{k === "asks" && asks > 0 && <em>{asks}</em>}{k === "people" && people > 0 && <em>{people}</em>}</button>)}
        </div>
        <div role="tabpanel">{tab === "over" ? <JobOverview j={j} /> : tab === "asks" ? <JobAsks j={j} /> : tab === "people" ? <JobPeople j={j} /> : <JobHowTo j={j} acts={acts} canRate={canRate} />}</div>
      </div>
    </div>
  );
}

/** Phones (own design): who to contact sits in the job's sheet, one tap open, without opening the whole posting. */
function PhonePeople({ j }: { j: Job }) {
  const n = peopleCount(useJobPeople(j));
  return (
    <details className="jp-sheet" data-testid="job-people-phone">
      <summary><b>Who to contact</b><span>{n ? `${n} ${n === 1 ? "person" : "people"}` : "Find someone"}</span></summary>
      <JobPeople j={j} />
    </details>
  );
}

/** "In the card" (owners' choice): four facts, then the sections closed, any number open at once (Dec 3 mockup B). */
function JobSummary({ j, fit, acts, canRate }: { j: Job; fit?: JobFit; acts: JobActs; canRate: boolean }) {
  const contacts = useAccess()("contacts") === "open";
  const skills = postingSkills(j.requirements);
  const pay = jobPay(j);
  const facts = [
    fit && skills.length ? [`${skills.filter((k) => fit.matched.includes(k)).length} of ${skills.length} skills`, skills.slice(0, 4).join(", ")] : null,
    fit && fit.eligibility !== "unknown" ? [eligWord(fit), fit.eligibilityNote] : null,
    [shortPlace(j.location) || "Location not stated", [j.format, j.kind !== "event" ? (pay || "Pay not listed") : "", foundWhen(j.foundAt)].filter(Boolean).join(" · ")],
    ["Still open", stillOpen(j).replace(/^Yes, /, "")],
  ].filter(Boolean) as string[][];
  return (
    <div className="stack-sm jd-summary" data-testid="job-summary">
      <div className="jd-glance">{facts.map(([a, b]) => <div key={a}><b>{a}</b><span title={b}>{b}</span></div>)}</div>
      <div className="jd-secs">
        <details><summary><b>Overview</b><span>{shortPlace(j.location)}{j.dates ? ` · ${j.dates}` : ""}</span></summary><JobOverview j={j} /></details>
        <details><summary><b>What they ask for</b><span>{skills.slice(0, 4).join(", ") || "Skills and eligibility"}</span></summary><JobAsks j={j} /></details>
        <details><summary><b>How to apply</b><span>{screeningFor(j)?.system || j.sourceName}</span></summary><JobHowTo j={j} acts={acts} canRate={canRate} /></details>
        {contacts && <details><summary><b>Who to contact</b><span>Alumni, people you know, the posting</span></summary><JobPeople j={j} /></details>}
      </div>
    </div>
  );
}

/** "Full page" (owners' choice): the posting to read on the left, fit and actions beside it (Dec 3 mockup C). */
function JobPage({ j, fit, moved, canRate }: { j: Job; fit?: JobFit; moved?: JobRanking; canRate: boolean }) {
  const acts = useJobActs(j);
  const contacts = useAccess()("contacts") === "open";
  const back = () => { const p = new URLSearchParams(location.search); p.delete("job"); go(`${location.pathname}${p.toString() ? `?${p}` : ""}`); };
  return (
    <div className="stack jd-page" data-testid="job-page">
      <button className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start" }} onClick={back} data-testid="button-back-to-jobs"><ArrowUp size={14} style={{ transform: "rotate(-90deg)" }} /> Back to Jobs</button>
      <div className="jd-page-cols">
        <article className="card card-pad stack jd">
          <JobHead j={j} fit={fit} canRate={canRate} onPass={async () => back()} />
          <span className="jd-sub">Overview</span>
          <JobOverview j={j} />
          <span className="jd-sub">What they ask for</span>
          <JobAsks j={j} />
        </article>
        <aside className="stack jd-page-side">
          <JobFitBox j={j} fit={fit} moved={moved} />
          <div className="card card-pad stack-sm"><span className="jd-sub">How to apply</span><JobHowTo j={j} acts={acts} canRate={canRate} /></div>
          {contacts && <div className="card card-pad stack-sm"><span className="jd-sub">Who to contact</span><JobPeople j={j} /></div>}
        </aside>
      </div>
    </div>
  );
}

/** Keep / Pass on every opening (owners first Nov 23, everyone Dec 4 per Dilan): a plain Keep / Pass on every opening ("like dating apps"). Keep saves it and tells
 *  Remy you want more like it; Pass hides it and tells Remy the opposite. Same signal swipe mode will use later. */
function KeepPass({ j, saved, hidden, onPass, onUndo }: { j: Job; saved: boolean; hidden: boolean; onPass: () => Promise<void>; onUndo: () => void }) {
  const { ws, setWs, run, toast } = useStore();
  // The tap shows at once; the server catches up (it re-ranks openings, which took ~4 s, Dilan Nov 23). A failed save puts it back.
  const [shown, setShown] = useState<null | { kept: boolean; hidden: boolean }>(null);
  const [pop, setPop] = useState(false);
  const kept = shown ? shown.kept : saved && (ws!.jobFeedback?.[j.id]?.rating ?? 0) >= 4;
  if (shown) hidden = shown.hidden;
  const now = (next: { kept: boolean; hidden: boolean }, p: Promise<unknown>) => { setShown(next); p.finally(() => setShown(null)); };
  const put = (body: object) => run(() => api<Workspace>("PUT", `/api/jobs/${j.id}/interest`, body)).then((r) => { if (r) setWs(r); return r; });
  const unpass = () => run(() => api<Workspace>("DELETE", `/api/jobs/${j.id}/interest?unhide=1`)).then((r) => r && setWs(r));
  const undo = () => now({ kept: false, hidden: false }, unpass());
  // Keep (Demetre, Nov 24): the button pops, and a toast says where it went with a link to the kept list.
  const keep = () => {
    setPop(true);
    toast(`Kept ${j.company}. Remy will find more like it.`, false, { label: "See kept", run: () => go("/opportunities?kept=1") });
    now({ kept: true, hidden: false }, put({ rating: 5, keep: true }));
  };
  const unkeep = () => now({ kept: false, hidden: false }, run(() => api<Workspace>("DELETE", `/api/jobs/${j.id}/interest`)).then((r) => r && run(() => api<Workspace>("PUT", "/api/ws/savedJobIds", { value: r.savedJobIds.filter((x) => x !== j.id) })).then((r2) => r2 && setWs(r2))));
  const pass = () => {
    toast(`Passed on ${j.company}.`, false, { label: "Undo", run: () => { onUndo(); unpass(); } });
    onPass().then(() => now({ kept: false, hidden: true }, put({ rating: 1, hide: true }).then((r) => { if (!r) onUndo(); })));
  };
  if (hidden) return <button className="btn btn-ghost btn-sm" onClick={undo} data-testid="button-unpass">Passed · undo</button>;
  return (
    <>
      <button className={`btn btn-sm ${kept ? "btn-secondary" : "btn-ghost"}${pop ? " kp-pop" : ""}`} aria-pressed={kept} onAnimationEnd={() => setPop(false)} onClick={kept ? unkeep : keep} data-testid="button-keep">
        <Check size={14} /> {kept ? "Kept" : "Keep"}
      </button>
      <button className="btn btn-ghost btn-sm" onClick={pass} data-testid="button-pass"><X size={14} /> Pass</button>
    </>
  );
}

/** Simpler Remy (Dec 3, owners only): what Remy searches for, as chips, so a lost major or a narrow city shows at once. */
function SearchFor() {
  const { ws } = useStore();
  const access = useAccess();
  if (access("simple") !== "open" || !ws) return null;
  return (
    <div className="card card-pad search-for" data-testid="search-for">
      <span className="small muted">Searching for</span>
      {searchFor(ws).map((c) => <span key={c.key} className={"chip " + (c.missing ? "chip-setup" : c.key === "major" ? "chip-fox" : "chip-plain")} data-testid={`chip-search-${c.key}`}>{c.label}{c.key === "major" && !c.missing ? " ✓" : ""}</span>)}
      <button className="btn btn-ghost btn-sm search-for-change" onClick={() => go("/accounts?tab=profile&edit=targetRoles")} data-testid="button-search-change">Change</button>
    </div>
  );
}
