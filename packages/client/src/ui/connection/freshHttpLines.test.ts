import assert from "node:assert/strict";
import test from "node:test";
import { HTTP_ANSWER_LIMIT_MS, freshHttpLines } from "./freshHttpLines.ts";

const settle = async () => { for (let turn = 0; turn < 5; turn += 1) await new Promise<void>(resolve => setImmediate(resolve)); };
const silent = (signal: AbortSignal) => new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(new Error("aborted"))));

test("a good line costs one question", async () => {
  let asked = 0;
  await freshHttpLines(async () => { asked += 1; });
  assert.equal(asked, 1);
});

test("dead lines are given up one after the other, and the first answer lets the person in", async context => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  let asked = 0, done = false, given = 0;
  // The browser has three dead lines; the fifth question gets a new one.
  void freshHttpLines(signal => { asked += 1; signal.addEventListener("abort", () => { given += 1; }); return asked < 5 ? silent(signal) : Promise.resolve(); }).then(() => { done = true; });
  await settle();
  assert.equal(asked, 1);
  context.mock.timers.tick(HTTP_ANSWER_LIMIT_MS);
  await settle();
  assert.equal(asked, 7);
  assert.equal(done, true);
  context.mock.timers.tick(HTTP_ANSWER_LIMIT_MS);
  await settle();
  assert.equal(given, 7, "all dead lines are closed");
});

test("without any network it ends at once, and with a silent one after twice the limit", async context => {
  await freshHttpLines(() => Promise.reject(new TypeError("Failed to fetch")));
  context.mock.timers.enable({ apis: ["setTimeout"] });
  let done = false;
  void freshHttpLines(silent).then(() => { done = true; });
  for (let round = 0; round < 2; round += 1) { await settle(); assert.equal(done, false); context.mock.timers.tick(HTTP_ANSWER_LIMIT_MS); }
  await settle();
  assert.equal(done, true);
});
