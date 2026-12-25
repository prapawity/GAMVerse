import assert from "node:assert/strict";
import test from "node:test";
import { artModelDef } from "../artLibrary/index.js";
import { readRoomLayout, roomPropDefinition } from "../roomLayout.js";
import { groundBudget } from "../surfaces/groundRows.js";
import { floorBlockers } from "../surfaces/floorBlockers.js";
import { levelBlockers } from "../surfaces/levelBlockers.js";
import { isTerrainTooDetailed } from "../surfaces/terrainBlockers.js";
import { hexRgb, type Rgb } from "../voxelArt/artColour.js";
import { cellColour } from "../voxelArt/artGrid.js";
import { planCompany } from "./companyPlan.js";
import { generateVillage } from "./generateVillage.js";
import { drawHouse, planHouse } from "./houses/drawHouse.js";
import { HOUSE_DESIGNS } from "./houses/index.js";
import { MapPen } from "./mapPen.js";
import { shoreAt } from "./outdoors/riverPlaces.js";
import { seededPick } from "./seededPick.js";
import { STREET_M, teamHouseSize } from "./villageMeasures.js";
import { villageProblems } from "./villageRules.js";

const SIZES = [[1, 1], [1, 5], [3, 2], [5, 5], [5, 10], [10, 10], [7, 14], [12, 16], [20, 10], [100, 10], [62, 16]] as const;
const made = new Map<string, ReturnType<typeof generateVillage>>();
const villageOf = (teamCount: number, peoplePerTeam: number) => { const key = `${teamCount} x ${peoplePerTeam}`, village = made.get(key) ?? generateVillage({ teamCount, peoplePerTeam }); made.set(key, village); return village; };

/** People lay rugs and paths of their own, and the server must still accept the map. */
const LEFT_FOR_PEOPLE = 0.05;
test("the server accepts the ground of every size, also after people have added to it", () => {
  for (const [teams, people] of [...SIZES, [20, 5], [17, 10], [30, 10], [40, 10], [20, 50]] as const) {
    const { layout } = villageOf(teams, people), budget = groundBudget(), whole = budget.steps;
    assert.equal(isTerrainTooDetailed(layout), false, `${teams} x ${people}`);
    floorBlockers(layout.floors, budget); levelBlockers(layout, budget);
    assert.ok(budget.steps > whole * LEFT_FOR_PEOPLE, `${teams} x ${people}: ${whole - budget.steps} of ${whole} steps`);
  }
});

test("no size has a mistake: everything has its place, and people get to every seat and through every door", () => {
  for (const [teams, people] of SIZES) { const { layout, issues, leftOut } = villageOf(teams, people); assert.deepEqual([...issues, ...leftOut, ...villageProblems(layout)], [], `${teams} x ${people}`); }
});

test("saving a village keeps every floor, wall, door, area and object of it", () => {
  for (const [teams, people] of [...SIZES, [4, 6], [4, 8]] as const) for (const seed of [3, 7]) {
    const { layout } = generateVillage({ teamCount: teams, peoplePerTeam: people, seed }), stored = readRoomLayout(JSON.parse(JSON.stringify({ layout })));
    for (const part of ["props", "zones", "walls", "doors", "floors"] as const) { const kept = new Set(stored[part]!.map(({ id }) => id)); assert.deepEqual(layout[part]!.filter(({ id }) => !kept.has(id)).map(({ id }) => id), [], `${part} of ${teams} x ${people}, seed ${seed}`); }
  }
});

test("people walk in through the front door of every house, wherever it stands and without a side door", () => {
  const LANE_M = 4.1;
  for (const people of [2, 5, 10, 16]) for (const design of HOUSE_DESIGNS) for (const round of [0, 1]) for (const shift of [0, 0.05, 0.1, 0.2]) {
    const map = new MapPen(), { width, depth } = teamHouseSize(people), laneZ = shift + depth / 2 + LANE_M, area = { x: shift, z: shift, width, depth };
    drawHouse(map, seededPick(round + 1), planHouse({ id: "team-1", name: "Team", deskWord: "Office", lot: { kind: "team", index: 0, row: 0, level: 0, laneZ, area }, people, design, round, mirrored: false }, []), laneZ - 1);
    assert.deepEqual(villageProblems(map.layout({ width: 60, depth: 40 }, ["grass"], { x: 0, z: laneZ })), [], `${design.id}, look ${round + 1}, ${people} people, ${shift} m aside`);
  }
});

