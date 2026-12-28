import assert from "node:assert/strict";
import test from "node:test";
import { groundHeight, type RoomLayoutFloor } from "@gammyverse/shared";
import { behindHills, hiddenAreas, type StandingThing } from "./map2dHills";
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

/** The highest place, in metres as drawn, from which a hill hides somebody at (x, z), at `aside` metres from their middle; null when nothing is hidden there. */
function hiddenFrom(floors: readonly RoomLayoutFloor[], x: number, z: number, aside = 0): number | null {
  const height = groundHeight({ dimensions: { width: 40, depth: 40 }, ground: { look: "grass" }, floors: [...floors] }), person: StandingThing = { x, z, halfWidthM: 0.4, halfDepthM: 0 };
  const rows = hiddenAreas(floors, height, person).map(({ left, tops }) => tops[Math.floor((x + aside) * 32) - left] ?? Infinity);
  const top = Math.min(...rows);
  return Number.isFinite(top) ? top / 32 : null;
}

test("a hill hides the feet of whoever stands close behind it, and nobody else", () => {
  assert.equal(hiddenFrom([HILL], 0, -3.2), -3 - 0.75, "from the upper edge of the hill as it is drawn");
  assert.equal(hiddenFrom([HILL], 5.2, -3.2, -0.3), -3.75, "also the shoulder of somebody at its corner");
  for (const [x, z] of [[0, 0], [0, 4], [0, -9], [9, -3.2], [5.2, 0]] as const) assert.equal(hiddenFrom([HILL], x, z, x > 5 ? -0.3 : 0), null, `${x}, ${z}`);
});

test("steps hide only what their height at that place hides, whichever way they climb", () => {
  const steps = (side: NonNullable<RoomLayoutFloor["steps"]>): RoomLayoutFloor[] => [{ id: "steps", x: 0, z: 0, width: 2, depth: 2, look: "slabs", rise: 1, steps: side }];
  assert.equal(hiddenFrom(steps("south"), 0, -1.1), null, "the first tread is only 16 cm high");
  assert.ok(hiddenFrom(steps("north"), 0, -1.1)! < -1.7, "from behind they are as high as a hill");
  for (const [side, low, high] of [["east", -0.9, 0.9], ["west", 0.9, -0.9]] as const) {
    assert.equal(hiddenFrom(steps(side), 0, -1.1, low), null);
    assert.ok(hiddenFrom(steps(side), 0, -1.1, high)! < -1.7);
    assert.ok(hiddenFrom(steps(side), 0, -1.1, 0)! > hiddenFrom(steps(side), 0, -1.1, high)! + 0.2, "in the middle half as much");
  }
  const carved = [HILL, { id: "steps", x: 0, z: -2.25, width: 2, depth: 1.5, look: "slabs", rise: 1, steps: "south" } as RoomLayoutFloor];
  assert.equal(hiddenFrom(carved, 0, -3.1), null, "steps cut into a hill");
  assert.equal(hiddenFrom(carved, 0, -3.1, 1.1), -3.75, "beside them the hill goes on");
});

test("a round hill hides less where its edge turns away", () => {
  const round: RoomLayoutFloor[] = [{ id: "round", x: 0, z: 0, width: 8, depth: 8, look: "grass", shape: "round", rise: 1 }], edge = (x: number) => -Math.sqrt(16 - x * x), z = edge(3) - 0.1;
  for (const aside of [0, 0.2, 0.4]) assert.ok(Math.abs(hiddenFrom(round, 3, z, aside)! - (edge(3 + aside) - 0.75)) < 0.12, `${aside} m to the outer side`);
  assert.ok(Math.abs(hiddenFrom(round, 3, z, -0.4)! - (z - 0.75)) < 0.05, "on the inner side the hill is beside the person, so it hides from the ground they stand on");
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

test("what a hill hides of a thing that stays in its place is worked out once, and of a person in every frame", () => {
  let asked = 0;
  const floors = [HILL], p = { ...view, heightAt: (x: number, z: number) => { asked += 1; return heightAt(x, z); } }, ctx = new Proxy({} as CanvasRenderingContext2D, { get: () => () => undefined, set: () => true });
  const tree = {}, place = { x: 0, z: -3.2, halfWidthM: 0.5, halfDepthM: 0 }, questions = (fixed?: object) => { const before = asked; behindHills(p, floors)(place, fixed)(() => {})(ctx, p); return asked - before; };
  questions();
  assert.ok(questions(tree) > 0);
  assert.equal(questions(tree), 0);
  assert.ok(questions() > 0);
});
