import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { MAP_RETRY_FIRST_MS, OfficeMapLoader } from "./officeMapLoader.ts";

const map = (revision: number) => ({ config: {}, configVersion: 1, desksVersion: 1, revision });
const settle = async () => { for (let turn = 0; turn < 5; turn += 1) await new Promise<void>(resolve => setImmediate(resolve)); };
function harness(context: TestContext) {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const requests: { resolve(map: unknown): void; reject(error: Error): void; signal: AbortSignal }[] = [], applied: number[] = [];
  let known: number | undefined, overLine = 0;
  const loader = new OfficeMapLoader({
    load: signal => new Promise((resolve, reject) => { requests.push({ resolve, reject, signal }); }),
    known: () => known,
    apply: value => { known = (value as { revision: number }).revision; applied.push(known); },
    askOverLine: () => { overLine += 1; },
  });
  return { loader, requests, applied, know: (revision: number) => { known = revision; }, get overLine() { return overLine; } };
}

test("the announced map is loaded once, and a map this page has is not loaded", async context => {
  const f = harness(context);
  f.loader.announced({ revision: 3 });
  f.loader.announced({ revision: 3 });
  assert.equal(f.requests.length, 1);
  f.requests[0]!.resolve(map(3));
  await settle();
  assert.deepEqual(f.applied, [3]);
  f.loader.announced({ revision: 3 });
  f.loader.announced({ revision: "4" });
  assert.equal(f.requests.length, 1);
});

test("a change during the download leads to one more download, and an older answer never replaces a newer map", async context => {
  const f = harness(context);
  f.loader.announced({ revision: 3 });
  f.loader.announced({ revision: 5 });
  f.know(4);
  f.requests[0]!.resolve(map(3));
  await settle();
  assert.deepEqual(f.applied, [], "4 came over the line meanwhile");
  context.mock.timers.tick(MAP_RETRY_FIRST_MS);
  f.requests[1]!.resolve(map(5));
  await settle();
  assert.deepEqual(f.applied, [5]);
});

test("a failed download is tried again and the map is also asked for over the office line", async context => {
  const f = harness(context);
  f.loader.announced({ revision: 1 });
  f.requests[0]!.reject(new Error("no network"));
  await settle();
  context.mock.timers.tick(MAP_RETRY_FIRST_MS);
  assert.equal(f.requests.length, 2);
  f.requests[1]!.resolve({ odd: true });
  await settle();
  assert.equal(f.overLine, 1);
  f.know(1);
  context.mock.timers.tick(60_000);
  assert.equal(f.requests.length, 2, "it came over the line, so nothing more is loaded");
});

test("after leaving the office nothing is loaded or shown any more", async context => {
  const f = harness(context);
  f.loader.announced({ revision: 1 });
  f.loader.stop();
  assert.equal(f.requests[0]!.signal.aborted, true);
  f.requests[0]!.resolve(map(1));
  await settle();
  f.loader.announced({ revision: 2 });
  context.mock.timers.tick(60_000);
  assert.deepEqual([f.applied, f.requests.length], [[], 1]);
});
