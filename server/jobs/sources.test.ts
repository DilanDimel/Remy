// School-district postings from Frontline AppliTrack's listing script. Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { applitrackPostings, ashbyWorkplace, CAREERONESTOP, fetchBoard, junkTitle, perEmployer, studentTitle, taleoDescription, usFacet, workdayCompany } from "./sources";

const posting = (id: number, title: string, closing: string) =>
  `<ul class=\\'postingsList\\' id=\\'p${id}_\\'><table class=\\'title\\'><tr><td id=\\'wrapword\\' style=\\'width: 950px;\\'>${title}</td><td> JobID: ${id} </td></tr></table>` +
  `<li><span class="label" >Date Posted:</span><br/>&nbsp;&nbsp;<span class="normal">10/1/2026</span><br/><br/></li>` +
  `<li><span class="label" >Location:</span><br/>&nbsp;&nbsp;<span class="normal">Plano Senior High School</span><br/><br/></li>` +
  `<li><span class="label" > Closing Date: </span><br/>&nbsp;&nbsp;<span class=\\'normal\\'>${closing}</span><br/><br/></li>` +
  `<span id=\\'DescriptionText${id}_\\'><p>Supports students in <strong>math</strong>.</p></span></ul>`;

test("AppliTrack: keeps student-friendly roles with campus, city, deadline and link", () => {
  const js = `var x = 1;\ndocument.write('${posting(1041, "Teacher CTE - Auto Tech", "Until Filled ")}${posting(2001, "35770* Generic - AVID Tutor&#160;&#160;", "11/5/2026")}');`;
  const out = applitrackPostings(js, "pisd", "Plano, TX");
  assert.equal(out.length, 1);
  assert.equal(out[0].title, "AVID Tutor");
  assert.equal(out[0].location, "Plano Senior High School, Plano, TX");
  assert.equal(out[0].deadline, "2026-11-05");
  assert.equal(out[0].student, true);
  assert.match(out[0].url, /applitrack\.com\/pisd\/onlineapp\/default\.aspx\?AppliTrackJobId=2001&/);
  assert.match(out[0].text, /Supports students in math/);
});
test("AppliTrack: 'Until Filled' leaves the deadline empty", () => {
  const out = applitrackPostings(posting(7, "Substitute Teacher", "Until Filled "), "risd", "Richardson, TX");
  assert.equal(out[0].deadline, "");
});

test("AppliTrack: internships for the district's own high schoolers are skipped", () => {
  assert.equal(applitrackPostings(posting(9, "CTE Practicum Intern for High School Student", "Until Filled "), "kisd", "Keller, TX").length, 0);
});
test("Taleo: description comes from the page's encoded state", () => {
  const long = "Assists students in building academic skills and competency in a specific subject area. ".repeat(4);
  const html = `<input id="initialHistory" value="ftlx0!|!short!|!${encodeURIComponent("!*!<p>" + long + "</p>")}!|!x" />`;
  assert.match(taleoDescription(html), /^Assists students in building academic skills/);
});
test("CareerOneStop: sends the bearer token and a DFW search, reads the jobs", async () => {
  process.env.COS_USER_ID = "u123"; process.env.COS_TOKEN = "tok";
  const real = globalThis.fetch;
  const calls: { url: string; auth: string }[] = [];
  globalThis.fetch = (async (url: string, init: any) => {
    calls.push({ url, auth: init.headers.Authorization });
    return new Response(JSON.stringify({ Jobs: [{ JobTitle: "Planning Intern", Company: "City of Denton", Location: "Denton, TX", URL: `https://de.jobsyn.org/${calls.length}`, DescriptionSnippet: "Supports planning staff." }] }));
  }) as any;
  try {
    const out = await fetchBoard(CAREERONESTOP, "government", "Dallas-Fort Worth");
    assert.equal(calls.length, 3);
    assert.ok(calls.every((c) => c.auth === "Bearer tok"));
    assert.match(calls[0].url, /^https:\/\/api\.careeronestop\.org\/v1\/jobsearch\/u123\/government%20intern\/Dallas%2C%20TX\/50\/0\/0\/0\/100\/30$/);
    assert.equal(out[0].company, "City of Denton");
    assert.equal(out[0].nearby, true);
  } finally {
    globalThis.fetch = real; delete process.env.COS_USER_ID; delete process.env.COS_TOKEN;
  }
});

test("shared catalog: one site read serves the next student; a failed or empty read keeps the last good copy", async () => {
  const { cachedBoard } = await import("./sources");
  const { q } = await import("../platform/sql");
  const b = { company: "Acme", ats: "greenhouse", slug: "acme-cache-test" } as any;
  let calls = 0;
  const ok = async () => { calls++; return [{ title: "Finance Intern", location: "Dallas, TX", url: "https://x.test/1", text: "" }]; };
  assert.equal((await cachedBoard(b, "", "", ok)).length, 1);
  assert.equal((await cachedBoard(b, "", "", ok)).length, 1);
  assert.equal(calls, 1, "the second student reuses the saved copy");
  await q("UPDATE board_cache SET fetched_at = now() - interval '7 hours' WHERE key LIKE '%acme-cache-test%'");
  assert.equal((await cachedBoard(b, "", "", async () => { throw new Error("down"); })).length, 1, "site down: last good copy");
  assert.equal((await cachedBoard(b, "", "", async () => [])).length, 1, "empty answer: last good copy");
});

