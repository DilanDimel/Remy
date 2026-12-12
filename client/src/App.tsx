import { releasesOf } from "@shared/features";
import { applyLook } from "@/lib/look";
import { uiFlags } from "./lib/router";
import { hideSplash } from "./lib/splash";
import { Fragment, Suspense, lazy, useEffect, useRef, useState } from "react";
import {
  Award, BarChart3, Briefcase, CalendarDays, ChevronsLeft, ChevronsRight, Compass, FileText, Home as HomeIcon, Menu, Send,
  Check, Gauge, Info, Mic, Minus, ShieldCheck, UserCog, Users,
  ImagePlus, MessageCircle, MessageSquare, Search, ArrowRight, ChevronDown, Square,
  Lock, History, Trash2, Volume2,
  Sun,
} from "lucide-react";
import { ThemeToggle } from "./components/ThemeToggle";
import { canListen, hush, say, speak, spoken, useVoice } from "./lib/voice";
import { StoreProvider, api, daysUntil, fmtDate, rid, useDraft, useOwnerView, useOwnersOnly, useStore, type Theme } from "./lib/store";
import { CAREER_QUEST_ON } from "@shared/game";
import { resumeDiff } from "@shared/resumeDiff";
import { activityDays, dayOf, didToday, todayBrief } from "@shared/activity";
import { useJobs } from "./lib/jobs";
import { go, replaceRoute, useRoute } from "./lib/router";
const PUBLIC = new Set(["/", "/signin", "/welcome", "/about", "/policies", "/privacy", "/terms", "/alumni", ...Object.keys(GUIDES)]);
import { BetaBadge, Empty, Logo, Modal, useTitle, Remy, Rich, Spinner } from "./components/common";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { QuickRate } from "./components/QuickRate";
import { WhatsNew } from "./components/WhatsNew";
import { GameSidebar, useGameRecord } from "./components/Game";
import { Avatar } from "./components/ProfilePhoto";
import { useRemyDoes, useRemyReachOut } from "./lib/remyDoes";
import { RemyDid } from "./components/RemyDid";
import { OfferSlot, RemyOffer } from "./components/RemyOffer";
import { MID_QUERY, SPANNED_QUERY, useIsMobile, useMedia } from "./hooks/use-mobile";
import { PanelResize, usePanelWidths } from "./components/PanelResize";
import { Insider } from "./components/Insider";
import { RemyAway } from "./components/RemyAway";
import { Beta2Welcome } from "./components/Beta2Welcome";
import { answer as answerTailor, endSession as endTailor, isAsking, stopForRequest, onCloseRequest, onOpenRequest, useTailorSession } from "./lib/tailorChat";
import Welcome from "./pages/Welcome";
import { GUIDES, GuidePage } from "./pages/Guides";
import { Careers } from "./pages/Landing2";
import { count as countSignal, startSignals, tidyPath } from "./lib/signals";
import { startAnalytics } from "./lib/analytics";
import { startPresence } from "./lib/presence";
import Home from "./pages/Home";
import PathPage from "./pages/Path";
import Resume from "./pages/Resume";
import Opportunities from "./pages/Opportunities";
import Rewards from "./pages/Rewards";
import { PinMoment } from "./components/PinMoment";
import { OutfitPicker } from "./components/OutfitPicker";
import { About, Policies } from "./pages/Info";
import type { ChatAction, Me, Workspace } from "@shared/types";
// Pages most visits never open load on first use, so the first screen comes up sooner (Dec 7: one 1.7 MB file before).
const Onboarding = lazy(() => import("./pages/Onboarding"));
const Community = lazy(() => import("./pages/Community"));
const CalendarPage = lazy(() => import("./pages/Calendar"));
const Progress = lazy(() => import("./pages/Progress"));
const Interview = lazy(() => import("./pages/Interview"));
const Accounts = lazy(() => import("./pages/Accounts"));
const Brief = lazy(() => import("./pages/Brief"));
const AlumniPage = lazy(() => import("./pages/Alumni"));
const Admin = lazy(() => import("./pages/Admin"));

import { Celebrate } from "./components/Celebrate";
import { RemyTour, tourAgain } from "./components/Tour";
import { ComingSoon, useAccess, useCanGo } from "./components/ComingSoon";
import { BETA_TERMS_LEAD, termsFor } from "@shared/beta";
import { firstName, knownName } from "@shared/names";
import { isNativeApp } from "./lib/native";
import { startMotion } from "./lib/motion";
import { useDeviceLanguage, useT } from "./lib/i18n";
import { FirstLanguage } from "./components/LanguageChoice";


// feature: a key in shared/features.ts; owners release it (or lock it with a teaser) from Admin → Beta.
const NAV: { path: string; label: string; icon: typeof HomeIcon; feature?: string }[] = [
  { path: "/", label: "Home", icon: HomeIcon },
  { path: "/path", label: "My Path", icon: Compass },
  // Owners (Nov 23): every reward in one place, so nobody has to find titles and pins inside My Path (Dilan).
  { path: "/rewards", label: "Achievements", icon: Award, feature: "rewards" },
  { path: "/resume", label: "Resume/CV", icon: FileText },
  { path: "/opportunities", label: "Opportunities", icon: Briefcase },
  { path: "/interview", label: "Interview", icon: Mic, feature: "interview" },
  { path: "/community", label: "Community", icon: Users, feature: "community" },
  { path: "/calendar", label: "Calendar", icon: CalendarDays },
  { path: "/progress", label: "Progress", icon: BarChart3, feature: "tracker" },
];
/** The phone tab bar, like the phone app (Dilan, Nov 25); every other page is a tile in More. */
const TABS = ["/", "/path", "/resume", "/opportunities"];
/** Simpler Remy (owners first, Dec 3, from Julio's testers and the team): five places, the same on every screen.
 *  Achievements live in Account (Dilan, Dec 4), so there is no Extras group any more. */
const SIMPLE_NAV = ["/", "/path", "/resume", "/opportunities", "/progress", "/interview", "/community"]; // My Path back, remade simple (Dilan, Dec 3)
/** Dilan (Dec 4): in the main menu but marked locked until he has tested them. Owners can still open them to test.
 *  Each leaves the group by itself once its feature is released (Dec 10: Tracker and Community). */
const UNTESTED = ["/progress", "/interview", "/community"];
// Calendar is Tracker's first tab now (Dilan, Dec 12), so Tracker takes its place in the phone tab bar.
const SIMPLE_TABS = ["/", "/path", "/resume", "/opportunities", "/progress"];
const SIMPLE_NAME: Record<string, string> = { "/resume": "Resume", "/opportunities": "Jobs", "/progress": "Tracker" };
/** The tab a page lives under on phones: Progress is Jobs → Applied. */
const tabOf = (path: string) => (path === "/progress" ? "/opportunities" : path);
const PHONE_NAME: Record<string, string> = { "Resume/CV": "Resume", Opportunities: "Jobs", Progress: "Jobs" };
const ACCOUNTS: (typeof NAV)[number] = { path: "/accounts", label: "Account", icon: UserCog };
// What Remy knows (Dec 12 proposal, owners-only `knows`): opened from the profile menu and the phone's More sheet.
const BRIEF: (typeof NAV)[number] = { path: "/brief", label: "Today's brief", icon: Sun, feature: "brief" };
const THEME_NAME: Record<Theme, string> = { dark: "Dark mode", light: "Light mode", system: "Matching your device" };
const NOTIFY_NAME: Record<string, string> = { "notify.deadlines": "Deadline reminders", "notify.statusChanges": "Status-change alerts", "notify.weeklyPlan": "Weekly plan emails" };
const settingLabel = (a: Extract<ChatAction, { kind: "setting" }>) =>
  a.key === "theme" ? (a.value === "system" ? "Match my device's theme" : `Turn on ${String(a.value)} mode`) : `Turn ${NOTIFY_NAME[a.key].toLowerCase()} ${a.value ? "on" : "off"}`;

export default function App() {
  return (
    <StoreProvider>
      <ErrorBoundary where="app">
        {/* A page still loading keeps the loading screen up (Root's effect that hides it hasn't run yet). */}
        <Suspense fallback={null}><Root /></Suspense>
      </ErrorBoundary>
    </StoreProvider>
  );
}