test("a village has one shrine in the wood, and a path of a garden ends at the edge of the street", () => {
  for (const [teams, people] of [[10, 10], [20, 10], [37, 10]] as const) {
    const { layout } = villageOf(teams, people), { plan } = planCompany({ teamCount: teams, peoplePerTeam: people, seed: 7 }), street = plan.lanes.find(({ kind }) => kind === "street")!;
    assert.ok(layout.props.filter(({ asset }) => asset === "gv-spirit-house-white").length <= 1, "shrines");
    for (const { id, x, z, depth } of layout.floors!.filter(({ id }) => id.startsWith("garden-way-"))) {
      const middle = street.line.reduce((near, point) => Math.abs(point.x - x) < Math.abs(near.x - x) ? point : near).z, far = Math.abs(z - middle) - depth / 2;
      if (Math.abs(z - middle) < STREET_M * 2) assert.ok(far > STREET_M / 2 - 0.6, `${id} reaches onto the street`);
    }
  }
});

test("a large company keeps landmarks and coffee machines, and its trees stand in groves", () => {
  const { layout: { props } } = villageOf(100, 10), GROVE_M = 4.5, MOST_TREES = 2000, of = (start: string) => props.filter(({ asset }) => asset.startsWith(start));
  assert.ok(of("gv-coffee-machine").length >= 100, `${of("gv-coffee-machine").length} coffee machines`);
  for (const landmark of ["gv-sunflower-bay", "gv-piano-grand", "gv-model-bench", "gv-indoor-oak"]) assert.ok(of(landmark).length >= 4, landmark);
  const trees = of("gv-tree-"), alone = trees.filter((tree) => !trees.some((other) => other !== tree && Math.hypot(other.x - tree.x, other.z - tree.z) < GROVE_M));
  assert.ok(trees.length < MOST_TREES, `${trees.length} trees: a whole wood is too much for one map`);
  assert.ok(alone.length < trees.length * 0.3, `${alone.length} of ${trees.length} trees stand alone`);
});

test("a jetty begins on land, also where the long pieces of a wide river reach over its line", () => {
  for (const [teams, people] of [[20, 10], [62, 16]] as const) { const { layout } = villageOf(teams, people); for (const { id, x, z, width, depth } of layout.floors!.filter(({ id }) => id.startsWith("jetty-"))) assert.ok(shoreAt({ floors: layout.floors! }, z, x - width / 2, x + width / 2) > z - depth / 2, id); }
});

const LEAST_CONTRAST = 3, SEEN_SHARE = 0.4;
const luminance = (colour: Rgb) => [16, 8, 0].reduce((sum, shift, i) => { const part = ((colour >> shift) & 255) / 255; return sum + [0.2126, 0.7152, 0.0722][i]! * (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4); }, 0);
/** The cubes that one sees from behind, as brightness from dark to light. */
function fromBehind(asset: string): number[] {
  const { cells, nx, ny, nz } = artModelDef(asset)!.build(), seen: number[] = [];
  for (let y = 0; y < ny; y += 1) for (let x = 0; x < nx; x += 1) for (let z = 0; z < nz; z += 1) { const cell = cells[(y * nz + z) * nx + x]!; if (cell) { seen.push(luminance(cellColour(cell))); break; } }
  return seen.sort((a, b) => a - b);
}
test("the back of every task chair stands out from the floor of its house", () => {
  const known = new Map<string, number[]>(), { width, depth } = teamHouseSize(16), pale: string[] = [];
  for (const design of HOUSE_DESIGNS) design.looks.forEach(({ shell }, round) => {
    const map = new MapPen(), laneZ = depth / 2 + 4.1, floor = luminance(hexRgb(shell.floor[1]!));
    drawHouse(map, seededPick(5), planHouse({ id: "team-1", name: "Team", deskWord: "Office", lot: { kind: "team", index: 0, row: 0, level: 0, laneZ, area: { x: 0, z: 0, width, depth } }, people: 16, design, round, mirrored: false }, []), laneZ - 0.9);
    for (const asset of new Set(map.props.map(({ asset }) => asset))) {
      if (!/^gv-chair-(office|task)-(?!hoodie)/.test(asset) || !roomPropDefinition(asset)) continue;
      const seen = known.get(asset) ?? fromBehind(asset); known.set(asset, seen);
      const share = seen.filter((value) => (Math.max(floor, value) + 0.05) / (Math.min(floor, value) + 0.05) >= LEAST_CONTRAST).length / seen.length;
      if (share < SEEN_SHARE) pale.push(`${design.id}, look ${round + 1}: ${asset} ${(share * 100).toFixed(0)} %`);
    }
  });
  assert.deepEqual(pale, []);
});
