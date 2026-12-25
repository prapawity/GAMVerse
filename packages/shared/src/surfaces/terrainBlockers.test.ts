import assert from "node:assert/strict";
import test from "node:test";
import { campusWorldFromConfig, generateVillage, GROUND_LIMITS, isPositionWalkable, movePlayer, type RoomLayout, type RoomLayoutFloor } from "../index.js";
import { ART_VOXELS_PER_M } from "../voxelArt/artGrid.js";
import { floorBlockers, type FloorBlocker } from "./floorBlockers.js";
import { groundHeight } from "./groundPlan.js";
import { groundBudget } from "./groundRows.js";
import { levelBlockers, MAX_STEP_M } from "./levelBlockers.js";
import { isTerrainTooDetailed, terrainBlockers } from "./terrainBlockers.js";

type Look = RoomLayoutFloor["look"];
let made = 0;
const floor = (x: number, z: number, width: number, depth: number, look: Look, part: Partial<RoomLayoutFloor> = {}): RoomLayoutFloor => ({ id: `floor-${made += 1}`, x, z, width, depth, look, ...part });
const map = (floors: RoomLayoutFloor[], size = 60): RoomLayout => ({ version: 1, dimensions: { width: size, depth: size }, ground: { look: "grass" }, props: [], zones: [], walls: [], doors: [], floors });
const list = (count: number, make: (i: number) => RoomLayoutFloor) => Array.from({ length: count }, (_, i) => make(i));
/** The same numbers on every run. */
function dice(seed: number) {
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  return { upTo: (max: number) => next() * max, step: (max: number, size: number) => Math.floor(next() * (max / size)) * size, pick: <T>(all: readonly T[]) => all[Math.floor(next() * all.length)]! };
}
const worldOf = (floors: RoomLayoutFloor[]) => campusWorldFromConfig({ layout: map(floors) });

/** Maps with at most as many floors as the server takes, made to be slow. */
const HOSTILE: Record<string, RoomLayout> = {
  "raised floors as large as the largest map": map(list(600, (i) => floor(0, 0, 1000 - i / 2, 1000 - i / 2, "grass", { rise: 1 + (i % 2) })), 1000),
  "a chain of raised floors": map(list(1000, (i) => floor(-240 + i / 4, -240 + i / 4, 500, 500, "deck", i % 2 ? { rise: 2 } : {})), 1000),
  "raised stripes across each other": map(list(2000, (i) => (i % 2 ? floor(-499 + i * 0.49, 0, 0.5, 1000, "slabs", { rise: 1 }) : floor(0, -499 + i * 0.49, 1000, 0.5, "slabs", { rise: 2 }))), 1000),
  "round hills": map(list(2000, (i) => floor(0, 0, 1000 - i / 4, 1000 - i / 4, "grass", { rise: 1 + (i % 2), shape: "round" })), 1000),
  "very long steps": map(list(2000, (i) => floor(0, -499 + i * 0.49, 1000, 0.5, "slabs", { rise: 2, steps: i % 2 ? "east" : "west" })), 1000),
  "round water under round paving": map(list(300, (i) => (i % 2 ? floor((i * 37) % 180 - 90, (i * 53) % 180 - 90, 5, 8, "paving", { shape: "round" }) : floor(0, 0, 200 - i / 100, 200, "water", { shape: "round" }))), 200),
  "a lake full of stones": map([floor(0, 0, 200, 200, "water"), ...list(1999, (i) => floor((i * 37.3) % 190 - 95, (i * 53.7) % 190 - 95, 2.1, 1.9, "slabs", { shape: "round" }))], 200),
  // Only the number of blockers stops the first of these, and only the price of a piece the second.
  "canals under paths": map([...list(150, (i) => floor(-450 + i * 6, 0, 3, 1000, "water")), ...list(150, (i) => floor(0, -450 + i * 6, 1000, 2, "paving"))], 1000),
  "round lakes hidden under paving": map([...list(12, (i) => floor(-420 + i * 70, 0, 60, 1000, "water", { shape: "round" })), floor(0, 0, 1000, 1000, "paving")], 1000),
};

test("no map holds up the server: the work on its ground ends at a fixed number of steps, and such a map is refused", () => {
  const started = performance.now();
  for (const [name, layout] of Object.entries(HOSTILE)) {
    const budget = groundBudget(), blockers = terrainBlockers(layout, budget);
    assert.ok(GROUND_LIMITS.steps - budget.steps < GROUND_LIMITS.steps * 1.2, `${name}: ${GROUND_LIMITS.steps - budget.steps} steps`);
    assert.ok(blockers.length < GROUND_LIMITS.blockers * 1.1, `${name}: ${blockers.length} blockers`);
    assert.ok(isTerrainTooDetailed(layout), `${name} is refused`);
  }
  // Two passes over each map take well under a second. Without a limit one of these maps takes half a minute.
  assert.ok(performance.now() - started < 5000, `${performance.now() - started} ms`);
});

