import assert from "node:assert/strict";
import test from "node:test";
import { contrastRgb, hexRgb } from "../voxelArt/artColour.js";
import { ArtGrid } from "../voxelArt/artGrid.js";
import { bakeSprite } from "../voxelArt/spriteBake.js";
import { readRoomLayout, ROOM_WALL_FINISHES, type RoomLayout } from "../index.js";
import { FLOOR_LOOKS, type FloorLookId } from "./floorLooks.js";
import { GROUND_TILE_PX, paintGroundOverview, paintGroundTile } from "./groundPainter.js";
import { planGround } from "./groundPlan.js";
import { campusWorldFromConfig, isPositionWalkable } from "../index.js";
import { floorBlockers } from "./floorBlockers.js";
import { lightPoolOf } from "./lightPool.js";
import { SEE_THROUGH, WALL_LOOKS, WALL_REPEAT_PX } from "./wallLooks.js";
import { doorLeaves, wallPieces } from "./wallPieces.js";

const PX_PER_M = 32;
const map = (part: Partial<RoomLayout>): RoomLayout => ({ version: 1, dimensions: { width: 40, depth: 40 }, ground: { look: "grass" }, props: [], zones: [], walls: [], doors: [], ...part });
const wall = (part: object) => ({ id: "w", axis: "horizontal" as const, x: 0, z: 0, length: 10, thickness: 0.1875, height: 2.5, ...part });
/** Colour of the ground at a point in metres from the middle of the 40 × 40 m map. */
function groundAt(layout: RoomLayout, x: number, z: number) {
  const px = Math.floor((x + 20) * PX_PER_M), py = Math.floor((z + 20) * PX_PER_M), size = GROUND_TILE_PX;
  return paintGroundTile(planGround(layout), Math.floor(px / size), Math.floor(py / size))[(py % size) * size + (px % size)]!;
}
/** The look by itself, as the ground of a map paints it at this place. */
const plain = (look: FloorLookId, x: number, z: number) => planGround(map({ ground: { look } })).ground(Math.floor((x + 20) * PX_PER_M), Math.floor((z + 20) * PX_PER_M));

test("every floor paints whole colours on the whole map and has both names", () => {
  for (const [id, look] of Object.entries(FLOOR_LOOKS)) {
    const paint = look.paint(hexRgb(look.colour));
    for (let i = 0; i < 4000; i += 1) { const colour = paint((i * 37) % 3200, (i * 91) % 2600); assert.ok(Number.isInteger(colour) && colour >= 0 && colour <= 0xffffff, `${id}: ${colour}`); }
    assert.match(look.name.th, /[\u0E00-\u0E7F]/, id);
  }
});

test("floors are calm: hardly a pixel is far from the floor's own light, so people and furniture stand out", () => {
  const light = (c: number) => (0.299 * ((c >> 16) & 255) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255)) / 255;
  for (const [id, look] of Object.entries(FLOOR_LOOKS)) {
    if (look.blocks) continue;
    const paint = look.paint(hexRgb(look.colour)), values = Array.from({ length: 9000 }, (_, i) => light(paint((i * 37) % 512, (i * 91) % 512)));
    const middle = values.reduce((sum, value) => sum + value, 0) / values.length, spread = Math.sqrt(values.reduce((sum, value) => sum + (value - middle) ** 2, 0) / values.length);
    assert.ok(spread < 0.06, `${id}: ${spread.toFixed(3)}`);
  }
});

test("floors lie over the ground, the last one on top, and round floors have no corners", () => {
  const layout = map({ floors: [{ id: "a", x: 0, z: 0, width: 8, depth: 8, look: "planks" }, { id: "b", x: 0, z: 0, width: 4, depth: 4, look: "tiles", shape: "round" }] });
  assert.equal(groundAt(layout, 0, 0), plain("tiles", 0, 0));
  assert.equal(groundAt(layout, 1.9, 1.9), plain("planks", 1.9, 1.9), "corner of the round floor");
  assert.equal(groundAt(layout, 3.5, 0), plain("planks", 3.5, 0));
  assert.equal(groundAt(layout, 6, 0), plain("grass", 6, 0));
});

test("neighbouring tiles fit together, also across a floor edge", () => {
  // The floor reaches from tile (1, 2) into tile (2, 2) and beyond both on the south side.
  const plan = planGround(map({ floors: [{ id: "a", x: 0.3, z: 0.7, width: 11, depth: 9, look: "carpet" }] })), floor = plan.floors[0]!;
  const size = GROUND_TILE_PX, west = paintGroundTile(plan, 1, 2), east = paintGroundTile(plan, 2, 2);
  for (let y = floor.top; y < 3 * size; y += 1) {
    const row = (y - 2 * size) * size;
    assert.equal(west[row + size - 1], floor.paint(2 * size - 1, y));
    assert.equal(east[row], floor.paint(2 * size, y));
  }
  assert.equal(west[(floor.top - 1 - 2 * size) * size + size - 1], plan.ground(2 * size - 1, floor.top - 1));
});

