// Outcome graph from real students' Trackers, resume-version hashes, and posting ages. Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyWorkspace, ensureUser, saveWorkspace } from "../platform/db";
import { q } from "../platform/sql";
import { forgetOutcomes, ghostPostings, outcomeGraph, postingAges, studentOutcomes } from "./outcomeGraph";

process.env.OWNER_EMAILS = "founder@graph.test";
const ago = (d: number) => new Date(Date.now() - d * 864e5).toISOString();
const item = (id: string, company: string, steps: [string, number][], appId?: string) => ({
  id, company, role: "Intern", notes: "", status: steps[steps.length - 1][0],
  events: steps.map(([status, d], i) => ({ id: id + i, at: ago(d), status, source: "Manual" })), ...(appId ? { applicationId: appId } : {}),
});

test("outcome graph: counts real students only, hashes each tailored version, hides small companies from students", async () => {
  const people: [string, string, any[], any[]][] = [
    ["sb:g1", "g1@graph.edu", [item("a", "Northwind", [["Applied", 20], ["Heard back", 16]], "app1"), item("b", "Tiny Co", [["Applied", 9]])], [{ id: "app1", versions: [{ v: 1, resume: { a: 1 } }] }]],
    ["sb:g2", "g2@graph.edu", [item("c", "Northwind", [["Applied", 40]])], []],
    ["sb:g3", "g3@graph.edu", [item("d", "northwind", [["Applied", 12], ["Interview", 5]], "app2")], [{ id: "app2", versions: [{ v: 1, resume: { a: 2 } }] }]],
    ["sb:gf", "founder@graph.test", [item("e", "Northwind", [["Applied", 50]])], []],
  ];
  for (const [id, email, tracker, applications] of people) {
    await ensureUser({ id, kind: "supabase", email, name: "", picture: "" });
    const ws = emptyWorkspace() as any;
    ws.tracker = tracker; ws.applications = applications;
    await saveWorkspace(id, ws);
  }
  forgetOutcomes();
  const g = await outcomeGraph();
  const nw = g.companies.find((c) => c.company === "Northwind")!;
  assert.deepEqual([nw.students, nw.applied, nw.replied, nw.ghosted], [3, 3, 2, 1]); // the founder's row isn't counted
  assert.equal(g.tailored.applied, 2);
  assert.equal(g.versions, 3); // two different tailored versions plus the base resume
  const pub = await studentOutcomes();
  assert.ok(pub.companies[nw.companyKey]);
  assert.ok(!Object.values(pub.companies).some((c) => c.company === "Tiny Co"));
});

test("posting ages and long-open postings", async () => {
  await q(`INSERT INTO checked_openings (url, title, company, company_key, first_seen, check_result) VALUES
    ('https://jobs.example.com/old', 'Analyst Intern', 'Evergreen Inc', 'evergreen', now() - interval '70 days', 'reachable'),
    ('https://jobs.example.com/new', 'Analyst Intern', 'Fresh Inc', 'fresh', now() - interval '3 days', NULL)`);
  const ages = await postingAges(["https://jobs.example.com/old", "https://jobs.example.com/new", "https://nowhere.example.com/x", "not a url"]);
  assert.deepEqual(ages, { "https://jobs.example.com/old": 70, "https://jobs.example.com/new": 3 });
  const p = await ghostPostings();
  assert.equal(p.oldest[0].company, "Evergreen Inc");
  assert.ok(p.old >= 1);
});
