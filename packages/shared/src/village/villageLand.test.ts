import assert from "node:assert/strict";
import test from "node:test";
import { artModelDef } from "../artLibrary/index.js";
import { MAP_LIMITS } from "../mapLimits.js";
import type { RoomLayout, RoomLayoutFloor } from "../roomLayout.js";
import { planCompany } from "./companyPlan.js";
import { generateVillage } from "./generateVillage.js";
import { FreeGround } from "./outdoors/freeGround.js";
import { MapPen } from "./mapPen.js";
import { lineAt } from "./softLine.js";
import { LEVELS_M } from "./villageFrame.js";
import { thinDecoration } from "./villageLimits.js";
import type { VillagePlan } from "./villagePlan.js";
import { hiddenSeats, villageProblems } from "./villageRules.js";
import { connected, walksToDesks } from "./villageWalk.js";

type Company = readonly [teamCount: number, peoplePerTeam: number, seed: number];
const planOf = ([teamCount, peoplePerTeam, seed]: Company): VillagePlan => planCompany({ teamCount, peoplePerTeam, seed }).plan;
const mapOf = ([teamCount, peoplePerTeam, seed]: Company): RoomLayout => generateVillage({ teamCount, peoplePerTeam, seed }).layout;
const nameOf = ([teams, people, seed]: Company) => `${teams} x ${people}, seed ${seed}`;
const seatsOf = ({ props }: Pick<RoomLayout, "props">) => props.filter(({ asset, elevation }) => artModelDef(asset)?.seat !== undefined && !elevation);

/** Small, middle and large companies; the seeds are those whose river once was cut, and the usual one. */
const COMPANIES: readonly Company[] = [[1, 1, 7], [1, 5, 1], [3, 2, 7], [5, 5, 7], [10, 10, 7], [10, 10, 8], [7, 14, 4], [20, 5, 3], [20, 5, 5], [12, 16, 7], [20, 10, 7]];

test("a village for 1,000 people stays within the limits of a map, and everybody has a desk with a seat", () => {
  // Alone on a quiet computer it takes about one second; the tests of all packages run side by side.
  const MOST_MS = 6000;
  for (const company of [[100, 10, 7], [62, 16, 7]] as const) {
    const start = performance.now(), layout = mapOf(company), ms = performance.now() - start, desks = layout.zones.filter(({ kind }) => kind === "private"), seats = seatsOf(layout);
    for (const part of ["props", "zones", "walls", "doors", "floors"] as const) assert.ok(layout[part]!.length <= MAP_LIMITS[part], `${nameOf(company)}: ${layout[part]!.length} ${part}`);
    assert.equal(desks.length, company[0] * company[1]);
    for (const { id, x, z, width, depth } of desks) assert.ok(seats.some((seat) => Math.abs(seat.x - x) <= width / 2 && Math.abs(seat.z - z) <= depth / 2), `${id} has a seat`);
    assert.ok(ms < MOST_MS, `${nameOf(company)} took ${ms.toFixed(0)} ms`);
  }
});

test("a map that holds too much loses decoration, never a desk or a seat", () => {
  const { props } = mapOf([5, 5, 7]), map = new MapPen(), MOST = Math.round(props.length * 0.7), desks = (all: typeof props) => all.filter(({ asset }) => asset.startsWith("gv-desk-")).length;
  map.props.push(...props.map((prop) => ({ ...prop })));
  thinDecoration(map, MOST);
  assert.ok(map.props.length <= MOST, `${map.props.length} of ${props.length} stay`);
  assert.equal(seatsOf(map).length, seatsOf({ props }).length);
  assert.equal(desks(map.props), desks(props));
  assert.equal(new Set(map.props.map(({ id }) => id)).size, map.props.length, "ids stay unique");
});

test("for a hundred people no desk is more than 80 m away, along the real way", () => {
  const MOST_M = 80;
  for (const company of [[10, 10, 7], [10, 10, 1], [10, 10, 2], [5, 10, 7], [1, 1, 7]] as const) for (const [desk, metres] of walksToDesks(mapOf(company))) assert.ok(metres <= MOST_M, `${nameOf(company)}: ${metres.toFixed(0)} m to ${desk}`);
});

/** Bridges, jetties, stepping stones and beaches lie over the water; one looks at what is under them. */
const OVER_WATER = /^(stone|beach)-/, isBoards = ({ look }: RoomLayoutFloor) => look === "deck" || look === "planks";
test("the river runs from its spring out of the map without a break", () => {
  for (const company of COMPANIES) {
    const layout = mapOf(company), { river, width } = planOf(company), start = { x: -width / 2, z: (lineAt(river.north, -width / 2) + lineAt(river.south, -width / 2)) / 2 };
    const wet = connected(layout, (floors) => floors.find((floor) => !isBoards(floor) && !OVER_WATER.test(floor.id))?.look === "water", [start]);
    assert.ok(wet(river.spring.run.x, river.spring.run.z), nameOf(company));
  }
});

