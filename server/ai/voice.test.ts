// Remy's voice: what gets said, and that a line is made once. Run with `npm test`.
import test from "node:test";
import assert from "node:assert/strict";
import { forSpeech, MAX_CHARS, speech, VOICE_ID } from "./voice";

test("short lines are said as they are, long ones end on a full sentence", () => {
  assert.equal(forSpeech("  Check that I read\n your resume right. "), "Check that I read your resume right.");
  const long = "This is one sentence that goes on a while. ".repeat(40);
  const said = forSpeech(long);
  assert.ok(said.length <= MAX_CHARS && said.endsWith("."));
});

test("no key → null (browser voice); with a key the line is made once, then served from memory", async () => {
  delete process.env.ELEVENLABS_API_KEY;
  assert.equal(await speech("Hello there."), null);

  process.env.ELEVENLABS_API_KEY = "test-key";
  const calls: string[] = [];
  const fake = (async (url: string, init: any) => {
    calls.push(url);
    assert.equal(init.headers["xi-api-key"], "test-key");
    assert.equal(JSON.parse(init.body).text, "Hello there.");
    return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
  }) as unknown as typeof fetch;
  const first = await speech("Hello there.", fake);
  const again = await speech("Hello there.", fake);
  assert.deepEqual([first?.cached, again?.cached], [false, true]);
  assert.deepEqual([...again!.mp3], [1, 2, 3]);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].includes(VOICE_ID));
  // Students (cacheOnly): a line already made is served, a new one is never bought.
  assert.equal((await speech("Hello there.", fake, true))?.cached, true);
  assert.equal(await speech("A brand new line.", fake, true), null);
  assert.equal(calls.length, 1);

  const failing = (async () => new Response("quota", { status: 401 })) as unknown as typeof fetch;
  assert.equal(await speech("Something new.", failing), null);
  delete process.env.ELEVENLABS_API_KEY;
});

test("voiceAccount reads the key's plan (never returns the key) and counts what each new line cost", async () => {
  const { voiceAccount, made } = await import("./voice");
  delete process.env.ELEVENLABS_API_KEY;
  assert.deepEqual(await voiceAccount(), { available: false });
  process.env.ELEVENLABS_API_KEY = "secret-key";
  const plan = (async (url: string) => {
    assert.ok(url.endsWith("/v1/user/subscription"));
    return Response.json({ tier: "grant", character_count: 120, character_limit: 33004327, next_character_count_reset_unix: 1828205064 });
  }) as unknown as typeof fetch;
  const a: any = await voiceAccount(plan);
  assert.deepEqual([a.tier, a.used, a.limit, a.resetsAt.slice(0, 4)], ["grant", 120, 33004327, "2027"]);
  assert.ok(!JSON.stringify(a).includes("secret-key"));
  assert.match((await voiceAccount((async () => new Response("", { status: 401 })) as unknown as typeof fetch) as any).error, /User read/);
  const dead = (async () => Response.json({ detail: { status: "invalid_api_key" } }, { status: 401 })) as unknown as typeof fetch;
  assert.match((await voiceAccount(dead) as any).error, /doesn't accept this key/);
  const before = made.credits;
  const tts = (async () => new Response(new Uint8Array([1]), { status: 200, headers: { "character-cost": "7" } })) as unknown as typeof fetch;
  await speech("Fourteen chars", tts);
  assert.equal(made.credits - before, 7);
  delete process.env.ELEVENLABS_API_KEY;
});

test("each new line is deleted from ElevenLabs' history right after it's made (our copy stays in R2)", async () => {
  process.env.ELEVENLABS_API_KEY = "test-key";
  const calls: { url: string; method: string }[] = [];
  const fake = (async (url: string, init: any) => {
    calls.push({ url, method: init.method });
    if (init.method === "DELETE") return new Response("{}", { status: 200 });
    return new Response(new Uint8Array([4]), { status: 200, headers: { "history-item-id": "abc123" } });
  }) as unknown as typeof fetch;
  await speech("A line about your resume.", fake);
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(calls.map((c) => c.method), ["POST", "DELETE"]);
  assert.equal(calls[1].url, "https://api.elevenlabs.io/v1/history/abc123");
  delete process.env.ELEVENLABS_API_KEY;
});
