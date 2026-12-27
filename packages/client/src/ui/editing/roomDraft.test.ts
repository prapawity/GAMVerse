import assert from "node:assert/strict";
import test from "node:test";
import { roomPropDefinition, roomZoneEntranceIssues, type RoomLayout } from "@gammyverse/shared";
import { buildRoom, freeDoorPlace, furnitureInTheWay, insideMap, moveDoorsToClearSide, removeRoom, type RoomPlan } from "./roomDraft.js";

const SOFA = "vx-sofa-two-teal", sofa = roomPropDefinition(SOFA)!;
const at = (id: string, x: number, z: number) => ({ id, asset: SOFA, x, z, rotation: 0, collision: sofa.collision, width: sofa.width, depth: sofa.depth });
const map = (props: RoomLayout["props"] = []): RoomLayout => ({ version: 1, props, zones: [], walls: [], doors: [], dimensions: { width: 60, depth: 60 } });
const plan = (entrance: Partial<RoomPlan["entrance"]> = {}, rest: Partial<RoomPlan> = {}): RoomPlan => ({
  area: { x: 0, z: 0, width: 8, depth: 6 }, name: " Quiet room ", kind: "meeting", enclosed: true,
  entrance: { side: "south", kind: "door", leaves: 1, count: 1, offsets: [0], framed: false, ...entrance }, wall: { color: "#023047", finish: "wainscot" }, ...rest,
});

test("a room has four walls inside its area and a door that stays on its wall", () => {
  const layout = buildRoom(map(), plan({ offsets: [99] }), "r");
  assert.deepEqual([layout.zones[0]!.name, layout.walls.length, layout.doors.map((door) => [door.id, door.wallId, door.offset])], ["Quiet room", 4, [["r-entrance-1", "r-south", 3.4]]]);
  for (const wall of layout.walls) assert.ok(Math.abs(wall.x) + (wall.axis === "horizontal" ? wall.length : wall.thickness) / 2 <= 4.0001 && Math.abs(wall.z) + (wall.axis === "vertical" ? wall.length : wall.thickness) / 2 <= 3.0001);
  assert.equal(buildRoom(map(), plan({}, { enclosed: false }), "r").walls.length, 0);
  assert.ok(insideMap(plan(), { width: 8, depth: 6 }) && !insideMap(plan(), { width: 7, depth: 6 }));
});

test("a sofa in the door and one in the wall are named; one that stands inside is fine", () => {
  const before = map([at("door", 0, 3.6), at("wall", -4, 0), at("inside", 1, 0), at("far", 25, 25)]);
  const found = furnitureInTheWay(before, buildRoom(before, plan(), "r"), "r");
  assert.deepEqual(found, { door: [sofa.label], wall: [sofa.label] });
  const inside = map([at("inside", 1, 0)]);
  assert.deepEqual(furnitureInTheWay(inside, buildRoom(inside, plan(), "r"), "r"), { door: [], wall: [] });
});

test("Move the door finds the nearest free place, on another side when the whole wall is taken", () => {
  const one = map([at("door", 0, 4)]);
  const near = freeDoorPlace(one, plan())!;
  assert.equal(near.side, "south");
  assert.ok(near.offset !== 0 && Math.abs(near.offset) <= 2.5);
  const row = map([-4, -2, 0, 2, 4].map((x) => at(`s${x}`, x, 4)));
  const other = freeDoorPlace(row, plan())!;
  assert.notEqual(other.side, "south");
  const placed = buildRoom(row, plan({ side: other.side, offsets: [other.offset] }), "r");
  assert.deepEqual([furnitureInTheWay(row, placed, "r").door, roomZoneEntranceIssues(placed, new Set(["r"])).length], [[], 0]);
});

test("the door of a room at the edge moves to a side where people can get in, and a deleted room leaves nothing behind", () => {
  const edge = plan({ side: "north" }, { area: { x: 0, z: -27, width: 8, depth: 6 } });
  const layout = buildRoom(map(), edge, "r");
  assert.ok(roomZoneEntranceIssues(layout, new Set(["r"])).length > 0);
  const moved = moveDoorsToClearSide(layout, "r")!;
  assert.equal(roomZoneEntranceIssues(moved, new Set(["r"])).length, 0);
  assert.equal(moveDoorsToClearSide(map(), "r"), null);
  const two = buildRoom(layout, plan({}, { area: { x: 15, z: 15, width: 8, depth: 6 } }), "other");
  const left = removeRoom(two, "r");
  assert.deepEqual([left.zones.map((zone) => zone.id), left.walls.length, left.doors.length], [["other"], 4, 1]);
});

test("deleting a numbered team meeting removes its walls and doors and keeps its separate team destination", async () => {
  const { generateVillage, TEN_TEAM_VILLAGE_VARIANT } = await import("@gammyverse/shared");
  const { walkablePlaces } = await import("../places/walkablePlaces");
  const { layout } = generateVillage({ teamCount: 10, peoplePerTeam: 14, variant: TEN_TEAM_VILLAGE_VARIANT, seed: 7 });
  assert.equal(layout.walls.filter(wall => wall.id.startsWith("team-1-table-")).length, 4);
  const changed = removeRoom(layout, "team-1-table");
  assert.equal(changed.zones.some(zone => zone.id === "team-1-table"), false);
  assert.equal(changed.walls.some(wall => wall.id.startsWith("team-1-table-")), false);
  assert.equal(changed.doors.some(door => door.id.startsWith("team-1-table-") || door.wallId.startsWith("team-1-table-")), false);
  assert.ok(changed.zones.some(zone => zone.id === "team-1-office-1"));
  const places = walkablePlaces(changed);
  assert.equal(places.find(place => place.id === "team-1")?.kind, "team");
  assert.equal(places.some(place => place.id === "team-1-table"), false);
  const withoutMeetings = Array.from({ length: 10 }, (_, index) => `team-${index + 1}-table`).reduce(removeRoom, layout);
  assert.equal(walkablePlaces(withoutMeetings).filter(place => place.kind === "team").length, 10);
});