function Root() {
  const { loading, bootError, ws, me, config } = useStore();
  const { path } = useRoute();
  // Keep the address honest: signed out, only the front page and sign-in page exist (so deleting an account or
  // signing out doesn't leave /accounts in the bar for the next account); signed in, /signin goes home.
  const signedOut = !me || !ws || !ws.started;
  useEffect(() => {
    if (loading) return;
    if (signedOut && !PUBLIC.has(path) && !(path === "/admin" && me)) replaceRoute("/");
    if (!signedOut && path === "/signin") replaceRoute("/");
  }, [loading, signedOut, path]);
  // Signed-in students: automatic signals for the owners (page visits, rage clicks, errors). Counts only.
  useEffect(() => { if (!loading && !signedOut) { startSignals(); countSignal("page:" + tidyPath(path)); } }, [loading, signedOut, path]);
  // PostHog (lib/analytics.ts): visitors and students, masked, off with Do Not Track.
  useEffect(() => { if (!loading) startAnalytics(me, config); }, [loading, me, config]);
  // Owners only: Team & hours → Using Remy (lib/presence.ts).
  useEffect(() => { if (!loading) startPresence(me); }, [loading, me]);
  // Owner styling has to live here, not in Shell: /about and /admin render outside Shell, so they'd otherwise
  // keep the student look.
  const ownerView = useOwnerView();
  useEffect(() => { document.documentElement.classList.toggle("redesign-2", ownerView); }, [ownerView]);
  // Everyone: motion sized to the device (lib/motion.ts), so slow laptops and phones stay smooth, and what a click opens
  // eases in (Dec 10: was owners only).
  useEffect(() => { const stop = startMotion(); return stop; }, []);
  // Signed in: once things are quiet, fetch the pages that load on demand, so a first visit to Calendar or Account opens
  // at once instead of flashing a spinner. Not on Data saver.
  useEffect(() => {
    if (loading || signedOut || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const id = setTimeout(() => { for (const load of [() => import("./pages/Calendar"), () => import("./pages/Accounts"), () => import("./pages/Progress"), () => import("./pages/Interview"), () => import("./pages/Community")]) load().catch(() => {}); }, 4000);
    return () => clearTimeout(id);
  }, [loading, signedOut]);
  // Owners comparing looks (lib/look.ts): only in Simpler Remy, so students never see one. Here, not in Shell, so setup gets it too.
  const simpleOn = useAccess()("simple") === "open";
  useEffect(() => { applyLook(ownerView && simpleOn); }, [ownerView, simpleOn]);
  // The loading screen in index.html stays up until there's a page to show.
  const publicDoc = path in GUIDES || path === "/about" || path === "/alumni" || path === "/policies" || path === "/privacy" || path === "/terms";
  useEffect(() => { if (!loading || publicDoc) hideSplash(); }, [loading, publicDoc]);
  // Public pages: readable without signing in.
  if (path === "/about") return <About />;
  // Alumni who help students: their own page, no Remy account (pages/Alumni.tsx).
  if (path === "/alumni") return <AlumniPage />;
  if (path === "/policies" || path === "/privacy" || path === "/terms") return <Policies />;
  if (path in GUIDES) return <GuidePage path={path} />;
  if (loading || bootError)
    return <SlowLoading failed={!!bootError} />;
  if (path === "/admin" && me) return <Admin />;
  // The public homepage stays reachable while signed in (its buttons then open the student's Remy).
  // (The phone app has no homepage, so signed in it goes straight to the student's Remy.)
  if (path === "/careers" && !signedOut) return <Careers />;
  if (signedOut || (path === "/welcome" && !isNativeApp)) return <Welcome />;
  if (ws.betaAgreed?.version !== termsFor(config?.beta?.open).version) return <BetaAgreement />;
  if (!ws.onboarding.done) return <Onboarding />;
  return <Shell />;
}

/** Every student agrees to the beta terms once (and again when they change) before using Remy. */
function BetaAgreement() {
  const setup2 = useAccess()("setup2") === "open";
  const face = <Remy size={setup2 ? 56 : 44} mood="wave" />;
  const { setWs, run, config } = useStore();
  const { version, terms, heads } = termsFor(config?.beta?.open);
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  // Shows "scroll to read them all" until the last term is in view (or when the list fits without scrolling).
  const list = useRef<HTMLOListElement>(null);
  const [atEnd, setAtEnd] = useState(true);
  const checkEnd = () => { const l = list.current; if (l) setAtEnd(l.scrollTop + l.clientHeight >= l.scrollHeight - 4); };
  useEffect(() => { checkEnd(); addEventListener("resize", checkEnd); return () => removeEventListener("resize", checkEnd); }, []);
  const agree = async () => {
    setBusy(true);
    const r = await run(() => api<Workspace>("POST", "/api/beta/agree", { version }));
    if (r) setWs(r);
    setBusy(false);
  };
  return (
    <div className="landing-screen auth-stage">
      <div className="lp-beam" aria-hidden><span className="lp-beam-floor" /></div>
      <div className="landing-card fade-up terms-card" data-testid="beta-agreement">
        {/* Option F (Dec 12 proposal, key `setup2`): the same type scale as the sign-in card it follows. */}
        {setup2 ? (
          <div className="terms-head2"><div className="row-between"><span /><ThemeToggle /></div><div className="landing">{face}<h1 className="motto">Before you start</h1><p className="sub">{BETA_TERMS_LEAD}</p></div></div>
        ) : <div className="terms-head">{face}<div><h1>Before you start <BetaBadge /></h1><p className="small muted">{BETA_TERMS_LEAD}</p></div><ThemeToggle /></div>}
        <ol className="terms-list" tabIndex={0} aria-label="Beta terms" ref={list} onScroll={checkEnd}>
          {terms.map((t, i) => <li key={t}><b>{heads[i] || `Point ${i + 1}`}</b><span>{t}</span></li>)}
        </ol>
        {!atEnd && <p className="xs terms-more" aria-hidden>{terms.length} points · scroll to read them all ↓</p>}
        <div className="terms-foot">
          <label className="terms-check">
            <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} data-testid="checkbox-beta-agree" />
            <span>I'm 16 or older (with a parent or guardian's OK if I'm under 18), I understand Remy is in beta, and I agree to these terms and the full Terms of use and Privacy policy, including individual arbitration.</span>
          </label>
          <button className="btn btn-primary btn-lg terms-go" disabled={!ok || busy} onClick={agree} data-testid="button-beta-agree">{busy ? <Spinner /> : null} Agree and continue</button>
          <p className="xs muted">Read the full <a className="auth-link" href="/policies" target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>Terms of use and Privacy policy</a>.</p>
        </div>
      </div>
    </div>
  );
}

// A reload checks the session in well under a second; showing Remy's loading screen for that long reads as a
// different page flashing by, so the screen stays blank unless loading is actually slow.
/** How long the first load may take before Remy says so instead of spinning on (the app's sheets use the same 25 s, #526). */
const STUCK_MS = 25_000;

function SlowLoading({ failed }: { failed?: boolean }) {
  const [slow, setSlow] = useState(false);
  const [stuck, setStuck] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 800), u = setTimeout(() => setStuck(true), STUCK_MS); return () => { clearTimeout(t); clearTimeout(u); }; }, []);
  // The loading screen in index.html covers the page, so it has to go for the message to show.
  useEffect(() => { if (failed || stuck) hideSplash(); }, [failed, stuck]);
  if (failed || stuck)
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 16 }} role="alert" data-testid="boot-stuck">
        <div className="stack" style={{ alignItems: "center", textAlign: "center", maxWidth: 360 }}>
          <Remy size={64} mood="think" />
          <h2>This page isn't loading</h2>
          <p className="muted small">Remy's page is taking longer than it should. Check your connection, then try again.</p>
          <button type="button" className="btn btn-primary" onClick={() => location.reload()} data-testid="button-boot-retry">Try again</button>
        </div>
      </div>
    );
  if (!slow) return null;
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      <div className="stack" style={{ alignItems: "center" }}><Remy size={64} mood="think" /><span className="muted small">Remy is getting things ready…</span></div>
    </div>
  );
}

/** "You're offline" while the device has no connection, like the app's note (Demetre, Nov 26). Everyone sees it. */
function OfflineNote() {
  const [off, setOff] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);
  useEffect(() => {
    const on = () => setOff(false), down = () => setOff(true);
    addEventListener("online", on); addEventListener("offline", down);
    return () => { removeEventListener("online", on); removeEventListener("offline", down); };
  }, []);
  if (!off) return null;
  return <div className="offline-note" role="status" data-testid="banner-offline">You're offline. Remy will save again once you're back.</div>;
}

function isMobileNow() {
  return typeof window !== "undefined" && window.matchMedia("(max-width: 1099px)").matches;
}

/** Phones: Remy's round button floats over the page, so it steps aside while you scroll down (it was covering buttons
 *  like "Ask" on My Path) and comes back as soon as you scroll up or reach the end. Same pattern as browser toolbars. */
function useDockAway() {
  useEffect(() => {
    const phone = matchMedia("(max-width: 690px), (horizontal-viewport-segments: 2)"), root = document.documentElement;
    let last = scrollY;
    const on = () => {
      const y = scrollY, end = y + innerHeight >= document.documentElement.scrollHeight - 4;
      if (Math.abs(y - last) < 6) return;
      root.classList.toggle("dock-away", phone.matches && y > last && y > 80 && !end);
      last = y;
    };
    addEventListener("scroll", on, { passive: true });
    return () => { removeEventListener("scroll", on); root.classList.remove("dock-away"); };
  }, []);
}

