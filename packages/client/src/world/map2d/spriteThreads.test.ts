import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { inOneGo } from "@gammyverse/shared";
import { SpriteOrders } from "./spriteOrders";
import { paintSprite, spriteKey, type SpriteOrder, type SpritePixels } from "./spritePixels";
import type { SpriteDelivery } from "./spriteThreads";

/** Runs the real worker file in this process when `answer` is called. */
class FakeWorker {
  static all: FakeWorker[] = [];
  onmessage: (event: { data: SpriteDelivery }) => void = () => undefined;
  onerror: () => void = () => undefined;
  waiting: SpriteOrder[] = [];
  ended = false;
  constructor(url: URL) { assert.match(url.pathname, /spriteBaker\.worker\.ts$/); FakeWorker.all.push(this); }
  postMessage(order: SpriteOrder) { this.waiting.push(order); }
  terminate() { this.ended = true; }
  answer() { const order = this.waiting.shift(); if (order) { current = this; scope.onmessage!({ data: order }); } }
}
let current: FakeWorker;
const scope: { onmessage?: (event: { data: SpriteOrder }) => void; postMessage(delivery: SpriteDelivery): void } = { postMessage: (data) => current.onmessage({ data }) };
Object.defineProperty(globalThis, "navigator", { configurable: true, value: { hardwareConcurrency: 8 } });
Object.assign(globalThis, { Worker: FakeWorker, self: scope });
await import("./spriteBaker.worker");
const { SpriteThreads } = await import("./spriteThreads");

const IDS = ["vx-crate-big-oak", "vx-sofa-two-teal", "vx-rug-border-navy", "vx-chair-compact-wood-oak", "vx-desk-dual-oak", "vx-desk-computer-oak", "vx-sofa-two-plum", "vx-desk-dual-walnut"];
const orderOf = (id: string): SpriteOrder => ({ id, quarter: 1, flat: false });
function open(ids: readonly string[]) {
  FakeWorker.all = [];
  const done = new Map<string, SpritePixels | null>(), orders = new SpriteOrders((key) => done.has(key), 60), threads = new SpriteThreads(orders, (key, pixels) => done.set(key, pixels));
  orders.startFrame(); ids.forEach((id, i) => orders.miss(orderOf(id), i)); orders.endFrame();
  threads.work();
  return { done, orders, threads };
}

test("several threads paint the same pictures as the page would, nearest first, and none waits for a frame", () => {
  const { done } = open(IDS), workers = FakeWorker.all;
  assert.equal(workers.length, 3);
  assert.deepEqual(workers.flatMap(({ waiting }) => waiting.map(({ id }) => IDS.indexOf(id))), [0, 3, 1, 4, 2, 5]);
  for (let i = 0; i < 4; i += 1) for (const worker of workers) worker.answer();
  assert.equal(done.size, IDS.length, "the threads took the last ones by themselves");
  assert.deepEqual(done.get(spriteKey(orderOf(IDS[1]!))), inOneGo(paintSprite(orderOf(IDS[1]!))));
});

test("a model that cannot be painted is not ordered again and again", () => {
  const { done, orders, threads } = open(["no-such-model", IDS[0]!]);
  for (const worker of FakeWorker.all) worker.answer();
  assert.equal(done.get(spriteKey(orderOf("no-such-model"))), null);
  assert.ok(done.get(spriteKey(orderOf(IDS[0]!)))?.body);
  orders.startFrame(); orders.miss(orderOf("no-such-model"), 0); orders.endFrame(); threads.work();
  assert.ok(FakeWorker.all.every(({ waiting }) => !waiting.length));
});

test("without a working thread the page is told to paint, and nothing stays lost", () => {
  const { orders, threads } = open(IDS.slice(0, 2));
  assert.equal(threads.usable, true);
  FakeWorker.all[0]!.onerror();
  assert.equal(threads.usable, false);
  assert.ok(FakeWorker.all.every(({ ended }) => ended));
  assert.equal(orders.redrawDue(0), true, "the map is drawn again and paints them itself");
});

test("threads that have nothing to do end, and start again for the next order", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const { orders, threads, done } = open(IDS.slice(0, 1));
    for (const worker of FakeWorker.all) worker.answer();
    mock.timers.tick(60_000);
    assert.ok(FakeWorker.all.every(({ ended }) => ended));
    orders.startFrame(); orders.miss(orderOf(IDS[4]!), 0); orders.endFrame(); threads.work();
    FakeWorker.all.at(-3)!.answer();
    assert.ok(done.has(spriteKey(orderOf(IDS[4]!))));
  } finally { mock.timers.reset(); }
});

test("threads end although the map goes on drawing frames that need no picture", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const { orders, threads } = open(IDS.slice(0, 1));
    for (const worker of FakeWorker.all) worker.answer();
    for (let ms = 0; ms < 60_000; ms += 100) { orders.startFrame(); orders.endFrame(); threads.work(); mock.timers.tick(100); }
    assert.equal(FakeWorker.all.length, 3, "and none is started for nothing");
    assert.ok(FakeWorker.all.every(({ ended }) => ended));
    // The rest is counted anew after each piece of work.
    orders.startFrame(); orders.miss(orderOf(IDS[4]!), 0); orders.endFrame(); threads.work();
    mock.timers.tick(60_000);
    assert.ok(FakeWorker.all.slice(3).every(({ ended }) => !ended), "a thread that still paints is not ended");
  } finally { mock.timers.reset(); }
});
