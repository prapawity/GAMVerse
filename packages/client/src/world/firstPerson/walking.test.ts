import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayout } from "@gammyverse/shared";
import { fovForShape, easeLookFov, LOOK_ZOOM_FOV_DEG, nextLookZoom } from "./lookZoom";
import { sightWalls, type SightWall } from "./sightLines";
import { CALM_WALK_SHARE, stepWalk, type WalkPace } from "./walkPace";
import { WalkingWay } from "./walkingWay";
import { BEHIND_ROOM_M, freeWayM, LEAST_ROOM_M, lookDownRad, NEAR_WALL_DOWN_RAD, roomBefore, RoomBeforeWalls } from "./wallRoom";

const FRAME_S = 1 / 60, FRAME_MS = 1000 / 60, FULL_SPEED_M_PER_S = 6, NONE = { right: 0, forward: 0 }, AHEAD = { right: 0, forward: 1 };
const strength = (pace: WalkPace | null) => (pace ? Math.hypot(pace.right, pace.forward) : 0);
/** Holds the keys for a while and gives the way that was asked for, in metres. */
function hold(from: WalkPace | null, held: { right: number; forward: number }, brisk: boolean, seconds: number, startMs: number) {
  let pace = from, metres = 0, fastest = 0, nowMs = startMs;
  for (; nowMs < startMs + seconds * 1000; nowMs += FRAME_MS) { pace = stepWalk(pace, held, brisk, nowMs); metres += strength(pace) * FULL_SPEED_M_PER_S * FRAME_S; fastest = Math.max(fastest, strength(pace)); }
  return { pace, metres, fastest, nowMs };
}

test("one walks at a calm pace, and a short press is one small step", () => {
  const long = hold(null, AHEAD, false, 2, 0);
  assert.ok(Math.abs(strength(long.pace) - CALM_WALK_SHARE) < 1e-9);
  assert.ok(FULL_SPEED_M_PER_S * CALM_WALK_SHARE > 2 && FULL_SPEED_M_PER_S * CALM_WALK_SHARE < 3, "metres per second");
  const tap = hold(null, AHEAD, false, 0.1, 0), rest = hold(tap.pace, NONE, false, 1, tap.nowMs);
  assert.ok(tap.metres + rest.metres > 0.03 && tap.metres + rest.metres < 0.3, `${tap.metres + rest.metres} m`);
  assert.equal(rest.pace, null, "and then one stands");
});

test("a walk starts softly, releases immediately, and never asks for more than the full pace", () => {
  assert.ok(strength(stepWalk(null, AHEAD, false, 0)) < CALM_WALK_SHARE * 0.6, "no jolt");
  const brisk = hold(null, { right: 1, forward: 1 }, true, 1, 0);
  assert.ok(brisk.fastest <= 1 + 1e-9 && Math.abs(strength(brisk.pace) - 1) < 1e-9);
  const stop = hold(brisk.pace, NONE, false, 0.05, brisk.nowMs);
  assert.equal(stop.pace, null, "releasing the final direction stops immediately");
  assert.equal(hold(brisk.pace, NONE, false, 0.5, brisk.nowMs).pace, null);
  assert.ok(strength(stepWalk(stop.pace, AHEAD, false, stop.nowMs + 60_000)) <= 1, "a long pause is no long step");
});

/** Walks along a way in the world and gives every wish to turn. */
function walkAlong(way: WalkingWay, { x: vx, z: vz }: { x: number; z: number }, seconds: number, yawRad: number, keysHeld = false, from = { x: 0, z: 0 }) {
  const wishes: (number | null)[] = [], place = { ...from };
  for (let t = 0; t < seconds; t += FRAME_S) { wishes.push(way.step(place, keysHeld, yawRad, FRAME_S)); place.x += vx * FRAME_S; place.z += vz * FRAME_S; }
  return { wishes, place };
}

test("while the office walks somebody, the look turns into the way", () => {
  const way = new WalkingWay(), { wishes, place } = walkAlong(way, { x: 6, z: 0 }, 1.5, 0), last = wishes.at(-1);
  assert.ok(last !== null && last !== undefined && Math.abs(-Math.sin(last) - 1) < 0.01, "looks east while walking east");
  assert.equal(wishes[0], null);
  assert.equal(walkAlong(way, { x: 6, z: 0 }, 0.2, last!, false, place).wishes.at(-1), null, "already there");
});

