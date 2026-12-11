// Write your cover letter with Remy (Dec 11, from Julio): the student writes, Remy coaches. Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { createSession, emptyWorkspace, ensureUser, saveWorkspace } from "./platform/db";
import { registerRoutes } from "./routes";
import { assembleLetter, checkLetter, checkPart, guessStyle, styleForJob, guideFor, postingCoverage, starterFor, STYLES, LETTER_PARTS } from "../shared/coverLetter";
import type { Requirement } from "../shared/types";

process.env.OWNER_EMAILS = "boss@letter.test";

test("letter style: a guess for every kind of opening, any field by default", () => {
  const cases: [string, string][] = [
    ["Registered Nurse, Med-Surg Unit", "health"], ["Student Teaching Assistant, 3rd grade classroom", "education"],
    ["Software Engineer Intern (backend)", "tech"], ["Mechanical Engineer Co-op", "engineering"],
    ["Undergraduate Research Assistant, Biology lab", "science"], ["Graphic Designer Intern", "creative"],
    ["Policy Intern, City of Austin", "public"], ["Investment Banking Summer Analyst", "business"],
    ["Barista", "general"], ["Warehouse Associate", "general"],
  ];
  for (const [title, want] of cases) assert.equal(guessStyle(title), want, title);
  for (const s of STYLES) for (const p of LETTER_PARTS) assert.ok(guideFor(p, s.key).ask.length >= 2, `${s.key} ${p}`);
});

test("template: fills what Remy knows, leaves the rest for the student, never invents", () => {
  const t = starterFor("opening", { company: "Acme", role: "Data Analyst Intern", school: "TCU", major: "Economics", year: "sophomore" });
  assert.match(t, /I'm a sophomore Economics student at TCU/);
  assert.match(t, /Data Analyst Intern role at Acme/);
  assert.match(t, /\[one specific thing/);
  const bare = starterFor("opening", { company: "Acme", role: "Intern" });
  assert.match(bare, /\[your year\] \[your major\] at \[your school\]/);
  assert.equal(starterFor("why", { company: "Acme", role: "x" }).includes("Acme"), true);
});

test("instant checks: generic lines, brackets, missing name and example, and a clean paragraph", () => {
  const f = { company: "Acme" };
  const notes = (p: Parameters<typeof checkPart>[0], t: string) => checkPart(p, t, f).map((n) => n.level + ": " + n.text).join("\n");
  assert.match(notes("opening", "To whom it may concern, I am writing to apply for the internship. I am passionate about data."), /To whom it may concern[\s\S]*I am writing to apply[\s\S]*Passionate[\s\S]*Say Acme's name/);
  assert.match(notes("match", "I am a hardworking team player who loves people and always gives my best effort to [thing]."), /brackets[\s\S]*hardworking[\s\S]*real example/);
  assert.match(notes("close", "Thanks for reading my letter and for your time today."), /next step/);
  const good = checkPart("match", "As a shift lead at Campus Grounds, I trained 6 new baristas and cut our morning wait from 9 to 5 minutes by reworking the order line.", f);
  assert.deepEqual(good.map((n) => n.level), ["good"]);
  assert.deepEqual(checkPart("opening", "", f), []);
});

test("whole letter: length for the field, unwritten parts, and which requirements it covers", () => {
  const reqs: Requirement[] = [
    { id: "r1", keyword: "SQL", quote: "Experience writing SQL queries" },
    { id: "r2", keyword: "Tableau", quote: "Build dashboards in Tableau" },
    { id: "r3", keyword: "", quote: "Communicate findings to non-technical stakeholders" },
  ];
  const cov = postingCoverage("In my databases class I wrote SQL to clean 40,000 rows and presented the findings to stakeholders who weren't technical.", reqs);
  assert.deepEqual(cov.covered.map((r) => r.id), ["r1", "r3"]);
  assert.deepEqual(cov.missing.map((r) => r.id), ["r2"]);
  const half = checkLetter({ opening: "I'm a sophomore at TCU applying to Acme." }, "tech", reqs, { company: "Acme" });
  assert.match(half.notes[0].text, /Still to write: your best match, why this place, closing/);
  const long = checkLetter(Object.fromEntries(LETTER_PARTS.map((p) => [p, "word ".repeat(80) + "Acme project talk 5."])), "tech", reqs, { company: "Acme" });
  assert.ok(long.notes.some((n) => n.level === "fix" && /aim for 150-300/.test(n.text)));
});

test("style: the job title wins over the posting's other words", () => {
  assert.equal(styleForJob("Research Assistant Intern", "Help run patient studies at the hospital."), "science");
  assert.equal(styleForJob("Summer Intern", "Work with patients on the nursing floor."), "health");
});

test("assembled letter: greeting, the student's paragraphs in order, sign-off, nothing added", () => {
  const l = assembleLetter({ close: "Thank you.", opening: "Hi there.", why: "" }, { company: "Acme", name: "Ana Ruiz" });
  assert.equal(l, "Dear Acme Recruiting Team,\n\nHi there.\n\nThank you.\n\nSincerely,\nAna Ruiz");
  assert.match(assembleLetter({ opening: "Hi." }, { company: "The Texas Tribune", name: "A" }), /^Dear Texas Tribune Recruiting Team,/);
  assert.equal(assembleLetter({}, { company: "Acme" }), "");
});

test("routes: owners and students save their paragraphs (released Dec 11)", async (t) => {
  const app = express();
  app.use(express.json());
  const server = createServer(app);
  await registerRoutes(server, app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))));
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  const call = async (cookie: string, method: string, path: string, body?: unknown) => {
    const r = await fetch(base + path, { method, headers: { Cookie: cookie, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, data: (await r.json()) as any };
  };
  const account = async (id: string, email: string) => {
    await ensureUser({ id, kind: "supabase", email, name: "", picture: "" });
    const ws = emptyWorkspace();
    ws.openingsCheckedAt = new Date().toISOString();
    ws.applications.push({ id: "app_1", jobId: "job_x", createdAt: new Date().toISOString(), gaps: [], changes: [], letter: "", letterFlags: [], letterApproved: false, personalize: [], ats: [], versions: [] });
    await saveWorkspace(id, ws);
    return "__Host-or_sid=" + (await createSession(id)).token;
  };
  const boss = await account("sb:letter-boss", "boss@letter.test");
  const kid = await account("sb:letter-kid", "kid@letter.test");
  const body = { style: "nonsense", parts: { opening: "I'm a junior at TCU.", other: "dropped" } };
  const own = await call(boss, "PUT", "/api/applications/app_1/coach", body);
  assert.equal(own.status, 200);
  assert.equal(own.data.application.coach.style, "general");
  assert.deepEqual(own.data.application.coach.parts, { opening: "I'm a junior at TCU." });
  assert.equal(own.data.application.letter, "", "saving paragraphs never changes the letter itself");
  assert.equal((await call(kid, "PUT", "/api/applications/app_1/coach", body)).status, 200, "released to students (migration 034)");
});