/** The same reserve as in villageQuality.test.ts: people lay rugs and paths of their own, and the server must still accept the map. */
const LEFT_FOR_PEOPLE = 0.05;
test("large and detailed maps that people really make stay below the limit, with room for what people add", () => {
  const { layout } = generateVillage({ teamCount: 20, peoplePerTeam: 50, seed: 7, teamNames: [] }), budget = groundBudget();
  terrainBlockers(layout, budget);
  assert.ok(budget.steps > GROUND_LIMITS.steps * LEFT_FOR_PEOPLE, `${GROUND_LIMITS.steps - budget.steps} steps for 1,000 people`);
  const random = dice(3), full = list(2000, (i) => floor(random.step(240, 0.25) - 120, random.step(240, 0.25) - 120, 1 + random.step(4, 0.25), 1 + random.step(4, 0.25), random.pick(["plush", "paving", "soil", "deck"]), i % 20 ? {} : { rise: 0.5 }));
  assert.equal(isTerrainTooDetailed(map(full, 250)), false, "as many floors as a map may have");
  assert.equal(isTerrainTooDetailed(map([floor(0, 0, 200, 250, "grass", { rise: 1 }), floor(0, 0, 60, 60, "water", { shape: "round" }), ...list(100, (i) => floor((i * 7) % 50 - 25, (i * 11) % 50 - 25, 1.5, 1.5, "slabs", { shape: "round" }))], 250)), false, "a lake with stepping stones on a high campus");
});

/** The sides of cells of 0.25 m on which there is a line, named by their middle. */
function closedSides(blockers: readonly FloorBlocker[]): string[] {
  const CELL_M = 0.25;
  return blockers.flatMap(({ x, z, width, depth }) => {
    const upright = width === 0.1, from = upright ? z - depth / 2 : x - width / 2;
    return Array.from({ length: Math.round((upright ? depth : width) / CELL_M) }, (_, i) => (upright ? `${x}|${from + (i + 0.5) * CELL_M}` : `${from + (i + 0.5) * CELL_M}|${z}`));
  }).sort();
}

test("a line lies exactly where two neighbouring places differ by more than a step", () => {
  const random = dice(5), CELL_M = 0.25, HALF_M = 12, STEP_CUBES = Math.round(MAX_STEP_M * ART_VOXELS_PER_M);
  let lines = 0;
  for (let i = 0; i < 40; i += 1) {
    const layout = map(list(12, () => floor(random.step(16, 0.5) - 8, random.step(16, 0.5) - 8, 0.5 + random.step(7, 0.5), 0.5 + random.step(7, 0.5), random.pick(["grass", "planks", "paving", "deck", "plush"]), random.upTo(1) < 0.4 ? { rise: random.pick([0.25, 0.5, 1, 2]) } : {})), 40);
    const heightAt = groundHeight(layout), raised = layout.floors!.filter(({ rise }) => rise !== undefined), expected: string[] = [];
    const onHill = (x: number, z: number) => raised.some((hill) => Math.abs(x - hill.x) < hill.width / 2 && Math.abs(z - hill.z) < hill.depth / 2);
    const compare = (x: number, z: number, x2: number, z2: number) => {
      if (Math.abs(heightAt(x, z) - heightAt(x2, z2)) * ART_VOXELS_PER_M > STEP_CUBES && (onHill(x, z) || onHill(x2, z2))) expected.push(`${(x + x2) / 2}|${(z + z2) / 2}`);
    };
    for (let x = -HALF_M + CELL_M / 2; x < HALF_M; x += CELL_M) for (let z = -HALF_M + CELL_M / 2; z < HALF_M; z += CELL_M) { compare(x, z, x + CELL_M, z); compare(x, z, x, z + CELL_M); }
    lines += expected.length;
    assert.deepEqual(closedSides(levelBlockers(layout)), expected.sort(), `map ${i}`);
  }
  assert.ok(lines > 1000, `${lines} places compared`);
});