function Shell() {
  useDockAway();
  const { ws, save, me, config } = useStore();
  const ownerView = useOwnerView();
  // Simpler Remy: Remy speaks when asked, so he doesn't open his panel to start a conversation himself.
  const quietRemy = useAccess()("simple") === "open";
  useRemyReachOut(ownerView && !quietRemy);
  useRemyDoes(ownerView); // owners: what Remy does from chat shows on screen right away (lib/remyDoes.ts)
  useGameRecord(ws, CAREER_QUEST_ON && ownerView); // Career quest (paused Nov 21; owners only when on): keeps the week on every page
  // Demetre's redesign (plain titles, phone layout, less "AI template" look): checked by owners on Nov 21 and released
  // to everyone the same day. The styles still live under .design-preview in index.css, to fold in later.
  useEffect(() => {
    document.documentElement.classList.add("design-preview");
  }, []);
  // Redesign stage 2 (owners first, Nov 21): one Remy, the Home "one thing now" card, moving sidebar icons.
  useEffect(() => {
    document.documentElement.classList.toggle("redesign-2", ownerView);
  }, [ownerView]);
  // Owners: the phone browser's bar (Android Chrome, iPhone Safari) matches the page instead of staying near-black over a light app.
  const { theme } = useStore();
  useEffect(() => {
    const m = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!m || !ownerView) return;
    const base = m.content;
    // next frame: the store sets the theme on <html> after this effect runs
    const f = requestAnimationFrame(() => { m.content = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() || base; });
    return () => { cancelAnimationFrame(f); m.content = base; };
  }, [ownerView, theme]);
  // A match email's Yes / Not now (redesign stage 5): read from the link once, before a page rewrites the address.
  // The answer is only counted (owners see the Yes rate); the workspace isn't replaced, so it can't race the page.
  const { toast, refresh } = useStore();
  const [nudgeAnswer] = useState(() => { const p = new URLSearchParams(location.search); const id = p.get("nudge"), a = p.get("a"); return id && (a === "yes" || a === "later") ? { id, a } : null; });
  useEffect(() => {
    if (!nudgeAnswer) return;
    // "Yes, I sent it" (a follow-through email, the only Yes that opens Tracker) moves that card to Applied on the server, so the page reloads it.
    const sent = nudgeAnswer.a === "yes" && location.pathname === "/progress";
    api("POST", `/api/nudges/${encodeURIComponent(nudgeAnswer.id)}`, { answer: nudgeAnswer.a }).then(() => { if (sent) { refresh(); toast("Marked as applied. Remy will remind you when to follow up."); } }).catch(() => {});
    if (nudgeAnswer.a === "later") toast(location.pathname === "/" ? "Okay, not now." : "Okay, not now. Remy won't bring that opening up again.");
  }, []);
  // Not now from a deadline reminder email: stop reminders for those deadlines.
  useEffect(() => {
    const skip = new URLSearchParams(location.search).get("skip");
    if (!skip) return;
    api("POST", "/api/reminders/skip", { keys: skip.split(",") }).then(() => toast("Okay. Remy won't remind you about that deadline again.")).catch(() => {});
  }, []);
  const { path, query } = useRoute();
  const [asstPage, setAsstPage] = useState<boolean | null>(null);
  const [more, setMore] = useState(false);
  const [feedback, setFeedback] = useState(false);
  const [flyIn, setFlyIn] = useState(() => uiFlags.flyIn);
  useEffect(() => {
    if (flyIn) {
      uiFlags.flyIn = false;
      const t = setTimeout(() => setFlyIn(false), 900);
      return () => clearTimeout(t);
    }
  }, [flyIn]);
  useEffect(() => { if (isMobileNow() || path.startsWith("/path") || path.startsWith("/interview")) setAsstPage(null); }, [path]);
  const w = ws as Workspace;
  // Remy stays open on every page until the student minimizes him. On small screens the
  // panel would cover the page, so there he starts minimized as the docked fox button.
  const isMobile = typeof window !== "undefined" && window.matchMedia("(max-width: 1099px)").matches;
  // Owners on My Path talk to Remy inside his office (PathBoard.tsx), so his panel stays closed there unless something
  // (a tailoring conversation) asks for it.
  // Interview (Dilan, Nov 27), for everyone: Remy is built into the page (RemyAskInline), so the panel closes there too.
  // Simpler Remy: My Path is the plan now (the office is gone, Dec 4), so the Ask Remy face stays there like on every tab.
  const inOffice = (ownerView && !quietRemy && path.startsWith("/path")) || path.startsWith("/interview");
  // Simpler Remy: his panel waits closed until the student opens it.
  // A dual-screen phone opened flat: Remy's panel fills the right screen (the page stays on the left), so nothing sits on the hinge.
  const spanned = useMedia(SPANNED_QUERY);
  const asstOpen = inOffice ? asstPage === true : asstPage ?? (spanned || (!isMobile && !quietRemy && w.settings.assistantOpen));
  const setAsst = (open: boolean) => {
    setAsstPage(open);
    if (!isMobile) save("settings", { assistantOpen: open });
  };
  // A tailoring conversation opens Remy so the student can answer him.
  useEffect(() => { return onOpenRequest(() => setAsstPage(true)); }, []);
  useEffect(() => { return onCloseRequest(() => setAsstPage(false)); }, []);
  // On phones and small tablets the panel covers the page like a sheet, so Escape minimizes it like any sheet
  // (found by the Dec 12 click-through: a keyboard user had no way back but the Minimize button).
  useEffect(() => {
    if (!asstOpen || !isMobile) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("[role=dialog][aria-modal=true]")) setAsst(false); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [asstOpen, isMobile]);
  // Open foldables and small tablets (768 to 1,099 wide): the sidebar starts as icons so the page gets the room; the
  // toggle still opens it for this visit without changing the saved desktop choice.
  const mid = useMedia(MID_QUERY);
  const [midOpen, setMidOpen] = useState(false);
  const access = useAccess();
  const collapsed = mid || spanned ? !midOpen : w.settings.navCollapsed;
  const simple = access("simple") === "open";
  const rel = releasesOf(config?.features);
  const ownersNow = useOwnersOnly(); // the real owner switch: students still see "Coming soon" after the redesign release
  const untested = UNTESTED.filter((p) => { const f = NAV.find((n) => n.path === p)?.feature; return !f || rel[f] !== "released"; });
  const locked = (n: { feature?: string; path?: string }) => (!!n.feature && access(n.feature) === "locked") || (simple && !!n.path && untested.includes(n.path));
  const sizing = simple && ownerView && !mid && !spanned && !isMobile; // owners on desktop can drag the menu and Remy's panel wider or narrower
  const panels = usePanelWidths(sizing);
  const allNav = NAV.filter((n) => !n.feature || access(n.feature) !== "hidden").map((n) => (simple && SIMPLE_NAME[n.path] ? { ...n, label: SIMPLE_NAME[n.path] } : n));
  // Untested pages sit last, under their own heading; released ones join the main list.
  // If Tracker were ever locked for someone, Calendar keeps its own place so dates are never out of reach.
  const calOwn = access("tracker") === "locked";
  const nav = simple ? [...(calOwn ? [...SIMPLE_NAV, "/calendar"] : SIMPLE_NAV).filter((p) => !untested.includes(p)), ...untested].flatMap((p) => allNav.filter((n) => n.path === p)) : allNav;
  // Pages still open by link (a Tracker row's "Practice for this interview"), they're just not in the menu.
  const routable = simple ? allNav : nav;
  // Phones keep five tabs. My Path is one of them for everyone (Dec 4 audit: owners had to hunt for it); Calendar sits in More.
  const tabs = simple ? (calOwn ? SIMPLE_TABS.map((p) => (p === "/progress" ? "/calendar" : p)) : SIMPLE_TABS) : TABS;
  const tabFor = simple ? (p: string) => (p === "/calendar" && !calOwn ? "/progress" : p) : tabOf;
  const t = useT();
  useDeviceLanguage();
  useEffect(() => { if (simple && path.startsWith("/rewards")) replaceRoute("/accounts?tab=achievements"); }, [simple, path]);
  // What Remy knows lives in Account's memory tab now (Dec 12), so old /knows links land there.
  useEffect(() => { if (path.startsWith("/knows")) replaceRoute("/accounts?tab=memory"); }, [path]);
  const current = path.startsWith("/accounts") || path.startsWith("/knows") ? ACCOUNTS : path.startsWith("/brief") && access("brief") === "open" ? BRIEF : routable.find((n) => (n.path === "/" ? path === "/" : path.startsWith(n.path))) || NAV[0];
  useTitle(current.label);
  const pendingReview = w.applications.reduce((s, a) => s + a.changes.filter((c) => c.status === "pending").length, 0);
  const openSuggestions = w.suggestions.filter((s) => s.state === "open").length;
  const page = (() => {
    switch (current.path) {
      case "/path": return <PathPage query={query} />;
      case "/resume": return <Resume query={query} />;
      case "/opportunities": return <Opportunities query={query} />;
      case "/community": return <Community />;
      case "/calendar": return simple && !calOwn ? <Progress calendar /> : <CalendarPage />;
      case "/progress": return <Progress />;
      // Simpler Remy: Achievements is a tab in Account (Dilan, Dec 4); old /rewards links land there.
      case "/rewards": return simple ? <Accounts query={new URLSearchParams("tab=achievements")} /> : <Rewards query={query} />;
      case "/interview": return <Interview />;
      case "/accounts": return <Accounts query={query} />;
      case "/brief": return <Brief />;
      default: return path === "/" || NAV.some((n) => n.path !== "/" && path.startsWith(n.path)) ? <Home />
        // An old or mistyped link used to show Home quietly, with the wrong address still in the bar.
        : <Empty title={t("That page doesn't exist")} body={t("The link may be old or mistyped. Everything is still in the menu.")} action={<button className="btn btn-primary" onClick={() => go("/")} data-testid="button-notfound-home">{t("Go to Home")}</button>} />;
    }
  })();
  const soon = current.feature && access(current.feature) === "locked" ? current.feature : "";
  const shownPage = soon ? <ComingSoon feature={soon}>{page}</ComingSoon> : page;
  const initials = (w.profile.preferredName || knownName(w) || "S").split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className={`shell ${collapsed ? "nav-collapsed" : ""} ${asstOpen ? "asst-open" : ""}${sizing ? " sizable" : ""}`} style={panels.style}>
      <OfflineNote />
      <aside className="sidebar" aria-label="Main navigation">
        {sizing && <PanelResize side="nav" width={panels.widths.nav} onSize={(v) => panels.set("nav", v)} folded={collapsed} onFold={(f) => save("settings", { navCollapsed: f })} />}
        <div className="brand">
          <span className="logo" aria-label="Remy"><Logo /><BetaBadge /></span>
          <button className="icon-btn" onClick={() => mid ? setMidOpen(!midOpen) : save("settings", { navCollapsed: !collapsed })} aria-label={collapsed ? "Expand navigation" : "Collapse navigation"} data-testid="button-toggle-nav">
            {collapsed ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}
          </button>
        </div>
        {nav.map((n) => (<Fragment key={n.path}>
          {simple && n.path === untested.find((p) => nav.some((x) => x.path === p)) && <div className="nav-group" data-testid="nav-untested-label">{ownersNow ? t("Not tested yet") : t("Coming soon")}</div>}
          <a href={n.path} className="nav-item" aria-current={tabFor(current.path) === n.path ? "page" : undefined} title={t(n.label)} data-testid={`nav-${n.label.toLowerCase().replace(/[^a-z]/g, "")}`}>
            <n.icon size={19} />
            <span className="nav-label">{t(n.label)}</span>
            {n.path === "/resume" && pendingReview > 0 && <span className="count">{pendingReview}</span>}
            {n.path === "/progress" && openSuggestions > 0 && <span className="count">{openSuggestions}</span>}
            {locked(n) && <Lock size={14} className="nav-lock" aria-label="Coming soon" />}
          </a>
        </Fragment>))}
        {/* Career quest: owners only while it's tested (Dilan, Nov 19); a big release later. */}
        {CAREER_QUEST_ON && ownerView && !simple && ws && <GameSidebar w={ws} />}
        {/* Open access (Nov 24): feedback one click away on every page, not only in the account menu (phones: More). */}
        <div className="side-news">{(ownerView || config?.beta?.open) && <button className="nav-item" onClick={() => setFeedback(true)} title="Tell the Remy team what's confusing or broken" data-testid="nav-feedback"><MessageSquare size={19} /><span className="nav-label">{t("Send feedback")}</span></button>}<WhatsNew /><a className="nav-item" href="/welcome" title="Remy's homepage" data-testid="nav-homepage"><Info size={19} /><span className="nav-label">{t("Remy homepage")}</span></a></div>
        <OwnerTools />
        <ProfileMenu initials={initials} active={path.startsWith("/accounts")} />
      </aside>

      <Celebrate />
      {access("rewards") === "open" && <PinMoment />}
      <Beta2Welcome />
      <FirstLanguage />
      <RemyTour />
      <main className="main" id="main">
        <div className="topbar">
          <div className={"crumb" + (current.path === "/" ? " home" : "")}><span className="crumb-root">Remy › </span><b data-short={t(PHONE_NAME[current.label] || current.label)}>{t(current.label)}</b></div>
          <div style={{ marginLeft: "auto" }} className="row">
            {!asstOpen && !ownerView && !inOffice && (
              <button className="btn btn-secondary btn-sm hide-sm" onClick={() => setAsst(true)} data-testid="button-open-assistant">
                <Remy size={18} /> Open Remy
              </button>
            )}
            {/* Redesign stage 2 (owners first): with his panel closed, Remy waits as his face at the top right, the one way
                to open him on every page and screen size (Dilan, Nov 22: the top-centre spot "looks weird"). */}
            {!asstOpen && ownerView && !inOffice && (
              <button className="remy-dock" onClick={() => setAsst(true)} data-testid="button-open-assistant" aria-label="Open Remy" title="Ask Remy">
                <span className="remy-dock-face"><Remy shape="bust" size={36} mood="happy" /></span>
                <span className="remy-dock-name">Ask Remy</span>
              </button>
            )}
            {simple && <button className="me-btn" onClick={() => setMore(true)} aria-label={t("Account and more")} data-testid="button-phone-account">{initials}</button>}
          </div>
        </div>
        {/* Simpler Remy: one Remy note per page; Home already has "your one thing right now". */}
        {ownerView && <RemyOffer />}
        <div className="page fade-up" key={current.path}><ErrorBoundary where={`page:${current.path}`} resetKey={current.path}>{(ownerView || config?.beta?.open) && current.path === "/" && <Insider />}<Suspense fallback={<div className="page-loading" data-testid="page-loading"><Spinner /></div>}>{shownPage}</Suspense></ErrorBoundary></div>
      </main>

      {asstOpen && <aside className="assistant" aria-label="Remy assistant" data-testid="assistant-panel">{sizing && <PanelResize side="asst" width={panels.widths.asst} onSize={(v) => panels.set("asst", v)} onFold={(f) => f && setAsst(false)} />}<ErrorBoundary where="assistant" compact><Assistant page={current.label} onMinimize={() => setAsst(false)} flyIn={flyIn} /></ErrorBoundary></aside>}

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {tabs.flatMap((p) => nav.filter((n) => n.path === p)).map((n) => (
          <a key={n.path} href={n.path} aria-current={tabFor(current.path) === n.path ? "page" : undefined} data-testid={`tab-${n.label.toLowerCase().replace(/[^a-z]/g, "")}`}>
            <n.icon size={19} />
            {t(PHONE_NAME[n.label] || n.label)}
          </a>
        ))}
        {/* Simpler Remy: five tabs and no More; Account, feedback and Extras open from the initials in the top bar. */}
        {!simple && <a href="#" onClick={(e) => { e.preventDefault(); setMore(true); }} aria-current={!TABS.includes(tabOf(current.path)) ? "page" : undefined} data-testid="mobile-more"><Menu size={19} />{t("More")}</a>}
      </nav>
      {!asstOpen && !inOffice && (
        <button className="asst-fab fade-up" onClick={() => setAsst(true)} data-testid="button-fab-assistant" aria-label="Open Remy">
          <Remy shape="bust" size={30} mood="wave" /> <span>Ask Remy</span>
        </button>
      )}
      {more && (
        <Modal title={t("More")} onClose={() => setMore(false)}>
          {/* Phones (Dilan, Nov 25): a bottom sheet with the other pages as tiles, in side bar order, then help and about. */}
          <div className="more-sheet">
            <div className="more-tiles">
              {[...nav.filter((n) => !tabs.includes(tabFor(n.path))), ACCOUNTS, ...(access("brief") === "open" ? [BRIEF] : [])].map((n) => (
                <button key={n.path} className="more-tile" aria-current={current.path === n.path ? "page" : undefined} onClick={() => { setMore(false); go(n.path); }} data-testid={`more-${n.label.toLowerCase().replace(/[^a-z]/g, "")}`}><n.icon size={21} /><span>{t(n.label)}</span>{locked(n) && <Lock size={13} className="nav-lock" aria-label="Coming soon" />}</button>
              ))}
            </div>
            <WhatsNew />
            <button className="nav-item" onClick={() => { setMore(false); setFeedback(true); }} data-testid="more-feedback"><Send size={19} />{t("Send feedback")}</button>
            <button className="nav-item" onClick={() => { setMore(false); tourAgain(save); go("/"); }} data-testid="mobile-tour"><Compass size={19} />{t("Show me around again")}</button>
            <a className="nav-item" href="/welcome" data-testid="more-homepage"><HomeIcon size={19} />{t("Remy homepage")}</a>
            <button className="nav-item" onClick={() => { setMore(false); go("/about"); }} data-testid="more-about"><Info size={19} />{t("About Remy")}</button>
            <button className="nav-item" onClick={() => { setMore(false); go("/policies"); }} data-testid="more-policies"><ShieldCheck size={19} />Privacy & terms</button>
            {me?.owner ? <OwnerTools onDone={() => setMore(false)} /> : null}
          </div>
        </Modal>
      )}
      {feedback && <FeedbackModal onClose={() => setFeedback(false)} />}
    </div>
  );
}

