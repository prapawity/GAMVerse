import assert from "node:assert/strict";
import test from "node:test";
import { SceneFrameLoop } from "./sceneFrameLoop";

function setup() {
  let active = true, now = 0, nextId = 0, frames = 0;
  const queued = new Map<number, (nowMs: number) => void>();
  const loop = new SceneFrameLoop(() => active, () => { frames += 1; }, callback => { const id = ++nextId; queued.set(id, callback); return id; }, id => { queued.delete(id); });
  return { loop, queued, count: () => frames, active: (on: boolean) => { active = on; loop.wake(); }, step: () => { const [id, callback] = [...queued][0]!; queued.delete(id); callback(++now); } };
}

test("retained 3D scene owns one frame and parks completely in 2D", () => {
  const h = setup();
  h.loop.wake(); h.loop.wake();
  assert.equal(h.queued.size, 1);
  h.step();
  assert.equal(h.count(), 1);
  h.active(false);
  assert.equal(h.queued.size, 0, "2D is the sole running renderer");
  h.active(true);
  assert.equal(h.queued.size, 1);
  h.step();
  assert.equal(h.count(), 2);
  h.loop.dispose();
  assert.equal(h.queued.size, 0);
});

test("late callbacks cannot restart a parked scene or simulate a frame", () => {
  const h = setup(); h.loop.wake();
  const callback = [...h.queued.values()][0]!;
  h.active(false);
  callback(1);
  assert.equal(h.count(), 0);
  assert.equal(h.queued.size, 0);
  h.loop.dispose(); h.active(true);
  assert.equal(h.queued.size, 0);
});

test("hiding and waking the tab cannot schedule parallel scene loops", () => {
  const h = setup();
  for (let at = 0; at < 20; at += 1) { h.active(true); h.loop.wake(); assert.equal(h.queued.size, 1); h.active(false); assert.equal(h.queued.size, 0); }
  h.loop.dispose();
});
test("a stale callback after resume cannot lose the current scheduled frame", () => {
  const h = setup(); h.loop.wake();
  const stale = [...h.queued.values()][0]!;
  h.active(false); h.active(true);
  stale(1); h.loop.wake();
  assert.equal(h.queued.size, 1);
  assert.equal(h.count(), 0);
  h.loop.dispose();
});
test("retained 2D and 3D canvases share exactly one active simulation", () => {
  let view: "2d" | "3d" = "2d", nextId = 0, flatFrames = 0, sceneFrames = 0;
  const queued = new Map<number, (nowMs: number) => void>();
  const request = (callback: (nowMs: number) => void) => { const id = ++nextId; queued.set(id, callback); return id; };
  const cancel = (id: number) => { queued.delete(id); };
  const flat = new SceneFrameLoop(() => view === "2d", () => { flatFrames += 1; }, request, cancel);
  const scene = new SceneFrameLoop(() => view === "3d", () => { sceneFrames += 1; }, request, cancel);
  const step = () => { const [id, callback] = [...queued][0]!; queued.delete(id); callback(1); };
  flat.wake(); scene.wake(); step();
  assert.equal(flatFrames, 1); assert.equal(sceneFrames, 0);
  view = "3d"; flat.wake(); scene.wake();
  assert.equal(queued.size, 1); step();
  assert.equal(flatFrames, 1); assert.equal(sceneFrames, 1);
  view = "2d"; flat.wake(); scene.wake();
  assert.equal(queued.size, 1); step();
  assert.equal(flatFrames, 2); assert.equal(sceneFrames, 1);
  flat.dispose(); scene.dispose(); assert.equal(queued.size, 0);
});