import assert from "node:assert/strict";
import test from "node:test";
import { readAcceptedEditorSource } from "./readAcceptedEditorSource.js";
import { EDITOR_WORDS } from "./editorWords.js";

test("a desk claim during the first read retries once and opens the next current source", async () => {
  let reads = 0;
  const accepted = await readAcceptedEditorSource({ read: async () => ({ desksVersion: ++reads }), current: () => true, accept: source => source.desksVersion >= 2 });
  assert.deepEqual(accepted, { desksVersion: 2 });
  assert.equal(reads, 2);
});
test("two stale reads report an actionable error instead of silently closing the tool", async () => {
  let reads = 0;
  await assert.rejects(readAcceptedEditorSource({ read: async () => { reads++; return { desksVersion: 1 }; }, current: () => true, accept: source => source.desksVersion >= 2 }), { message: EDITOR_WORDS.openChanged });
  assert.equal(reads, 2);
});
test("a scope that ended while reading never retries, accepts or reports a stale-version failure", async () => {
  let current = true, reads = 0, accepts = 0;
  const result = await readAcceptedEditorSource({ read: async () => { reads++; current = false; return 1; }, current: () => current, accept: () => { accepts++; return false; } });
  assert.equal(result, null); assert.equal(reads, 1); assert.equal(accepts, 0);
});
test("the accepted editor read can advance the layout epoch without being treated as stale", async () => {
  let current = true, reads = 0;
  const result = await readAcceptedEditorSource({ read: async () => { reads++; return "village"; }, current: () => current, accept: () => { current = false; return true; } });
  assert.equal(result, "village"); assert.equal(reads, 1);
});
