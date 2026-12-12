// Feature releases (Nov 24, Dilan): every new feature is built owners-only, and owners release it from Admin → Beta
// without a deploy. A feature is "owners" (students don't see it), "locked" (students see it in the menu with a lock and
// a "coming in a future update" teaser) or "released" (everyone). Add new features here with release: "owners".
export type Release = "owners" | "locked" | "released";
export const RELEASES: Release[] = ["owners", "locked", "released"];

/** follows: released together with that feature (Dilan, Nov 24: Rewards is part of The Big Upgrade, one flip). */
export type Feature = { key: string; label: string; path: string; release: Release; teaser: string; follows?: string };
export const FEATURES: Feature[] = [
  // The whole owner redesign (html.redesign-2 and every useOwnerView() gate), released to students in one step (Nov 24).
  // It has no page, so "locked" means the same as owners-only here.
  { key: "redesign", label: "The Big Upgrade: the new Remy and Rewards (whole app)", path: "", release: "owners", teaser: "" },
  { key: "interview", label: "Interview", path: "/interview", release: "locked", teaser: "Practice a real mock interview with Remy for the jobs you want, out loud, with feedback on every answer." },
  { key: "community", label: "Community", path: "/community", release: "released", teaser: "Keep track of everyone you meet, and Remy tells you what to say, when to follow up and how to stay in touch." },
  // The phone app (native/), released to students on its own (Dilan, Nov 24). No page; until "released" students who sign
  // in to the app see "The new app is almost here" and a link to the website.
  { key: "app", label: "Phone app", path: "", release: "owners", teaser: "" },
  // Remy's World (Nov 24): Remy goes to a café, library and home by the student's time of day (shared/places.ts). No page.
  { key: "places", label: "Remy's places: café, library and home", path: "", release: "owners", teaser: "" },
  // Remy guides from his office on My Path (team meeting, Nov 24): his next step above the room, numbered on the things he
  // means, and a slim season row (shared/officeSteps.ts). No page. Released to everyone (Dilan, Nov 24 4:58 PM CT).
  { key: "guide", label: "Remy guides students from his office (My Path)", path: "", release: "released", teaser: "" },
  // Competitions and challenges (Nov 24, Demetre): Remy finds case, trading, hackathon and pitch competitions for the
  // student's field and lists them with their openings (server/jobs/competitions.ts). No page.
  { key: "competitions", label: "Competitions and challenges in Opportunities", path: "", release: "owners", teaser: "" },
  // Remy in the student's language (Nov 27, Dilan): the language picker, Spanish screens, and Remy's chat and interview
  // tips in any of 12 languages (shared/i18n.ts). No page.
  { key: "languages", label: "Remy in your language (12 languages, Spanish screens)", path: "", release: "owners", teaser: "" },
  // Simpler Remy (Dec 3, Dilan: "Build this in owners view only, all the stuff fixes we be doing, will only be on owners
  // view"): the "Is this you?" degree check, search chips on Jobs, five places, a quieter Remy, the tracker table and
  // recruiting windows (from Julio's user testing). Every part of it, fixes included, stays owners-only until released. No page.
  { key: "simple", label: "Simpler Remy: five places, tracker, recruiting dates, quieter Remy", path: "", release: "owners", teaser: "" },
  // Explore for now (Nov 28, Julio's user testing): a student without their resume handy finishes setup with their major,
  // year and city and sees rough matches; Home and Opportunities ask for the resume to show how their experience fits. No page.
  { key: "explore", label: "Explore for now: start without a resume (rough matches)", path: "", release: "released", teaser: "" },
  // Tracker (Progress, Dilan Dec 4): locked for students until he has tested the new Tracker; owners keep it.
  { key: "tracker", label: "Tracker", path: "/progress", release: "released", teaser: "Every application and to-do in one place, with Remy telling you what to do next." },
  // Remy checks the page (Dec 4, Dilan picked "measure first, then AI looks"): lines left on the page, what an edit does to
  // it, fonts, sizes, indents and dates out of place, and what Claude Haiku sees by eye, checked against the measurements
  // (server/resume/pageCheck.ts, pageLook.ts). No page.
  { key: "pagecheck", label: "Remy checks your page: room left, what looks off, and a look", path: "", release: "released", teaser: "" },
  // Remy's log (Dec 10, Julio's #user-testing idea, Dilan: "somewhere they can track everything they do"): one place to
  // say what they did; Remy reads it, links it to the resume, contacts and calendar, and asks one or two questions
  // (shared/experienceLog.ts).
  { key: "log", label: "Remy's log in Tracker: say what you did, Remy turns it into resume lines", path: "", release: "released", teaser: "Say what you did today in one sentence. Remy keeps track and tells you when it's ready for your resume." },
  { key: "rewards", label: "Rewards", path: "/rewards", release: "owners", teaser: "Everything you can earn in Remy, in one place.", follows: "redesign" },
  // Alumni help students (Dec 7, Dilan): alumni join from an invite link with a one-minute card and a monthly cap;
  // students see them on Community and ask from their own mail app (server/alumni/alumni.ts). The alum's page (/alumni)
  // works for anyone with a link, since that's how alumni are recruited. No student page of its own.
  { key: "alumni", label: "Alumni from your school: ask an alum a question", path: "", release: "released", teaser: "" },
  // Who to contact (Dec 10, Julio's Dec 6 user testing: testers keep a contact next to every application): a "Who to
  // contact" tab on each job (alumni there, people the student knows, the posting's own address) and "Add" on Tracker
  // rows (client/src/components/JobPeople.tsx, shared/jobContacts.ts). No page.
  { key: "contacts", label: "Who to contact on each job, and contacts on Tracker rows", path: "", release: "released", teaser: "" },
  // Meeting notes (Dec 10, Dilan: "as soon as the meeting is done, AI is like: I looked through your notes and found this"):
  // connect Granola, Otter, Read AI, Fireflies or Fathom, or upload a voice memo or paste notes; Remy finds the people and
  // next steps for the student to approve, and each person gets a history on Community (shared/meetingNotes.ts). No page.
  { key: "meetings", label: "Meeting notes: Remy reads your recordings and adds people and next steps", path: "", release: "released", teaser: "" },
  // The gaps from the competitor research (Dec 11, Dilan: "Sure, why not add later now"). Each is owners-only until released.
  // Follow-ups: a dated follow-up on every sent application, a draft that opens in the student's mail app, and nudges on
  // Home and in the weekly email (shared/followUp.ts). No page.
  { key: "followups", label: "Follow-ups: a dated follow-up on every application, drafted for your mail app", path: "", release: "released", teaser: "" },
  // Dated plan: My Path's tree turned into "do this by this date" for the student's major, year and field (shared/datedPlan.ts).
  { key: "plan", label: "Dated plan on My Path: what to do by when, for your major and year", path: "", release: "released", teaser: "" },
  // Early programs: sophomore and first-year programs, insight weeks and pipelines for every field, with when they open
  // and close (shared/programs.ts).
  { key: "programs", label: "Early programs and deadlines for every field", path: "", release: "released", teaser: "" },
  // International students: visa sponsorship history on openings, a "sponsors visas" filter, and CPT, OPT and H-1B dates
  // (shared/intl.ts).
  { key: "intl", label: "International students: sponsorship history, CPT and OPT dates", path: "", release: "released", teaser: "" },
  // Last mile: after an offer, relocation and housing questions, the offer deadline, first-week steps and return-offer
  // check-ins (shared/lastMile.ts).
  // Write your cover letter with Remy (Dec 11, Julio: "instead of Remy making the whole cover letter it will be more of a
  // tool on how to write it"): pick a letter style for the field, then write each paragraph with Remy's questions, a
  // template, instant checks, feedback and a check against the posting (shared/coverLetter.ts). No page.
  { key: "coverletter", label: "Write your cover letter with Remy: questions, templates and feedback for each paragraph", path: "", release: "released", teaser: "" },
  { key: "lastmile", label: "After the offer: relocation, housing, first weeks and the return offer", path: "", release: "released", teaser: "" },
  // Alumni hub, part 1 (Dec 11, Dilan): the alum's "Your impact" and "Hiring" tabs, and "From your alumni this month" on
  // Community (hiring notes, referral offers after a real exchange). server/alumni/hub.ts. Alumni see the tabs once released.
  { key: "alumnihub", label: "Alumni hub: alumni impact, hiring notes and referral offers", path: "", release: "released", teaser: "" },
  // The combined proposal (Dec 12, Dilan: "build it all ... make sure everything build is only in owners view"). One key per
  // feature, all owners-only until the team releases each one. Threads building them: systems-deep-dive/OWNERS.md.
  { key: "brief", label: "Morning brief: Remy reaches out first with today's cards", path: "", release: "owners", teaser: "" },
  { key: "knows", label: "What Remy knows: everything Remy has learned about you, editable", path: "", release: "owners", teaser: "" },
  { key: "arbiter", label: "Outreach Arbiter: one budget and one why-line for every email, text and nudge", path: "", release: "owners", teaser: "" },
  { key: "events", label: "Student Event Graph: every step a student takes, in one timeline", path: "", release: "owners", teaser: "" },
  { key: "circle", label: "My Path circle: you in the middle, tap a job to see what it takes", path: "", release: "owners", teaser: "" },
  { key: "watch", label: "Interview that watches: pace, filler words and eye contact, on your device", path: "", release: "owners", teaser: "" },
  { key: "chat", label: "Community chat with scam shield, Report and Block", path: "", release: "owners", teaser: "" },
  { key: "keeppass", label: "Keep or Pass round on Opportunities", path: "", release: "owners", teaser: "" },
  { key: "everyone", label: "Remy for everyone: \"Where are you right now?\", school optional, kinds of work", path: "", release: "owners", teaser: "" },
  { key: "setup2", label: "Setup and account options A to F", path: "", release: "owners", teaser: "" },
  { key: "push", label: "App push notifications", path: "", release: "owners", teaser: "" },
  { key: "outcomes", label: "Outcome graph and ghost-job predictor", path: "", release: "owners", teaser: "" },
  { key: "emails2", label: "Email upgrades: sends in your time zone, one sign-in code email, bounce notice", path: "", release: "owners", teaser: "" },
];

export type Releases = Record<string, Release>;
/** Each feature's state: an owner's saved choice when there is one, otherwise the default above. */
export function releasesOf(saved: unknown): Releases {
  const s = saved && typeof saved === "object" ? (saved as Record<string, unknown>) : {};
  const own = (f: Feature): Release => (RELEASES.includes(s[f.key] as Release) ? (s[f.key] as Release) : f.release);
  const r: Releases = Object.fromEntries(FEATURES.map((f) => [f.key, own(f)]));
  for (const f of FEATURES) if (f.follows) r[f.key] = r[f.follows] === "released" ? "released" : f.release;
  return r;
}
/** What one person sees: owners in owner view get everything; others get the feature's state. */
export const accessOf = (r: Releases, key: string, ownerView: boolean): "open" | "locked" | "hidden" => {
  const st = r[key] ?? "owners";
  return ownerView || st === "released" ? "open" : st === "locked" ? "locked" : "hidden";
};
export const featureAt = (path: string) => FEATURES.find((f) => f.path && path.startsWith(f.path));
/** Students get the redesign once owners release it. */
export const redesignOut = (r: Releases) => r.redesign === "released";
/** Students can use the phone app once owners release it; owners always can. */
export const appOut = (r: Releases) => r.app === "released";