test("title-only boards (Workday…): a student served from the shared cache still gets the full posting", async () => {
  const { discoverJobs } = await import("./sources");
  const { emptyWorkspace } = await import("../platform/db");
  const { q } = await import("../platform/sql");
  const detailUrl = "https://hpe.wd5.myworkdayjobs.com/wday/cxs/hpe/Jobsathpe/job/Spring-TX/Finance-Intern_1";
  // What the cache holds after the first student's search: JSON, so no function, only where the posting is.
  const raws = [{ title: "Finance Intern", location: "Spring, TX", url: "https://hpe.wd5.myworkdayjobs.com/Jobsathpe/job/Spring-TX/Finance-Intern_1", text: "", more: { kind: "workday", url: detailUrl } }];
  await q("INSERT INTO board_cache (key, raws) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET raws = EXCLUDED.raws, fetched_at = now()", ["v2|workday|hpe|wd5|jobsathpe|finance|", JSON.stringify(raws)]);
  const real = globalThis.fetch; const asked: string[] = [];
  globalThis.fetch = (async (u: any) => { asked.push(String(u)); return new Response(JSON.stringify({ jobPostingInfo: { jobDescription: "<p>Build forecasts in Excel and support FP&amp;A month-end close.</p>", location: "Spring, TX" } }), { status: 200 }); }) as any;
  try {
    const ws = emptyWorkspace();
    Object.assign(ws.profile, { targetRoles: "Finance", classYear: "Sophomore", regions: "Texas" });
    const { jobs } = await discoverJobs(ws, [{ company: "Hewlett Packard Enterprise", ats: "workday", slug: "hpe|wd5|Jobsathpe" } as any], 10);
    assert.deepEqual(asked, [detailUrl], "the posting was read from Workday, not the list page");
    assert.equal(jobs.length, 1);
    assert.match(jobs[0].postingText || "", /Build forecasts in Excel/);
  } finally { globalThis.fetch = real; }
});

test("an opening saved with no posting text gets its text filled in place, keeping its id; others are added as new", async () => {
  const { refillEmpty, isEmptyListing } = await import("./sources");
  const base = { kind: "internship", company: "HPE", format: "", dates: "", deadline: "", deadlineText: "", eligibility: [], requirements: [], label: "Live", checks: [], origin: "imported", sourceName: "Hewlett Packard Enterprise careers (Workday job board)" } as any;
  const saved = [{ ...base, id: "j-old", title: "Finance Intern", location: "Spring, TX", applyUrl: "u1", sourceUrl: "u1", summary: "", postingText: "" },
                 { ...base, id: "j-full", title: "Strategy Intern", location: "Spring, TX", applyUrl: "u2", sourceUrl: "u2", summary: "x", postingText: "already here" }];
  assert.equal(isEmptyListing(saved[0]), true); assert.equal(isEmptyListing(saved[1]), false);
  const found = [{ ...base, id: "j-new1", title: "Finance Intern", location: "Spring, TX", applyUrl: "u1", sourceUrl: "u1", summary: "Build forecasts", postingText: "Build forecasts in Excel", requirements: [{ quote: "Excel" }] },
                 { ...base, id: "j-new2", title: "Tax Intern", location: "Houston, TX", applyUrl: "u3", sourceUrl: "u3", summary: "Tax", postingText: "Tax work" }];
  const added = refillEmpty(saved, found);
  assert.deepEqual(added.map((j) => j.id), ["j-new2"], "the re-found posting fills the old card instead of duplicating it");
  assert.equal(saved[0].id, "j-old");
  assert.equal(saved[0].postingText, "Build forecasts in Excel");
  assert.deepEqual(saved[0].requirements, [{ quote: "Excel" }]);
  assert.equal(saved[1].postingText, "already here");
  // Tried once: an opening whose re-read came back empty isn't read again on every search.
  const blank = [{ ...base, id: "j-blank", title: "Ops Intern", location: "TX", applyUrl: "u9", sourceUrl: "u9", summary: "", postingText: "", checkedAt: "2026-11-10T00:00:00Z" }];
  assert.deepEqual(refillEmpty(blank, [{ ...blank[0], id: "j-again", checkedAt: "2026-11-21T00:00:00Z" }]), []);
  assert.equal(isEmptyListing(blank[0]), false);
});