// On every page: Remy explains the screen they're on, for them (the tour stays in the menu under their name).
const LOOKING = "What am I looking at?";
// Design preview (owners, Nov 21): Remy opens with one line about the page you're on, in his voice, instead of the
// centred "Hi, I'm Remy." greeting every AI panel has (Demetre's redesign plan).
const INTRO: Record<string, string> = {
  Home: "The big card on Home is the one thing I'd do next. Ask me about it, or about anything in your search.",
  "My Path": "This is where you work out a direction. Ask me what your major leads to, or what a job is really like.",
  "Resume/CV": "Everything here comes from your own resume; I never invent experience. Ask me which of yours is strongest.",
  Opportunities: "These are ranked for you: openings you can apply to and that fit your background come first. Ask me why one fits.",
  Interview: "Practice your stories here before the real thing. Ask me what they're likely to ask you.",
  Community: "This is for the people who can help you. Ask me how to reach out to one of them.",
  Calendar: "Your deadlines and events, together. Ask me to help you plan around them.",
  Progress: "Every application you've sent and what comes next on each. Ask me what to do after a reply.",
  Accounts: "Your profile and what I remember about you. Ask me what I know, or tell me what to forget.",
};

// Redesign stage 2 (owners first): Coming up, then every past session by day (Dilan, Nov 23: "show all previous
// sessions"). A day's chat folds open to its messages.
const dayName = (day: string) => { const t = dayOf(new Date().toISOString()), y = dayOf(new Date(Date.now() - 864e5).toISOString()); return day === t ? "Today" : day === y ? "Yesterday" : fmtDate(day); };
const ACT_ICO = { chat: MessageCircle, did: Check, found: Search, apply: FileText, step: Check } as const;
function RemyActivity() {
  const { ws } = useStore();
  const w = ws!;
  const [more, setMore] = useState(false);
  const [openDay, setOpenDay] = useState("");
  const soon = [
    ...w.calendar.filter((c) => (daysUntil(c.date) ?? -1) >= 0).map((c) => ({ id: c.id, title: c.title, date: c.date })),
    ...w.tasks.filter((t) => !t.done && t.due && (daysUntil(t.due) ?? -1) >= 0).map((t) => ({ id: t.id, title: t.title, date: t.due })),
  ].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
  const { fits } = useJobs();
  const days = activityDays(w, fits);
  const shown = more ? days : days.slice(0, 5);
  return (
    <div className="asst-activity" data-testid="remy-activity">
      <b className="small">Coming up</b>
      {soon.length ? soon.map((s) => <div key={s.id} className="act-row"><span className="act-ico"><CalendarDays size={14} /></span><span>{s.title}<span className="xs muted"> · {fmtDate(s.date)}</span></span></div>)
        : <p className="xs muted">Nothing due yet. When you save an opening or add a to-do with a date, it shows here.</p>}
      {!days.length && <><b className="small" style={{ marginTop: 10 }}>History</b><p className="xs muted">Nothing yet. As we talk, and as I read your resume, find openings and tailor applications, every session is kept here.</p></>}
      {shown.map((d) => (
        <section key={d.day} className="act-day" data-testid="activity-day">
          <b className="small act-day-h">{dayName(d.day)}</b>
          {d.events.map((e) => {
            const Ico = ACT_ICO[e.kind];
            const body = <><span className={"act-ico" + (e.kind === "did" ? " done" : "")}><Ico size={13} /></span><span className="grow">{e.text}{e.count && e.count > 1 ? <span className="xs muted"> · {e.kind === "chat" ? `${e.count} messages` : `×${e.count}`}</span> : null}</span></>;
            if (e.kind === "chat") return (
              <div key={e.kind + e.text}>
                <button className="act-row act-btn" aria-expanded={openDay === d.day} onClick={() => setOpenDay(openDay === d.day ? "" : d.day)} data-testid="button-activity-chat">{body}<ChevronDown size={14} className="act-chev" /></button>
                {openDay === d.day && <div className="act-chat">{d.chat.map((m) => <div key={m.id} className={`bubble ${m.role === "user" ? "bubble-user" : "bubble-ai"}`}>{m.role === "user" ? m.text : <Rich text={m.text} />}</div>)}</div>}
              </div>
            );
            return e.link
              ? <button key={e.kind + e.text} className="act-row act-btn" onClick={() => go(e.link!)} data-testid="button-activity-open">{body}</button>
              : <div key={e.kind + e.text} className="act-row">{body}</div>;
          })}
          {d.chat.filter((m) => m.did?.some((x) => !x.noUndo)).map((m) => <RemyDid key={m.id} m={m} />)}
        </section>
      ))}
      {days.length > 5 && <button className="btn btn-ghost btn-sm" onClick={() => setMore(!more)} data-testid="button-activity-more">{more ? "Show less" : `Show ${days.length - 5} earlier day${days.length - 5 === 1 ? "" : "s"}`}</button>}
    </div>
  );
}

