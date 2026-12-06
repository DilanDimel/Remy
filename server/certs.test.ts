import test from "node:test";
import assert from "node:assert/strict";
import { certOnResume, certsToAdd, heldText, holdsCert, linkedinCerts } from "../shared/certs";
import { starterCertsFor } from "../shared/roads";

// The shape of a real LinkedIn PDF's left column (made-up student): long names wrap onto the next line.
const LI = `Contact
jordan@example.com
www.linkedin.com/in/jordan-rivera (LinkedIn)
Top Skills
Product Management
Certifications
J.P. Morgan - Investment Banking
Job Simulation
Microsoft Office Specialist: Excel
Associate (Microsoft 365 Apps)
Claude Academy: AI Fluency:
Framework and foundations
Microsoft Office Specialist:
PowerPoint Associate (Microsoft 365
Apps)
Fundamentals of Agile Project
Management
Honors-Awards
Dean's List
Jordan Rivera
Finance student at TCU`;

const doc = (lines: string[], skills = "Project Management") => ({
  contact: { name: "Jordan Rivera", email: "", phone: "", location: "", links: "" },
  skills: [{ id: "k", label: "Professional", items: skills }],
  sections: [{ id: "s", heading: "CERTIFICATIONS", entries: [{ id: "e", org: "", role: "", location: "", dates: "", bullets: lines.map((t, i) => ({ id: "b" + i, text: t, verified: true })) }] }],
}) as any;

test("LinkedIn certifications are read whole, with wrapped lines joined", () => {
  assert.deepEqual(linkedinCerts(LI, "Jordan Rivera"), [
    "J.P. Morgan - Investment Banking Job Simulation",
    "Microsoft Office Specialist: Excel Associate (Microsoft 365 Apps)",
    "Claude Academy: AI Fluency: Framework and foundations",
    "Microsoft Office Specialist: PowerPoint Associate (Microsoft 365 Apps)",
    "Fundamentals of Agile Project Management",
  ]);
  assert.deepEqual(linkedinCerts("Contact\nTop Skills\nExcel"), []);
});

test("Certs on LinkedIn but not the resume are offered to add; ones already listed aren't", () => {
  const resume = { doc: doc(["J.P. Morgan Investment Banking Job Simulation (The Forage)", "Microsoft Office Specialist: Excel & PowerPoint"]) } as any;
  const add = certsToAdd({ linkedin: { text: LI, at: "" }, resume, profile: { name: "Jordan Rivera" } as any });
  assert.deepEqual(add, ["Claude Academy: AI Fluency: Framework and foundations", "Fundamentals of Agile Project Management"]);
  assert.equal(certOnResume("Fundamentals of Agile Project Management", "Skills: Project Management"), false); // a skill isn't the cert
  assert.deepEqual(certsToAdd({ linkedin: { text: LI, at: "" }, resume: undefined, profile: {} as any }), []); // no resume, nothing to add to
});

test("My Path never suggests a certificate the student holds, or one that teaches the same thing", () => {
  const held = heldText({ linkedin: { text: LI, at: "" }, memory: [], resume: { doc: doc([]) } as any });
  const left = starterCertsFor({ key: "finance", label: "Finance" }).filter((c) => !holdsCert(c.name, held)).map((c) => c.name);
  assert.ok(!left.includes("Google Project Management Certificate"), "Agile project management covers it");
  assert.ok(!left.includes("Microsoft Office Specialist: Excel"));
  assert.ok(left.includes("Google Data Analytics Certificate"));
  // "Project Management" listed as a skill, with no certificate anywhere, still gets the suggestion.
  const skillOnly = heldText({ memory: [], resume: { doc: doc([], "Project Management, Agile") } as any });
  assert.equal(holdsCert("Google Project Management Certificate", skillOnly), false);
  // An approved fact from another import counts too.
  const fact = heldText({ memory: [{ id: "m", text: "Holds the CAPM certification.", category: "skill", source: "Handshake", status: "approved", createdAt: "", updatedAt: "" }] });
  assert.equal(holdsCert("Google Project Management Certificate", fact), true);
});
