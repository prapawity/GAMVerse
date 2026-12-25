import assert from "node:assert/strict";
import test from "node:test";
import { artModelDef } from "../../artLibrary/index.js";
import { hexRgb, type Rgb } from "../../voxelArt/artColour.js";
import { ART_VOXELS_PER_M, cellColour } from "../../voxelArt/artGrid.js";
import type { HouseDesign, HouseForm } from "../designTypes.js";
import { MapPen } from "../mapPen.js";
import type { RoomLayout } from "../../roomLayout.js";
import { seededPick } from "../seededPick.js";
import { teamHouseSize } from "../villageMeasures.js";
import { hiddenSeats, villageProblems } from "../villageRules.js";
import { drawHouse, planHouse } from "./drawHouse.js";
import { BAY_M } from "./forms.js";
import { HOUSES_ONE } from "./setOne.js";
import { repaint } from "./setOneParts.js";

/** People with weak eyes see a thing on its floor from this ratio on (the limit of WCAG for signs). */
const LEAST_CONTRAST = 3;
/** One sees a landmark from far away when it is this wide and high. */
const LANDMARK_M = { width: 2, height: 1.6 };
const LANDMARKS: Readonly<Record<string, readonly [string, string]>> = {
  sunflower: ["gv-sunflower-bay", "gv-honeycomb-shelf"], "brick-loft": ["gv-model-bench", "gv-tuk-tuk-coral"], "forest-cabin": ["gv-indoor-oak", "gv-tent-teal"],
  observatory: ["gv-telescope-big-white", "gv-orrery-petrol"], teak: ["gv-sala-seat-red", "gv-wall-kite"], music: ["gv-piano-grand-black", "gv-drum-kit-coral"],
};
/** Things for play may stand in a second look only. */
const TOYS = /portal|dance|rocket|treasure|racing|giant-|balloon|dinosaur|arcade|claw|capsule|gaming|gift|ping-pong|tent-|drum-kit|robot-helper/;
/** A guest would take the house for the café, or cannot tell what the thing is. */
const SHOP_OR_RIDDLE = /menu|pastry|juice|window-shop|ticket|kitchen-stove|cat-bed|exercise-ball|seedling-tray|watering-can|whiteboard-easel|-dressed-dressed|table-meeting-.*-dressed/;

function drawAlone(design: HouseDesign, round: number, { people = 16, form }: { people?: number; form?: HouseForm } = {}): { layout: RoomLayout; indoors: RoomLayout["props"] } {
  const map = new MapPen(), { width, depth } = teamHouseSize(people), laneZ = depth / 2 + 4.1, area = { x: 0, z: 0, width, depth }, looks = form ? design.looks.map((look) => ({ ...look, form })) : design.looks;
  drawHouse(map, seededPick(people * 7 + round), planHouse({ id: "team-1", name: "Team", deskWord: "Office", lot: { kind: "team", index: 0, row: 0, level: 0, laneZ, area }, people, design: { ...design, looks }, round, mirrored: false }, []), laneZ - 0.9);
  assert.deepEqual(map.issues, [], `${design.id}, look ${round + 1}, ${form ?? "own form"}, ${people} people`);
  const layout = map.layout({ width: 60, depth: 40 }, ["grass"], { x: 0, z: laneZ });
  return { layout, indoors: layout.props.filter(({ x, z }) => Math.abs(x) <= width / 2 && z >= -depth / 2 - BAY_M && z <= depth / 2) };
}
const luminance = (colour: Rgb) => [16, 8, 0].reduce((sum, shift, i) => { const part = ((colour >> shift) & 255) / 255; return sum + [0.2126, 0.7152, 0.0722][i]! * (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4); }, 0);
/** How bright a model looks from above: the middle value of its uppermost cubes. */
function brightness(asset: string): number {
  const { cells, nx, ny, nz } = artModelDef(asset)!.build(), tops: number[] = [];
  for (let z = 0; z < nz; z += 1) for (let x = 0; x < nx; x += 1) for (let y = ny - 1; y >= 0; y -= 1) { const cell = cells[(y * nz + z) * nx + x]!; if (cell) { tops.push(luminance(cellColour(cell))); break; } }
  return tops.sort((a, b) => a - b)[tops.length >> 1]!;
}
const each = HOUSES_ONE.flatMap((design) => design.looks.map((look, round) => ({ design, look, round, name: `${design.id}, look ${round + 1}`, ...drawAlone(design, round) })));

