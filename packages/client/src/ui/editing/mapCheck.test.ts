import assert from "node:assert/strict";
import test from "node:test";
import { createCampusOfficeDraft, type RoomLayout } from "@gammyverse/shared";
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
  assert.equal(mapFault(base, { ...base, spawnPoint: { x: wall.x, z: wall.z } }), "The spawn point must be placed on walkable ground.");
});
