import { test } from "node:test";
import assert from "node:assert/strict";
import { posthogConfig } from "./posthog";

test("posthog: default key, US host, and an empty POSTHOG_KEY switches it off", () => {
  assert.equal(posthogConfig({})?.host, "https://r.remyai.org");
  assert.match(posthogConfig({})!.key, /^phc_/);
  assert.equal(posthogConfig({ POSTHOG_KEY: "" }), null);
  assert.equal(posthogConfig({ POSTHOG_KEY: "phc_x", POSTHOG_HOST: "https://eu.i.posthog.com" })?.host, "https://eu.i.posthog.com");
});

test("posthog: AI events carry numbers only, and nothing for guests or Do Not Track", async () => {
  const { aiEvent } = await import("./posthog");
  assert.equal(aiEvent(null, { model: "m", provider: "p", ms: 10, streamed: false }), null);
  const e = aiEvent({ distinctId: "u1", feature: "POST /api/ai/chat" }, { model: "anthropic/claude-haiku-5.5", provider: "OpenRouter", ms: 1500, streamed: true, usage: { prompt_tokens: 900, completion_tokens: 120, cost: 0.0012 } })!;
  assert.equal(e.event, "$ai_generation");
  assert.equal(e.properties.$ai_latency, 1.5);
  assert.equal(e.properties.$ai_total_cost_usd, 0.0012);
  assert.equal(e.properties.feature, "POST /api/ai/chat");
  assert.ok(!("$ai_input" in e.properties) && !("$ai_output_choices" in e.properties));
});

test("posthog: clicked elements keep only Remy's button names, never words, links or classes", async () => {
  const { tidyElements, tidyElementsChain } = await import("../../shared/analyticsPrivacy");
  const els = tidyElements([{ tag_name: "a", $el_text: "Email jane@x.com", attr__href: "mailto:jane@x.com", attr__class: "btn", "attr__data-testid": "link-apply", nth_child: 2, nth_of_type: 1 }])!;
  assert.deepEqual(els, [{ tag_name: "a", "attr__data-testid": "link-apply", nth_child: 2, nth_of_type: 1 }]);
  assert.equal(tidyElements("x"), undefined);
  const { signinFailReason } = await import("../../shared/analyticsPrivacy");
  assert.equal(signinFailReason({ status: 400, code: "wrong", message: "That code doesn't match." }), "wrong_code");
  assert.equal(signinFailReason({ status: 400, code: "expired" }), "expired");
  assert.equal(signinFailReason({ message: "That sign-in took too long or was already used. Please try again." }), "expired");
  assert.equal(signinFailReason({ message: "Sign-in was cancelled. Please try again." }), "cancelled");
  assert.equal(signinFailReason({ status: 403, code: "beta" }), "not_invited");
  assert.equal(signinFailReason({ status: 429, message: "Too many codes" }), "rate_limited");
  assert.equal(signinFailReason({ message: "jane@x.com: something odd" }), "failed");
  const chain = tidyElementsChain('a.btn:attr__class="btn"attr__data-testid="link-apply"attr__href="mailto:jane@x.com"href="mailto:jane@x.com"nth-child="2"nth-of-type="1"text="Email jane";div:nth-child="1"nth-of-type="1"');
  assert.equal(chain, 'a:attr__data-testid="link-apply"nth-child="2"nth-of-type="1";div:nth-child="1"nth-of-type="1"');
  assert.ok(!chain!.includes("jane"));
});

test("posthog: named moments from routes, career steps and setup progress", async () => {
  const { momentsOf, progressOf, personFacts, fieldGroup, signinEvent } = await import("./posthog");
  const ws: any = { steps: [], onboarding: { step: 1, done: false }, profile: { major: "Finance", classYear: "Sophomore" }, savedJobIds: [], applications: [] };
  const before = progressOf(ws);
  ws.steps.push({ kind: "save" }); ws.onboarding = { step: 2, done: true, focus: "openings" }; ws.savedJobIds = ["j1"];
  assert.deepEqual(momentsOf("PUT", "/api/ws/:section", before, ws, { section: "onboarding" }).map((m) => m.event), ["job_save", "setup_step_complete", "setup_complete"]);
  assert.deepEqual(momentsOf("POST", "/api/resume/upload", progressOf(ws), ws).map((m) => m.event), ["resume_upload"]);
  assert.deepEqual(momentsOf("GET", "/api/ws", progressOf(ws), ws), []);
  const f = personFacts(ws, false);
  assert.equal(f.field_group, "Business"); assert.equal(f.jobs_saved_count, 1); assert.ok(!("major" in f) && !("name" in f) && !("email" in f));
  assert.equal(fieldGroup("Computer Science"), "Computer science"); assert.equal(fieldGroup(""), "not set");
  assert.equal(signinEvent("u1", true, "google", { dnt: "1" }), null);
  assert.equal(signinEvent("u1", true, "google", {})!.event, "signup_complete");
  assert.equal(signinEvent("u1", false, "email_code", {})!.event, "login");
});

test("posthog: deleting an account deletes the person, events and replays (production, with a key only)", async () => {
  const { deletePosthogPerson } = await import("./posthog");
  let sent: any = null;
  const fake = (async (url: string, init: any) => { sent = { url, init }; return { ok: true, status: 202 }; }) as any;
  assert.equal(await deletePosthogPerson(["u1"], { NODE_ENV: "test", POSTHOG_PERSONAL_KEY: "k" }, fake), "skipped");
  assert.equal(await deletePosthogPerson(["u1"], { NODE_ENV: "production" }, fake), "no-key");
  assert.equal(sent, null);
  assert.equal(await deletePosthogPerson(["u1"], { NODE_ENV: "production", POSTHOG_PERSONAL_KEY: "k" }, fake), "sent");
  assert.equal(sent.url, "https://us.posthog.com/api/projects/758687/persons/bulk_delete/");
  assert.deepEqual(JSON.parse(sent.init.body), { distinct_ids: ["u1"], delete_events: true, delete_recordings: true });
});
