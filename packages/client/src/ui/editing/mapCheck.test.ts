import assert from "node:assert/strict";
import test from "node:test";
import { createCampusOfficeDraft, spawnProblem, type RoomLayout } from "@gammyverse/shared";
import { MAP_CHECK_WORDS, mapFault } from "./mapCheck.js";

const base = createCampusOfficeDraft({ totalPeople: 20, peoplePerTeam: 5, teamCount: 4, seed: 7 }, "furnished").layout;
const meeting = base.zones.find((zone) => zone.kind === "meeting" && base.doors.some((door) => door.id.startsWith(`${zone.id}-`)));

test("a map that nobody broke has no fault, and old faults elsewhere do not stop a save", () => {
  assert.equal(mapFault(base, base), null);
  assert.equal(mapFault(base, { ...base, zones: base.zones.map((zone, index) => (index === 0 ? { ...zone, name: "New name" } : zone)) }), null);
});

test("the fault names the room, so that people find it", () => {
  const { width } = base.dimensions!, room = meeting ?? base.zones[0]!;
  const moved: RoomLayout = { ...base, zones: base.zones.map((zone) => (zone.id === room.id ? { ...zone, name: "Quiet room", kind: "meeting", x: width } : zone)) };
  assert.equal(mapFault(base, moved), MAP_CHECK_WORDS.outside("Quiet room"));
  const wall = base.walls[0]!;
  assert.equal(mapFault(base, { ...base, spawnPoint: { x: wall.x, z: wall.z } }), "The place where people come in is blocked. Choose a free spot for it.");
});

test("furniture around the place where people come in does not stop a save of the map, as on the server", () => {
  const bare: RoomLayout = { version: 1, zones: [], walls: [], doors: [], props: [], spawnPoint: { x: 0, z: 0 } };
  const props = [[-1.5, 0, 0.6, 3.6], [1.5, 0, 0.6, 3.6], [0, -1.5, 3.6, 0.6], [0, 1.5, 3.6, 0.6]].map(([x, z, width, depth], index) => ({ id: `t${index}`, asset: "office-townhall-stage", x: x!, z: z!, rotation: 0, collision: true, width: width!, depth: depth! }));
  assert.ok(spawnProblem({ ...bare, props }), "the ring is closed");
  assert.equal(mapFault(bare, { ...bare, props }), null);
});
