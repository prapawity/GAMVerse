import assert from "node:assert/strict";
import { test } from "node:test";
import { Map2dCreatureFrames, creatureFrameOf, sampleCreatureFrame } from "./creatureFrames";
import type { Map2dPlayer } from "./map2dAvatarVisual";
import type { RoomLayoutProp } from "@gammyverse/shared";

const mount: RoomLayoutProp = { id: "horse-stop", asset: "mount-horse", x: 3, z: 1, rotation: 0, width: 0.9, depth: 2.5, collision: true };
const player = (): Map2dPlayer => ({ x: 3, z: 1, rotation: 0, displayName: "Rider", username: "rider", vehicleId: mount.asset, vehiclePropId: mount.id });
const projection = { center: { x: 0, z: 0 }, widthPx: 800, heightPx: 600, pxPerM: 32, dpr: 1 };

test("mounted gait follows distance, comes to rest and keeps the rider on the same sampled saddle", () => {
  const frames = new Map2dCreatureFrames(), rider = player(), players = new Map([["one", rider]]);
  frames.update(players, 0.1, 0, true, false);
  rider.z += 0.3;
  assert.equal(frames.update(players, 0.1, 100, true, false), true);
  const moved = frames.props([mount], [{ ...mount, z: rider.z }], 100, true, false)[0]!;
  assert.equal(creatureFrameOf(moved)?.moving, true);
  assert.deepEqual(creatureFrameOf(moved), rider.creatureFrame);
  frames.update(players, 0.1, 200, true, false);
  assert.equal(rider.creatureFrame?.moving, false);
});

test("parked mounts are dynamic once, keep their saved position and respect disabled idle motion", () => {
  const frames = new Map2dCreatureFrames();
  const props = frames.props([mount], [], 1000, true, false);
  assert.equal(props.length, 1);
  assert.equal(props[0]!.x, mount.x);
  assert.notEqual(creatureFrameOf(props[0]!)?.phase, 0);
  const active = frames.props([mount], [{ ...mount, z: 9 }], 1000, true, false);
  assert.equal(active.length, 1);
  assert.equal(active[0]!.z, 9);
  for (const [idle, reduced] of [[false, false], [true, true]]) {
    const still = frames.props([mount], [], 1000, idle!, reduced!)[0]!;
    assert.deepEqual(creatureFrameOf(still), sampleCreatureFrame(0, false));
  }
});

test("sampling is bounded for long sessions and phase wraps without changing the selected frame", () => {
  const running = new Set(), idle = new Set();
  for (let i = 0; i < 1000; i++) {
    running.add(sampleCreatureFrame(i / 137, true).frame);
    idle.add(sampleCreatureFrame(i / 137, false).frame);
  }
  assert.equal(running.size, 12);
  assert.equal(idle.size, 8);
  assert.deepEqual(sampleCreatureFrame(0.25, true), sampleCreatureFrame(42.25, true));
});

test("idle redraws are limited to visible mounts and stop when idle animation is disabled", () => {
  const frames = new Map2dCreatureFrames(), saved = [mount];
  assert.equal(frames.idleChanged(saved, projection, 0, false), true);
  assert.equal(frames.idleChanged(saved, projection, 1000, false), false);
  assert.equal(frames.idleChanged(saved, { ...projection, center: { x: 1000, z: 1000 } }, 4000, true), false);
  const idleFrames = new Set(Array.from({ length: 20 }, (_, i) => frames.idleChanged(saved, projection, i * 300, true)));
  assert.ok(idleFrames.has(true));
});

test("a mount dropped far from its pickup spot still idles on the current screen", () => {
  const frames = new Map2dCreatureFrames(), distant = [{ ...mount, x: 500 }];
  frames.update(new Map([["one", { ...player(), vehicleId: undefined, vehiclePropX: 0, vehiclePropZ: 0 }]]), 0.1, 0, true, false);
  assert.ok(frames.idleChanged(distant, projection, 0, true));
  assert.ok(frames.idleChanged(distant, projection, 850, true));
});

test("aircraft takeoff, landing and the 2D seated pilot share finite sampled altitude", () => {
  const frames=new Map2dCreatureFrames(), rider={...player(),vehicleId:"aircraft-helicopter"}, players=new Map([["pilot",rider]]);
  frames.update(players,.1,0,true,false);
  rider.z+=.2;
  frames.update(players,.1,100,true,false);
  assert.ok((rider.creatureFrame?.flight ?? 0)>0 && rider.creatureFrame!.flight!<.3);
  const moved={...mount,asset:rider.vehicleId,z:rider.z};
  assert.deepEqual(creatureFrameOf(frames.props([moved],[moved],100,true,false)[0]!),rider.creatureFrame);
  const height=rider.creatureFrame!.flight!;
  frames.update(players,.1,200,true,false);
  assert.ok((rider.creatureFrame?.flight ?? 0)<height);
  frames.update(players,.1,300,true,true);
  assert.equal(rider.creatureFrame?.flight,undefined);
});

test("parked cars and motorcycles do not schedule idle redraws", () => {
  const frames=new Map2dCreatureFrames(), saved=[{...mount,asset:"car-city-compact"},{...mount,id:"bike",asset:"bike-dirt"}];
  assert.equal(frames.idleChanged(saved,projection,0,true),true);
  for(const nowMs of [1000,2000,4000])assert.equal(frames.idleChanged(saved,projection,nowMs,true),false);
});
