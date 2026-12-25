import assert from "node:assert/strict";
import test from "node:test";
import { groundHeight, type RoomLayoutFloor } from "@gammyverse/shared";
import { hillCovers } from "./map2dHillCover";
import { Map2dPlayerFrames } from "./map2dPlayerFrames";
import type { Map2dPlayer } from "./map2dAvatarVisual";
import { onLevelOf, screenToGround, worldToScreen, type Map2dProjection } from "./map2dProjection";

const HILL: RoomLayoutFloor = { id: "hill", x: 0, z: 0, width: 10, depth: 6, look: "grass", rise: 1 };
const heightAt = groundHeight({ dimensions: { width: 40, depth: 40 }, ground: { look: "grass" }, floors: [HILL] });
const view: Map2dProjection = { center: { x: 0, z: 0 }, pxPerM: 48, widthPx: 1200, heightPx: 800, dpr: 1, heightAt };
const flat = { ...view, heightAt: undefined };

test("what stands on a hill is drawn higher up, and a click finds it again", () => {
  const onHill = { x: 2, z: 1 };
  assert.ok(worldToScreen(view, onHill).y < worldToScreen(flat, onHill).y - 20);
  for (const place of [onHill, { x: -4, z: -2 }, { x: 0, z: 6 }, { x: 8, z: 0 }]) {
    const found = screenToGround(view, worldToScreen(view, place));
    assert.ok(Math.hypot(found.x - place.x, found.z - place.z) < 0.05, `${JSON.stringify(place)} -> ${JSON.stringify(found)}`);
  }
  assert.deepEqual(screenToGround(flat, worldToScreen(flat, onHill)), onHill);
});

test("a wall on the edge of a hill stands on the hill as a whole", () => {
  const wall = { x: 5.02, z: 0 }, level = onLevelOf(view, wall, 0.15);
  assert.equal(level.heightAt!(9, 9), 1);
  assert.equal(onLevelOf(flat, wall, 0.15), flat);
});

test("a hill covers the feet of whoever stands close behind it, and nobody else", () => {
  const person = (x: number, z: number) => ({ x, z, halfWidthM: 0.4, halfDepthM: 0 });
  const [cover, ...more] = hillCovers([HILL], heightAt, [person(0, -3.2)]);
  assert.equal(more.length, 0);
  assert.ok(cover && cover.depth > -3.2 && cover.near === -3 && cover.left < 0 && cover.right > 0);
  for (const [x, z] of [[0, 0], [0, 4], [0, -6], [9, -3.2]] as const) assert.deepEqual(hillCovers([HILL], heightAt, [person(x, z)]), [], `${x}, ${z}`);
});

test("people glide up a step instead of jumping, and then need no more drawing", () => {
  const frames = new Map2dPlayerFrames(), person = (z: number) => new Map([["a", { x: 0, z, rotation: 0, username: "a", displayName: "A", status: "available" } as unknown as Map2dPlayer]]);
  let height = 0;
  const update = (z: number) => frames.update(person(z), "a", 1 / 60, true, () => height);
  update(4);
  assert.equal(frames.players.get("a")!.renderElevationM, undefined);
  height = 0.2;
  update(4);
  const missing = frames.players.get("a")!.renderElevationM!;
  assert.ok(missing < -0.1 && missing > -0.2, `${missing}`);
  for (let i = 0; i < 60; i += 1) update(4);
  assert.equal(frames.players.get("a")!.renderElevationM, undefined);
  assert.equal(update(4), false, "a person at rest causes no new picture");
});
