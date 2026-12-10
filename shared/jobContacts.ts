// Who a student can reach about one opening (Dec 10, Julio's ask from the Dec 6 team meeting: testers keep a contact
// column next to each application, because most internships come through people).
// Dec 10 study of 8,795 real student postings from 2,700 Greenhouse, Lever and Ashby boards: under 1% name an address
// to write to with questions (0.2% a named person, the rest a team inbox like campus@). About 8% hold addresses that are
// only accommodation, privacy or fraud notices, which must never show as "who to contact". So the posting is one source
// of three: alumni and the student's own contacts carry most of it.

export type PostingContact = { email: string; name: string; team: boolean };

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
/** Words around an address that mean it isn't for questions about the role. */
const NOT_FOR_YOU = /accommodat|disabilit|\bada\b|\beeo|privacy|personal (?:information|data)|benefit|payroll|fraud|scam|phish|caution|impersonat|verify|legal|compliance|gdpr|accessib|reasonable|assistance|error with|technical|for example|e\.g\.|deletion|correction|unsolicited|agenc|third.party|domain|alternative|legitima|authentic|concern|approached|disregard|claiming|harass|fair chance|hiring practices|criteria|explanation|essential (?:job )?functions/i;
/** Words before an address that mean "write here". */
const WRITE_HERE = /question|reach out|contact|learn more|send (?:your|cvs?|resumes?)|chat|get in touch|email (?:me|us)|connect/i;
const TEAM = /career|job|recruit|talent|hr|people|hiring|campus|intern|university|grad|team|info|apply/i;

/** Addresses the posting gives for questions, with the person's name when it stands just before it. At most two. */
export function postingContacts(text: string): PostingContact[] {
  const out: PostingContact[] = [];
  for (const m of text.matchAll(EMAIL)) {
    const email = m[0].replace(/\.$/, "");
    if (/noreply|no-reply|example\./i.test(email) || out.some((c) => c.email.toLowerCase() === email.toLowerCase())) continue;
    const before = text.slice(Math.max(0, m.index! - 160), m.index);
    // An address used anywhere for accommodation, privacy or fraud notices is that kind of inbox, whatever else it's near.
    const everyUse = [...text.matchAll(new RegExp(email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"))].map((u) => text.slice(Math.max(0, u.index! - 160), u.index));
    if (NOT_FOR_YOU.test(email) || everyUse.some((b) => NOT_FOR_YOU.test(b)) || !WRITE_HERE.test(before)) continue;
    const local = email.split("@")[0];
    const team = TEAM.test(local) || !/[._]/.test(local);
    // "contact Joe Rusk, Talent Acquisition Partner, at joe.rusk@…": a name only when it matches the address.
    const named = before.match(/([A-Z][a-z]+) ([A-Z][a-z]+)[^A-Za-z]*(?:[A-Z][A-Za-z ]{0,40})?[^A-Za-z]*(?:at|:|📧)?\s*$/);
    const name = !team && named && local.toLowerCase().includes(named[1].toLowerCase()) ? `${named[1]} ${named[2]}` : "";
    out.push({ email, name, team });
    if (out.length === 2) break;
  }
  return out;
}

/** A LinkedIn people search the student opens themselves (Remy never reads LinkedIn). */
export const linkedinSearch = (company: string, school: string) =>
  `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent([company, school || "university recruiter"].filter(Boolean).join(" "))}`;
