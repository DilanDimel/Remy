import { Children, isValidElement, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Logo, useTitle } from "../components/common";
import { ThemeToggle } from "../components/ThemeToggle";
import { useOwnersOnly, useStore } from "../lib/store";
import { BETA_TERMS_LEAD, termsFor } from "@shared/beta";

const CONTACT = "hello@remyai.org";
const UPDATED = "December 12, 2026";

const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="stack-sm info-sec" id={slug(title)}><h2 style={{ fontSize: "1.15rem" }}>{title}</h2>{children}</section>
);

/** Phones, signed out (Dilan, Nov 25): once you've scrolled a screen, "Create your account" stays at the bottom. */
export function SignupBar({ after = 500 }: { after?: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const f = () => setOn(window.scrollY > after);
    f(); window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, [after]);
  return (
    <div className={"signup-bar" + (on ? " on" : "")} aria-hidden={!on}>
      <a className="btn btn-primary" href="/signin" tabIndex={on ? 0 : -1} data-testid="button-signup-bar">Create your account</a>
      <a className="btn btn-secondary" href="/signin" tabIndex={on ? 0 : -1} data-testid="button-signup-bar-signin">Sign in</a>
    </div>
  );
}

// Nov 23 (Dilan: fix About for everyone): every visitor gets the full-width reading page.
export const Page = DocPage;

/** Owners first (Dilan, Nov 22: these pages "look bad", one narrow card): a full-width reading page on the paper
 *  background, with a contents list beside the text on wide screens. Built from the page's own section headings. */
