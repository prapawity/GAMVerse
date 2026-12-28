import assert from "node:assert/strict";
import test from "node:test";
import { artModelDef } from "../../artLibrary/index.js";
import { hexRgb, type Rgb } from "../../voxelArt/artColour.js";
import { cellColour } from "../../voxelArt/artGrid.js";
import type { HouseDesign } from "../designTypes.js";
import { MapPen } from "../mapPen.js";
import { seededPick } from "../seededPick.js";
import { teamHouseSize } from "../villageMeasures.js";
import { RoomPen } from "../roomPen.js";
import { villageProblems } from "../villageRules.js";
import { aisleScene } from "./aisleScenes.js";
import { drawHouse, planHouse } from "./drawHouse.js";
import { HOUSES_TWO } from "./setTwo.js";

/** People with weak eyes see a thing on its floor from this ratio on (the limit of WCAG for signs). */
const LEAST_CONTRAST = 3;
/** Everything this near to the table of the team stands on its carpet. */
const CARPET_REACH_M = 1.8;
/** What one looks for first belongs to work. These may only stand in a second look. */
const TOYS = /portal|dance|rocket|treasure|racing|giant-|balloon|dinosaur|arcade|claw|capsule|gaming|christmas|ginger|gift|snowman|sleigh|ping-pong/;
/** A guest would take the house for the café, or cannot tell what the thing is. */
const SHOP_OR_RIDDLE = /menu|pastry|juice|window-shop|ticket|kitchen-stove|cat-bed|exercise-ball|seedling-tray|watering-can/;

function drawAlone(design: HouseDesign, round: number, people = 16) {
  const map = new MapPen(), { width, depth } = teamHouseSize(people), laneZ = depth / 2 + 4.1;
  drawHouse(map, seededPick(5), planHouse({ id: "team-1", name: "Team", deskWord: "Office", lot: { kind: "team", index: 0, row: 0, level: 0, laneZ, area: { x: 0, z: 0, width, depth } }, people, design, round, mirrored: false }, []), laneZ - 0.9);
  assert.deepEqual(map.issues, [], `${design.id}, look ${round}`);
  return map.layout({ width: 60, depth: 40 }, ["grass"], { x: 0, z: laneZ }).props;
}
const luminance = (colour: Rgb) => [16, 8, 0].reduce((sum, shift, i) => { const part = ((colour >> shift) & 255) / 255; return sum + [0.2126, 0.7152, 0.0722][i]! * (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4); }, 0);
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const seen = new Map<string, number>();
/** How bright a model looks from above: the middle value of its uppermost cubes. */
function brightness(asset: string): number {
  const known = seen.get(asset);
  if (known !== undefined) return known;
  const { cells, nx, ny, nz } = artModelDef(asset)!.build(), tops: number[] = [];
  for (let z = 0; z < nz; z += 1) for (let x = 0; x < nx; x += 1) for (let y = ny - 1; y >= 0; y -= 1) { const cell = cells[(y * nz + z) * nx + x]!; if (cell) { tops.push(luminance(cellColour(cell))); break; } }
  const middle = tops.sort((a, b) => a - b)[tops.length >> 1]!;
  seen.set(asset, middle);
  return middle;
}
const each = HOUSES_TWO.flatMap((design) => design.looks.map((look, round) => ({ design, look, round, props: drawAlone(design, round), name: `${design.id}, look ${round + 1}` })));

