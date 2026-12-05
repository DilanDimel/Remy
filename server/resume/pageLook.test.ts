import test from "node:test";
import assert from "node:assert/strict";
import { notesOf, pageImageOk } from "./pageLook";

test("page look: the measurements win, so notes about room, page length, fonts or sizes are dropped", () => {
  const reply = `Sure! {"notes": ["There is room for 2 more bullets at the bottom.", "The Experience section looks cramped next to Skills.", "Switch the Arial block to the same font.", "You could add one more line.", "The Skills heading is hard to spot."]}`;
  assert.deepEqual(notesOf(reply), ["The Experience section looks cramped next to Skills.", "The Skills heading is hard to spot."]);
  assert.deepEqual(notesOf('{"notes": []}'), []);
  assert.deepEqual(notesOf("not json"), []);
  assert.deepEqual(notesOf('{"notes": "one"}'), []);
});

test("page look: only a page picture the browser drew is accepted", () => {
  assert.ok(pageImageOk("data:image/png;base64,iVBORw0KGgo="));
  assert.ok(!pageImageOk("https://evil.example/x.png"));
  assert.ok(!pageImageOk("data:image/svg+xml;base64,PHN2Zz4="));
  assert.ok(!pageImageOk("data:image/png;base64," + "A".repeat(1_000_000)));
});