function DocPage({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  const body = useRef<HTMLDivElement>(null);
  // First list from the sections passed in, so it's there on the first paint and in the prerendered page (crawlers,
  // script/prerender.ts); the effect below re-reads the page in case a section came from somewhere else.
  const [toc, setToc] = useState(() => Children.toArray(children).flatMap((c) => (isValidElement<{ title: string }>(c) && c.type === Section ? [{ id: slug(c.props.title), text: c.props.title }] : [])));
  const { me } = useStore();
  const inside = !!me; // signed in: "/" opens their Remy, not the homepage
  const about = title.startsWith("About");
  useEffect(() => { setToc([...(body.current?.querySelectorAll<HTMLElement>(".info-sec") || [])].map((el) => ({ id: el.id, text: el.querySelector("h2")?.textContent || "" }))); }, [title]);
  // Scroll-spy (Dilan, Nov 24): the contents list marks the section you're reading; at the bottom, the last one.
  const [at, setAt] = useState(() => toc[0]?.id || ""); // the top section, until the page can be measured
  useEffect(() => {
    const secs = [...(body.current?.querySelectorAll<HTMLElement>(".info-sec") || [])];
    const spy = () => {
      const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const cur = end ? secs[secs.length - 1] : secs.filter((el) => el.getBoundingClientRect().top <= 120).pop() || secs[0];
      setAt(cur?.id || "");
    };
    spy();
    window.addEventListener("scroll", spy, { passive: true });
    return () => window.removeEventListener("scroll", spy);
  }, [title]);
  // Phones: the jump row is one sideways strip, so it slides to keep the section you're reading in view (Dilan, Nov 25).
  const tocRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = tocRef.current, a = nav?.querySelector<HTMLElement>('a[aria-current="location"]');
    if (nav && a && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: a.offsetLeft - 16, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [at]);
  return (
    <div className="doc">
      {/* One header for everyone (Dilan, Nov 24): back to wherever you came from, and the other page one tap away. */}
      <header className="doc-top">
        <a className="logo" href="/" aria-label="Remy home"><Logo /></a>
        <nav className="row small">
          {about ? <a className="doc-pill" href="/policies" data-testid="link-doc-privacy">Privacy & terms</a> : <a className="doc-pill" href="/about" data-testid="link-doc-about">About Remy</a>}
          <ThemeToggle />
          <a className="doc-back" href="/" data-testid="link-back-to-remy"><ArrowLeft size={14} /> <span>{inside ? "Back to Remy" : "Back to homepage"}</span></a>
        </nav>
      </header>
      <div className="doc-head"><h1>{title}</h1><p>{lead}</p></div>
      <div className="doc-grid">
        {toc.length > 2 && <nav ref={tocRef} className="doc-toc" aria-label="On this page"><b>On this page</b>{toc.map((t) => <a key={t.id} href={`#${t.id}`} aria-current={t.id === at ? "location" : undefined} data-testid={`link-toc-${t.id}`}>{t.text}</a>)}</nav>}
        <article className="doc-body" ref={body}>
          {children}
          <p className="xs muted">Questions? Email <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
        </article>
      </div>
      {!inside && <SignupBar />}
    </div>
  );
}

// Photos go in client/public/team/ (e.g. "/team/dilan.jpg"); until then each shows initials.
// Work emails are each person's own @remyai.org address (Zoho); admin@ and hello@ are the shared company inbox.
export const TEAM: { name: string; role: string; photo: string; email?: string; owners?: true }[] = [
  { name: "Dilan Desman", role: "Co-founder & CEO", photo: "/team/dilan.jpg", email: "d.desman@remyai.org" },
  { name: "Ashton Wisecarver", role: "Co-founder & CGO", photo: "" },
  { name: "Lincoln Yoo", role: "Co-founder & COO", photo: "/team/lincoln.jpg", email: "l.yoo@remyai.org" },
  { name: "Demetre Dondoladze", role: "Co-founder, app\u00a0&\u00a0database", photo: "/team/demetre.jpg", email: "d.dondoladze@remyai.org", owners: true },
  { name: "Julio Renovato", role: "Co-founder, job\u00a0matching", photo: "", email: "j.renovato@remyai.org", owners: true },
];
// Demetre and Julio show only in owner view until the lawyer clears work authorization (Nov 24); Ashton public since Dec 4 (Dilan). Roles from the Nov 27 roles draft.
export const useTeam = () => { const owner = useOwnersOnly(); return TEAM.filter((m) => owner || !m.owners); };

// Public thanks for what Demetre and Julio built or shaped (Dilan, Dec 11). Contributions only: no titles or roles here
// (Julio can't hold an official role). `owners: true` items name owners-first features students can't see yet.
export const CREDITS: { name: string; what: string; items: { text: string; owners?: true }[] }[] = [
  { name: "Demetre Dondoladze", what: "Built and designed", items: [
    { text: "Remy's phone app" },
    { text: "the website's cleaner look and phone layout" },
    { text: "the \u201cYou're offline\u201d note" },
    { text: "checks on Remy's database and backups" },
    { text: "better matching for events and competitions" },
  ] },
  { name: "Julio Renovato", what: "Ideas and user testing behind", items: [
    { text: "exploring Remy before you have a resume" },
    { text: "telling Remy what you did and getting resume lines from it" },
    { text: "the simpler five-place layout" },
    { text: "the fixes to My Path" },
    { text: "interview practice", owners: true },
    { text: "My Path as a tree and as an ability map" },
    { text: "writing your cover letter with Remy" },
    { text: "Remy's log in Tracker" },
    { text: "who to contact on each job" },
  ] },
];
const listOf = (xs: string[]) => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")}, and ${xs[xs.length - 1]}`;

export function About() {
  useTitle(undefined, "About Remy · RemyAI"); // the same words server/static.ts HEADS gives search engines
  const config = useStore()?.config;
  const team = useTeam();
  const owner = useOwnersOnly(); // not useOwnerView: that is every signed-in student since the redesign release
  return (
    <Page title="About Remy" lead={`Remy is an AI career coach for college students: he maps out your path, finds real openings that fit you and helps you apply honestly. ${config?.beta?.open ? "Remy is free during beta, and anyone can sign up and start right away." : "Remy is free during beta, and invite-only for now."}`}>
      <Section title="Why we built it">
        <p>Most students, freshmen especially, don't know where to start: what to put on a resume, which openings fit, or who to talk to. Remy walks you through it, from your first resume to your first offer.</p>
      </Section>
      <Section title="What Remy does">
        <ul className="stack-sm" style={{ paddingLeft: 18 }}>
          <li><b>Shows you the road ahead.</b> My Path maps your field year by year: the roles, skills and exams that matter, when internship season opens.</li>
          <li><b>Reads your resume, or builds one with you.</b> No resume yet? Remy builds one from a few taps and short answers, using only what you say.</li>
          <li><b>Fixes your resume himself, honestly.</b> Remy rewrites weak lines using facts already on your resume and shows each one next to the original, for you to accept, edit or skip. If a fact is missing, he asks you. He never invents numbers, titles or experience.</li>
          <li><b>Finds real openings.</b> Remy reads over 85,000 employers' own career sites for internships, first full-time jobs, part-time and campus jobs, programs, apprenticeships and career events, shows the ones that fit your major, year and where you want to work, and says whether you qualify and why.</li>
          <li><b>Does things for you, and shows you what he did.</b> Ask Remy in chat to add a to-do, save an opening or update your plan, and he does it. Every action is listed so you can undo it. He also reaches out first with reminders and what to do next.</li>
          <li><b>Helps you reach out.</b> Remy helps write the first email to people you've met and shows who to contact on each job. You approve every word and send it yourself from your own email. In Community, you can also ask alumni from your school a question, and Remy finds who should answer it. Alumni can share roles their team is hiring for, always with the public posting, and once an alum has answered you, you can ask them for a referral after you apply.</li>
          <li><b>Coaches your cover letter.</b> Remy gives you the questions, a template and feedback for each paragraph, and you write it in your own words.</li>
          <li><b>Keeps you on track.</b> A plan, deadlines and reminders in one place, and achievements for real steps like your first application or first interview. A few of them earn Remy a new outfit.</li>
          <li><b>Tracks your applications.</b> Tracker keeps every application and its next step in one place, reads your meeting notes for people and next steps you approve, and Community keeps the people you've met so you can follow up.</li>
          <li><b>Coming soon:</b> interview practice built from real postings.</li>
        </ul>
      </Section>
      <Section title="Our promises">
        <ul className="stack-sm" style={{ paddingLeft: 18 }}>
          <li>Remy only uses what you give it, and you can see and change all of it, including what he remembers about you.</li>
          <li>Remy never applies, emails or sends anything for you.</li>
          <li>Remy never asks for your passwords.</li>
          <li>Delete your account and everything that identifies you is deleted from Remy's database right away. Encrypted backups expire on their own within 8 weeks.</li>
          <li>Remy never records what you type. To see where Remy is confusing, it notes which pages you open and what you tap, and some visits keep a replay of the page with all text hidden. Details are on <a href="/policies">Privacy & terms</a>.</li>
          <li>Remy is an AI, not a person. It can be wrong, so check what matters before you rely on it.</li>
        </ul>
      </Section>
      <Section title="Beta Insiders">
        <p>Remy is free during beta. After you've used Remy on a few different days, you can join Beta Insiders: a three-question check-in every two weeks that shapes what we build next. Everyone who signed up as a beta tester before sign-ups opened is already an Insider.</p>
      </Section>
      <Section title="Who we are">
        <p>Remy is made by RemyAI LLC, a company in Fort Worth, Texas. We started building it in October 2026 and ship improvements every week.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(128px, 1fr))", gap: 12 }}>
          {team.map((m) => (
            <figure key={m.name} className="stack-sm" style={{ margin: 0, alignItems: "center", textAlign: "center" }}>
              {m.photo
                ? <img src={m.photo} alt={m.name} width={96} height={96} style={{ borderRadius: "50%", objectFit: "cover" }} />
                : <div aria-hidden style={{ width: 96, height: 96, borderRadius: "50%", display: "grid", placeItems: "center", background: "var(--fox-soft)", color: "var(--fox)", fontWeight: 800, fontSize: 28 }}>{m.name.split(" ").map((w) => w[0]).join("")}</div>}
              <figcaption className="stack-sm" style={{ gap: 2 }}><b>{m.name}</b><span className="xs muted">{m.role}</span>{m.email && <a className="xs" href={`mailto:${m.email}`} title={m.email}>Email {m.name.split(" ")[0]}</a>}</figcaption>
            </figure>
          ))}
        </div>
      </Section>
      <Section title="With help from">
        <ul className="stack-sm" style={{ paddingLeft: 18 }} data-testid="about-credits">
          {CREDITS.map((c) => (
            <li key={c.name}><b>{c.name}.</b> {c.what} {listOf(c.items.filter((i) => owner || !i.owners).map((i) => i.text))}.</li>
          ))}
        </ul>
      </Section>
    </Page>
  );
}

