import assert from "node:assert/strict";
import test from "node:test";
import { createModelCache } from "./characterModelCache.js";

test("people who load the same character at the same moment share one read, and later ones read nothing", async () => {
  const reads: string[] = [];
  const cache = createModelCache(async (id) => { reads.push(id); await new Promise((resolve) => setImmediate(resolve)); return Buffer.alloc(10); });
  const answers = await Promise.all(Array.from({ length: 40 }, () => cache.get("a")));
  assert.equal(new Set(answers).size, 1);
  await cache.get("a");
  assert.deepEqual(reads, ["a"]);
});

test("the memory has an end: the file nobody used for longest goes first", async () => {
  const reads: string[] = [];
  const cache = createModelCache(async (id) => { reads.push(id); return Buffer.alloc(id === "huge" ? 101 : 40); }, 100);
  await cache.get("a"); await cache.get("b"); await cache.get("a"); await cache.get("c");
  assert.equal(cache.usedBytes(), 80);
  await cache.get("a"); await cache.get("huge");
  assert.equal(cache.usedBytes(), 80, "a file larger than the memory is sent but not kept");
  assert.deepEqual(reads.splice(0), ["a", "b", "c", "huge"]);
  await cache.get("b");
  assert.deepEqual(reads, ["b"]);
});

test("a deleted, a missing and a failed file are not kept", async () => {
  let answer: Buffer | null = Buffer.from("model"), fail = false, release = () => {};
  const cache = createModelCache(async () => { if (fail) throw new Error("away"); const now = answer; await new Promise<void>((resolve) => { release = resolve; setImmediate(resolve); }); return now; });
  const running = cache.get("a");
  cache.forget("a");
  release();
  await running;
  answer = null;
  assert.equal(await cache.get("a"), null, "deleted while it was read");
  assert.equal(await cache.get("a"), null);
  fail = true;
  await assert.rejects(cache.get("a"), /away/);
  fail = false; answer = Buffer.from("again");
  assert.equal(String(await cache.get("a")), "again");
  cache.forget("a");
  assert.equal(cache.usedBytes(), 0);
});