test("Julio's 48 labeled postings: every relevant one is found, no unrelated or senior one is shown", async () => {
  const { RELEVANCE_CASES } = await import("../fixtures/job-relevance");
  const { discoverJobs } = await import("./sources");
  const { emptyWorkspace } = await import("../platform/db");
  const { q } = await import("../platform/sql");
  const wrong: string[] = [];
  for (const g of RELEVANCE_CASES as any[]) {
    const slug = "julio-" + g.sector;
    const raws = g.cases.map(([title, text]: any, i: number) => ({ title, location: "Dallas, TX", url: `https://x.test/${slug}/${i}`, text }));
    await q("INSERT INTO board_cache (key, raws) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET raws = EXCLUDED.raws, fetched_at = now()", [`greenhouse|${slug}||`, JSON.stringify(raws)]);
    const ws = emptyWorkspace();
    Object.assign(ws.profile, { targetRoles: g.target, classYear: "Sophomore", regions: "Dallas, TX" });
    const kept = new Set((await discoverJobs(ws, [{ company: "Synthetic", ats: "greenhouse", slug } as any], 50)).jobs.map((j) => j.title));
    for (const [title, , want] of g.cases) if (kept.has(title) !== want) wrong.push(`${g.sector}: ${title} (${want ? "missed" : "wrongly shown"})`);
  }
  assert.deepEqual(wrong, []);
});

test("feedback loop: liked employers first, unseen next, dismissed employers remain discoverable", async () => {
  const { orderEmployers } = await import("./sources");
  const list = ["A", "B", "C", "D", "A"].map((company) => ({ company }));
  const out = orderEmployers(list, new Set(["d"]), new Map([["c", 2]]), { A: "2026-10-29T10:00:00Z" });
  assert.deepEqual(out.map((e) => e.company), ["D", "B", "A", "C"]);
});

test("employer order: explicit company feedback replaces weak interest, including neutral, without excluding anyone", async () => {
  const { orderEmployers } = await import("./sources");
  const list = ["A", "B", "C", "D"].map((company) => ({ company }));
  const preferences = new Map([["a", 0], ["b", -4], ["d", 4]]);
  const out = orderEmployers(list, new Set(["a", "b"]), new Map([["d", 4]]), {}, preferences);
  assert.deepEqual(out.map((e) => e.company), ["D", "A", "C", "B"]);
  assert.equal(orderEmployers([{ company: "Acme" }, { company: "acme" }], new Set(), new Map(), {}).length, 1);
});

test("discovery: role preference is applied before the four-per-employer cut, and disabling it restores the baseline", async () => {
  const { discoverJobs } = await import("./sources");
  const { interestContext } = await import("./ranking");
  const { emptyWorkspace } = await import("../platform/db");
  const { q } = await import("../platform/sql");
  const ws = emptyWorkspace();
  Object.assign(ws.profile, { major: "Mechanical Engineering", targetRoles: "mechanical", classYear: "Junior", regions: "Dallas, TX" });
  const title = "Mechanical Testing Intern";
  const raws = [...Array.from({ length: 5 }, (_, i) => `Mechanical Design Intern ${i + 1}`), title].map((title, i) => ({ title, location: "Dallas, TX", url: `https://example.test/interest-cut/${i}`, text: "Test mechanical hardware." }));
  await q("INSERT INTO board_cache (key, raws) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET raws = EXCLUDED.raws, fetched_at = now()", ["greenhouse|interest-cut||", JSON.stringify(raws)]);
  const source = { id: "rated", title, company: "Different employer", location: "Austin, TX", format: "", kind: "internship" } as any;
  const at = "2026-11-03T12:00:00Z";
  ws.jobFeedback = { rated: { rating: 5, reason: "role", createdAt: at, updatedAt: at, context: interestContext(ws, source, at) } };
  const board = [{ company: "Synthetic", ats: "greenhouse", slug: "interest-cut" }] as any;
  const baseline = (await discoverJobs(ws, board, 25, false)).jobs;
  const personalized = (await discoverJobs(ws, board, 25, true)).jobs;
  assert.equal(baseline.some((j) => j.title === title), false, "baseline recency/alphabetic tie would cut this candidate");
  assert.equal(personalized[0].title, title);
  assert.equal(personalized.length, 4, "employer diversity cap stays intact");
});