test("long house aisles keep their talk groups inside the walls and clear of both side entrances", () => {
  for (const width of [18, 30]) for (const mirrored of [false, true]) {
    const map = new MapPen(), depth = 2.6;
    const room = new RoomPen(map, "aisle", { x: 0, z: 0, width, depth }, seededPick(1), mirrored);
    room.build({ floor: ["planks"], wall: ["plaster"], outside: ["siding"], doors: ["west", "east"].map(side => ({ side: side as "west" | "east", at: depth / 2, width: 1.6 })) });
    aisleScene(room, { kind: "aisle", walls: [] }, {
      runner: "gv-runner-moss", picture: "gv-floor-flower-moss",
      group: [["gv-pouf-knitted-cream", -1.28, 0.75], ["gv-coffee-table-white", 0, 0.75], ["gv-pouf-knitted-mustard", 1.28, 0.75]],
    });
    const layout = map.layout({ width: width + 8, depth: 12 }, ["grass"], { x: -width / 2 - 2, z: 0 });
    assert.deepEqual([...map.issues, ...map.leftOut, ...villageProblems(layout)], [], `${width} m, mirrored ${mirrored}`);
    assert.equal(layout.props.filter(prop => prop.asset === "gv-coffee-table-white").length, width === 18 ? 2 : 3, "every planned talk group remains");
  }
});

test("eleven- and twelve-person houses keep their original aisle group positions", () => {
  for (const housePeople of [11, 12]) {
    const map = new MapPen(), room = new RoomPen(map, "aisle", { x: 0, z: 0, width: 18, depth: 2.6 }, seededPick(1));
    aisleScene(room, { kind: "aisle", walls: [], housePeople }, {
      runner: "gv-runner-moss", picture: "gv-floor-flower-moss",
      group: [["gv-pouf-knitted-cream", -1.28, 0.75], ["gv-coffee-table-white", 0, 0.75], ["gv-pouf-knitted-mustard", 1.28, 0.75]],
    });
    assert.deepEqual(map.props.filter(prop => prop.asset === "gv-coffee-table-white").map(prop => prop.x), [-4.5, 7.5]);
  }
});

test("every place to sit stands out from its floor", () => {
  const pale = new Set<string>();
  for (const { look, props, name } of each) {
    const table = props.find(({ asset }) => asset.startsWith("gv-table-meeting-"))!;
    for (const { asset, x, z } of props) if (/^gv-(desk|chair|stool|table-meeting)-/.test(asset)) {
      // The table of the team and its chairs stand on a carpet.
      const ground = Math.hypot(x - table.x, z - table.z) < CARPET_REACH_M ? look.carpet : look.shell.floor[1]!, ratio = contrast(brightness(asset), luminance(hexRgb(ground)));
      if (ratio < LEAST_CONTRAST) pale.add(`${name}: ${asset} ${ratio.toFixed(1)} on ${ground}`);
    }
  }
  assert.deepEqual([...pale], []);
});

test("each look of each house has a landmark of its own", () => {
  const landmarks = each.map(({ props, name }) => { const big = props.map(({ asset }) => ({ asset, size: artModelDef(asset)!.size })).filter(({ asset, size }) => size[1] >= 58 && !/^gv-(gate|rose-arch)/.test(asset)).sort((a, b) => b.size[0] * b.size[1] - a.size[0] * a.size[1])[0]; assert.ok(big && big.size[0] * big.size[1] >= 3000, `${name} has nothing big`); return big.asset; });
  assert.equal(new Set(landmarks).size, each.length, landmarks.join(", "));
});

test("the first look says office", () => {
  for (const { round, props, name } of each) {
    const assets = props.map(({ asset }) => asset), wrong = assets.filter((asset) => SHOP_OR_RIDDLE.test(asset) || (round === 0 && TOYS.test(asset)));
    assert.deepEqual(wrong, [], name);
    for (const [thing, pattern] of [["a screen or a board on the wall", /^gv-(wall-tv|board-white|board-cork)/], ["folders", /binders|filing/], ["a coffee machine", /coffee-machine/], ["an undressed table with a plan", /^gv-sheet-/], ["a gate", /^gv-(gate|rose-arch)/]] as const) assert.ok(assets.some((asset) => pattern.test(asset)), `${name} has ${thing}`);
    assert.ok(!assets.some((asset) => asset.includes("table-meeting-6-dressed")), `${name} shows its own work on the table`);
  }
});