test("own steps, a teleport and a turn by hand leave the look alone", () => {
  assert.ok(walkAlong(new WalkingWay(), { x: 6, z: 0 }, 1.5, 0, true).wishes.every((wish) => wish === null), "side steps with the keys do not turn");
  const way = new WalkingWay(), first = walkAlong(way, { x: 6, z: 0 }, 1, 0);
  way.leaveAlone();
  const byHand = walkAlong(way, { x: 6, z: 0 }, 1, 0, false, first.place);
  assert.ok(byHand.wishes.every((wish) => wish === null));
  const stand = walkAlong(way, { x: 0, z: 0 }, 1, 0, false, byHand.place), next = walkAlong(way, { x: 6, z: 0 }, 1, 0, false, stand.place);
  assert.ok(next.wishes.some((wish) => wish !== null), "the next walk turns again");
  const jump = new WalkingWay();
  jump.step({ x: 0, z: 0 }, false, 0, FRAME_S);
  for (let i = 0; i < 60; i += 1) assert.equal(jump.step({ x: 50, z: 0 }, false, 0, FRAME_S), null, "a new place is no walk");
});

const wallNorth: SightWall = { left: -10, right: 10, top: -0.6, bottom: -0.4 }, wallSouth: SightWall = { left: -10, right: 10, top: 0.5, bottom: 0.7 };

test("in front of a wall the eyes step back until the floor is in the picture, and never through the wall behind", () => {
  assert.ok(Math.abs(freeWayM({ x: 0, z: 0 }, 0, [wallNorth]) - 0.4) < 1e-9);
  assert.equal(freeWayM({ x: 0, z: 0 }, Math.PI, [wallNorth]), 8);
  const wide = roomBefore({ x: 0, z: 0 }, 0, [wallNorth]);
  assert.ok(0.4 + wide.backM >= LEAST_ROOM_M && wide.near > 0.7, `${wide.backM} m`);
  assert.deepEqual(roomBefore({ x: 0, z: 0 }, 0, []), { backM: 0, near: 0 });
  const narrow = roomBefore({ x: 0, z: 0 }, 0, [wallNorth, wallSouth]);
  assert.ok(Math.abs(narrow.backM - (0.5 - BEHIND_ROOM_M)) < 1e-9 && narrow.near > 0.7);
});

test("stepping back is calm, but turning round never leaves the eyes in a wall", () => {
  const layout = { walls: [{ id: "n", x: 0, z: -0.5, length: 20, thickness: 0.2, height: 2.6, axis: "horizontal" }, { id: "s", x: 0, z: 3, length: 20, thickness: 0.2, height: 2.6, axis: "horizontal" }], doors: [], props: [], zones: [] } as unknown as RoomLayout;
  assert.equal(sightWalls(layout).length, 2);
  const room = new RoomBeforeWalls(layout);
  assert.equal(room.step({ x: 0, z: 1 }, Math.PI / 2, FRAME_S).backM, 0, "along the walls there is room");
  const first = room.step({ x: 0, z: 0 }, 0, FRAME_S).backM;
  let last = first;
  for (let i = 0; i < 120; i += 1) last = room.step({ x: 0, z: 0 }, 0, FRAME_S).backM;
  assert.ok(first < last * 0.2 && last > 0.4, `${first} ${last}`);
  assert.ok(room.step({ x: 0, z: 0 }, Math.PI, FRAME_S).backM <= 0.4 - BEHIND_ROOM_M + 1e-9, "now the near wall is behind");
});

test("the look goes down in front of a wall, unless one looks up or down by oneself", () => {
  assert.ok(Math.abs(lookDownRad(1, 0) - NEAR_WALL_DOWN_RAD) < 1e-9);
  assert.equal(lookDownRad(0, 0), 0);
  assert.equal(lookDownRad(1, 0.6), 0);
});

test("the picture comes nearer in two calm steps and goes back again", () => {
  assert.equal(LOOK_ZOOM_FOV_DEG.length, 3);
  assert.deepEqual([nextLookZoom(0, -1), nextLookZoom(0, 1), nextLookZoom(2, 1)], [0, 1, 2]);
  let fov = easeLookFov(null, 0, FRAME_S);
  assert.equal(fov, LOOK_ZOOM_FOV_DEG[0]);
  const first = easeLookFov(fov, 2, FRAME_S);
  assert.ok(fov - first < 4, "no jolt");
  for (let i = 0; i < 120; i += 1) fov = easeLookFov(fov, 2, FRAME_S);
  assert.equal(fov, LOOK_ZOOM_FOV_DEG[2]);
  assert.equal(easeLookFov(fov, 0, FRAME_S, true), LOOK_ZOOM_FOV_DEG[0], "at once with less motion");
});

test("a telephone held upright still shows a room from side to side", () => {
  const across = (fov: number, aspect: number) => (Math.atan(Math.tan((fov * Math.PI) / 360) * aspect) * 360) / Math.PI;
  assert.equal(fovForShape(60, 1.6), 60, "a wide picture stays");
  const phone = fovForShape(60, 390 / 844);
  assert.ok(phone > 65 && phone < 80 && across(phone, 390 / 844) > across(60, 390 / 844) + 5, `${phone}`);
  assert.ok(fovForShape(38, 390 / 844) < phone, "and comes nearer as well");
});
