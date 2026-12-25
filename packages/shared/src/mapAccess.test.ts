import assert from "node:assert/strict";
import test from "node:test";
import { createCampusOfficeDraft, generateVillage, newlyBlockedEntrances, roomZoneEntranceIssues, spawnProblem, type RoomLayout, type RoomLayoutFloor } from "./index.js";

const floor = (id: string, x: number, z: number, width: number, depth: number, part: Partial<RoomLayoutFloor> = {}): RoomLayoutFloor => ({ id, x, z, width, depth, look: "grass", ...part });
/** A room of 6 x 6 m with its only door in the south wall. */
const room = (id: string, x: number): Pick<RoomLayout, "zones" | "walls" | "doors"> => ({
  zones: [{ id, name: id, kind: "meeting", x, z: -10, width: 6, depth: 6, color: "#8ecae6" }],
  walls: [{ id: `${id}-south`, axis: "horizontal", x, z: -7, length: 6, thickness: 0.2, height: 2.4 }],
  doors: [{ id: `${id}-entrance-1`, wallId: `${id}-south`, offset: 0, width: 1.2, kind: "door", leaves: 1 }],
});
const map = (part: Partial<RoomLayout> = {}): RoomLayout => ({ version: 1, dimensions: { width: 60, depth: 60 }, ground: { look: "grass" }, props: [], ...room("blue", 0), ...part });
const POND = floor("pond", 0, -5, 8, 3, { look: "water" }), HILL = floor("hill", 0, -10, 8, 8, { rise: 1 });
const FENCE = { id: "fence", axis: "horizontal" as const, x: 0, z: -6.4, length: 8, thickness: 0.2, height: 1 };

test("a pond, a hill or a fence before the only door is noticed although the room itself did not change", () => {
  assert.deepEqual(newlyBlockedEntrances(map(), null), []);
  const blocked = [{ zoneId: "blue", doorId: "blue-entrance-1" }];
  assert.deepEqual(newlyBlockedEntrances(map({ floors: [POND] }), map()), blocked);
  assert.deepEqual(newlyBlockedEntrances(map({ floors: [floor("hill", 0, -10, 8, 7, { rise: 1 })] }), map()), blocked);
  assert.deepEqual(newlyBlockedEntrances(map({ walls: [...map().walls, FENCE] }), map()), blocked);
  assert.deepEqual(newlyBlockedEntrances(map({ floors: [HILL, floor("steps", 0, -4, 3, 4, { look: "slabs", rise: 1, steps: "north" })] }), map()), [], "a hill with steps before the door is fine");
});

test("a door that was blocked before does not stop another edit, a new room with a blocked door does", () => {
  const before = map({ floors: [POND] }), renamed = { ...before, zones: before.zones.map((zone) => ({ ...zone, name: "Green" })) };
  assert.deepEqual(newlyBlockedEntrances(renamed, before), []);
  const red = room("red", 2), more = { ...before, zones: [...before.zones, ...red.zones], walls: [...before.walls, ...red.walls], doors: [...before.doors, ...red.doors] };
  assert.deepEqual(newlyBlockedEntrances(more, before), [{ zoneId: "red", doorId: "red-entrance-1" }]);
  assert.deepEqual(roomZoneEntranceIssues(more, new Set(["blue"])).map(({ zoneId }) => zoneId), ["blue"], "one room can be asked for alone");
});

test("people arrive on dry ground from which they can walk away", () => {
  const arrive = (part: Partial<RoomLayout>) => spawnProblem(map(part)), spawnPoint = { x: 10, z: 10 };
  assert.equal(arrive({}), null);
  assert.equal(arrive({ spawnPoint }), null);
  assert.match(arrive({ floors: [floor("pond", 0, 0, 12, 10, { look: "water", shape: "round" })] })!, /Set a spawn point/);
  assert.equal(arrive({ floors: [floor("pond", 0, 0, 12, 10, { look: "water", shape: "round" })], spawnPoint }), null);
  assert.match(arrive({ floors: [floor("pond", 10, 10, 4, 4, { look: "water" })], spawnPoint })!, /walkable ground/);
  const closedHill = floor("hill", 10, 10, 6, 6, { rise: 2 });
  assert.match(arrive({ floors: [closedHill], spawnPoint })!, /cannot walk away/);
  assert.equal(arrive({ floors: [closedHill, floor("steps", 10, 15, 2, 4, { look: "slabs", rise: 2, steps: "north" })], spawnPoint }), null);
  assert.match(arrive({ floors: [floor("lake", 10, 10, 20, 20, { look: "water" }), floor("island", 10, 10, 6, 6)], spawnPoint })!, /cannot walk away/);
});

test("the maps that the generators make have no such problem", () => {
  for (const layout of [generateVillage({ teamCount: 5, peoplePerTeam: 5, seed: 7, teamNames: [] }).layout, createCampusOfficeDraft({ totalPeople: 20, peoplePerTeam: 10, teamCount: 2, teamNames: ["A", "B"], seed: 3 }, "furnished").layout]) {
    assert.equal(spawnProblem(layout), null);
    assert.deepEqual(newlyBlockedEntrances(layout, null), []);
  }
});
