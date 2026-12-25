import assert from "node:assert/strict";
import test from "node:test";
import { campusWorldFromConfig, isPositionWalkable, readRoomLayout, type RoomLayout, type RoomLayoutFloor } from "../index.js";
import { ART_VOXELS_PER_M } from "../voxelArt/artGrid.js";
import { GROUND_TILE_PX, paintGroundSide, paintGroundTile } from "./groundPainter.js";
import { FLOOR_LOOKS, type FloorLookId } from "./floorLooks.js";
import { BULGE_PX, changesHeight, groundHeight, planGround } from "./groundPlan.js";
import { groundRelief } from "./groundRelief.js";
import { levelBlockers, MAX_STEP_M } from "./levelBlockers.js";
import { MAX_FLOOR_RISE_M } from "./readSurfaces.js";

const SIZE_M = 40;
const floor = (id: string, x: number, z: number, width: number, depth: number, look: RoomLayoutFloor["look"], part: Partial<RoomLayoutFloor> = {}): RoomLayoutFloor => ({ id, x, z, width, depth, look, ...part });
const FENCE = { id: "fence", axis: "horizontal" as const, x: 0, z: -19, length: 4, thickness: 0.2, height: 1 };
const garden = (floors: RoomLayoutFloor[]): RoomLayout => ({ version: 1, dimensions: { width: SIZE_M, depth: SIZE_M }, ground: { look: "grass" }, props: [], zones: [], walls: [FENCE], doors: [], floors });
const HILL = floor("hill", 0, 0, 10, 6, "grass", { rise: 1 }), STEPS = floor("steps", 0, 3.75, 2, 1.5, "slabs", { rise: 1, steps: "north" });
const EVERYTHING = garden([
  floor("path", 0, -12, 30, 2, "paving"), floor("pond", -10, 10, 7, 6, "water", { shape: "round" }), floor("pond2", -10, 14, 5, 4, "water"), floor("bridge", -10, 10, 1.5, 7, "deck"), floor("rug", -10, 10, 1, 2, "plush"),
  HILL, STEPS, floor("stage", 12, 10, 5, 4, "slabs", { rise: 0.6, shape: "round" }), floor("side", 12, 0, 1.5, 2, "slabs", { rise: 0.8, steps: "east" }), floor("road", 12, -6, 6, 6, "asphalt"), floor("mat", 12, -6, 2, 2, "carpet"),
]);

test("a map keeps heights and steps within what people can see and climb, and drops nonsense", () => {
  const read = readRoomLayout({ layout: { ...garden([]), floors: [HILL, STEPS, { ...HILL, id: "tower", rise: 99 }, { ...HILL, id: "odd", rise: "high", steps: "up" }, { ...STEPS, id: "second", from: 0.5 }] } }).floors!;
  assert.deepEqual(read.map(({ rise, steps, from }) => [rise, steps, from]), [[1, undefined, undefined], [1, "north", undefined], [MAX_FLOOR_RISE_M, undefined, undefined], [undefined, undefined, undefined], [1, "north", 0.5]]);
});

test("the ground is as high as the floor on top of it, and steps climb evenly", () => {
  const at = groundHeight(EVERYTHING);
  assert.equal(at(-4, 0), 1, "on the hill");
  assert.equal(at(-4, 3.5), 0, "in front of it");
  const climb = Array.from({ length: 16 }, (_, i) => at(0, 4.45 - i * 0.095));
  assert.ok(climb.every((height, i) => i === 0 || (height >= climb[i - 1]! && height - climb[i - 1]! <= MAX_STEP_M)), climb.join(" "));
  assert.ok(climb[0]! > 0 && climb[0]! <= MAX_STEP_M && climb.at(-1) === 1);
  assert.ok(at(-12.5, 10) < 0, "water lies lower");
  assert.ok(at(-10, 12.5) > 0.1, "a bridge stands above the water instead of lying on its bottom");
  assert.ok(at(-10, 10) > at(-10, 12.5), "a rug on the bridge lies on the boards");
  assert.equal(at(0, -12), 0, "a path has a painted edge, not a real one");
  assert.equal(groundHeight(garden([]))(3, 3), 0);
  assert.equal(groundHeight({ ...EVERYTHING, ground: undefined })(-4, 0), 0, "older maps stay flat");
});