test("discovery: company preference affects selection before the total cut without dropping employer diversity", async () => {
  const { discoverJobs } = await import("./sources");
  const { interestContext } = await import("./ranking");
  const { emptyWorkspace } = await import("../platform/db");
  const { q } = await import("../platform/sql");
  const ws = emptyWorkspace();
  Object.assign(ws.profile, { major: "Mechanical Engineering", targetRoles: "mechanical", classYear: "Junior", regions: "Dallas, TX" });
  const boards = Array.from({ length: 8 }, (_, i) => ({ company: `Synthetic ${i}`, ats: "greenhouse", slug: `interest-total-${i}` }));
  for (const [i, board] of boards.entries()) {
    const raws = Array.from({ length: 6 }, (_, j) => ({ title: `Mechanical Design Intern ${j}`, location: "Dallas, TX", url: `https://example.test/interest-total/${i}/${j}`, text: "Test mechanical hardware." }));
    await q("INSERT INTO board_cache (key, raws) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET raws = EXCLUDED.raws, fetched_at = now()", [`greenhouse|${board.slug}||`, JSON.stringify(raws)]);
  }
  const source = { id: "rated", title: "Mechanical Design Intern", company: "Synthetic 7", location: "Dallas, TX", format: "", kind: "internship" } as any;
  const at = "2026-11-03T12:00:00Z";
  ws.jobFeedback = { rated: { rating: 5, reason: "company", createdAt: at, updatedAt: at, context: interestContext(ws, source, at) } };
  const baseline = (await discoverJobs(ws, boards as any, 25, false)).jobs;
  const personalized = (await discoverJobs(ws, boards as any, 25, true)).jobs;
  assert.equal(baseline.some((j) => j.company === "Synthetic 7"), false);
  assert.equal(personalized[0].company, "Synthetic 7");
  assert.equal(personalized.length, 25);
  const counts = new Map<string, number>();
  for (const job of personalized) counts.set(job.company, (counts.get(job.company) || 0) + 1);
  assert.ok([...counts.values()].every((n) => n <= 4));
  assert.ok(counts.size >= 7);
});

test("the specific words of a goal rank first: Mechanical Engineering Intern above Electrical for a mechanical student", async () => {
  const { discoverJobs, specificWords } = await import("./sources");
  const { emptyWorkspace } = await import("../platform/db");
  const { q } = await import("../platform/sql");
  const raws = [["Electrical Engineer Intern", 0], ["Mechanical Engineering Intern", 1]].map(([title, i]) => ({ title, location: "Dallas, TX", url: `https://x.test/spec/${i}`, text: "Design and test hardware." }));
  await q("INSERT INTO board_cache (key, raws) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET raws = EXCLUDED.raws, fetched_at = now()", ["greenhouse|spec-test||", JSON.stringify(raws)]);
  const ws = emptyWorkspace();
  Object.assign(ws.profile, { targetRoles: "mechanical engineering intern", major: "Mechanical Engineering", classYear: "Junior", regions: "Dallas, TX" });
  assert.deepEqual(specificWords(ws), ["mechanical"]);
  const jobs = (await discoverJobs(ws, [{ company: "Spec", ats: "greenhouse", slug: "spec-test" } as any], 10)).jobs;
  assert.equal(jobs[0].title, "Mechanical Engineering Intern");
});

test("Workday locations read like addresses: IL-Rosemont → Rosemont, IL", async () => {
  const { tidyLocation } = await import("./sources");
  assert.equal(tidyLocation("IL-Rosemont"), "Rosemont, IL");
  assert.equal(tidyLocation("TX-Fort-Worth"), "Fort Worth, TX");
  assert.equal(tidyLocation("Dallas, TX"), "Dallas, TX");
  assert.equal(tidyLocation("Remote"), "Remote");
});

test("openings scout: counts early-career postings, flags sites that fail or return nothing, passes a search word", async () => {
  const { scoutBoards } = await import("./sources");
  const seen: string[] = [];
  const read = async (b: any, field: string) => {
    seen.push(field);
    if (b.company === "Down") throw new Error("HTTP 500");
    if (b.company === "Empty") return [];
    return [{ title: "Finance Intern", location: "", url: "u1", text: "" }, { title: "Senior Manager", location: "", url: "u2", text: "" }];
  };
  const r = await scoutBoards([{ company: "Ok", ats: "workday", slug: "ok", fields: ["Finance"] }, { company: "Down", ats: "lever", slug: "d" }, { company: "Empty", ats: "lever", slug: "e" }] as any, read as any);
  const by = Object.fromEntries(r.map((x) => [x.company, x]));
  assert.deepEqual([by.Ok.ok, by.Ok.total, by.Ok.early], [true, 2, 1]);
  assert.equal(by.Down.error, "HTTP 500");
  assert.deepEqual([by.Empty.ok, by.Empty.total], [true, 0], "answered with nothing: no openings now, not broken");
  assert.ok(seen.includes("finance") || seen.some((f) => f.length > 0), "a field search word is passed for field-search boards");
});

test("screening guide: finds the application system from where an opening came from or its apply link", async () => {
  const { screeningFor } = await import("@shared/screening");
  assert.equal(screeningFor({ sourceName: "Deloitte careers (Workday job board)" })?.system, "Workday");
  assert.equal(screeningFor({ applyUrl: "https://job-boards.greenhouse.io/stripe/jobs/1" })?.system, "Greenhouse");
  assert.equal(screeningFor({ applyUrl: "https://abc.fa.us2.oraclecloud.com/hcmUI/x" })?.system, "Oracle Recruiting");
  assert.equal(screeningFor({ applyUrl: "https://example.com/apply" }), null, "unknown system: nothing guessed");
});

