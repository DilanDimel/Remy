// Public guides for students (Dilan, Dec 7: "build these 2 first"): real questions students search, answered from cited
// sources, so search engines and AI answers have a reason to send them to Remy. Dated facts go stale each recruiting
// cycle: update "checked" and the facts together. Heads live in server/static.ts (HEADS), routes in App.tsx.
import type { ReactElement, ReactNode } from "react";
import { Page, Section } from "./Info";
import { useTitle } from "../components/common";

type Guide = { title: string; lead: string; checked: string; body: ReactElement<{ children: ReactNode }>; sources: [string, string][] };

/** Footnote: the source's number in this guide's list. */
const S = ({ n }: { n: number[] }) => <sup>{n.map((i) => `[${i}]`).join("")}</sup>;
const Helps = ({ children }: { children: ReactNode }) => (
  <div className="card stack-sm" style={{ padding: 16 }}>
    <b>How Remy helps</b>
    <p>{children}</p>
    <p><a className="btn btn-primary" href="/signin" data-testid="button-guide-signup">Create your account</a> <span className="xs muted">Free during beta.</span></p>
  </div>
);
const list = { paddingLeft: 18 };

export const GUIDES: Record<string, Guide> = {
  "/guides/finance-internships-sophomores": {
    title: "Finance internships for sophomores: what opens when",
    lead: "For sophomores aiming at finance in 2027 and 2028: the four kinds of programs, which deadlines are still ahead this winter, and what firms screen for.",
    checked: "December 7, 2026",
    body: <>
      <Section title="Why sophomores start now">
        <p>The internship that usually turns into a full-time offer is the one the summer after junior year. The most competitive firms now fill it 18 to 20 months ahead, so many sophomores apply for summer 2028 this year while also looking for summer 2027 <S n={[1, 2]} />.</p>
        <p>Not every bank moves that early. The largest banks usually open summer 2028 windows later, so track each firm on its own <S n={[1, 3]} />.</p>
      </Section>
      <Section title="The four kinds of programs">
        <ul className="stack-sm" style={list}>
          <li><b>Sophomore summer internship.</b> 8 to 12 weeks, paid. Can lead to a return offer or an interview for the junior summer.</li>
          <li><b>Insight or early ID program.</b> A few hours to 3 weeks, often virtual, usually unpaid. Puts a recruiter in touch with you.</li>
          <li><b>Sophomore summit.</b> 1 to 3 days, in person.</li>
          <li><b>Junior-summer role recruited now.</b> A paid 10-week summer 2028 analyst job, applied for during sophomore year.</li>
        </ul>
        <p className="xs muted">Grouping from Extern's 2027 guide <S n={[1]} />.</p>
      </Section>
      <Section title="Deadlines still ahead this winter">
        <ul className="stack-sm" style={list}>
          <li><b>Moelis 2028 Summer Analyst:</b> December 15 (San Francisco, Los Angeles), January 3, 2027 (New York, Boston, Chicago) <S n={[1]} />.</li>
          <li><b>Harris Williams 2028 Summer Analyst:</b> postings end January 2, 2027 <S n={[1]} />.</li>
          <li><b>MLT Career Prep:</b> final deadline January 15, 2027 <S n={[4]} />.</li>
          <li><b>JPMorganChase Fellowship:</b> 5-week paid summer program for sophomores, deadline expected mid-January (last cycle January 12 to 13) <S n={[4]} />.</li>
          <li><b>Citi Early ID (March start):</b> applications expected to open in February <S n={[4]} />.</li>
        </ul>
        <p>Already closed this cycle: Goldman Sachs Emerging Leaders (October 4), Morgan Stanley Early Insights (October 30), Evercore 2028 (November 15) <S n={[1, 4]} />.</p>
      </Section>
      <Section title="What firms screen for">
        <p>A GPA at or above the cutoff (often 3.3 to 3.5 at large banks), interest you can show beyond saying you want banking (finance clubs, stock pitches, a modeling competition), and a clear answer to why that firm <S n={[5]} />. Some programs also require permanent U.S. work authorization: KeyBanc's sophomore series asks for a 3.3 GPA and no sponsorship <S n={[6]} />.</p>
      </Section>
      <Section title="Don't skip smaller firms">
        <p>Bank programs fill in the fall, but smaller firms hire from January through May. Run that search alongside the bank applications <S n={[3]} />.</p>
        <Helps>Remy reads employers' own career sites, shows openings that fit your major and year, and says whether you qualify and why. It never applies for you.</Helps>
      </Section>
    </>,
    sources: [
      ["Extern: Sophomore Internships 2027, 50+ programs and deadlines (Oct 2026)", "https://www.extern.com/post/sophomore-internships-2027-guide"],
      ["Swarthmore Career Center: accelerated finance timelines", "https://careercenter.swarthmore.edu/resources/finance-accelerated-timeline/"],
      ["Wall Street Guide: finance internships as a freshman or sophomore (Oct 2026)", "https://www.wallstreetguide.net/post/finance-internship-how-to-find-one-as-a-freshman-or-sophomore"],
      ["Prospect Rock Partners: early insight programs for 2027 (Sep 2026)", "https://prospectrockpartners.com/early-insight-programs-for-2027/"],
      ["Wall Street Guide: top sophomore insight programs for IB (May 2026)", "https://www.wallstreetguide.net/post/top-10-sophomore-insights-programs-for-ib"],
      ["KeyBanc Capital Markets: IB Sophomore Series flyer", "https://cdn.uconnectlabs.com/wp-content/uploads/sites/253/2025/09/2026-KBCM-IB-Sophomore-Series-Flyer.pdf"],
    ],
  },
  "/guides/first-resume-no-experience": {
    title: "Your first college resume, with no work experience yet",
    lead: "What career centers tell first- and second-year students to put on one page when they haven't had a job or internship.",
    checked: "December 7, 2026",
    body: <>
      <Section title="Keep it to one page">
        <p>One page is the standard for students <S n={[1, 2]} />. Readers skim it in about 15 to 30 seconds, so the strongest lines go near the top <S n={[3, 4]} />.</p>
      </Section>
      <Section title="Start with education">
        <p>School, degree, major, expected graduation date, and GPA if it's 3.0 or higher <S n={[1, 5]} />. Drop high school after your first year of college <S n={[2, 6]} />.</p>
      </Section>
      <Section title="What counts as experience">
        <p>Class projects, part-time jobs, volunteer work, research and campus involvement all count <S n={[1, 3]} />. Name sections after what you did, like Projects or Campus Involvement, instead of leaving Experience empty <S n={[1]} />.</p>
        <ul className="stack-sm" style={list}>
          <li><b>Relevant coursework:</b> 4 to 6 course names, about two lines <S n={[2]} />.</li>
          <li><b>Projects:</b> title, course and term, then 2 to 3 bullets on what you did <S n={[2]} />.</li>
        </ul>
      </Section>
      <Section title="Write lines that show what changed">
        <p>Start each bullet with an action verb, skip "Responsible for", and add a number when you have one <S n={[1]} />. Estimates are fine when they're honest: "weekly", "about 50" <S n={[7]} />.</p>
        <p className="small"><span className="muted">Before:</span> Ran the club's Instagram account.<br /><span className="muted">After:</span> add the real result, like how many followers it gained while you ran it.</p>
      </Section>
      <Section title="Leave these off">
        <p>Photos, birth date, marital status and other personal details <S n={[1, 6]} />.</p>
        <Helps>No resume yet? Remy builds one from a few taps and short answers, using only what you say, and shows every suggested change next to your original line for you to accept, edit or skip.</Helps>
      </Section>
    </>,
    sources: [
      ["UNC Career Center: resume guide for students", "https://careers.unc.edu/resource/unc-resume-guide-for-students/"],
      ["Emmanuel College Career Center: resume guide", "https://careercenter.emmanuel.edu/resources/resume-guide/"],
      ["Princeton Career Development: resume guide", "https://careerdevelopment.princeton.edu/sites/g/files/toruqf1041/files/documents/Resume_Guide.pdf"],
      ["Stanford Career Education: resume and cover letter examples", "https://careered.stanford.edu/sites/g/files/sbiybj22801/files/media/file/resume_and_cover_letter_examples_1.pdf"],
      ["University of South Carolina Career Center: resume guide", "https://sc.edu/about/offices_and_divisions/career_center/documents/career-center-resume-writing-feb-26.pdf"],
      ["UC Davis Career Center: resume, CV and cover letter guide", "https://careercenter.ucdavis.edu/sites/g/files/dgvnsk15461/files/inline-files/CRM%20Resume%2C%20CV%2C%20and%20Cover%20Letter%20Guide%20%28Print%29_0.pdf"],
      ["UC San Diego Career Center: resume guide", "https://career.ucsd.edu/_files/career-guides/cc-resume-guide.pdf"],
    ],
  },
};

export function GuidePage({ path }: { path: string }) {
  const g = GUIDES[path];
  useTitle(g.title);
  return (
    <Page title={g.title} lead={`${g.lead} Checked ${g.checked}; details change every cycle, so confirm on each source.`}>
      {g.body.props.children}
      <Section title="Sources">
        <ol className="stack-sm small" style={{ paddingLeft: 0, listStyle: "none" }}>
          {g.sources.map(([name, url], i) => <li key={url}>[{i + 1}] <a href={url} rel="noreferrer">{name}</a></li>)}
        </ol>
      </Section>
    </Page>
  );
}