/** Empty chat (owners): Remy opens with what happened today instead of waiting to be asked. */
/** Owners: today's news (new openings, a deadline, the next to-do) as one opener in Remy's words, and how many things
 *  he did today (shown on the Activity button instead of a card). Nov 27: the Today card made the panel too busy. */
function useToday() {
  const { ws } = useStore();
  const { jobs, fits } = useJobs();
  const rows = todayBrief({ ...ws!, jobs: jobs || ws!.jobs }, new Date(), fits);
  const first = firstName(ws!);
  const h = new Date().getHours();
  const said = rows.filter((r) => r.kind !== "did").slice(0, 2).map((r) => r.text.replace(/\.$/, "")).join(". ");
  return { line: said ? `${h >= 22 || h < 4 ? "Hey" : h < 12 ? "Morning" : h < 18 ? "Hi" : "Evening"}${first ? `, ${first}` : ""}. ${said}. Want help with it?` : "", did: didToday(ws!) };
}

/** Remy's taps: the first is the one he'd pick (orange), the rest wait under "Something else". Each sends its words. */
function AskChips({ asks, more = [], send }: { asks: string[]; more?: string[]; send: (s: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="asst-chips" data-testid="remy-chips">
      {asks.map((s, i) => <button key={s} className={"asst-chip" + (i === 0 ? " go" : "")} onClick={() => send(s)} data-testid="button-remy-chip">{s}</button>)}
      {open && more.map((s) => <button key={s} className="asst-chip" onClick={() => send(s)} data-testid="button-remy-chip">{s}</button>)}
      {!open && more.length > 0 && <button className="asst-more" onClick={() => setOpen(true)} aria-expanded={false} data-testid="button-remy-more">Something else <ChevronDown size={13} /></button>}
    </div>
  );
}

// Owners: while Remy starts his answer, bouncing dots and what he's doing, so the wait doesn't look frozen.
const THINKING = ["Remy is reading your message", "Looking at your profile", "Checking your openings", "Writing his answer"];
function RemyThinking() {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((n) => Math.min(n + 1, THINKING.length - 1)), 1100); return () => clearInterval(t); }, []);
  return (
    <div className="remy-thinking" role="status" aria-live="polite" data-testid="chat-thinking">
      <span className="lp-typing"><i /><i /><i /></span>
      <span key={i} className="xs muted fade-up">{THINKING[i]}…</span>
    </div>
  );
}

const PROFILE_NAME: Record<string, string> = { major: "Major", minors: "Minor", school: "School", graduation: "Graduation", location: "Location" };
const STARTERS: Record<string, string[]> = {
  Home: ["What should I focus on this week?", "Which opening fits me best right now?", "I'm not sure what career I want. Where do I start?"],
  "My Path": ["What jobs does my major lead to?", "What skill gap matters most for me?"],
  "Resume/CV": ["Which of my experiences is strongest?", "What's missing from my resume?"],
  Opportunities: ["Which deadlines are closest?", "Which of these do I actually qualify for?"],
  Interview: ["What will they ask me in an internship interview?", "Which of my stories fits a leadership question?"],
  Community: ["How do I ask an alum for a 15-minute chat?"],
  Calendar: ["Help me plan around my deadlines"],
  Progress: ["What should I do after an interview invite?"],
  Accounts: ["What do you remember about me?"],
};

