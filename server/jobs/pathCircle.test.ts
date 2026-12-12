// My Path circle (shared/pathCircle.ts): what sits around a job once it's in the middle. Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Workspace } from "@shared/types";
import { ROADS, roadFor, workFamily } from "@shared/roads";
import { circleTiles, shortDuty } from "@shared/pathCircle";
import { careersFor, occupationDetails } from "./future";

const student = (major: string) => ({ profile: { major, targetRoles: "", interests: "", minors: "" } } as unknown as Workspace);
const DESK = /Excel|Power BI|Tableau|QuickBooks|Bloomberg|Data Analytics/;

test("circle: every road's jobs get 2-6 tiles, one degree last, no duplicates", () => {
  let jobs = 0;
  for (const road of ROADS) {
    for (const j of careersFor(student(road.label))[0]?.jobs || []) {
      const t = circleTiles(j, { road, about: road.label, duties: occupationDetails(j.soc)?.duties, inCollege: true });
      jobs++;
      assert.ok(t.length >= 2 && t.length <= 6, `${road.key} ${j.title}: ${t.length}`);
      assert.equal(t.filter((x) => x.kind === "degree").length, 1);
      assert.equal(t[t.length - 1].kind, "degree");
      assert.equal(new Set(t.map((x) => x.id)).size, t.length);
      assert.ok(t.every((x) => x.label.length > 0 && x.label.length <= 60 && x.how.length > 0), `${road.key} ${j.title}`);
    }
  }
  assert.ok(jobs > 100, `only ${jobs} jobs checked`);
});

test("circle: hands-on jobs never get a desk certificate", () => {
  for (const major of ["Nursing", "Biology", "Chemistry", "Education", "Culinary arts", "Construction management"]) {
    for (const j of careersFor(student(major))[0]?.jobs || []) {
      if (workFamily([j.soc]) === "desk") continue; // office jobs some of these majors also lead to
      const t = circleTiles(j, { road: roadFor(major), about: major, inCollege: true });
      assert.ok(!t.some((x) => x.kind === "cert" && DESK.test(x.title)), `${major} → ${j.title}: ${t.map((x) => x.title).join(", ")}`);
    }
  }
});

test("circle: certificates and skills the student has are left out or marked", () => {
  const road = roadFor("Finance")!;
  const job = { soc: "13-2051", title: "Financial and investment analysts", education: "Bachelor's degree" };
  const all = circleTiles(job, { road, about: "Finance" });
  const cert = all.find((x) => x.kind === "cert")!;
  const skill = all.find((x) => x.kind === "skill");
  const mine = circleTiles(job, { road, about: "Finance", has: (n) => n === cert.title || n === skill?.title });
  assert.ok(!mine.some((x) => x.title === cert.title));
  if (skill) assert.ok(mine.find((x) => x.title === skill.title)?.have);
});

test("circle: a job needing more than a bachelor's says so; one the student is earning says they're on their way", () => {
  const doc = circleTiles({ soc: "19-1042", title: "Medical scientists", education: "Doctoral or professional degree" }, { inCollege: true }).at(-1)!;
  assert.ok(!doc.have && /beyond a bachelor/.test(doc.how));
  const ba = circleTiles({ soc: "13-2051", title: "Financial analysts", education: "Bachelor's degree" }, { inCollege: true }).at(-1)!;
  assert.ok(!ba.have && ba.sub === "On your way");
});

test("circle: lab jobs get lab skills; economists keep desk certificates and no lab skills", () => {
  const chem = circleTiles({ soc: "19-2031", title: "Chemists", education: "Bachelor's degree" }, { about: "Biology", duties: [] });
  assert.ok(chem.some((x) => x.title === "Lab techniques and safety"));
  const econ = circleTiles({ soc: "19-3011", title: "Economists", education: "Master's degree" }, { road: roadFor("Economics"), about: "Economics", duties: [] });
  assert.ok(!econ.some((x) => /^Lab /.test(x.title)));
  assert.ok(econ.some((x) => x.kind === "cert" && DESK.test(x.title)), econ.map((x) => x.title).join(", "));
});

test("circle: duties shorten at a clause, then at a word", () => {
  assert.equal(shortDuty("Follow strict safety procedures and safety rules, including wearing gear."), "Follow strict safety procedures and safety…");
  assert.equal(shortDuty("Plan and direct studies."), "Plan and direct studies");
  assert.equal(shortDuty("Prepare, examine, or analyze accounting records, financial statements, or other reports."), "Prepare, examine, or analyze accounting…");
});