test("paths that touch or cross grow no grass between them", () => {
  const path = (id: string, x: number, z: number, width: number, depth: number) => ({ id, x, z, width, depth, look: "paving" as const });
  const touching = map({ floors: [path("a", -3, 0, 6, 3), path("b", 3, 0, 6, 3)] });
  for (let dx = -6; dx < 6; dx += 1) assert.equal(groundAt(touching, dx / PX_PER_M, 0), plain("paving", dx / PX_PER_M, 0), `seam at ${dx}`);
  const crossing = map({ floors: [path("a", 0, 0, 12, 3), path("b", 0, 0, 3, 12)] });
  for (let dz = -6; dz < 6; dz += 1) assert.equal(groundAt(crossing, 0, 1.5 + dz / PX_PER_M), plain("paving", 0, 1.5 + dz / PX_PER_M), `crossing at ${dz}`);
  // The outer edge is overgrown somewhere.
  const edge = Array.from({ length: 64 }, (_, i) => groundAt(touching, -2 + i / PX_PER_M, 1.5 - 1 / PX_PER_M) === plain("paving", -2 + i / PX_PER_M, 1.5 - 1 / PX_PER_M));
  assert.ok(edge.includes(false));
});

test("the ground goes on outside of the map", () => {
  const plan = planGround(map({ ground: { look: "paving" } })), outside = paintGroundTile(plan, -1, -2);
  for (let i = 0; i < outside.length; i += 97) assert.equal(outside[i], plan.ground((i % GROUND_TILE_PX) - GROUND_TILE_PX, Math.floor(i / GROUND_TILE_PX) - 2 * GROUND_TILE_PX));
  assert.ok(new Set(outside).size > 8, "with its pattern");
});

test("lamps throw a round pool, windows a slanted patch in front of the wall, and other things nothing", () => {
  const lamp = lightPoolOf({ category: "lighting", size: [16, 48, 16], light: { radiusM: 2, colour: 0xffd28a } })!;
  assert.deepEqual([lamp.width, lamp.originX], [128, 64]);
  assert.ok(lamp.alpha[lamp.originY * lamp.width + lamp.originX]! > lamp.alpha[lamp.originY * lamp.width + 6]!, "brighter in the middle");
  assert.equal(lamp.alpha[0], 0, "nothing in the corner");
  const sun = lightPoolOf({ category: "windows", size: [72, 40, 4], wall: 24 })!;
  assert.ok(sun.originY < 0, "it starts in front of the wall");
  assert.ok(sun.alpha.some((alpha) => alpha > 0.2));
  assert.equal(lightPoolOf({ category: "seating", size: [20, 30, 20] }), null);
});

test("walls darken the floor beside them, but not in a doorway", () => {
  const layout = map({ ground: { look: "concrete" }, walls: [wall({})], doors: [{ id: "d", wallId: "w", offset: 0, width: 1.5, kind: "opening" }] });
  const below = 0.1875 / 2 + 0.05;
  assert.notEqual(groundAt(layout, 3, below), plain("concrete", 3, below));
  assert.equal(groundAt(layout, 0, below), plain("concrete", 0, below));
  assert.equal(groundAt(layout, 3, 1), plain("concrete", 3, 1));
});

test("the small picture of the map has the colours of the large one", () => {
  const { width, height, pixels } = paintGroundOverview(planGround(map({ floors: [{ id: "a", x: 10, z: 0, width: 20, depth: 40, look: "water" }] })), 4);
  assert.deepEqual([width, height], [160, 160]);
  const rows = paintGroundOverview(planGround(map({ floors: [{ id: "a", x: 10, z: 0, width: 20, depth: 40, look: "water" }] })), 4, 80, 82);
  assert.deepEqual([...rows.pixels], [...pixels.slice(80 * width, 82 * width)], "a part equals the same rows of the whole");
  const west = pixels[80 * width + 20]!, east = pixels[80 * width + 140]!;
  assert.ok(((west >> 8) & 255) > (west & 255), "grass is green");
  assert.ok((east & 255) > (east >> 16), "water is blue");
});

test("every wall finish has a look that repeats without a seam and fills its whole height", () => {
  assert.deepEqual(Object.keys(WALL_LOOKS).sort(), [...ROOM_WALL_FINISHES].sort());
  for (const finish of ROOM_WALL_FINISHES) {
    const look = WALL_LOOKS[finish], paint = look.paint(hexRgb(look.colour));
    let open = 0;
    for (let v = 0; v < 80; v += 1) for (let u = 0; u < WALL_REPEAT_PX; u += 1) {
      const colour = paint(u, v, 80);
      assert.equal(paint(u + WALL_REPEAT_PX, v, 80), colour, `${finish} repeats at ${u},${v}`);
      if (colour === SEE_THROUGH) open += 1;
      else assert.ok(Number.isInteger(colour) && colour >= 0, `${finish} ${u},${v}`);
    }
    assert.equal(open > 0, Boolean(look.glass), finish);
  }
});