test("every desk and chair stands out from its floor", () => {
  const pale = new Set<string>();
  for (const { look, indoors, name } of each) for (const asset of new Set(indoors.map(({ asset }) => asset))) {
    if (!/^gv-(desk|table-meeting|chair|stool|seat-khwan)-/.test(asset)) continue;
    const floor = luminance(hexRgb(look.shell.floor[1]!)), thing = brightness(asset), ratio = (Math.max(floor, thing) + 0.05) / (Math.min(floor, thing) + 0.05);
    if (ratio < LEAST_CONTRAST) pale.add(`${name}: ${asset} ${ratio.toFixed(1)}`);
  }
  assert.deepEqual([...pale], []);
});

test("each look of each house has a large landmark that no other house has", () => {
  for (const { design, round, name, indoors } of each) {
    const asset = LANDMARKS[design.id]![round]!, [width, height] = artModelDef(asset)!.size.map((cubes) => cubes / ART_VOXELS_PER_M) as [number, number, number];
    assert.ok(width >= LANDMARK_M.width && height >= LANDMARK_M.height, `${asset} is large enough`);
    assert.deepEqual(each.filter((other) => other.indoors.some((prop) => prop.asset === asset)).map((other) => other.name), [name]);
    assert.ok(indoors.length > 60, `${name} is furnished`);
  }
});

test("a first look says office, and no house looks like a shop", () => {
  for (const { round, layout, name } of each) {
    const assets = layout.props.map(({ asset }) => asset);
    assert.deepEqual(assets.filter((asset) => SHOP_OR_RIDDLE.test(asset) || (round === 0 && TOYS.test(asset))), [], name);
    for (const [thing, pattern] of [["a screen on the wall", /^gv-wall-tv-chart/], ["folders", /binders/], ["a coffee machine", /coffee-machine/], ["a gate of its own", /^gv-gate-/]] as const) assert.ok(assets.some((asset) => pattern.test(asset)), `${name} has ${thing}`);
  }
});

test("in the teak house at least half of the places have a chair with a back, on the floor all others have one too", () => {
  for (const { design, indoors, name } of each) if (design.id === "teak") {
    const count = (pattern: RegExp) => indoors.filter(({ asset }) => pattern.test(asset)).length;
    assert.ok(count(/^gv-chair-/) >= 8, `${name} has chairs`);
    assert.equal(count(/^gv-floor-cushion|^gv-tatami/), 0, `${name}: nobody sits without a back`);
  }
});

test("all six houses work in each floor plan and size: nothing overlaps, everybody reaches the seats and is seen", () => {
  for (const design of HOUSES_ONE) for (const round of [0, 1]) for (const form of ["row", "middle", "step", "court", "islands"] as const) for (const people of [1, 2, 3, 4, 7, 13]) {
    const { layout, indoors } = drawAlone(design, round, { people, form });
    assert.deepEqual([...villageProblems(layout), ...hiddenSeats({ props: indoors })], [], `${design.id}, look ${round + 1}, ${form}, ${people} people`);
  }
});

test("other finishes change the last word of a name, a whole name comes first", () => {
  const swaps = { oak: "walnut", "gv-desk-drawing-oak": "gv-desk-drawing-dark" };
  assert.deepEqual(repaint([["gv-desk-dressed-1-oak", 1], ["gv-desk-drawing-oak", 2], ["gv-globe", 3]], swaps), [["gv-desk-dressed-1-walnut", 1], ["gv-desk-drawing-dark", 2], ["gv-globe", 3]]);
});
