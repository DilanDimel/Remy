// Job-board text arrives with HTML entities, sometimes encoded twice ("&amp;#xa;" shows up as a literal "&#xa;").
const NAMED: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", bull: "•", middot: "·", hellip: "…", copy: "©", reg: "®", trade: "™", deg: "°" };

/** "&bull;" → •, "&#8217;" → ’, "&#xa;" → newline. Unknown names stay as they are. */
export function decodeEntity(e: string): string | undefined {
  if (e[0] === "#") { const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : undefined; }
  return NAMED[e.toLowerCase()];
}

/** Decodes entities, twice for double-encoded text. "&nbsp" without its ";" counts, but not "?a=1&copy=2" in a link. */
export function decodeEntities(s: string): string {
  const once = (t: string) => t.replace(/&(#x?[0-9a-f]+|[a-z]+)(;|(?![=a-z0-9]))/gi, (m, e: string) => decodeEntity(e) ?? m);
  return once(once(s));
}

/** Posting text as readable lines: entities decoded, spaces tidied, blank lines dropped. */
export function postingLines(s: string): string[] {
  const lines = decodeEntities(s || "").replace(/\r\n?/g, "\n").replace(/ /g, " ").split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim()).filter(Boolean);
  // Some boards put a label and its value on separate lines ("Date Posted:" then "2026-11-24"); join them.
  return lines.reduce<string[]>((out, l) => {
    const prev = out[out.length - 1];
    if (prev && /^[A-Z][^:]{1,40}:$/.test(prev) && l.length <= 90 && !/:$/.test(l) && !l.startsWith("\u2022")) out[out.length - 1] = `${prev} ${l}`;
    else out.push(l);
    return out;
  }, []);
}

/** A short "Label: value" line ("Date Posted: 2026-11-24") split for display; null for an ordinary sentence. */
export function postingField(line: string): [string, string] | null {
  const m = line.match(/^([A-Z][A-Za-z ./&()-]{1,40}):\s+(.{1,90})$/);
  return m && m[1].split(" ").length <= 6 ? [m[1], m[2]] : null;
}

/** "www.x.com/about" or "https://…" alone: a link, not a "Label: value" fact. Returns an href, or null. */
export function postingUrl(v: string): string | null {
  const s = v.trim().replace(/[.,;]$/, "");
  if (!/^(https?:\/\/|www\.)[^\s]+$/i.test(s)) return null;
  return /^https?:/i.test(s) ? s : `https://${s}`;
}

// A posting sentence that states an actual rule (class year, graduation date, enrollment, degree, GPA, work authorization),
// not marketing ("students and new graduates who already use AI").
const RULE = /class of 20\d\d|graduat(e|ing|ion)\s+(date|between|in|by|before|after|no later)|expected (graduation|to graduate)|currently enrolled|enrolled (in|at|as|full)|pursuing (an? |your )?(bachelor|master|undergrad|graduate|associate|degree|ph\.?d)|(bachelor|master|associate)['’]?s? degree|\bgpa\b|work authori[sz]|authori[sz]ed to work|(require|need)s? (visa )?sponsorship|rising (sophomore|junior|senior)|(sophomore|junior|senior|freshman|first-year)s? (standing|year|status|students?)/i;
/** The posting's eligibility quotes that state a real rule, cut to the sentence (headings that ran into it dropped). */
export function eligibilityRules(quotes: string[]): string[] {
  return quotes.map((q) => decodeEntities(q).replace(/\s+/g, " ").trim()).filter((q) => RULE.test(q) && q.length <= 320);
}

/** Requirement quotes with the same sentence merged: one quote, every skill it backs. */
export function quotesBySentence<R extends { keyword: string; quote: string }>(reqs: R[]): { keywords: string[]; quote: string }[] {
  const out: { keywords: string[]; quote: string }[] = [];
  for (const r of reqs) {
    const q = decodeEntities(r.quote).replace(/\s+/g, " ").trim();
    const same = out.find((o) => o.quote === q);
    if (same) { if (!same.keywords.includes(r.keyword)) same.keywords.push(r.keyword); } else out.push({ keywords: [r.keyword], quote: q });
  }
  return out;
}
