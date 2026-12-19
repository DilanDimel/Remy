// What each page and tab shows, so Remy's chat can answer "what is this?" / "what am I looking at?" about the exact
// screen the student is on, with their own data (owner feedback #59, Nov 19: explain the page for me, not the tour again).
// Keep each line true to the screen: when a page changes, change its line here (server/ai/pageGuide.test.ts checks every
// page and tab has one).

export const PAGE_GUIDE: Record<string, { page: string; tabs?: Record<string, string> }> = {
  "/": {
    page: "Home. Under the greeting is a one-line box, \"What did you do today?\", that saves a sentence to their log (Tracker, Log tab). \"Remy's next step\" is the one thing worth doing now, with why. \"Coming up\" lists their open to-dos and dated items, soonest first; ticking one finishes it and \"All to-dos\" opens Tracker. \"Openings for you\" shows the newest openings that fit, with a line on when hiring opens for their field; the full list is on Jobs. Owners also see \"Today's brief\" on top: the one thing Remy picked today, why, and one button.",
    tabs: {
      "To-Dos": "Their open to-dos, soonest first. Some come from Remy (checks, follow-ups), some they added.",
      Events: "Career fairs and events coming up.",
      Opportunities: "The newest openings that fit them; the full list is on Opportunities.",
    },
  },
  "/path": {
    page: "My Path: their next step, the jobs their major leads to, and the dates to know, on one page. \"Planning for\" shows their year, field and place. \"Your dates on the way\" is a road of dated stops (programs, openings, summer, their own steps); tapping a stop opens it, and the last stop opens every date and program. The map below puts them in the middle with their steps for now and the skills jobs ask for; around them are jobs their field leads to, with pay from the U.S. Bureau of Labor Statistics. Tapping a job shows what it takes; \"Sounds like me\" unlocks its steps.",
    tabs: {
      "Career exploration": "Career directions suggested from their resume, each a short row with how many openings Remy shows for that kind of job right now and, once picked, how many of its steps are done. The selected one opens beside the list: what the job is, why it fits (from their resume), what's missing, and first steps (on their to-dos or done). \"Search for these jobs + add steps\" makes Remy search openings for it and adds its first steps to their to-dos; then \"See N openings\" opens exactly those on Opportunities. The last row, \"None of these, or not sure yet?\", opens the jobs their major leads to most (U.S. Bureau of Labor Statistics), any other area, and \"What is it?\" for any job title.",
      "Your field's road": "The usual steps and timeline for their field (exams, licenses, applications). State license steps were looked up for Texas: a student outside Texas sees them marked as Texas's rule, or in their nationwide form (nursing: apply to your state's board of nursing, then the NCLEX). Rules change: check the linked source and their advisor before planning around a step. In the owners' preview My Path is one page with no tabs: at the top, today's round (3 short cards: sort new openings, guess which job does these duties, call a forecast higher or lower) beside a daily streak with freezes and rest days. Below it a four-year board: one column per class year (current year marked \"You are here\") holding roles to get to know, skills, certifications, the forecast, internship season and their semester plan; tapping a stop opens its details under the board, and a picker switches to another field's road. Under the board, \"Your field\" merges career exploration, the forecast and skills & certifications: a Roles / Skills / Certifications switch, each role with its growth against the average job, pay and openings, expandable to details. Career Quest's weekly big moves come last.",
      "Future of your field": "How jobs in their field are projected to change from 2025 to 2035, with pay and openings a year (all U.S. Bureau of Labor Statistics numbers, linked to the government's job guides). The top 3 growing and shrinking jobs come first. Each job also says what share of its tasks AI tools can speed up (research by Eloundou, Manning, Mishkin and Rock, 2023). \"What's the job?\" under a job opens up to 3 of its tasks in the U.S. Department of Labor's own words (O*NET): the ones it rates most important, or labeled as examples when it hasn't rated them. For many growing jobs it also shows one quoted sentence from the government's outlook, with a link to the full outlook; shrinking jobs show no quote, since one sentence can't explain a decline. Quoted as published, no AI.",
      "Skills & certifications": "Skills and certifications that matter for their direction. Remy doesn't invent official certifications; costs and eligibility are confirmed with the provider.",
    },
  },
  "/resume": {
    page: "Resume/CV: their base resume and versions tailored to openings. Base resume shows the page as Remy read it, how full it is, switches that highlight action words, skills, numbers and results, a 6-second view of what a recruiter's eye lands on, and a short list of things to fix (\"Fix them one by one\" rewrites a line from what they already wrote; nothing changes until they press Use it). PDF and Word download it.",
    tabs: {
      "Base resume": "The resume everything else is built from, in three steps: check what Remy read and confirm it, make it stronger, your file.",
      "Check what Remy read": "Step 1 of 3. Their resume line by line as Remy read it, to edit; lines Remy wasn't sure about are marked. \"Save & confirm\" says every line is accurate; Remy only uses a confirmed resume as evidence. Edits are their own words and count as evidence.",
      "Make it stronger": "Step 2 of 3. Remy's suggestions on the base resume (lines without a number, lines that don't start with what they did, very short or long lines, too few words or bullets, missing dates or contact details), each fixable right there. ATS X-Ray shows what an applicant tracking system reads from their file (name, email, phone, sections, dates). Evidence passport shows which listed skills have a bullet proving them. Nothing saves until they press Save.",
      "Your file": "Step 3 of 3. Their resume as a file and its downloads. If they uploaded a file, \"Show your resume\" opens a preview of that original file.",
      "Tailor for an opening": "One version of their resume and a cover letter per opening, in three steps: review Remy's changes, read the cover letter, approve & download. Every change shows the posting requirement behind it and their own evidence; they decide each one.",
      "Review Remy's changes": "Step 1 of 3. Remy's proposed changes to their resume lines, one at a time (\"Change 2 of 3\"): their original, Remy's wording, the posting requirement behind it and why. \"Use Remy's\", \"Keep mine\" or \"Edit\". Decided ones fold into one line each; tapping one opens it again. A kept change that says something their resume doesn't show is marked \"Needs a look\" until they fix it or confirm it's true.",
      "Read your cover letter": "Step 2 of 3. The cover letter draft for this opening, built only from their resume and approved facts; they edit anything that doesn't sound like them.",
      "Approve & download": "Step 3 of 3. What blocks approval comes first (undecided changes, flagged claims, letter issues). Then every check: the skills this posting names (on their resume vs worth adding if true), the unsupported-claim check (rule-based, blocks export), an optional AI second opinion (advisory) and the file format check. Then a preview of the tailored resume and letter, and \"Approve this version\", which unlocks Word, PDF and text downloads.",
      LinkedIn: "The LinkedIn coach reads their LinkedIn PDF: headline (and a specific one from their resume if it's generic), web address, top 3 skills, how the About section opens, and whether the headline matches their resume.",
      "Approved & exports": "Every version they approved, with downloads.",
    },
  },
  "/opportunities": {
    page: "Jobs: openings ranked for them. \"Searching for\" shows the major, roles, kinds and places Remy searches with; Change opens those on their profile. Each card says why it fits (their area, their field, how many of the posting's skills they show). Tailor resume starts a version for it, Apply opens the employer's page, Keep saves it, Pass hides it, Details shows the requirements quoted from the posting. Openings they can't apply to or outside their places are hidden and counted (\"Show anyway\", \"Show all locations\"). \"Find more openings\" searches again now; \"Import a posting\" reads any public posting by link or pasted text. Beside the list: their search in numbers and what closes soon.",
    tabs: {
      All: "The \"All\" filter is on: every kind of opening is listed.",
      Internships: "The \"Internships\" filter is on: only internships are listed right now.",
      "Part-time": "The \"Part-time\" filter is on: only part-time and campus jobs are listed right now.",
      Programs: "The \"Programs\" filter is on: only early-career programs (fellowships, insight days, leadership programs) are listed right now.",
      "Jobs & internships": "The \"Jobs & internships\" filter is on: only jobs and internships are listed right now; don't name other kinds.",
      "Campus jobs": "The \"Campus jobs\" filter is on: only on-campus and part-time jobs are listed right now (or none, if Remy hasn't found any); don't name other openings as if they were on screen.",
      Events: "The \"Events\" filter is on: only career fairs and recruiting events are listed right now; don't name job openings as if they were on screen.",
    },
  },
  "/interview": {
    page: "Interview: Remy asks one short question at a time and turns their real experiences into interview stories (\"Tell me about a time when…\"). Each story shows how far along it is; they can open it to edit or practice out loud. Their pitch (tell me about yourself) is here too.",
  },
  "/community": {
    page: "Community: people who can help their career. On top they can ask one question; Remy passes it to alumni and older students who fit, and answers come back here (only their first name, year and major go with it). Below are the people they met (a recruiter from a fair, a professor, an alum) with where and when; each has a next step and Remy drafts the email in their words, which they send from their own mail.",
  },
  "/calendar": {
    page: "Calendar (the first tab of Tracker): deadlines, interviews, events and their own steps by month, with what's coming up beside it. Items can be added to Google or Apple Calendar. They can paste an interview invite and Remy puts it on the calendar with a prep to-do.",
  },
  "/progress": {
    page: "Tracker: their dates, applications and everything they do, in one place.",
    tabs: {
      Calendar: "Deadlines, interviews, events and their own steps by month, with what's coming up beside it. They can paste an interview invite, add a date, export to a calendar file or connect Google Calendar.",
      Log: "\"What did you do today?\": one sentence about volunteering, an event, someone they met, a project or a shift. Remy asks one or two short questions, keeps it, and says when something is ready to become a resume line. Meeting notes and voice memos can be added. The numbers at the bottom (hours, people, events, places) are the totals scholarship forms ask for.",
      Applications: "Every application and where it stands (Saved, Applied, Received, Heard back, Interview, Offer, Rejected, No reply, Withdrawn). For \"heard back\", an automatic \"we received your application\" email doesn't count; a rejection does.",
      "Email updates": "Paste an employer email (interview invite, offer, rejection). Remy shows what it would update; nothing changes until they confirm.",
      "To-dos": "All their to-dos.",
      Hours: "Log volunteering, shadowing, clinical, research or shift hours; many programs ask for totals.",
    },
  },
  "/accounts": {
    page: "Accounts: their profile, sources and what Remy remembers.",
    tabs: {
      Profile: "Their profile: name, school, major, graduation, places, target roles, dream employers, relocation and more. Remy's suggestions and searches use it.",
      "Connected sources": "Where Remy's facts come from (resume, LinkedIn and other imports).",
      "What Remy knows": "Everything Remy knows about them and where it came from: what Remy is asking, what it learned, and what comes from their profile. Suggested facts wait for their approval; only approved ones are used as evidence.",
      Achievements: "The achievements they earned by doing real things (first saved opening, first application, first person added) and the outfits for Remy each one unlocks.",
      "AI memory": "Facts Remy uses about them. Suggested facts wait for their approval; only approved ones are used as evidence.",
      "Appearance & alerts": "Theme and reminder emails.",
      "Account & data": "Their account, data download and deletion.",
    },
  },
};

const clean = (t: string) => t.replace(/\s*\(\d+\)\s*$/, "").trim(); // "Changes (3)" → "Changes"

/** The guide lines for the screen the student is on: the page, then each selected tab Remy knows. */
export function pageGuide(where: string, tabs: string[]): string {
  const path = (where || "/").split("?")[0].replace(/\/+$/, "") || "/";
  const g = PAGE_GUIDE[path];
  if (!g) return "";
  const lines = [g.page];
  for (const t of tabs.map(clean)) if (g.tabs?.[t]) lines.push(`${t} tab: ${g.tabs[t]}`);
  return lines.join("\n");
}