test("exactly the floors that lie higher or lower than the ground are said to change it", () => {
  for (const look of Object.keys(FLOOR_LOOKS) as FloorLookId[]) {
    const layout = garden([floor("one", 0, 0, 6, 6, look)]), at = groundHeight(layout);
    assert.equal(changesHeight(layout.floors![0]!), at(0, 0) !== 0 || at(-2.95, 0) !== 0, look);
  }
  assert.ok(changesHeight(floor("raised", 0, 0, 6, 6, "parquet", { rise: 0.5 })));
});

test("the pieces for 3D cover the map once, at the height one stands on, and every difference has a side", () => {
  const plan = planGround(EVERYTHING), { tops, sides } = groundRelief(plan), at = groundHeight(EVERYTHING), width = plan.widthPx;
  const level = new Int16Array(width * plan.depthPx).fill(-999);
  for (const { left, right, top, bottom, level: height } of tops) for (let y = top; y < bottom; y += 1) for (let x = left; x < right; x += 1) { assert.equal(level[y * width + x], -999, "no two pieces in one place"); level[y * width + x] = height; }
  assert.ok(!level.includes(-999), "no holes");
  // The front of a hill bulges in the picture; people in front of it still stand on the low ground.
  const inBulge = (x: number, y: number) => plan.floors.some((hill) => hill.bulges && x >= hill.left && x < hill.right && y >= hill.bottom && y < hill.bottom + BULGE_PX);
  for (let i = 0; i < 20000; i += 1) {
    const x = (i * 7919) % width, y = (i * 104729) % plan.depthPx;
    if (inBulge(x, y)) continue;
    assert.ok(Math.abs(level[y * width + x]! / ART_VOXELS_PER_M - at((x + 0.5) / ART_VOXELS_PER_M - SIZE_M / 2, (y + 0.5) / ART_VOXELS_PER_M - SIZE_M / 2)) < 1e-6, `${x}, ${y}`);
  }
  // Both ways of measuring the upright ground must agree: side by side pixels, and the sides that are drawn.
  let differences = 0;
  for (let y = 0; y < plan.depthPx; y += 1) for (let x = 0; x < width; x += 1) {
    const here = level[y * width + x]!;
    if (x + 1 < width) differences += Math.abs(here - level[y * width + x + 1]!);
    if (y + 1 < plan.depthPx) differences += Math.abs(here - level[(y + 1) * width + x]!);
  }
  assert.equal(sides.reduce((sum, side) => sum + (side.to - side.from) * (side.high - side.low), 0), differences);
  assert.deepEqual(groundRelief(planGround(garden([floor("path", 0, 0, 8, 2, "paving")]))).sides, [], "a flat map is one piece");
});

test("people go up a hill by its steps and nowhere else", () => {
  const world = campusWorldFromConfig({ layout: garden([HILL, STEPS]) }), walk = (fromX: number, fromZ: number, toX: number, toZ: number) => {
    for (let i = 0; i <= 200; i += 1) if (!isPositionWalkable({ x: fromX + ((toX - fromX) * i) / 200, z: fromZ + ((toZ - fromZ) * i) / 200 }, world)) return false;
    return true;
  };
  assert.ok(walk(0, 7, 0, 0), "up the steps");
  assert.ok(walk(-4, 0, 4, 0), "about on the hill");
  for (const [x, z, toX, toZ] of [[-4, 7, -4, 0], [-9, 0, 0, 0], [9, 0, 0, 0], [0, -7, 0, 0]] as const) assert.ok(!walk(x, z, toX, toZ), `no way from ${x}, ${z}`);
  assert.equal(levelBlockers(garden([HILL])).length, 4, "one line for each side of a hill");
  assert.deepEqual(levelBlockers(garden([floor("deck", 0, 0, 6, 4, "deck"), floor("path", 0, 4, 6, 2, "paving")])), [], "a deck is one easy step");
});

test("on the map one sees the front of a hill; from above there is only its top", () => {
  const plan = planGround(garden([HILL])), size = GROUND_TILE_PX, px = Math.floor((-3 + SIZE_M / 2) * ART_VOXELS_PER_M), front = plan.floors[0]!.bottom;
  const at = (view: "map" | "above", y: number) => paintGroundTile(plan, Math.floor(px / size), Math.floor(y / size), view)[(y % size) * size + (px % size)]!;
  const green = (colour: number) => ((colour >> 8) & 255) > (colour >> 16);
  assert.ok(!green(at("map", front - 8)), "soil below the edge");
  assert.ok(green(at("above", front - 8)), "grass up to the edge");
  assert.ok(green(at("map", front - 60)));
  const side = paintGroundSide(plan, 0, 64, 32);
  assert.ok(green(side[5]!) && !green(side[20 * 64 + 5]!), "grass hangs over the soil");
});