test("walls become solid pieces with posts at the doorway, and both sides can look different", () => {
  const layout = map({ walls: [wall({ finish: "plaster", back: { finish: "siding", color: "#aabbcc" } })], doors: [{ id: "d", wallId: "w", offset: 1, width: 2, kind: "door", leaves: 2 }] });
  const pieces = wallPieces(layout), solid = pieces.filter((piece) => !piece.post);
  assert.deepEqual(solid.map((piece) => [piece.x - piece.length / 2, piece.x + piece.length / 2]), [[-5, 0], [2, 5]]);
  assert.equal(pieces.length - solid.length, 2);
  assert.deepEqual(solid[0]!.back, { finish: "siding", colour: 0xaabbcc });
  assert.equal(solid[0]!.front.finish, "plaster");
  const leaves = doorLeaves(layout);
  assert.deepEqual(leaves.map((leaf) => leaf.direction), [1, -1]);
  assert.ok(leaves[0]!.hingeX > 0 && leaves[1]!.hingeX < 2);
  assert.ok(Math.abs(leaves[0]!.hingeX + leaves[0]!.width - (leaves[1]!.hingeX - leaves[1]!.width)) < 0.05, "closed leaves meet in the middle");
});

test("a stored map keeps its floors, ground and wall backs, and drops malformed ones", () => {
  const floor = { id: "a", x: 1, z: 2, width: 3, depth: 4, look: "tatami", color: "#abcdef", shape: "round" };
  const layout = readRoomLayout({ layout: {
    ground: { look: "sand", color: "red" }, floors: [floor, { ...floor, id: "b", look: "lava" }, { ...floor, id: "c", width: 0 }, null],
    walls: [wall({ finish: "glass", back: { finish: "brick" } }), wall({ id: "w2", back: { finish: "gold" } })],
  } });
  assert.deepEqual(layout.ground, { look: "sand" });
  assert.deepEqual(layout.floors, [floor]);
  assert.deepEqual(layout.walls.map((item) => item.back), [{ finish: "brick" }, undefined]);
  assert.equal("ground" in readRoomLayout({ layout: {} }), false);
});

test("nobody walks on water, but everybody walks over a bridge", () => {
  const water = { id: "pond", x: 0, z: 0, width: 12, depth: 8, look: "water" as const }, bridge = { id: "bridge", x: 0, z: 0, width: 2, depth: 10, look: "deck" as const };
  const layout = (floors: object[]) => campusWorldFromConfig({ version: 1, layout: { version: 1, props: [], zones: [], walls: [], doors: [], dimensions: { width: 60, depth: 60 }, floors } });
  assert.equal(isPositionWalkable({ x: 0, z: 0 }, layout([water])), false, "in the pond");
  assert.equal(isPositionWalkable({ x: 0, z: 5 }, layout([water])), true, "on the shore");
  for (const z of [-4, 0, 4]) assert.equal(isPositionWalkable({ x: 0, z }, layout([water, bridge])), true, "on the bridge");
  assert.equal(isPositionWalkable({ x: 3, z: 0 }, layout([water, bridge])), false, "beside the bridge");
  assert.equal(isPositionWalkable({ x: 0, z: 0 }, layout([bridge, water])), false, "a bridge under the water does not help");
});

test("a round pond leaves its corners dry", () => {
  const blockers = floorBlockers([{ id: "pond", x: 5, z: 5, width: 10, depth: 10, look: "water", shape: "round" }]);
  const wet = (x: number, z: number) => blockers.some((blocker) => Math.abs(x - blocker.x) < blocker.width / 2 && Math.abs(z - blocker.z) < blocker.depth / 2);
  assert.ok(wet(5, 5.1) && wet(9.4, 5.1) && wet(5, 0.8));
  assert.ok(!wet(0.6, 0.6) && !wet(9.4, 9.4));
  assert.deepEqual(floorBlockers([{ id: "lawn", x: 0, z: 0, width: 4, depth: 4, look: "grass" }]), []);
});

test("the dark outline of people and things stands out from every floor", () => {
  const TROUSERS = 0x3c4270, { pixels, width, height } = bakeSprite(new ArtGrid(8, 8, 8).box(0, 0, 0, 8, 8, 8, TROUSERS)), row = Math.floor(height / 2) * width;
  const outline = pixels.subarray(row, row + width).find(Boolean)! & 0xffffff;
  for (const [id, { colour }] of Object.entries(FLOOR_LOOKS)) assert.ok(contrastRgb(outline, hexRgb(colour)) >= 3, `${id}: ${contrastRgb(outline, hexRgb(colour)).toFixed(2)}`);
});