test("people go up every flight of steps, however steep and wherever it lies, but not over its sides", () => {
  const go = (floors: RoomLayoutFloor[], from: [number, number], x: number, z: number, seconds: number) => {
    const world = worldOf(floors);
    let place = { x: from[0], z: from[1] };
    for (let i = 0; i < seconds * 20; i += 1) place = movePlayer(place, { x, z }, 1 / 20, world);
    return place;
  };
  for (const rise of [0.5, 1, 1.5, 2]) for (let length = 0.5; length <= 3.5; length += 0.5) for (const off of [0, 0.06, 0.125, 0.2]) {
    const name = `${rise} m high, ${length} m long, moved by ${off} m`, edge = 2 + off;
    // Steps to the north, and the same place turned to the west.
    const north = [floor(off, 0, 8, 2 * edge, "grass", { rise }), floor(off, edge + length / 2, 2, length, "slabs", { rise, steps: "north" })];
    assert.ok(go(north, [off, edge + length + 1], 0, -1, 3).z < 0, name);
    const west = [floor(0, off, 2 * edge, 8, "grass", { rise }), floor(edge + length / 2, off, length, 2, "slabs", { rise, steps: "west" })];
    assert.ok(go(west, [edge + length + 1, off], -1, 0, 3).x < 0, `${name}, to the west`);
    if (rise >= 1 && length >= 2) assert.ok(go(north, [off + 3, edge + 0.4], -1, 0, 3).x > off + 1, `${name}: closed beside its upper half`);
  }
  const twoFlights = [floor(0, -5, 8, 6, "grass", { rise: 2 }), floor(0, -1, 2, 2, "slabs", { rise: 2, from: 1, steps: "north" }), floor(0, 1, 2, 2, "slabs", { rise: 1, steps: "north" })];
  assert.ok(go(twoFlights, [0, 3], 0, -1, 3).z < -3, "one flight goes on where the other ends");
  const halfWay = [floor(0, 0, 8, 4, "grass", { rise: 2 }), floor(0, 3, 2, 2, "slabs", { rise: 1, steps: "north" })];
  assert.ok(go(halfWay, [0, 5], 0, -1, 3).z > 2, "steps that end too low do not help");
});

test("a kerb and a terrace of one step are open on all sides, also beside a road", () => {
  for (const beside of ["grass", "asphalt"] as const) {
    const closed = (rise: number) => levelBlockers(map([floor(0, 4, 10, 4, beside), floor(0, 0, 10, 4, "slabs", { rise })])).length;
    assert.deepEqual([closed(0.25), closed(MAX_STEP_M)], [0, 0], beside);
    assert.equal(closed(0.4), 4, `${beside}: higher than a step`);
  }
});

test("a round pond with stepping stones and a bridge is water exactly where no other floor lies", () => {
  const pond = floor(0, 0, 20, 16, "water", { shape: "round" }), bridge = floor(0, 0, 2, 18, "deck"), stones = list(6, (i) => floor(3 + i, (i % 3) * 2 - 2, 0.9, 0.9, "slabs")), blockers = floorBlockers([pond, bridge, ...stones]);
  const wet = (x: number, z: number) => blockers.some((area) => Math.abs(x - area.x) < area.width / 2 && Math.abs(z - area.z) < area.depth / 2);
  assert.ok(wet(-5, 0.1) && wet(5, 5.1) && !wet(-9.5, 7.1), "water in the middle, none in the corner");
  for (const place of [[0, 0], [0.9, 7], ...stones.map(({ x, z }) => [x, z])] as const) assert.ok(!wet(place[0]!, place[1]!), `${place}`);
  assert.deepEqual(floorBlockers([bridge, floor(0, 0, 4, 4, "grass")]), []);
});

test("a car keeps its body away from water and cliffs, a person may stand at the edge", () => {
  const world = worldOf([floor(-10, 0, 10, 10, "water"), floor(10, 0, 10, 10, "grass", { rise: 1 })]), car = { ...world, playerRadius: 0.48 };
  const free = (who: typeof world, x: number) => isPositionWalkable({ x, z: 0 }, who);
  assert.deepEqual([free(world, -4.87), free(car, -4.87), free(car, -4.6)], [true, false, true], "shore at -5");
  assert.deepEqual([free(world, 4.75), free(car, 4.75), free(car, 4.5)], [true, false, true], "cliff at 5");
});

test("nobody in front of a hill is drawn on top of it, wherever its front lies", () => {
  for (const depth of [6, 5.75, 6.2, 6.25]) {
    const layout = map([floor(0, 0, 10, depth, "grass", { rise: 2 })]), world = campusWorldFromConfig({ layout }), heightAt = groundHeight(layout);
    for (let x = -4; x <= 4; x += 0.2) {
      let place = { x, z: 6 };
      for (let i = 0; i < 60; i += 1) place = movePlayer(place, { x: 0, z: -1 }, 1 / 20, world);
      assert.equal(heightAt(place.x, place.z), 0, `front at ${depth / 2}, stopped at ${place.x}, ${place.z}`);
    }
  }
});