test("conference finder: keeps only events whose page shows the start date, lists them as events for the student's field", async () => {
  const { pageShowsDate, conferencesFor } = await import("./conferences");
  assert.ok(pageShowsDate("NABA National Convention · June 23-26, 2027 · Atlanta", "2027-06-23"));
  assert.ok(pageShowsDate("Join us 23rd June 2027", "2027-06-23"));
  assert.ok(pageShowsDate("Date: 06/23/2027", "2027-06-23"));
  assert.ok(!pageShowsDate("June 2027 · Atlanta", "2027-06-23"), "a month alone isn't the date");
  assert.ok(!pageShowsDate("June 3, 2027", "2027-06-23"));
  const ws = { profile: { major: "Accounting", path: "", targetRoles: "", interests: "" } } as any;
  let asked = "";
  const jobs = await conferencesFor(ws, async (field) => { asked = field; return [{ name: "Future CPA Summit", organizer: "TXCPA", start: "2099-03-05", end: "2099-03-06", location: "Dallas, TX", url: "https://example.org/summit" }]; });
  assert.equal(asked, "Accounting");
  assert.deepEqual(jobs.map((j) => [j.kind, j.title, j.location, j.format]), [["event", "Future CPA Summit", "Dallas, TX", "In person"]]);
  assert.deepEqual(await conferencesFor({ profile: { major: "Underwater basket weaving", path: "", targetRoles: "", interests: "" } } as any, async () => { throw new Error("not asked"); }), []);
});

test("job kind: named programs are programs; jobs that mention 'program' or 'launch' are jobs (persona test Nov 1)", async () => {
  const { kindOf } = await import("./sources");
  for (const t of ["Launch Engineer", "Program Manager", "Technical Program Manager II", "Resident Engineer", "Senior Program Analyst", "Mechanical Designer", "Software Programmer"]) assert.equal(kindOf(t), "job", t);
  for (const t of ["Analyst Development Program", "2027 Rotational Leadership Program", "Diversity Fellowship", "EY Discovery Day", "Women in Finance Insight Week", "Pharmacy Residency", "Emerging Leaders Program", "Staff Accountant - Rotational Program", "Leadership Development Program"]) assert.equal(kindOf(t), "program", t);
  assert.equal(kindOf("Summer Analyst Intern"), "internship");
  assert.equal(kindOf("Programming Intern"), "internship");
  // Dec 4: "International" isn't "intern", and a "Program Representative" is a job.
  assert.equal(kindOf("Entry Level Tax Staff -International"), "job");
  assert.equal(kindOf("Remote Entry-Level Benefits Program Representative – Training Provided"), "job");
  const { COUNTRY_IN_TEXT } = await import("./fit");
  for (const t of ["Africa Programs Intern", "Middle East Studies Fellow", "Sales Intern - Asia Pacific", "Intern, Lima Office"]) assert.equal(COUNTRY_IN_TEXT.test(t), false, t); // titles with regions stay
  assert.equal(COUNTRY_IN_TEXT.test("Financial Analyst - Germany"), true);
});

test("slim cache: only student-level postings keep their text, and the search finds exactly the same openings", async () => {
  const { RELEVANCE_CASES } = await import("../fixtures/job-relevance");
  const { discoverJobs, slimForCache } = await import("./sources");
  const { emptyWorkspace } = await import("../platform/db");
  const { q } = await import("../platform/sql");
  const slim = slimForCache([
    { title: "Senior Software Engineer", location: "", url: "u1", text: "long text" },
    { title: "Finance Intern", location: "", url: "u2", text: "x".repeat(30_000) },
    { title: "Program Coordinator", location: "", url: "u3", text: "kept", student: true },
  ]);
  assert.deepEqual(slim.map((r) => r.text.length), [0, 20_000, 4]);
  assert.equal(slim.length, 3, "every posting is still counted");
  for (const g of RELEVANCE_CASES as any[]) {
    const raws = g.cases.map(([title, text]: any, i: number) => ({ title, location: "Dallas, TX", url: `https://x.test/slim-${g.sector}/${i}`, text }));
    const search = async (slug: string, list: unknown[]) => {
      await q("INSERT INTO board_cache (key, raws) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET raws = EXCLUDED.raws, fetched_at = now()", [`greenhouse|${slug}||`, JSON.stringify(list)]);
      const ws = emptyWorkspace();
      Object.assign(ws.profile, { targetRoles: g.target, classYear: "Sophomore", regions: "Dallas, TX" });
      return (await discoverJobs(ws, [{ company: "Synthetic", ats: "greenhouse", slug } as any], 50)).jobs.map((j) => `${j.title}|${j.summary}`).sort();
    };
    assert.deepEqual(await search(`slim-full-${g.sector}`, raws), await search(`slim-cut-${g.sector}`, slimForCache(raws)), g.sector);
  }
});

