import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import type { RoomLayout } from "@gammyverse/shared";
import type { OfficePicture } from "./officePicture";
import { paintOffice } from "./paintOffice";
import { pictureBases } from "./mapPictureBase";
import { Map2dGround } from "./map2dGround";

const layout: RoomLayout = { version: 1, ground: { look: "grass" }, dimensions: { width: 16, depth: 12 }, walls: [], doors: [], zones: [], props: [] };
const previous = { document: globalThis.document, window: globalThis.window, requestAnimationFrame: globalThis.requestAnimationFrame, cancelAnimationFrame: globalThis.cancelAnimationFrame, Image: globalThis.Image, Worker: globalThis.Worker, OffscreenCanvas: globalThis.OffscreenCanvas };
afterEach(() => { Object.assign(globalThis, previous); pictureBases.delete(layout); });

function browser() {
  let frame: (() => void) | undefined, finish!: (blob: Blob | null) => void, decode!: () => void;
  const drawn: unknown[][] = [], result: (OfficePicture | null)[] = [];
  const ctx = { drawImage: (...args: unknown[]) => drawn.push(args) };
  const canvas = { width: 0, height: 0, getContext: () => ctx, toBlob(callback: typeof finish) { finish = callback; } };
  Object.assign(globalThis, {
    window: { innerWidth: 1440, innerHeight: 900, requestIdleCallback: (fn: (deadline: Partial<IdleDeadline>) => void) => { fn({ timeRemaining: () => 10 }); } },
    document: { createElement: () => canvas },
    requestAnimationFrame: (fn: () => void) => { frame = fn; return 1; },
    cancelAnimationFrame: () => { frame = undefined; },
    Image: class { decode() { return new Promise<void>(resolve => { decode = resolve; }); } },
  });
  const job = paintOffice(layout, picture => result.push(picture));
  const turn = () => { const run = frame; frame = undefined; run?.(); };
  return { job, turn, drawn, result, canvas, finish: async (blob: Blob | null) => { finish(blob); await new Promise(resolve => setImmediate(resolve)); }, decoded: async () => { decode(); await new Promise(resolve => setImmediate(resolve)); } };
}

test("idle paint waits for real ground, pauses with the map, and publishes only after decoding", async () => {
  const ground = new Map2dGround();
  let foregroundPending = false;
  pictureBases.set(layout, { ground, sprites: [], foregroundPending: () => foregroundPending });
  const b = browser();
  b.turn();
  assert.equal(b.canvas.width, 0, "no competing painter during a live ground frame");
  b.job.pause(true);
  const ready = {};
  Object.defineProperty(ground, "completedOverview", { value: ready });
  b.turn();
  assert.equal(b.drawn.length, 0);
  foregroundPending = true;
  b.job.pause(false);
  b.turn();
  assert.equal(b.canvas.width, 0, "even with ground ready, visible tiles and sprites go first");
  foregroundPending = false;
  for (let i = 0; i < 10; i++) b.turn();
  assert.equal(b.drawn[0]![0], ready);
  assert.ok(b.canvas.width > 0);
  await b.finish(new Blob(["map"]));
  assert.equal(b.canvas.width, 0, "release scratch pixels");
  assert.equal(b.result.length, 0);
  await b.decoded();
  assert.equal(b.result.length, 1);
  assert.ok(b.result[0]?.url.startsWith("blob:"));
  URL.revokeObjectURL(b.result[0]!.url);
});

test("cancelling while decoding cannot publish, and a failed cold worker keeps shapes", async () => {
  const ground = new Map2dGround();
  Object.defineProperty(ground, "completedOverview", { value: {} });
  pictureBases.set(layout, { ground, sprites: [] });
  const b = browser();
  for (let i = 0; i < 10; i++) b.turn();
  await b.finish(new Blob(["old"]));
  b.job.cancel();
  await b.decoded();
  assert.equal(b.result.length, 0);

  pictureBases.delete(layout);
  let ended = false;
  Object.assign(globalThis, { OffscreenCanvas: class {}, Worker: class {
    onmessage!: (event: { data: null }) => void;
    postMessage() { this.onmessage({ data: null }); }
    terminate() { ended = true; }
  } });
  const cold = browser();
  cold.turn();
  assert.ok(ended);
  assert.deepEqual(cold.result, [null]);
});