export function Policies() {
  useTitle("Privacy and terms");
  const config = useStore()?.config;
  return (
    <Page title="Privacy & terms" lead={`How Remy handles your information, and the rules for using it. Last updated ${UPDATED}.`}>
      <Section title="What Remy collects">
        <ul className="stack-sm" style={{ paddingLeft: 18 }}>
          <li><b>From signing in:</b> your name, email address and profile photo.</li>
          <li><b>What you give Remy:</b> your resume (the file and its text), a LinkedIn profile PDF if you upload one, your answers in setup and the resume builder, anything you paste in from Handshake, your degree plan or an employer's email, your preferences and settings (like light or dark mode), saved openings, applications, tracker, calendar items, contacts you add, email drafts and chat messages.</li>
          <li><b>What Remy remembers about you:</b> short facts he learns from your resume, setup and chats (like your goals or where you want to work). New ones wait for your OK, and you can edit or delete any of them in Account → AI memory.</li>
          <li><b>What Remy does for you:</b> a list of the actions he takes in your account when you ask (like saving an opening or adding a to-do), so you can see and undo them.</li>
          <li><b>Your achievements:</b> which achievements you've earned and the outfit you picked for Remy. Progress from older versions of Remy (like XP or office items) stays in your account until you delete it.</li>
          <li><b>Your school email</b>, if you verify it (for example name@tcu.edu), so Remy knows you're a student there.</li>
          <li><b>Beta Insider answers</b>, if you join: your short answers when you join (what you're looking for, where you're stuck, the tools you use and how you heard about Remy) and your answers to the check-in every two weeks. If you applied to be a beta tester before sign-ups opened, we also keep the answers from that Google Form (name, school, sign-in email, major, class year and the same questions). Google Forms' own privacy policy applies to the form itself.</li>
          <li><b>Your ratings and feedback:</b> “Keep” / “Pass” on openings, one-tap 👍 / 👎, anything you send with Send feedback, and your one-tap answers to Remy's questions after something happens (like how an interview went).</li>
          <li><b>Automatic problem reports:</b> when something breaks for you (a page error, or a request that fails or is very slow), your browser tells Remy which page and what failed, linked to your account so we can fix it. Remy also counts which pages are opened and when a button is clicked over and over (a sign it's broken), without your name. The words of each problem report and of what you send with Send feedback also go to PostHog, without your name or email, so the team can find and fix problems. To see where Remy is confusing, Remy uses PostHog, an analytics provider in the United States. It records which pages you open, what you click, errors you hit, and how long Remy's AI answers take and what they cost (never what they say), linked to your account. Along with that, PostHog keeps a few facts about your account so we can compare groups of students: your school year, the path you picked, a broad field (like “Business” or “Engineering”, never your exact major), whether you've added a resume or finished setup, and how many jobs you've saved and applications you've started. It never gets your name, email, school or resume text. Before you sign in, it also records visits to Remy's public pages (which page, which ad or link brought you, what you tap) without knowing who you are; if you then sign in, that visit is joined to your account. On some visits it also records a replay of the page. In those replays all text and everything you type are hidden, so your resume, messages, name and email are never recorded. Replays are deleted after 30 days. Clicks are recorded by the button's built-in name (like “save job”), never the words on the screen. The Remy team doesn't appear in these recordings.</li>
          <li><b>Your work authorization</b>, only if you choose to answer (it's optional, and you can pick “Rather not say”). Remy uses it only to skip openings you can't take, and you can still open those. By answering, you agree to Remy using it for that, and you can change or clear it in Account at any time.</li>
          <li><b>Your phone number</b>, saved only when you turn on texts for urgent deadlines in Account. If you turn texts off, the number stays until you remove it or delete your account.</li>
          <li><b>That you agreed to the beta terms</b>, with the version and the time.</li>
          <li><b>When you sign in</b>: the time and how you signed in, kept in your account so Remy can show you what happened lately. It's in your download and deleted with your account.</li>
          <li><b>A sign-in cookie</b> that keeps you signed in. Remy uses your network address to stop abuse (like too many requests at once). It keeps only a scrambled code made from it, never the address itself, and deletes that within about two hours. Our hosting providers (DigitalOcean and Cloudflare) see the address too and may keep it briefly in their own logs.</li>
        </ul>
      </Section>
      <Section title="What Remy doesn't do">
        <ul className="stack-sm" style={{ paddingLeft: 18 }}>
          <li>Remy never asks for or stores your passwords.</li>
          <li>Remy doesn't read your email, calendar, LinkedIn, Handshake or school accounts. It only uses the files and text you choose to give it.</li>
          <li>If you connect a meeting notes app in Tracker (Granola, Otter, Read AI, Fireflies or Fathom), Remy reads your recent meetings' notes from that app and nothing else in it. It keeps a sign-in key for the app (never your password) and the notes it pulls in, both encrypted, until you review them; the notes are deleted once read or dismissed, or after 14 days. Disconnecting deletes the key and everything pulled in.</li>
          <li>If you connect Google Calendar, Remy creates one separate calendar called “Remy” and only ever touches that one. It can't see your other calendars or events. Remy's use of information received from Google APIs follows the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">Google API Services User Data Policy</a>, including its Limited Use requirements.</li>
          <li>Remy doesn't sell your information or show you ads.</li>
          <li>Remy uses no advertising trackers. Its only analytics tool is PostHog (described above), which Remy uses only to improve Remy. It doesn't let other companies follow what you do across websites. Remy also turns analytics off if your browser sends a “Do Not Track” or Global Privacy Control signal.</li>
        </ul>
      </Section>
      <Section title="How your information is used">
        <p>Only to run Remy for you: building your profile, finding openings that fit, tailoring applications, drafting emails, and planning your next steps.</p>
        <p>Some of this uses AI. When it does, Remy sends only the text that task needs (for example, your resume and a job posting) to an AI provider, mostly through OpenRouter: currently Anthropic's Claude models (run on Amazon Bedrock), with Google's Gemini (through OpenRouter or directly from Google) or OpenAI's models as a backup when Claude is unavailable. For writing other people will read, like an email to a contact or your pitch, Remy leaves out your GPA, work authorization, worries and limits. Remy turns on OpenRouter's zero-data-retention setting, so requests go only to providers that say they don't keep your text after answering or train on it. Those providers' and OpenRouter's own terms and privacy policies apply. Remy checks what the AI writes against your own words before showing it to you, but AI can still be wrong, so check anything important.</p>
        <p>Openings come from employers' own career sites and public job boards (like the federal government's USAJOBS). Remy copies the public posting and links you to the employer to apply. Remy isn't the employer, isn't endorsed by them, and doesn't send your information to them.</p>
        <p>If you use Remy's phone app, it signs in to the same account and follows this same policy. The app keeps your sign-in on your phone, only reads a file or photo when you pick one, and has no ads or analytics trackers. App updates are delivered by Expo, which sees basic device and app version details when the app checks for an update.</p>
        <p>If you practice an interview answer out loud, your browser's own speech recognition turns your voice into text (in Chrome, Google handles this). Remy receives only the text, never a recording.</p>
        <p>When Remy speaks out loud, his voice comes from ElevenLabs, a voice provider in the United States. For students he only plays lines recorded ahead of time (like his tour and setup lines), so nothing from your account is sent to ElevenLabs for that. If you upload a voice memo of a meeting in Tracker, the recording is sent to ElevenLabs to turn it into text; Remy deletes the recording as soon as the text comes back and keeps only what you approve.</p>
        <p>Some of Remy's work happens while you're away. About once a day he looks for new openings that fit your profile, every few days he checks whether your saved openings are still open, and he sends the reminders you've turned on. This uses your saved preferences inside Remy; it doesn't send anything for you or share your information with employers.</p>
        <p>Remy emails you 6-digit sign-in codes and, unless you turn them off in Account → Appearance & alerts, deadline reminders and a weekly digest, from remy@mail.remyai.org. These emails are sent through our email provider, Resend (with a Gmail account as a backup only if Resend fails), and replies go to hello@remyai.org. If you turn on deadline texts, they're sent through our text provider, Twilio.</p>
        <p>The team's dashboard mostly shows counts across students (for example, how many applications got an answer, or how many students opened a page). To answer you and fix problems, Remy's owners (the founders who run it) can also read what you send them: feedback with your email and any screenshot you attach, problem reports linked to your account, and, if you join Beta Insider, your join and check-in answers with your name, email, school and how many days you've used Remy. The dashboard doesn't show your resume, chats, applications or AI memory. We may keep combined statistics that can't identify anyone to improve Remy.</p>
      </Section>
      <Section title="Where it's stored">
        <p>Your information is stored in a DigitalOcean database and served from DigitalOcean, both in the United States. To keep Remy fast, the server also keeps an encrypted copy of your workspace in a private Cloudflare storage bucket in the United States; it is locked with a key only Remy's server holds, so Cloudflare can't read it, and it is deleted when you delete your account. Visits to remyai.org pass through Cloudflare's network, which protects the site and keeps it fast, and Cloudflare also starts Remy's hourly background jobs. The site's fonts load from Google, so Google sees your network address when they load, as with most websites. Employer logos come through Remy's own server and are kept in Remy's private Cloudflare storage, so no logo service learns which employers you look at. Sign-in is with Google or Remy's own emailed 6-digit code. Public job postings Remy finds are kept in one shared list with no student information. If you connect Google Calendar, Remy keeps an encrypted Google access key so it can update and delete its “Remy” calendar; disconnecting deletes the calendar and the key.</p>
      </Section>
      <Section title="Deleting your information">
        <p>Go to <b>Account → Account & data → Delete everything</b>. Your resume, files, profile, applications, calendar, contacts, chat, AI memory, rewards and progress, ratings, feedback and problem reports, Beta Insider answers, alumni questions and referral asks, verified school email, beta tester application, sign-in record and history and account are deleted from Remy's database immediately, the “Remy” calendar is deleted from your Google Calendar if you connected it, and you're signed out. Remy's encrypted nightly backups (in the same private Cloudflare storage) still hold a copy until they expire: daily copies after 31 days, weekly copies after 8 weeks. To make sure a restored backup can't bring your account back, Remy keeps a scrambled code made from your account's internal id (not your name or email) for 70 days, and deletes your account again if a backup is ever restored. Combined statistics, if any, can't be traced back to you. Deleting your account also asks PostHog to delete what it recorded about you: your events and replays.</p>
        <p>You can also <b>download all your data</b> from the same page at any time: your account, workspace, uploaded files, feedback and problem reports, AI use, sign-in history, beta application and whether Google Calendar is connected. Left out on purpose: sign-in secrets (sign-in codes and the Google Calendar key) and the team's internal notes on beta applications. Guest (demo) accounts are deleted automatically after 30 days without use. Applications the team declines are deleted after their cohort closes. Copies in our hosting providers' routine backups expire on their own schedule.</p>
      </Section>

      <Section title="Keeping it safe">
        <p>Remy only talks to your browser over encrypted connections (HTTPS), and only the Remy team and our hosting providers can reach the database. No system is perfectly secure. If a breach ever affects your information, we'll tell you as the law requires.</p>
      </Section>
      <Section title="Age">
        <p>Remy is for college students and isn't meant for anyone under 16. If we learn that someone under 13 gave us information, we'll delete it.</p>
      </Section>
      <Section title="When we share information">
        <p>We don't sell your information or share it for targeted ads. If you ask Remy's alumni a question, your first name, school year, major and the question go to the alumni (and older student helpers in your field) Remy picks to answer it; if you ask one alum directly, they see the same and your message opens in your own email. If an alum you asked answers you and posts a role their team is hiring for, you can ask them for a referral after applying on the public posting: they see your first name, school year, major and the role, and your note opens in your own email. If you thank an alum, they see your first name, school year, major, your thank-you and, if you say, what you did next. We otherwise share it only with the service providers named on this page, who handle it for us to run Remy; when the law requires it (like a valid court order); to protect students, the public or Remy from fraud, abuse or harm; or, if RemyAI LLC is ever merged or sold, with the new owner, who must keep following this policy for the information we already have.</p>
      </Section>
      <Section title="Schools and FERPA">
        <p>Remy isn't run by or for your school, and it doesn't get records from your school. Anything school-related in Remy, like a degree plan or a verified school email, is what you chose to add. If a school ever partners with Remy, that agreement will say how FERPA applies, and we'll update this page.</p>
      </Section>
      <Section title="Your privacy rights">
        <p>Wherever you live, you can ask to see, correct, download or delete your information, and you can turn off analytics and emails. Most of this works instantly in Account. Some state laws, like those in Texas and California, give these rights by law; we give them to everyone. We won't treat you differently for using them. If we turn down a request, you can appeal by replying to our answer, and you can contact your state attorney general.</p>
      </Section>
      <Section title="Questions and requests">
        <p>Remy is run by RemyAI LLC in Fort Worth, Texas. To ask what we hold about you, fix something, or have it deleted, use the tools in Account or email <a href="mailto:hello@remyai.org">hello@remyai.org</a>. We answer within 30 days. If we change this policy, we'll update the date at the top, and we'll tell you in the app before a big change to how your information is used.</p>
      </Section>

      <h2 className="eyebrow" style={{ marginTop: 12 }}>Terms of use</h2>
      <Section title="Remy is in beta">
        <p id="beta-terms">{BETA_TERMS_LEAD}</p>
        <ul className="stack-sm" style={{ paddingLeft: 18 }}>{termsFor(config?.beta?.open).terms.map((t) => <li key={t}>{t}</li>)}</ul>
      </Section>
      <Section title="Using Remy">
        <ul className="stack-sm" style={{ paddingLeft: 18 }}>
          <li>These terms are an agreement between you and RemyAI LLC, a Texas company. By using Remy, on the website or the phone app, you agree to them and to the privacy policy above. If you don't agree, please don't use Remy.</li>
          <li>Remy is for college students looking for internships, jobs and career advice. You must be at least 16, and if you're under 18, a parent or guardian must agree to these terms with you. It's free during beta{config?.beta?.open ? ", and anyone can sign up." : ", and invite-only: sign in with the same email you applied with."}</li>
          <li>Keep your account to yourself and tell us if you think someone else got into it.</li>
          <li>Be honest. You're responsible for what you put on your resume and send to employers. Remy only suggests; you decide.</li>
          <li>Use contacts respectfully: one thoughtful email, no spam, and never share someone's information.</li>
          <li>Don't misuse Remy: no fake accounts, no scraping, no automated access, no uploading anything illegal, harmful or that you don't have the right to share, and no trying to get around its limits, break it or see other students' data. We may limit, suspend or remove accounts that do.</li>
          <li>You can stop using Remy and delete your account at any time from Account → Account & data. We may change, pause or end Remy, or your access, at any time.</li>
        </ul>
      </Section>
      <Section title="Your content and ours">
        <p>What you add to Remy, like your resume and answers, stays yours. You give RemyAI LLC permission to store, copy and process it only to run Remy for you and as the privacy policy says. If you send us ideas or feedback, we can use them without owing you anything. Remy itself (its software, design, the Remy character and name) belongs to RemyAI LLC. Employer names and logos belong to their owners and are shown only to identify the employer.</p>
      </Section>
      <Section title="AI, job listings and advice">
        <p>Remy is an AI, not a person. What it writes, scores and suggests can be wrong, incomplete or out of date, and job listings come from employers' own sites, which can change or close at any time. Check anything important with the employer or a qualified person before you rely on it. Remy doesn't guarantee any interview, job, offer or outcome, and it isn't legal, financial, immigration or professional advice.</p>
      </Section>
      <Section title="No warranties">
        <p><b>REMY IS PROVIDED “AS IS” AND “AS AVAILABLE”. TO THE FULLEST EXTENT THE LAW ALLOWS, RemyAI LLC DISCLAIMS ALL WARRANTIES, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, ACCURACY AND NON-INFRINGEMENT, AND DOESN'T PROMISE THAT REMY WILL BE ERROR-FREE, SECURE OR ALWAYS AVAILABLE, OR THAT YOUR DATA WON'T BE LOST.</b></p>
      </Section>
      <Section title="Limits on liability">
        <p><b>TO THE FULLEST EXTENT THE LAW ALLOWS, RemyAI LLC AND ITS OWNERS, TEAM AND PROVIDERS WON'T BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL OR PUNITIVE DAMAGES, OR FOR LOST OPPORTUNITIES, JOBS, WAGES, DATA OR GOODWILL, EVEN IF WE WERE TOLD THEY WERE POSSIBLE AND EVEN IF THE CLAIM IS BASED ON OUR OWN NEGLIGENCE. OUR TOTAL LIABILITY FOR ANY CLAIM ABOUT REMY IS LIMITED TO THE GREATER OF $50 OR WHAT YOU PAID US IN THE 12 MONTHS BEFORE THE CLAIM.</b> These limits don't apply where the law doesn't allow them, for example to gross negligence, intentional misconduct or rights you can't give up by law.</p>
      </Section>
      <Section title="Your responsibility to us">
        <p>If someone makes a claim against RemyAI LLC because of content you added, how you used Remy, or your breaking these terms or the law, you'll cover our reasonable losses and costs from that claim, to the extent the law allows.</p>
      </Section>
      <Section title="Disputes and arbitration">
        <p><b>Please read this carefully: it affects your rights.</b> If you have a problem with Remy, email <a href="mailto:hello@remyai.org">hello@remyai.org</a> first and give us 60 days to try to fix it.</p>
        <p><b>If we can't, you and RemyAI LLC agree to settle any dispute about Remy or these terms by binding individual arbitration, not in court, and to bring claims only individually, never as part of a class, collective or representative action. You and RemyAI LLC both give up the right to a jury trial.</b> The arbitration is run by the American Arbitration Association under its Consumer Arbitration Rules, by video or in Tarrant County, Texas, and the Federal Arbitration Act governs this section. We'll pay the filing and arbitrator fees the rules assign to businesses. If 25 or more similar claims are filed by the same lawyers or at the same time, they'll be handled in batches. Either side can still use small claims court for an individual claim that qualifies, or ask a court to stop misuse of Remy or of someone's intellectual property.</p>
        <p>You can opt out of arbitration by emailing <a href="mailto:hello@remyai.org">hello@remyai.org</a> within 30 days of first agreeing to these terms, with your name and the email on your account. If the class-action waiver is found unenforceable for a claim, that claim goes to court, not arbitration.</p>
      </Section>
      <Section title="Other terms">
        <ul className="stack-sm" style={{ paddingLeft: 18 }}>
          <li>Texas law governs these terms, without regard to conflict-of-law rules. Anything that isn't arbitrated goes to the state or federal courts in Tarrant County, Texas.</li>
          <li>We may update these terms as Remy grows. We'll change the date at the top, and for a big change we'll ask you to agree again in the app. Using Remy after a change means you accept it.</li>
          <li>If part of these terms can't be enforced, the rest still applies. Our not enforcing a term isn't a waiver. You can't transfer these terms; we can, for example if the company is sold. The parts that should last after you leave (like feedback, no warranties, limits on liability and disputes) still apply.</li>
          <li>These terms, the beta terms you agreed to and the privacy policy are the whole agreement between you and RemyAI LLC about Remy.</li>
          <li>Contact: RemyAI LLC, Fort Worth, Texas, <a href="mailto:hello@remyai.org">hello@remyai.org</a>.</li>
        </ul>
      </Section>
    </Page>
  );
}
