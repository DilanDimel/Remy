import test from "node:test";
import assert from "node:assert/strict";
import { postingContacts, linkedinSearch } from "@shared/jobContacts";

// Lines lifted from real postings in the Dec 10 study (8,795 student postings, 2,700 boards).
test("a named person to write to keeps their name", () => {
  const c = postingContacts("For more information or to apply, contact Joe Rusk, Talent Acquisition Partner, at Joe.rusk@lakefieldvet.com or apply online.");
  assert.deepEqual(c, [{ email: "Joe.rusk@lakefieldvet.com", name: "Joe Rusk", team: false }]);
});

test("a team inbox for questions shows as a team", () => {
  const c = postingContacts("Questions? Please email chinacareers@optiver.com.au . We accept one application.");
  assert.equal(c[0].email, "chinacareers@optiver.com.au");
  assert.equal(c[0].team, true);
  assert.equal(c[0].name, "");
});

test("accommodation, privacy and fraud inboxes never show", () => {
  for (const t of [
    "If you require reasonable accommodation during the process, contact talent@abbycare.org.",
    "You may request deletion of your personal information at any time by contacting us at talentaquisition@aotinc.net.",
    "If you are unsure of the legitimacy of a communication, please reach out to recruitment@air.org.",
    "need an alternative method for applying, please contact Picarro at disabilityassistance@picarro.com",
    "Feel free to contact us at jobs@x.com. If you need an accommodation, email jobs@x.com.",
    "Apply on the site. noreply@greenhouse.io",
  ]) assert.deepEqual(postingContacts(t), [], t);
});

test("an address with no 'write here' words is left out", () => {
  assert.deepEqual(postingContacts("Our offices: 1 Main St. press@acme.com"), []);
});

test("LinkedIn search is a plain link the student opens", () => {
  assert.equal(linkedinSearch("Point72", "TCU"), "https://www.linkedin.com/search/results/people/?keywords=Point72%20TCU");
});
