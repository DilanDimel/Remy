import { test } from "node:test";
import assert from "node:assert/strict";
import { codeMail } from "./notify/layout";
import { localNow } from "@shared/arbiter";

test("one code email: same subject for every flow, only the purpose line changes", () => {
  const a = codeMail({ host: "remyai.org", code: "123456", what: "sign in to Remy" });
  const b = codeMail({ host: "remyai.org", code: "123456", what: "open your Remy alumni page" });
  assert.equal(a.subject, "123456 is your Remy code");
  assert.equal(a.subject, b.subject);
  assert.match(a.text, /Use it to sign in to Remy\./);
  assert.match(b.html, /open your Remy alumni page/);
});

test("the student's own day and hour", () => {
  const t = new Date("2026-12-13T05:30:00Z");
  assert.deepEqual(localNow(t), { today: "2026-12-12", hour: 23 }); // Central
  assert.deepEqual(localNow(t, "America/Los_Angeles"), { today: "2026-12-12", hour: 21 });
  assert.deepEqual(localNow(t, "Asia/Kolkata"), { today: "2026-12-13", hour: 11 });
  assert.deepEqual(localNow(t, "Not/AZone"), { today: "2026-12-12", hour: 23 }); // an unknown zone falls back to Central
});