test("a board's cached postings are downloaded once per fetch, then reused from memory until the entry changes", async () => {
  const { readBoardCache } = await import("./sources");
  const { q } = await import("../platform/sql");
  const key = "greenhouse|memo-test||";
  await q("INSERT INTO board_cache (key, raws) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET raws = EXCLUDED.raws, fetched_at = now()", [key, JSON.stringify([{ title: "Intern A" }])]);
  const a = await readBoardCache(key);
  assert.equal(a!.raws[0].title, "Intern A");
  a!.raws[0].title = "changed by a caller";
  const b = await readBoardCache(key);
  assert.equal(b!.raws[0].title, "Intern A", "the kept copy isn't changed by callers");
  assert.ok(b!.fetched_at instanceof Date && !Number.isNaN(b!.fetched_at.getTime()));
  await q("UPDATE board_cache SET raws = $2, fetched_at = now() + interval '1 second' WHERE key = $1", [key, JSON.stringify([{ title: "Intern B" }])]);
  assert.equal((await readBoardCache(key))!.raws[0].title, "Intern B", "a newer fetch is downloaded again");
  await q("DELETE FROM board_cache WHERE key = $1", [key]);
  assert.equal(await readBoardCache(key), undefined);
});

test("SchoolSpring by state: national site searched for one state, each opening keeps its own district", async () => {
  const real = globalThis.fetch; const asked: string[] = [];
  globalThis.fetch = (async (u: any) => {
    asked.push(String(u));
    return new Response(JSON.stringify({ value: { jobsList: [{ jobId: 7, title: "Math Tutor", employer: "Sumter School District", location: "Sumter, South Carolina", displayDate: "2026-11-20" }] } }), { status: 200 });
  }) as any;
  try {
    const out = await fetchBoard({ ats: "schoolspring", slug: "www.schoolspring.com|South Carolina", company: "SchoolSpring" } as any, "", "");
    assert.ok(asked.every((u) => u.includes("domainName=www.schoolspring.com") && u.includes("location=South+Carolina")));
    assert.equal(out.length, 1, "the same opening found by several searches is listed once");
    assert.deepEqual([out[0].company, out[0].location, out[0].url], ["Sumter School District", "Sumter, South Carolina", "https://www.schoolspring.com/?jobid=7"]);
  } finally { globalThis.fetch = real; }
});

test("studentTitle: first jobs in aviation and sports count, their senior versions don't", async () => {
  const { studentTitle } = await import("./sources");
  for (const t of ["Flight Attendant Trainee", "Ramp Agent", "First Officer - CRJ900", "Certified Flight Instructor", "Ticket Sales Representative", "Game Day Crew", "Grounds Crew (Seasonal)", "Aircraft Maintenance Technician", "A&P Mechanic - Line"]) assert.ok(studentTitle(t), t);
  for (const t of ["Lead Ramp Agent", "Senior Ticket Sales Executive", "Flight Operations Manager"]) assert.ok(!studentTitle(t), t);
});

test("Workday: finds the United States choice in a nested or flat country filter, and nothing when there is none", () => {
  const nested = [{ facetParameter: "locationMainGroup", values: [{ facetParameter: "locationCountry", values: [{ descriptor: "Canada", id: "ca" }, { descriptor: "United States of America", id: "us1" }] }] }];
  assert.deepEqual(usFacet(nested), { locationCountry: ["us1"] });
  assert.deepEqual(usFacet([{ facetParameter: "Location_Country", values: [{ descriptor: "USA", id: "us2" }] }]), { Location_Country: ["us2"] });
  // A city called "United States" under a locations filter is not a country choice.
  assert.deepEqual(usFacet([{ facetParameter: "locations", values: [{ descriptor: "United States", id: "x" }] }]), {});
});

test("Eightfold: newer sites are read through their US search (pcsx), older ones through the v2 list", async () => {
  const real = globalThis.fetch;
  const urls: string[] = [];
  globalThis.fetch = (async (url: string) => {
    urls.push(url);
    if (url.includes("/api/pcsx/") && url.includes("kraftheinz")) return new Response(JSON.stringify({ data: { count: 1, positions: [{ id: 7, name: "Marketing Intern", locations: ["Chicago, Illinois, United States of America"], postedTs: 1790000000 }] } }));
    if (url.includes("/api/pcsx/")) return new Response("Forbidden", { status: 403 });
    return new Response(JSON.stringify({ positions: [{ id: 9, name: "Data Intern", location: "Boston, MA" }] }));
  }) as any;
  try {
    const kh = await fetchBoard({ company: "Kraft Heinz", ats: "eightfold", slug: "kraftheinz.eightfold.ai" } as any, "");
    assert.equal(kh[0].title, "Marketing Intern");
    assert.match(urls[0], /kraftheinz\.eightfold\.ai\/api\/pcsx\/search\?domain=kraftheinz\.com&query=intern&location=United%20States&start=0/);
    const old = await fetchBoard({ company: "Netflix", ats: "eightfold", slug: "netflix.eightfold.ai" } as any, "");
    assert.equal(old[0].title, "Data Intern");
  } finally { globalThis.fetch = real; }
});

