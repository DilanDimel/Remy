import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { argsFor, fathomSigned, itemsOf, pullWith, seal, unseal } from "./links";
import { fitNotes, fromFathom, minutesOf, speakerText, MAX_NOTES } from "./notes";

test("tokens and notes are encrypted and read back", () => {
  const s = seal("refresh-token-123");
  assert.notEqual(s, "refresh-token-123");
  assert.equal(unseal(s), "refresh-token-123");
});

test("finds meetings in Read AI JSON and Granola XML", () => {
  const j = itemsOf(JSON.stringify({ meetings: [{ id: "01J", title: "Coffee with Marcus", start_time: "2026-12-09T15:00:00Z", end_time: "2026-12-09T15:30:00Z", summary: "Talked about JPMorgan" }] }));
  assert.deepEqual(j, [{ id: "01J", title: "Coffee with Marcus", on: "2026-12-09", minutes: 30, body: "Talked about JPMorgan" }]);
  const x = itemsOf(`<meetings_data><meeting id="abc-1" title="TCU Spring Career Fair" meeting_at="2026-12-09T10:00:00-06:00"></meeting></meetings_data>`);
  assert.equal(x[0].id, "abc-1"); assert.equal(x[0].title, "TCU Spring Career Fair"); assert.equal(x[0].on, "2026-12-09");
});

test("fills tool arguments from each app's schema", () => {
  assert.deepEqual(argsFor({ name: "search_meetings", inputSchema: { properties: { from_date: { type: "string" }, limit: { type: "number" }, query: { type: "string" } } } }, "2026-12-07"), { from_date: "2026-12-07", limit: 10, query: "meetings in the last 3 days" });
  assert.deepEqual(argsFor({ name: "get_meetings", inputSchema: { properties: { meeting_ids: { type: "array" } } } }, "2026-12-07", "m1"), { meeting_ids: ["m1"] });
  assert.deepEqual(argsFor({ name: "fetch", inputSchema: { properties: { id: { type: "string" } } } }, "2026-12-07", "m1"), { id: "m1" });
});

test("pulls new meetings through any MCP app's tools, skipping ones already seen", async () => {
  const calls: string[] = [];
  const fake = {
    listTools: async () => ({ tools: [{ name: "search", inputSchema: { properties: { query: { type: "string" } } } }, { name: "fetch", inputSchema: { properties: { id: { type: "string" } } } }] }),
    callTool: async (p: { name: string; arguments: Record<string, unknown> }) => {
      calls.push(p.name);
      if (p.name === "search") return { content: [{ type: "text", text: JSON.stringify({ results: [{ id: "a", title: "Fair", date: "2026-12-09" }, { id: "b", title: "Old", date: "2026-11-01" }, { id: "c", title: "Seen", date: "2026-12-09" }] }) }] };
      return { content: [{ type: "text", text: "Met Marcus Lee from JPMorgan at the fair. Insight day apps close Jan 15." }] };
    },
  };
  const out = await pullWith(fake, "2026-12-07", new Set(["c"]));
  assert.deepEqual(out.map((m) => m.extId), ["a"]);
  assert.match(out[0].text, /Marcus Lee/);
  assert.deepEqual(calls, ["search", "fetch"]);
});

test("checks Fathom's signature", () => {
  const secret = "whsec_" + Buffer.from("k".repeat(32)).toString("base64");
  const body = Buffer.from(JSON.stringify({ recording_id: 1 }));
  const now = Date.now();
  const sig = crypto.createHmac("sha256", Buffer.from("k".repeat(32))).update(`msg1.${Math.floor(now / 1000)}.${body}`).digest("base64");
  const h = { "webhook-id": "msg1", "webhook-timestamp": String(Math.floor(now / 1000)), "webhook-signature": `v1,${sig}` };
  assert.equal(fathomSigned(secret, h, body, now), true);
  assert.equal(fathomSigned(secret, { ...h, "webhook-signature": "v1,AAAA" }, body, now), false);
  assert.equal(fathomSigned(secret, h, body, now + 10 * 60_000), false, "an old message is refused");
});

test("turns a Fathom call and a Scribe transcript into notes text", () => {
  const m = fromFathom({ recording_id: 7, meeting_title: "Coffee chat", recording_start_time: "2026-12-09T15:00:00Z", recording_end_time: "2026-12-09T15:25:00Z",
    transcript: [{ speaker: { display_name: "Marcus" }, text: "Apps close Jan 15." }], default_summary: { markdown_formatted: "We talked about JPMorgan." }, action_items: [{ description: "Apply by Jan 15" }] })!;
  assert.equal(m.extId, "7"); assert.equal(m.minutes, 25); assert.equal(m.on, "2026-12-09");
  assert.match(m.text, /SUMMARY:[\s\S]*ACTION ITEMS:\n- Apply by Jan 15[\s\S]*Marcus: Apps close Jan 15\./);
  assert.equal(fromFathom({ recording_id: 8 }), null);
  const words = [{ text: "Hi", speaker_id: "s0", end: 1 }, { text: " there", speaker_id: "s0", end: 2 }, { text: "Hello", speaker_id: "s1", end: 130 }];
  assert.equal(speakerText(words), "Speaker 1: Hi there\nSpeaker 2: Hello");
  assert.equal(minutesOf(words), 2);
  assert.ok(fitNotes("x".repeat(MAX_NOTES + 5000)).length <= MAX_NOTES + 40);
});
