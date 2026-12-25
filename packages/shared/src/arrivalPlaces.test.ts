import assert from "node:assert/strict";
import test from "node:test";
import { ARRIVAL_SPACING_M, arrivalPlaces } from "./arrivalPlaces.ts";
import { campusWorldFromConfig, generateVillage, isPositionWalkable, type Position } from "./index.ts";

const SPAWN = { x: 4, z: -9 };
const gap = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.z - b.z);

test("the first people arrive side by side as the camera sees them, not one behind the other", () => {
  const places = arrivalPlaces(SPAWN);
  assert.deepEqual(places[0], SPAWN);
  for (const place of places.slice(1, 7)) assert.equal(place.z, SPAWN.z);
  assert.deepEqual(places.slice(1, 3).map(place => place.x - SPAWN.x).sort((a, b) => a - b), [-ARRIVAL_SPACING_M, ARRIVAL_SPACING_M]);
});

test("a full square keeps everybody apart, and nobody stands straight behind the next row", () => {
  const places = arrivalPlaces(SPAWN).slice(0, 100);
  for (const [index, place] of places.entries()) for (const other of places.slice(0, index)) {
    assert.ok(gap(place, other) >= ARRIVAL_SPACING_M - 1e-9);
    if (Math.abs(place.z - other.z) < 2 * ARRIVAL_SPACING_M - 1e-9 && place.z !== other.z) assert.ok(Math.abs(place.x - other.x) >= ARRIVAL_SPACING_M / 2 - 1e-9);
  }
  assert.equal(new Set(arrivalPlaces(SPAWN).map(({ x, z }) => `${x} ${z}`)).size, 441);
});

test("the office uses them: in the village two people arrive beside each other and 100 find room on the square", () => {
  const { layout } = generateVillage({ teamCount: 10, peoplePerTeam: 10, seed: 1 });
  const world = campusWorldFromConfig({ version: 1, layout });
  const free = world.spawnPoints.filter(place => isPositionWalkable(place, world)).slice(0, 100);
  // Benches and carts stand on the square, so the second place may be one row on.
  assert.ok(gap(free[0]!, free[1]!) >= ARRIVAL_SPACING_M && gap(free[0]!, free[1]!) < 2 * ARRIVAL_SPACING_M);
  assert.equal(free.length, 100);
  assert.ok(free.every(place => gap(place, layout.spawnPoint!) < 20));
});