function Assistant({ page, onMinimize, flyIn }: { page: string; onMinimize: () => void; flyIn: boolean }) {
  const { ws, setWs, run, save, config, theme, setTheme, toast } = useStore();
  const stage2 = useOwnerView(); // redesign stage 2: streaming, Activity, Today's news, owners first
  const simple = useAccess()("simple") === "open"; // Simpler Remy: the closer hello header (Dec 4 preview)
  const today = useToday();
  const phone = useIsMobile(); // phones: "Remy noticed" is his message in the chat, not a card squeezing it (Dilan, Nov 25)
  const pg = stage2 && page === "Account" ? "Accounts" : page; // owners: Account had Home's intro (the nav label is "Account")
  // A page that is still "Coming soon" for this student gets no intro or questions about using it.
  const canGo = useCanGo();
  const shut = (pg === "Interview" && !canGo("/interview")) || (pg === "Community" && !canGo("/community"));
  const [msg, setMsg] = useDraft("chat");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ text: string; reply: string } | null>(null); // owners: sent, not saved yet
  // The streamed reply is typed out at a steady pace: the model often sends it in one or two big pieces after a pause.
  const [shown, setShown] = useState(0);
  const shownRef = useRef(0), targetRef = useRef(0);
  targetRef.current = pending?.reply.length || 0;
  useEffect(() => {
    if (!pending?.reply) { shownRef.current = 0; setShown(0); return; }
    if (shownRef.current >= pending.reply.length) return;
    // A timer, not requestAnimationFrame: frames stop in a background tab and the typing would stall at 0.
    const t = setTimeout(() => { shownRef.current = Math.min(pending.reply.length, shownRef.current + 3); setShown(shownRef.current); }, 16);
    return () => clearTimeout(t);
  }, [pending?.reply, shown]);
  const [hiddenDrafts, setHiddenDrafts] = useState<string[]>([]); // chat resume drafts dismissed with "Not now"
  const end = useRef<HTMLDivElement>(null);
  const [greeting, setGreeting] = useState(true);
  useEffect(() => { const t = setTimeout(() => setGreeting(false), 2800); return () => clearTimeout(t); }, []);
  const chat = ws!.chat;
  // A tailoring conversation (started by "Tailor with AI") takes over the chat box while Remy is asking.
  const tailor = useTailorSession();
  const asking = isAsking(tailor);
  const tailorEnd = useRef<HTMLDivElement>(null);
  useEffect(() => { tailorEnd.current?.scrollIntoView({ block: "end" }); }, [tailor?.log.length]);
  const lastAi = [...chat].reverse().find((m) => m.role !== "user")?.id;
  // Owners: talk to Remy. A message you said out loud gets its answer read back.
  const talked = useRef<string | null>(null);
  const talkOn = useOwnersOnly(); // talking to Remy by mic is owners only for now; "Hear it" on replies is for everyone (Dec 10)
  const voice = useVoice(setMsg, (t) => { talked.current = lastAi || ""; send(t); }, (m) => toast(m, true));
  useEffect(() => {
    if (talked.current === null || !lastAi || lastAi === talked.current || busy) return;
    talked.current = null;
    speak(chat.find((m) => m.id === lastAi)?.text || "");
  }, [lastAi, busy]);
  const [cheer, setCheer] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (!lastAi || lastAi === cheer) return;
    const t = setTimeout(() => setCheer(lastAi), 1300);
    return () => clearTimeout(t);
  }, [lastAi]);
  const mood = busy || tailor?.stage === "working" || tailor?.stage === "reading" ? "think" : greeting || asking ? "wave" : lastAi && lastAi !== cheer ? "happy" : "idle";
  // Owners: an empty chat starts at the top, so "Here's today" isn't scrolled out of view on short screens.
  useEffect(() => { if (stage2 && !chat.length && !busy) return; end.current?.scrollIntoView({ block: "end" }); }, [chat.length, busy, pending?.reply.length]);
  const send = async (text: string) => {
    if (asking && !stopForRequest(text)) { setMsg(""); await answerTailor(text, { setWs, run }); return; }
    if (!text.trim() || busy) return;
    // A finished tailoring or outreach conversation is closed when the student starts chatting,
    // so the reply appears at the bottom instead of above it, out of view.
    if (tailor?.stage === "done") endTailor();
    setBusy(true);
    setMsg("");
    // Owners: their message shows at once and Remy's reply appears as it is written (?stream=1).
    if (stage2) setPending({ text, reply: "" });
    // The exact screen (address + the tabs and switches selected on it), so "what is this?" gets an answer about what's
    // in front of them. Home and Opportunities use pressed switch buttons, not tabs.
    const tabs = [...document.querySelectorAll(".main [role=tab][aria-selected=true], .main .seg [aria-pressed=true]")].map((t) => (t.getAttribute("aria-label") || t.textContent || "").trim()).filter(Boolean);
    const body = { message: text, page, where: location.pathname + location.search, tabs };
    const w = await run(() => stage2
      ? api<Workspace>("POST", "/api/ai/chat?stream=1", body, (d) => { if (typeof d.reply === "string") setPending({ text, reply: d.reply }); })
      : api<Workspace>("POST", "/api/ai/chat", body));
    // Let the typing finish before the saved message replaces it (at most a few seconds).
    for (let i = 0; w && stage2 && i < 150 && shownRef.current < targetRef.current; i++) await new Promise((r) => setTimeout(r, 30));
    if (w) setWs(w);
    else if (stage2) setMsg(text); // it failed: give them their words back to try again
    setPending(null);
    setBusy(false);
  };
  const remember = async (text: string) => {
    const w = await run(() => api<Workspace>("POST", "/api/memory/remember", { text }), "Saved to your AI memory");
    if (w) setWs(w);
  };
  const remembered = new Set(ws!.memory.map((m) => m.text));
  // A button Remy offered under a reply. Already-done ones show as done, so a second tap can't add it twice.
  const roles = ws!.profile.targetRoles.split(/,\s*/).filter(Boolean);
  const isDone = (a: ChatAction) => a.kind === "task" ? ws!.tasks.some((t) => t.title === a.title) : a.kind === "role" ? roles.some((r) => r.toLowerCase() === a.title.toLowerCase())
    : a.kind === "setting" ? settingNow(a.key) === a.value : a.kind === "profile" ? ws!.profile[a.field] === a.value : false;
  const settingNow = (key: string) => key === "theme" ? theme : ws!.settings.notify[key.split(".")[1] as keyof Workspace["settings"]["notify"]];
  const act = (a: ChatAction) => {
    if (a.kind === "open") return go(a.link);
    // The receipt says exactly what changed and where to undo it; run() reports a failed save instead.
    if (a.kind === "setting" && a.key === "theme") return run(() => setTheme(a.value as Theme), `${THEME_NAME[a.value as Theme]} is on. Change it anytime in Account → Appearance.`);
    if (a.kind === "setting") return run(() => save("settings", { notify: { ...ws!.settings.notify, [a.key.split(".")[1]]: a.value } }), `${NOTIFY_NAME[a.key]} ${a.value ? "on" : "off"}. Other reminders are unchanged.`);
    if (a.kind === "task") return run(() => save("tasks", [{ id: rid("t"), title: a.title, why: a.why, due: a.due || "", category: "Prepare", done: false, source: "Remy chat" }, ...ws!.tasks]), "Added to your to-dos");
    // Owners: a profile change re-checks openings and approved versions, so Remy asks and the student taps.
    if (a.kind === "profile") return run(() => save("profile", { ...ws!.profile, [a.field]: a.value }), `${PROFILE_NAME[a.field]} updated to ${a.value}`);
    if (a.kind !== "role") return; // save / tailor and the rest are done by Remy himself (owners), never offered as buttons
    return run(() => save("profile", { ...ws!.profile, targetRoles: [...roles, a.title].join(", ") }), `Remy will look for ${a.title} openings too`);
  };
  const [view, setView] = useState<"chat" | "activity">("chat");
  const hello = simple && view === "chat" && chat.length === 0 && !tailor && !busy && !pending;
  const starters = [...(!shut && STARTERS[pg] || STARTERS.Home), LOOKING];
  const [clearing, setClearing] = useState(false); // two taps: Clear chat, then Yes, clear it
  const clearChat = async () => {
    setClearing(false);
    // Owners: the chat empties at once and the server catches up; it comes back if the clear didn't save.
    if (stage2 && ws) {
      const before = ws;
      setWs({ ...ws, chat: [] });
      const w = await run(() => api<Workspace>("DELETE", "/api/chat"), "Chat cleared");
      setWs(w ?? before);
      return;
    }
    const w = await run(() => api<Workspace>("DELETE", "/api/chat"), "Chat cleared"); if (w) setWs(w);
  };
  return (
    <>
      {/* One slim row for everyone (Nov 27, Dilan: "I don't know where to look"): Remy, then small icons. */}
      {/* Simpler Remy (Dec 4, Dilan: the Muse-style panel "felt closer"): before the first message Remy greets you face to
          face in a ring, then the header folds back to the slim row so the conversation gets the room. */}
      <div className={"asst-top" + (hello ? " asst-hello" : "")}>
        <OutfitPicker mood={mood} big={hello} className={flyIn ? "fly-in" : ""} />
        <div className="asst-who"><b>Remy</b><span className={"xs asst-status" + (config?.ai.available ? " on" : "")}><i />{config?.ai.available ? "Here for you" : "AI off on this server"}</span></div>
        <div className="asst-acts">
          {view === "chat" && chat.length > 0 && <button className="asst-icon" onClick={() => setClearing(true)} aria-label="Clear chat" title="Clear chat" data-testid="button-clear-chat"><Trash2 size={16} /></button>}
          {stage2 && <button className="asst-icon" onClick={() => setView(view === "chat" ? "activity" : "chat")} aria-pressed={view === "activity"} aria-label={view === "chat" ? "What Remy did" : "Back to chat"} title={view === "chat" ? "What Remy did" : "Back to chat"} data-testid="tab-remy-activity"><History size={16} />{today.did > 0 && view === "chat" && <span className="asst-badge">{today.did}</span>}</button>}
          <button className="asst-icon" onClick={onMinimize} aria-label="Minimize Remy" title="Minimize Remy" data-testid="button-close-assistant"><Minus size={16} /></button>
        </div>
      </div>
      {clearing && <div className="asst-confirm xs">Clear the whole chat? <button className="btn btn-ghost btn-sm" onClick={clearChat} data-testid="button-clear-chat-yes">Yes, clear it</button><button className="btn btn-ghost btn-sm" onClick={() => setClearing(false)}>Keep</button></div>}
      {stage2 && view === "activity" ? <div className="asst-body"><RemyActivity /></div> : <>
      <div className="asst-body">
        {chat.length === 0 && !tailor && !busy && (
          // One message from Remy and two taps; the rest under "Something else" (Nov 27: 9 things before the box was too many).
          <div className="asst-intro" data-testid="assistant-welcome">
            <div className="bubble bubble-ai">{shut ? "This part of Remy is coming in a future update. Ask me anything about your search meanwhile." : stage2 && pg === "Home" && today.line ? today.line : INTRO[pg] || INTRO.Home}</div>
            {stage2 && phone && <OfferSlot />}
            <AskChips asks={starters.slice(0, 2)} more={starters.slice(2)} send={send} />
          </div>
        )}
        {chat.slice(-30).map((m) => (
          <div key={m.id} className="stack-sm" style={{ alignItems: m.role === "user" ? "flex-end" : "flex-start" }}>
            {m.role === "user" || !simple ? <div className={`bubble ${m.role === "user" ? "bubble-user" : "bubble-ai"}`}>{m.role === "user" ? m.text : <Rich text={m.text} />}</div>
              : <div className="ai-line">{/* no face by each message: his face at the top is the one per screen (Dilan, Dec 4) */}<div className="bubble bubble-ai"><Rich text={m.text} /></div></div>}
            {m.resumeProposal && ws!.resume && (() => {
              // A resume change drafted from this message (stage 3): before → after, saved only on "Use this".
              const p = m.resumeProposal;
              const saved = JSON.stringify(p.doc) === JSON.stringify(ws!.resume!.doc);
              if (saved) return <span className="chip chip-live" data-testid="chat-resume-saved"><Check size={12} /> Saved to your resume</span>;
              if (hiddenDrafts.includes(m.id)) return null;
              // Built on an older version (edited or replaced since): saving it would undo those changes (skeptic review).
              if (p.base !== (ws!.resume!.editedAt || ws!.resume!.uploadedAt)) return <span className="xs muted">Your resume changed since this draft. Ask again and Remy will draft it on your latest version.</span>;
              const diff = resumeDiff(ws!.resume!.doc, p.doc);
              if (!diff.length) return null;
              return (
                <div className="chat-proposal" data-testid="chat-resume-proposal">
                  {diff.slice(0, 6).map((c, i) => (
                    <div key={i} className="r1-change"><span className="xs muted">{c.where}</span>{c.before && <span className="r1-before">{c.before}</span>}{c.after && <span className="r1-after">{c.after}</span>}</div>
                  ))}
                  <div className="row" style={{ gap: 6 }}>
                    <button className="btn btn-primary btn-sm" onClick={() => run(() => api<Workspace>("PUT", "/api/resume/doc", { doc: p.doc, base: p.base }).then(setWs), "Saved to your resume")} data-testid="button-chat-use-change">Use this</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setHiddenDrafts((h) => [...h, m.id])}>Not now</button>
                  </div>
                </div>
              );
            })()}
            {/* Dec 10: owners had no way to hear Remy outside the locked Interview tab. Voice stays owners-only (credits, Nov 27). */}
            {m.role !== "user" && <HearReply text={m.text} />}
            {/* What Remy did from this reply (redesign stage 6, owners first), each with Undo. */}
            <RemyDid m={m} />
            {m.role !== "user" && m.id === chat[chat.length - 1]?.id && !busy && (m.replies?.length ? <AskChips asks={m.replies} send={send} /> : <QuickRate place="coach" id={"coach:" + m.id} label="Helpful?" />)}
            {!!m.actions?.length && (
              <div className="row" style={{ gap: 6, maxWidth: "92%" }}>
                {m.actions.map((a, i) => isDone(a)
                  ? <span key={i} className="chip"><Check size={12} /> {a.kind === "task" ? "On your to-dos" : a.kind === "setting" || a.kind === "profile" ? "Done" : "In your search"}</span>
                  : <button key={i} className="btn btn-secondary btn-sm" style={{ whiteSpace: "normal", height: "auto", textAlign: "left" }} onClick={() => act(a)} data-testid="button-chat-action">{a.kind === "task" ? <>Add to-do: {a.title}</> : a.kind === "role" ? <>Look for {a.title} openings</> : a.kind === "setting" ? settingLabel(a) : a.kind === "open" ? a.label : a.kind === "profile" ? <>Change {PROFILE_NAME[a.field].toLowerCase()} to {a.value}</> : null}</button>)}
              </div>
            )}
            {m.memorySuggestions?.filter((s) => !remembered.has(s)).map((s) => (
              <div key={s} className="notice" style={{ maxWidth: "92%" }}>
                <div className="stack-sm">
                  <span className="xs muted">Remember this?</span>
                  <span className="small">{s}</span>
                  <div><button className="btn btn-secondary btn-sm" onClick={() => remember(s)} data-testid="button-remember">Remember</button></div>
                </div>
              </div>
            ))}
          </div>
        ))}
        {stage2 && chat.length > 0 && !pending && <RemyAway />}
        {pending && <div className="stack-sm" style={{ alignItems: "flex-end" }}><div className="bubble bubble-user" data-testid="chat-pending">{pending.text}</div></div>}
        {pending?.reply ? <div className="bubble bubble-ai" data-testid="chat-streaming"><Rich text={pending.reply.slice(0, shown)} /></div>
          : busy && (stage2 ? <RemyThinking /> : <div className="bubble bubble-ai row"><Spinner /> Thinking…</div>)}
        {tailor && (
          // Owners: the tailoring talk is part of the chat, not a box inside it (Dilan, Nov 23).
          <div className={stage2 ? "stack-sm" : "asst-card stack-sm"} data-testid="tailor-chat">
            <span className={stage2 ? "xs muted" : "eyebrow"}>{tailor.title}</span>
            {tailor.log.map((m, i) => <div key={i} className={`bubble ${m.role === "me" ? "bubble-user" : "bubble-ai"}`}>{m.text}</div>)}
            {tailor.stage === "asking" && (() => {
              const q = tailor.qs[tailor.idx];
              const taps = [...(q?.options || []), ...(q?.pick ? [q.pick] : [])];
              // Draft-first (stage 3): every question gets "Other" (write your own) and "Skip the rest".
              const extra = tailor.drafted && q?.key !== "_ok";
              const tapStyle = { justifyContent: "flex-start", whiteSpace: "normal", textAlign: "left", height: "auto", padding: "8px 12px" } as const;
              return (taps.length > 0 || extra) && (
                <div className="stack-sm" data-testid="tailor-options">
                  {taps.map((o) => (
                    <button key={o} className={`btn ${o === q.pick ? "btn-ghost" : "btn-secondary"} btn-sm`} style={tapStyle} onClick={() => send(o)} data-testid="tailor-option">{o}</button>
                  ))}
                  {extra && !q?.options?.includes("Edit") && <button className="btn btn-secondary btn-sm" style={tapStyle} onClick={() => { const el = document.querySelector<HTMLTextAreaElement>('[data-testid="input-chat"]'); el?.focus(); el?.setAttribute("placeholder", "Write your own answer…"); }} data-testid="tailor-other">Other (write your own)</button>}
                  {extra && <button className="btn btn-ghost btn-sm" style={tapStyle} onClick={() => send("Skip the rest")} data-testid="tailor-skip-rest">Skip the rest</button>}
                </div>
              );
            })()}
            {(tailor.stage === "working" || tailor.stage === "reading") && <div className="bubble bubble-ai row"><Spinner /> {tailor.stage === "reading" ? "Reading…" : "Working on it…"}</div>}
            <div ref={tailorEnd} />
          </div>
        )}
        {chat.length === 1 && !busy && !tailor && !chat[0].replies?.length && <AskChips asks={starters.slice(0, 2)} more={starters.slice(2)} send={send} />}
        {stage2 && phone && !(chat.length === 0 && !tailor && !busy) && <OfferSlot />}
        <div ref={end} />
      </div>
      {stage2 && !phone && <OfferSlot />}
      <form className="asst-foot" onSubmit={(e) => { e.preventDefault(); send(msg); }}>
        <textarea
          className="input asst-input"
          rows={2}
          value={msg}
          onChange={(e) => { setMsg(e.target.value); e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 200) + "px"; }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(msg); } }}
          placeholder={tailor?.stage === "reading" ? "Remy is reading the posting…" : asking ? "Answer Remy… (or type skip)" : config?.ai.available ? "Ask Remy anything…" : "AI needs setup on this server"}
          disabled={(!config?.ai.available && !asking) || tailor?.stage === "reading"}
          aria-label="Message Remy"
          data-testid="input-chat"
        />
        {stage2 && talkOn && canListen && config?.ai.available && !asking && <button type="button" className={"btn " + (voice.on ? "btn-primary remy-listening" : "btn-secondary")} onClick={voice.toggle} disabled={busy} aria-label={voice.on ? "Stop listening" : "Talk to Remy"} aria-pressed={voice.on} data-testid="button-chat-mic">{voice.on ? <Square size={16} /> : <Mic size={16} />}</button>}
        <button className="btn btn-primary" disabled={(busy && !asking) || !msg.trim() || tailor?.stage === "reading"} aria-label="Send" data-testid="button-send-chat"><Send size={16} /></button>
      </form>
      {chat.length === 0 && <p className="asst-hint">Remy only uses your approved profile and never sends anything for you.</p>}
      </>}
    </>
  );
}