test("Catalog: students see the first 12 roles of each employer, in order", () => {
  const raws = [...Array.from({ length: 50 }, (_, i) => ({ ats: "workday", company: "Walmart", title: `Intern ${i}` })), { ats: "workday", company: "Target", title: "Intern" }] as any[];
  const kept = perEmployer(raws, 12);
  assert.equal(kept.length, 13);
  assert.equal(kept[11].title, "Intern 11");
  assert.equal(kept[12].company, "Target");
});

test("a Workday posting's own Company line names the real employer (the Fed site posts for all 12 banks)", () => {
  assert.equal(workdayCompany("Company \nFederal Reserve Bank of Atlanta \nAs an employee of the Atlanta Fed..."), "Federal Reserve Bank of Atlanta");
  assert.equal(workdayCompany("Summer Analyst\nCompany: we are great"), undefined);
  assert.equal(workdayCompany(""), undefined);
});

test("Dec 4 batch: ad-style spam and German listings are skipped; part-time titles are student titles", () => {
  for (const t of ["_ URGENT HIRING | ENTRY-LEVEL REMOTE ROLE | IMMEDIATE START", "Creative Strategist (m/w/d) im Bereich Online Marketing", "RoX Student Talent Pool: Werkstudent/in oder Praktikant/in", "_ GET HIRED FAST | REMOTE JOB ENTRY-LEVEL"])
    assert.equal(junkTitle(t), true, t);
  for (const t of ["Finance Intern", "Data/ML Intern", "Student Worker - Library", "Part-Time Sales Associate"]) assert.equal(junkTitle(t), false, t);
  // Ad spam seen in the shared openings table (Dec 12); a real hourly posting that says "Start ASAP" stays.
  for (const t of ["-- _REMOTE ENTRY-LEVEL POSITION - Full/Part-Time Available| Beginner Friendly - Start ASAP", '" No Experience? No Problem! | Remote Job | Entry-Level | Start ASAP', "-Remote Opportunity | Entry-Level Candidates Welcome | Start ASAP"]) assert.equal(junkTitle(t), true, t);
  assert.equal(junkTitle("Dietary Aide – New Castle Nursing & Rehab $14.00–$14.50/hour | Part-time | Start ASAP"), false);
  assert.equal(studentTitle("Part-Time Sales Associate"), true);
  assert.equal(studentTitle("Student Worker - Library"), true);
});

test("discovery: the AI field check drops openings in another field and their slot goes to the next; a failed or empty check changes nothing", async () => {
  const { discoverJobs, fieldCheckReply, fieldCheckPrompt } = await import("./sources");
  const { emptyWorkspace } = await import("../platform/db");
  const { q } = await import("../platform/sql");
  const ws = emptyWorkspace();
  Object.assign(ws.profile, { major: "Nursing", targetRoles: "nursing", classYear: "Junior", regions: "Dallas, TX" });
  const titles = ["Nursing Extern", "Nursing Data Analyst Intern", "Student Nurse Intern"];
  const raws = titles.map((title, i) => ({ title, location: "Dallas, TX", url: `https://example.test/field-check/${i}`, text: "Work with patients and nurses." }));
  await q("INSERT INTO board_cache (key, raws) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET raws = EXCLUDED.raws, fetched_at = now()", ["greenhouse|field-check||", JSON.stringify(raws)]);
  const board = [{ company: "Synthetic", ats: "greenhouse", slug: "field-check" }] as any;
  const run = async (check?: any) => (await discoverJobs(ws, board, 2, false, undefined, check)).jobs.map((j) => j.title).sort();
  const base = await run();
  assert.equal(base.length, 2);
  assert.ok(base.includes("Nursing Data Analyst Intern"), "the word rules let the data role take a slot");
  let seen: string[] = [];
  const noData = async (list: any[]) => { seen = list.map((o) => o.title); return new Set(list.flatMap((o, k) => (/data/i.test(o.title) ? [] : [k]))); };
  assert.deepEqual(await run(noData), ["Nursing Extern", "Student Nurse Intern"]);
  assert.equal(seen.length, 3, "every candidate is checked, not just the ones that would fill the slots");
  assert.deepEqual(await run(async () => { throw new Error("AI down"); }), base);
  assert.deepEqual(await run(async () => new Set()), base);
  // Replies: 1-based numbers in, 0-based out; junk is ignored; no list means "can't tell".
  assert.deepEqual([...fieldCheckReply({ in: [1, "3", 9, 0, 2.5] }, 3)!], [0, 2]);
  assert.equal(fieldCheckReply({ nope: 1 }, 3), null);
  assert.match(fieldCheckPrompt(ws, [{ title: "Nursing Extern", company: "Acme" }]), /studies Nursing[\s\S]*1\. Nursing Extern \| Acme/);
});

