import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { recycleFetchPools } from "./fetchPool";

const KEY = Symbol.for("undici.globalDispatcher.1");

test("swaps in a fresh dispatcher, and fetch keeps working on it", async () => {
  const server = http.createServer((_req, res) => res.end("ok")).listen(0);
  const url = `http://127.0.0.1:${(server.address() as any).port}/`;
  try {
    assert.equal(await (await fetch(url)).text(), "ok"); // makes Node create its dispatcher
    const before = (globalThis as any)[KEY];
    assert.equal(recycleFetchPools(), true);
    const after = (globalThis as any)[KEY];
    assert.notEqual(after, before);
    assert.equal(after.constructor, before.constructor);
    assert.equal(await (await fetch(url)).text(), "ok");
  } finally { server.close(); }
});