const MENU: [string, string][] = [["profile", "Profile"], ["settings", "Settings"], ["memory", "AI memory"], ["sources", "Connected sources"], ["data", "Account & data"]];

/** The name at the bottom of the sidebar: opens Profile, Settings and the rest of Account. */
function ProfileMenu({ initials, active }: { initials: string; active: boolean }) {
  const { ws, me, run, refresh, save } = useStore();
  const ownerView = useOwnerView();
  const knowsOpen = useAccess()("knows") === "open", briefOpen = useAccess()("brief") === "open";
  const emails2 = useAccess()("emails2") === "open";
  // Emails at the student's own morning (key `emails2`): keep the device's time zone in settings.
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (emails2 && ws && tz && ws.settings.timeZone !== tz) void save("settings", { timeZone: tz });
  }, [emails2, ws?.settings.timeZone]);
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  const kind = me?.kind === "google" || me?.kind === "supabase" ? (me.email || "Signed in") : "Guest workspace";
  const signOut = async () => { setOpen(false); await run(() => api("POST", "/api/auth/logout")); await refresh(); };
  return (
    <div className="side-foot" ref={ref}>
      <button className={"profile-btn" + (active ? " on" : "")} onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} data-testid="button-profile-menu">
        <Avatar initials={initials} />
        <div className="side-foot-text" style={{ minWidth: 0, textAlign: "left" }}>
          <div className="small" style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ws!.profile.preferredName || knownName(ws!) || "Student"}</div>
          <div className="xs muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{kind}</div>
        </div>
      </button>
      {open && (
        <div className="profile-menu fade-up" role="menu">
          {ownerView ? <>
            {/* Owners first (Dilan, Nov 22: "too much on there"): the account page has the other tabs; the view switch,
                dashboard and theme now sit in the side bar. */}
            <button role="menuitem" onClick={() => { setOpen(false); go("/accounts?tab=profile"); }} data-testid="menu-profile">Profile & account</button>
            <button role="menuitem" onClick={() => { setOpen(false); go("/accounts?tab=settings"); }} data-testid="menu-settings">Settings</button>
            {briefOpen && <button role="menuitem" onClick={() => { setOpen(false); go("/brief"); }} data-testid="menu-brief">Today's brief</button>}
            {knowsOpen && <button role="menuitem" onClick={() => { setOpen(false); go("/accounts?tab=memory"); }} data-testid="menu-knows">What Remy knows</button>}
            <button role="menuitem" onClick={() => { setOpen(false); setFeedback(true); }} data-testid="menu-feedback">Send feedback</button>
            <div className="divider" />
            <div className="menu-links">
              <button onClick={() => { setOpen(false); tourAgain(save); go("/"); }} data-testid="menu-tour">Tour</button>
              <button onClick={() => { setOpen(false); go("/about"); }} data-testid="menu-about">About</button>
              <button onClick={() => { setOpen(false); go("/policies"); }} data-testid="menu-policies">Privacy</button>
            </div>
          </> : <>
          {MENU.map(([k, l]) => (
            <button key={k} role="menuitem" onClick={() => { setOpen(false); go(`/accounts?tab=${k}`); }} data-testid={`menu-${k}`}>{l}</button>
          ))}
          <div className="divider" />
          <button role="menuitem" onClick={() => { setOpen(false); tourAgain(save); go("/"); }} data-testid="menu-tour">Show me around again</button>
          <button role="menuitem" onClick={() => { setOpen(false); go("/about"); }} data-testid="menu-about">About Remy</button>
          <button role="menuitem" onClick={() => { setOpen(false); go("/policies"); }} data-testid="menu-policies">Privacy & terms</button>
          <button role="menuitem" onClick={() => { setOpen(false); setFeedback(true); }} data-testid="menu-feedback">Send feedback</button>
          </>}
          <div className="divider" />
          <button role="menuitem" onClick={signOut} data-testid="menu-sign-out">Sign out</button>
        </div>
      )}
      {feedback && <FeedbackModal onClose={() => setFeedback(false)} />}
    </div>
  );
}