test("discovery: the AI check runs again on the next 40 when the first round keeps too few to fill the slots", async () => {
  const { discoverJobs } = await import("./sources");
  const { emptyWorkspace } = await import("../platform/db");
  const { q } = await import("../platform/sql");
  const ws = emptyWorkspace();
  Object.assign(ws.profile, { major: "Nursing", targetRoles: "nursing", classYear: "Junior", regions: "Dallas, TX" });
  const raws = Array.from({ length: 45 }, (_, i) => ({ title: `Nursing Extern ${String(i).padStart(2, "0")}`, location: "Dallas, TX", url: `https://example.test/field-rounds/${i}`, text: "Work with patients and nurses." }));
  await q("INSERT INTO board_cache (key, raws) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET raws = EXCLUDED.raws, fetched_at = now()", ["greenhouse|field-rounds||", JSON.stringify(raws)]);
  const sizes: number[] = [];
  const firstOnly = async (list: any[]) => { sizes.push(list.length); return new Set([0]); };
  const { jobs } = await discoverJobs(ws, [{ company: "Synthetic", ats: "greenhouse", slug: "field-rounds" }] as any, 2, false, undefined, firstOnly);
  assert.deepEqual(sizes, [40, 5]);
  assert.deepEqual(jobs.map((j) => j.title), ["Nursing Extern 00", "Nursing Extern 40"]);
});

test("Ashby: a hybrid job isn't remote even though its isRemote flag is true (batch 3, Dec 5)", () => {
  assert.equal(ashbyWorkplace({ isRemote: true, workplaceType: "Hybrid" }), "Hybrid");
  assert.equal(ashbyWorkplace({ isRemote: true, workplaceType: "Remote" }), "Remote");
  assert.equal(ashbyWorkplace({ isRemote: false, workplaceType: "OnSite" }), "");
  assert.equal(ashbyWorkplace({ isRemote: true }), "Remote");
});

test("workday: a board that answers HTTP 429 once is read after one retry", async () => {
  const real = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    if (calls === 1) return new Response("", { status: 429 });
    return new Response(JSON.stringify({ facets: [], jobPostings: calls === 3 ? [{ title: "Finance Intern", locationsText: "Dallas, TX", externalPath: "/job/x" }] : [] }), { status: 200 });
  }) as any;
  try {
    const raws = await fetchBoard({ company: "Acme", ats: "workday", slug: "acme|wd5|Ext" } as any, "");
    assert.equal(raws[0]?.title, "Finance Intern");
  } finally { globalThis.fetch = real; }
});

test("studentTitle: first jobs with no student word count (level one, associate, sales and service starters, development programs)", () => {
  for (const t of ["Associate Software Engineer", "Associate Financial Analyst, Plant Accounting", "Pharmacy Technician I (716)", "Software Support Specialist I", "Engineer 1", "Laboratory Analyst I",
    "Customer Service Representative", "Customer Success Associate", "Sales Development Representative (Remote USA based)", "BDR", "Bank Teller", "Teller I",
    "GE Vernova Commercial Development Program - US 2027-1", "Merrill Advisor Development Program - Financial Advisor: Greater Dallas Market"]) assert.ok(studentTitle(t), t);
  for (const t of ["Arts & Sciences Career Development Program Coordinator", "Development Program Manager", "Associate Director, Corporate Strategy", "Associate General Counsel",
    "Associate Veterinarian", "Senior Sales Development Representative", "Analyst II", "Analyst II/III", "Engineer in Training", "Engineer 10", "Customer Service Manager", "Head Teller, Mill Valley Branch"]) assert.ok(!studentTitle(t), t);
});

test("studentTitle: level ranges from one, Jr., plurals and misspelled reps count; board seats and instructors don't", () => {
  for (const t of ["Analyst I/II", "Process Engineer I-III", "IT Specialist I, II, or III", "Maintenance Technician I or II", "Service Technician I - IV", "Staff Accountant I",
    "Jr. Financial Analyst", "Jr Software Engineer", "Customer Service Rep", "Customer Care Rep.", "Customer Service Represntative", "Engineering Co-Ops Spring 2027",
    "RN Clinical Nurse (Ambulatory) - New Grads Welcome", "2027 Early Careers: Analyst, Underwriting", "Welder Apprentice II", "Maintenance Technician Apprenticeship",
    "Accounting and Finance Rotation Program", "Leadership Development Programs - Operations", "Channel Manager - West (entry level)", "Veterinarian Technician I"]) assert.ok(studentTitle(t), t);
  for (const t of ["Staff Engineer I", "Senior Engineer I", "Analyst II/III", "Psychology, William R. Sharpe, Jr. Hospital", "Customer Service Reporting Analyst",
    "State Apprenticeship and Training Council | Board Member", "Electrical Apprenticeship Instructor - Olathe", "Senior Recruiter, Early Careers Talent", "Lead Customer Service Representative"]) assert.ok(!studentTitle(t), t);
});
