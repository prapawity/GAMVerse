import assert from "node:assert/strict";
import test from "node:test";
import { artModelDef } from "../../artLibrary/index.js";
import type { RoomLayoutProp } from "../../roomLayout.js";
import { ART_VOXELS_PER_M } from "../../voxelArt/artGrid.js";
import type { GroundsDesign } from "../designTypes.js";
import { MapPen, type Area, type FloorOptions } from "../mapPen.js";
import { RoomPen } from "../roomPen.js";
import { seededPick } from "../seededPick.js";
import { hiddenSeats, villageProblems } from "../villageRules.js";
import { ARRIVAL_SQUARE, GROUNDS } from "./index.js";

/** Ground around the garden, and how much of the view a metre of height covers. */
const AROUND_M = 12, HIDES_M_PER_M = 0.75;
/** Parks behind one or two rows of desks, and the ground beside the square. */
const DEPTHS_M = [9.7, 12.8, 15] as const, WIDTHS_M = [16, 17.5, 20, 24, 28] as const, SQUARE_WIDTHS_M = [15.5, 19, 22] as const;
type Way = { area: Area; options?: FloorOptions };

/** One garden alone on grass, with the ways that a village would lay beside it. */
function gardenAlone(design: GroundsDesign, width: number, depth: number, { mirrored = false, ways = [] as readonly Way[] } = {}) {
  const map = new MapPen();
  ways.forEach(({ area, options }, i) => map.floor(`ground-${i}`, area, ["paving"], options));
  design.draw(new RoomPen(map, design.id, { x: 0, z: 0, width, depth }, seededPick(3), mirrored));
  return { map, layout: map.layout({ width: Math.ceil(width) + AROUND_M, depth: Math.ceil(depth) + AROUND_M }, ["grass"], { x: 0, z: depth / 2 + 3 }) };
}
const garden = (id: string) => [ARRIVAL_SQUARE, ...GROUNDS].find((design) => design.id === id)!;
const named = (props: readonly RoomLayoutProp[], name: string) => props.filter(({ asset }) => asset.startsWith(name));
const away = (a: RoomLayoutProp, b: RoomLayoutProp) => Math.hypot(a.x - b.x, a.z - b.z);
/** How far a thing reaches up in the picture, as a place on the ground. */
const topInView = ({ asset, z }: RoomLayoutProp) => { const [, high, deep] = artModelDef(asset)!.size; return z - (deep / 2 + high * HIDES_M_PER_M) / ART_VOXELS_PER_M; };

test("every garden works on every ground it may get, and nothing hides who sits there", () => {
  const wrong: string[] = [];
  for (const design of [ARRIVAL_SQUARE, ...GROUNDS]) for (const depth of design === ARRIVAL_SQUARE ? [15] : DEPTHS_M) for (const width of design === ARRIVAL_SQUARE ? SQUARE_WIDTHS_M : WIDTHS_M) for (const mirrored of [false, true]) {
    if (width < design.minWidth || depth < design.minDepth) continue;
    const { map, layout } = gardenAlone(design, width, depth, { mirrored });
    for (const problem of [...map.issues, ...villageProblems(layout), ...hiddenSeats(layout)]) wrong.push(`${design.id} ${width} x ${depth}${mirrored ? " mirrored" : ""}: ${problem}`);
  }
  assert.deepEqual(wrong, []);
});

test("in the shade of a parasol there are always two real seats", () => {
  const SEAT_NEAR_M = 2;
  let parasols = 0;
  for (const design of [ARRIVAL_SQUARE, ...GROUNDS]) for (const width of [17.5, 20, 24]) {
    const { props } = gardenAlone(design, width, 15).layout;
    assert.deepEqual(named(props, "gv-parasol-table").map(({ asset }) => asset), [], `${design.id}: that model only looks as if it had seats`);
    for (const parasol of named(props, "gv-garden-parasol")) { parasols += 1; assert.ok(props.filter((prop) => artModelDef(prop.asset)?.seat !== undefined && away(prop, parasol) < SEAT_NEAR_M).length >= 2, `${design.id} ${parasol.asset}`); }
  }
  assert.ok(parasols > 10, `${parasols} parasols`);
});

test("the play corner has a whole court: two hoops that face each other and a basketball", () => {
  for (const depth of DEPTHS_M) {
    const { props } = gardenAlone(garden("play"), 20, depth).layout, [north, south, ...more] = named(props, "gv-hoop-stand").sort((a, b) => a.z - b.z);
    assert.equal(more.length, 0);
    assert.ok(Math.abs(north!.x - south!.x) < 0.01 && south!.z - north!.z > depth / 2);
    assert.ok(Math.abs(Math.abs(north!.rotation - south!.rotation) - Math.PI) < 0.01, "they face each other");
    assert.ok(named(props, "gv-sport-ball-basket").length > 0);
    assert.equal(named(props, "gv-exercise-ball").length, 0);
  }
});

test("the stage never stands in the picture of the street", () => {
  const STREET_AWAY_M = 0.4;
  for (const width of [16, 20, 24]) for (const depth of [12.8, 15]) for (const curtain of named(gardenAlone(garden("stage"), width, depth).layout.props, "gv-stage-curtain")) assert.ok(topInView(curtain) > -depth / 2 - STREET_AWAY_M, `${topInView(curtain) + depth / 2}`);
});

test("the rainbow has its six colours in order, from the outside in and on both sides", () => {
  const { props } = gardenAlone(garden("hill"), 22, 15).layout, reach = (colour: string) => { const xs = named(props, `gv-flower-cushion-${colour}`).map(({ x }) => x); return [Math.min(...xs), Math.max(...xs)] as const; };
  const bands = ["red", "orange", "yellow", "green", "blue", "violet"].map(reach);
  bands.slice(1).forEach(([west, east], i) => assert.ok(west > bands[i]![0] + 0.5 && east < bands[i]![1] - 0.5));
});

test("paths reach the street, and a gate stands only where one can go through", () => {
  const depth = 15, width = 22, street = (z: number): Way => ({ area: { x: 0, z, width: 60, depth: 4 } }), GAP_M = 0.6, north = -depth / 2 - GAP_M;
  for (const id of ["thai", "farm", "pond", "orchard", "play", "camp", "beach", "market"]) {
    const { floors } = gardenAlone(garden(id), width, depth, { ways: [street(north - 2)] }).layout;
    assert.ok(floors!.some((floor) => floor.id.startsWith(`${id}-`) && floor.z - floor.depth / 2 < north && floor.z + floor.depth / 2 > 0), `${id}: grass between the street and the path`);
  }
  const square = garden("square"), stairs = (x: number): Way => ({ area: { x, z: depth / 2 + 1, width: 3, depth: 2 }, options: { rise: 1, steps: "north" } }), gates = (ways: readonly Way[]) => named(gardenAlone(square, width, depth, { ways }).layout.props, "gv-bunting").map(({ x }) => x);
  assert.deepEqual(gates([]), []);
  assert.deepEqual(gates([stairs(-12.5), stairs(12.5)]), [-12.5, 12.5]);
  assert.equal(named(gardenAlone(square, width, depth, { ways: [stairs(0)] }).layout.props, "gv-telescope").length, 0, "stairs in the middle stay open");
  assert.equal(named(gardenAlone(square, width, depth).layout.props, "gv-telescope").length, 1);
});