/** "Send feedback": a few words about what's confusing or broken; it lands in the owners' dashboard. A screenshot can
 *  go with it (owner feedback #57): chosen or pasted, shrunk here first (longest side 1600px, JPEG). */
function FeedbackModal({ onClose }: { onClose: () => void }) {
  const { run, toast } = useStore();
  const { path } = useRoute();
  const [text, setText] = useDraft("feedback");
  const [busy, setBusy] = useState(false);
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);
  const pick = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);
  const attach = async (file?: File | null) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|gif|bmp)$/i.test(file.type)) { toast("Attach an image (a screenshot), like a PNG or JPG."); return; }
    const blob = await shrink(file).catch(() => null);
    if (!blob) { toast("Remy couldn't read that image. Try another screenshot."); return; }
    setShot({ blob, url: URL.createObjectURL(blob) });
  };
  const send = async () => {
    setBusy(true);
    let body: unknown = { message: text, page: path };
    if (shot) { const fd = new FormData(); fd.append("message", text); fd.append("page", path); fd.append("file", shot.blob, "screenshot.jpg"); body = fd; }
    const ok = await run(() => api("POST", "/api/feedback", body), "Thanks! The Remy team reads every note.");
    setBusy(false);
    if (ok) { setText(""); setShot(null); onClose(); }
  };
  return (
    <Modal title="Send feedback" onClose={onClose}>
      <div className="stack-sm">
        <p className="small muted">Something confusing, broken, or missing? Tell the Remy team in a sentence or two. It's sent with the page you're on, not your resume or chats (unless a screenshot you add shows them).</p>
        <textarea className="textarea" autoFocus value={text} onChange={(e) => setText(e.target.value)} onPaste={(e) => { const f = [...e.clipboardData.files].find((x) => x.type.startsWith("image/")); if (f && !e.clipboardData.getData("text/plain")) { e.preventDefault(); attach(f); } }} placeholder="e.g. I couldn't find where to change my graduation date" aria-label="Your feedback" style={{ minHeight: 110 }} data-testid="input-feedback" />
        {shot ? (
          <div className="row" style={{ gap: 10, alignItems: "flex-start", flexWrap: "nowrap" }} data-testid="feedback-shot">
            <img src={shot.url} alt="Your screenshot" style={{ maxWidth: 160, maxHeight: 110, borderRadius: 8, border: "1px solid var(--line)", objectFit: "cover" }} />
            <div className="stack-sm" style={{ gap: 4 }}><span className="xs muted">Screenshot attached. Only the Remy team sees it.</span><button className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setShot(null)} data-testid="button-remove-shot">Remove</button></div>
          </div>
        ) : (
          <div className="row" style={{ gap: 8 }}>
            <button className="btn btn-secondary btn-sm" onClick={() => pick.current?.click()} data-testid="button-add-shot"><ImagePlus size={15} /> Add a screenshot</button>
            <span className="xs muted">Optional. You can also paste one into the box. Only the Remy team sees it.</span>
            <input ref={pick} type="file" accept="image/*" hidden onChange={(e) => { attach(e.target.files?.[0]); e.target.value = ""; }} data-testid="input-shot" />
          </div>
        )}
        <div className="row-between"><button className="btn btn-ghost btn-sm" onClick={onClose}>Cancel</button><button className="btn btn-primary btn-sm" onClick={send} disabled={busy || text.trim().length < 3} data-testid="button-send-feedback">{busy && <Spinner />} Send</button></div>
      </div>
    </Modal>
  );
}

/** A screenshot as a JPEG no wider or taller than 1600px, small enough to send (the server takes up to 2 MB). */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); // transparent PNGs get a white background, not black
  g.drawImage(img, 0, 0, c.width, c.height);
  for (const q of [0.85, 0.7, 0.5]) {
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
    if (b && b.size <= 1_900_000) return b;
  }
  throw new Error("too large");
}

/** Owners only: switch between owner view (Career quest, owner notes, the dashboard link) and seeing Remy exactly as a
 *  student does. Saved on the account, so it holds on every device (Dilan, Nov 19). */
/** Owners only (Dilan, Nov 22): the owner/student view switch, the owners' dashboard and light/dark in plain sight in
 *  the side bar (and the phone's More sheet) instead of inside the name menu. Shown in student view too, to switch back. */
function OwnerTools({ onDone }: { onDone?: () => void }) {
  const { me, ws, save, run } = useStore();
  const on = useOwnersOnly();
  if (!me?.owner || !ws) return null;
  const set = (v: boolean) => { onDone?.(); if (v !== on) run(() => save("settings", { ...ws.settings, ownerView: v }), v ? "Owner view is on" : "Student view: you see Remy like a student"); };
  return (
    <div className="owner-tools" data-testid="owner-tools">
      <div className="seg owner-seg" role="group" aria-label="View as">
        <button aria-pressed={on} onClick={() => set(true)} data-testid="button-view-owner">Owner</button>
        <button aria-pressed={!on} onClick={() => set(false)} data-testid="button-view-student">Student</button>
        {/* Alumni (Dec 8, Dilan): the owner's own alum page, exactly what alumni see (pages/Alumni.tsx) */}
        <button aria-pressed={false} onClick={() => { onDone?.(); location.href = "/alumni?as=owner"; }} data-testid="button-view-alumni">Alumni</button>
      </div>
      {/* collapsed side bar: one icon flips the view (the two-word switch doesn't fit 72px) */}
      <button className="icon-btn owner-flip" onClick={() => set(!on)} title={on ? "Owner view (click for student view)" : "Student view (click for owner view)"} aria-label={on ? "Switch to student view" : "Switch to owner view"} data-testid="button-view-flip">{on ? <UserCog size={17} /> : <Users size={17} />}</button>
      <a className="icon-btn" href="/admin" onClick={() => onDone?.()} title="Owners' dashboard" aria-label="Owners' dashboard" data-testid="nav-admin"><Gauge size={17} /></a>
      <ThemeToggle />
    </div>
  );
}


/** "Hear it" under one of Remy's chat replies: plays it in his voice (Arthur), or says in plain words why he stayed quiet. */
function HearReply({ text }: { text: string }) {
  const { toast } = useStore();
  const [playing, setPlaying] = useState(false);
  const on = useRef(false); on.current = playing;
  useEffect(() => () => { if (on.current) hush(); }, []); // closing the chat stops him
  const play = () => (playing ? hush() : say(spoken(text), { onStart: () => setPlaying(true), onEnd: () => setPlaying(false), onError: (why) => { setPlaying(false); toast(why, true); } }));
  return <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start" }} onClick={play} aria-pressed={playing} data-testid="button-hear-reply">{playing ? <><Square size={14} /> Stop</> : <><Volume2 size={14} /> Hear it</>}</button>;
}
