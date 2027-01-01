import assert from "node:assert/strict";
import test from "node:test";
import { ProgressiveSceneJobs } from "./progressiveSceneJobs";

test("initial scene jobs wait for a frame and prioritize nearby work within the time budget", () => {
  let nowMs = 0;
  const queue = new ProgressiveSceneJobs(() => nowMs), ran: number[] = [];
  for (const x of [100, 1, 50, 2]) queue.enqueue(String(x), { x, z: 0 }, () => { ran.push(x); nowMs += 2; });
  assert.deepEqual(ran, []);
  queue.drain({ x: 0, z: 0 });
  assert.deepEqual(ran, [1, 2]);
  queue.drain({ x: 100, z: 0 });
  assert.deepEqual(ran, [1, 2, 100, 50]);
  assert.equal(queue.pendingCount, 0);
});
test("large cheap queues remain bounded and removed or replaced jobs cannot execute", () => {
  const queue = new ProgressiveSceneJobs(() => 0), ran: string[] = [];
  for (let x = 0; x < 100; x++) queue.enqueue(String(x), { x, z: 0 }, () => ran.push(String(x)));
  queue.cancel("0");
  queue.enqueue("1", { x: 1, z: 0 }, () => ran.push("new"));
  queue.drain({ x: 0, z: 0 });
  assert.equal(ran.length, 24);
  assert.equal(ran[0], "new");
  assert.equal(queue.pendingCount, 75);
});
test("entering an editor prepares every interaction target before distant scenery finishes", () => {
  const queue = new ProgressiveSceneJobs(() => 0), interactions: number[] = [], scenery: number[] = [];
  for (let x = 0; x < 50; x++) {
    queue.enqueue(`prop:${x}`, { x, z: 0 }, () => interactions.push(x), true);
    queue.enqueue(`scenery:${x}`, { x, z: 0 }, () => scenery.push(x));
  }
  queue.drain({ x: 0, z: 0 }, true);
  assert.equal(interactions.length, 50);
  assert.equal(scenery.length, 24);
});
test("sorting consumes the frame budget while allowing at least one job to make progress", () => {
  let nowMs = 0, ran = 0;
  const queue = new ProgressiveSceneJobs(() => nowMs);
  for (let x = 0; x < 30; x++) queue.enqueue(String(x), { get x() { nowMs += 1; return x; }, z: 0 }, () => { ran += 1; });
  queue.drain({ x: 0, z: 0 });
  assert.equal(ran, 1);
  assert.equal(queue.pendingCount, 29);
});
