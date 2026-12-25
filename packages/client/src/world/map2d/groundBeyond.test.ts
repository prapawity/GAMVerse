import assert from "node:assert/strict";
import test from "node:test";
import { planGround } from "@gammyverse/shared";
import { paintGroundJob, type GroundSource } from "../surfaces/groundJobs";
import { stretchesAcross, SURROUNDINGS_M, withSurroundings } from "./groundBeyond";

const map: GroundSource = {
  dimensions: { width: 40, depth: 40 }, ground: { look: "grass" }, walls: [], doors: [],
  floors: [
    { id: "street", x: -5, z: 2, width: 30, depth: 4, look: "paving" }, { id: "yard", x: 5, z: -10, width: 6, depth: 6, look: "sand" },
    { id: "hill", x: 19, z: 12, width: 6, depth: 6, look: "grass", shape: "round", rise: 0.5 }, { id: "stairs", x: 18, z: -3, width: 4, depth: 3, look: "paving", steps: "east", rise: 1 },
  ],
};
const PX_PER_M = 4;
const edges = (floor: { x: number; width: number }) => [floor.x - floor.width / 2, floor.x + floor.width / 2];

test("what reaches the border goes on beyond it, everything else stays as it is", () => {
  const beyond = withSurroundings(map), [street, yard, hill, stairs] = beyond.floors!;
  assert.ok(edges(street!)[0]! < -200, "the street goes on in the west");
  assert.equal(edges(street!)[1], 10, "and ends in the east where it ended");
  assert.deepEqual([street!.z, street!.depth], [2, 4]);
  assert.deepEqual([yard, hill, stairs], map.floors!.slice(1));
  assert.deepEqual(beyond.dimensions, { width: 40 + 2 * SURROUNDINGS_M, depth: 40 + 2 * SURROUNDINGS_M });
  assert.deepEqual(map.dimensions, { width: 40, depth: 40 }, "the map itself is not changed");
});

/** The mean colour of a square of 2 m, whose north-west corner lies at `x`, `z`. */
function meanColour(source: GroundSource, picture: Uint8ClampedArray, x: number, z: number): number[] {
  const { width, depth } = source.dimensions!, left = (x + width / 2) * PX_PER_M, top = (z + depth / 2) * PX_PER_M, side = 2 * PX_PER_M;
  return [0, 1, 2].map((channel) => { let sum = 0; for (let j = 0; j < side; j += 1) for (let i = 0; i < side; i += 1) sum += picture[((top + j) * width * PX_PER_M + left + i) * 4 + channel]!; return sum / side ** 2; });
}

test("every place of the map keeps its ground when the surroundings are painted with it", () => {
  const beyond = withSurroundings(map), paint = (source: GroundSource) => paintGroundJob(planGround(source), "map", { kind: "overview", pxPerM: PX_PER_M }), before = paint(map), after = paint(beyond);
  // The mounds of the meadow may lie elsewhere. They change a colour by up to 26; paving instead of grass changes it by about 110.
  const MOUNDS = 40;
  for (let x = -16; x < 14; x += 2) for (let z = -16; z < 16; z += 2) {
    const a = meanColour(map, before, x, z), b = meanColour(beyond, after, x, z);
    assert.ok(a.every((value, i) => Math.abs(value - b[i]!) < MOUNDS), `${x}, ${z}: ${a.map(Math.round)} became ${b.map(Math.round)}`);
  }
});

test("the pieces cover the whole screen without a gap or an overlap, wherever one looks", () => {
  for (const pxPerM of [6, 11.3, 96]) for (const startPx of [-9000, -500.5, 0, 300, 2500]) {
    const pieces = stretchesAcross(startPx, 120, pxPerM, 1600).sort((a, b) => a.startPx - b.startPx), label = `${pxPerM} px/m from ${startPx}`;
    assert.ok(pieces[0]!.startPx <= 0 && pieces.at(-1)!.endPx >= 1600, label);
    pieces.slice(1).forEach((piece, i) => assert.ok(Math.abs(piece.startPx - pieces[i]!.endPx) < 1e-6, label));
    for (const { from, to, startPx: a, endPx: b } of pieces) assert.ok(Math.abs((to - from) * 120 * pxPerM - (b - a)) < 1e-6, `${label}: stretched`);
    assert.ok(pieces.length <= 14, `${label}: ${pieces.length} pieces`);
  }
});

test("the strip that is repeated fits to itself and shows no hill of the border twice", () => {
  const sizeM = 40 + 2 * SURROUNDINGS_M, pxPerM = PX_PER_M, plan = planGround(withSurroundings(map)), wide = sizeM * pxPerM, picture = paintGroundJob(plan, "map", { kind: "overview", pxPerM });
  const strip = stretchesAcross(0, sizeM, pxPerM, wide + 1).at(-1)!, first = Math.round(strip.from * wide), row = (z: number) => Math.round((z + sizeM / 2) * pxPerM);
  const at = (x: number, y: number) => [...picture.slice((y * wide + x) * 4, (y * wide + x) * 4 + 3)];
  assert.ok(first / pxPerM - sizeM / 2 >= 22, "it begins behind the hill, which ends at 22 m");
  // One strip to the west lies the same pattern, where the map leaves the meadow free.
  const long = wide - first;
  for (let x = first; x < wide; x += 7) assert.deepEqual(at(x, row(-40)), at(x - long, row(-40)), `column ${x}`);
});