const WILD: ReadonlySet<string> = new Set(["grass", "flowers", "water", "soil"]);
test("a way leads from the arrival point into every garden", () => {
  for (const company of COMPANIES) {
    const layout = mapOf(company), { lots, spawn } = planOf(company), onWay = connected(layout, ([top]) => top !== undefined && !WILD.has(top.look), [spawn]);
    for (const { kind, area } of lots) {
      if (kind !== "garden" && kind !== "park") continue;
      let found = false;
      for (let x = area.x - area.width / 2 + 0.5; x < area.x + area.width / 2 && !found; x += 0.5) for (let z = area.z - area.depth / 2 + 0.5; z < area.z + area.depth / 2 && !found; z += 0.5) found = onWay(x, z);
      assert.ok(found, `${nameOf(company)}: the ${kind} at ${area.x.toFixed(0)}, ${area.z.toFixed(0)}`);
    }
  }
});

test("every lane that ends in the open ends at a seat", () => {
  const NEAR_M = 4.5;
  for (const company of COMPANIES) { const seats = seatsOf(mapOf(company)); for (const { x, z } of planOf(company).ends) assert.ok(seats.some((seat) => Math.hypot(seat.x - x, seat.z - z) < NEAR_M), `${nameOf(company)}: the end at ${x.toFixed(0)}, ${z.toFixed(0)}`); }
});

test("stair, bridge and south avenue lie in one line with the fountain, and people arrive north of it", () => {
  for (const company of COMPANIES) {
    const { lots, spawn, steps, river } = planOf(company), square = lots.find(({ kind }) => kind === "square")!.area, wide = river.bridges.filter((bridge) => bridge.wide), stair = steps.find(({ area }) => area.z > square.z && Math.abs(area.x - square.x) < 0.01);
    assert.deepEqual([wide.length, wide[0]!.area.x], [1, square.x], nameOf(company));
    assert.ok(stair && stair.area.width > wide[0]!.area.width, `${nameOf(company)}: one wide stair`);
    assert.ok(spawn.x === square.x && spawn.z < square.z, `${nameOf(company)}: arrival`);
  }
});

test("the land has three heights, and hills and stages still fit below the greatest one", () => {
  assert.deepEqual(LEVELS_M, { river: 0, middle: 0.75, hill: 1.5 });
  const MOST_RISE_M = 2;
  for (const { rise = 0, id } of mapOf([10, 10, 7]).floors!) assert.ok(rise <= MOST_RISE_M, `${id} lies at ${rise} m`);
});

test("no mound reaches under a house, a garden or a way", () => {
  for (const company of [...COMPANIES, [12, 16, 5]] as const) {
    const { mounds, lots, ways } = planOf(company);
    for (const { area } of mounds) for (const other of [...lots, ...ways]) assert.ok(Math.abs(other.area.x - area.x) >= (other.area.width + area.width) / 2 || Math.abs(other.area.z - area.z) >= (other.area.depth + area.depth) / 2, `${nameOf(company)}: mound at ${area.x.toFixed(0)}, ${area.z.toFixed(0)}`);
  }
});

test("the smallest companies have a garden beside their square, and houses keep different distances from the street", () => {
  for (const [teams, people] of [[1, 1], [1, 5], [2, 5], [3, 2]] as const) for (const seed of [1, 2, 7]) assert.ok(planOf([teams, people, seed]).lots.some(({ kind }) => kind === "garden"), nameOf([teams, people, seed]));
  const { lots } = planOf([10, 10, 7]), fronts = lots.filter(({ kind }) => kind === "team" || kind === "shared").map(({ area, laneZ }) => Math.round((laneZ - area.z - area.depth / 2) * 10) / 10);
  assert.ok(new Set(fronts).size >= 3, `distances ${[...new Set(fronts)].join(", ")} m`);
});

test("nobody on a seat disappears behind something tall, also outside of the houses", () => {
  for (const company of [[1, 5, 7], [2, 5, 2], [3, 2, 4], [5, 5, 7], [10, 10, 7], [20, 10, 7]] as const) assert.deepEqual(hiddenSeats(mapOf(company)), [], nameOf(company));
});

/** In these villages the river bank, the hill or a small place in the wood once was cut off. */
test("people get to every seat on the hill, along the river and in the wood", () => {
  for (const company of [[3, 2, 9], [5, 5, 3], [10, 10, 8], [12, 16, 10], [20, 10, 7], [40, 10, 1]] as const) assert.deepEqual(villageProblems(mapOf(company)).filter((problem) => problem.startsWith("nobody can get")), [], nameOf(company));
});

test("the same inputs give the same land, another seed gives another one", () => {
  assert.deepEqual(planOf([10, 10, 3]), planOf([10, 10, 3]));
  assert.notDeepEqual(planOf([10, 10, 3]).river.north, planOf([10, 10, 4]).river.north);
});

test("new village planting checks its final catalog position at the map edge", () => {
  for (const turn of [0, 1] as const) for (const side of [-1, 1]) {
    const map = new MapPen(), ground = new FreeGround(map, 20, 20, true);
    const placed = ground.put("gv-bush-berries-blue", side * 10, 0, turn);
    assert.ok(placed);
    const layout = map.layout({ width: 20, depth: 20 }, ["grass"], { x: 0, z: 0 });
    assert.deepEqual(map.leftOut, []);
    assert.deepEqual(layout.props, [placed.prop], "settlement does not move a plant into neighbouring furniture");
  }
});
