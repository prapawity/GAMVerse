import assert from "node:assert/strict";
import test from "node:test";
import { campusWorldFromConfig, generateVillage, isPositionWalkable, teamHouses, TEN_TEAM_VILLAGE_VARIANT } from "@gammyverse/shared";
import { walkablePlaces } from "./walkablePlaces";

for (const [teamCount, peoplePerTeam] of [[2, 4], [8, 8], [10, 10]] as const) test(`${teamCount} teams of ${peoplePerTeam}: every shared place, meeting room and team house is in the list once, and no desk`, () => {
  const { layout } = generateVillage({ teamCount, peoplePerTeam, seed: 1 }), places = walkablePlaces(layout), of = (kind: string) => places.filter((place) => place.kind === kind);
  assert.deepEqual(places.map(({ id }) => id).sort(), layout.zones.filter(({ kind }) => kind !== "private").map(({ id }) => id).sort());
  assert.deepEqual(of("team").map(({ name }) => name), teamHouses(layout).map(({ name }) => name));
  assert.equal(of("team").length, teamCount);
  assert.deepEqual(of("shared").map(({ id }) => id), layout.zones.filter(({ kind }) => kind === "place").map(({ id }) => id));
  assert.ok(places.findIndex(({ kind }) => kind !== "shared") === of("shared").length, "shared places come first");
});

test("the walk to the square ends on free ground, not in the fountain in its middle", () => {
  for (const [teamCount, peoplePerTeam] of [[2, 4], [8, 8], [10, 10]] as const) {
    const { layout } = generateVillage({ teamCount, peoplePerTeam, seed: 1 }), world = campusWorldFromConfig({ version: 1, layout }), square = layout.zones.find(({ id }) => id === "square-1")!, { at } = walkablePlaces(layout).find(({ id }) => id === square.id)!;
    assert.ok(!isPositionWalkable(square, world), "a fountain stands in the middle");
    assert.ok(isPositionWalkable(at, world) && Math.abs(at.x - square.x) <= square.width / 2 && Math.abs(at.z - square.z) <= square.depth / 2);
  }
});


for (const seed of [1, 3, 7]) test(`ten-team village seed ${seed}: team homes and meetings have distinct free destinations`, () => {
  const { layout } = generateVillage({ teamCount: 10, peoplePerTeam: 14, variant: TEN_TEAM_VILLAGE_VARIANT, seed });
  const places = walkablePlaces(layout), houses = teamHouses(layout), world = campusWorldFromConfig({ version: 1, layout });
  assert.equal(places.filter(place => place.kind === "team").length, 10);
  assert.equal(new Set(places.map(place => place.id)).size, places.length);
  for (const house of houses) {
    const home = places.find(place => place.id === house.id), meeting = places.find(place => place.id === house.tableId);
    assert.ok(home, house.id);
    assert.ok(meeting, house.tableId);
    assert.equal(home.kind, "team");
    assert.equal(home.name, house.name);
    assert.equal(meeting.kind, "meeting");
    assert.notDeepEqual(home.at, meeting.at);
    assert.ok(isPositionWalkable(home.at, world), `${house.id} entrance`);
    assert.ok(isPositionWalkable(meeting.at, world), `${house.tableId} entrance`);
    const room = layout.zones.find(zone => zone.id === house.tableId)!;
    assert.ok(Math.abs(home.at.x - room.x) > room.width / 2 || Math.abs(home.at.z - room.z) > room.depth / 2, "team arrival is outside its meeting room");
    assert.notDeepEqual(meeting.at, { x: room.x, z: room.z }, "meeting arrival avoids the table centre");
  }
});

test("legacy destinations retain their original ids and zone centres except the arrival square", () => {
  const { layout } = generateVillage({ teamCount: 10, peoplePerTeam: 14, seed: 7 });
  for (const place of walkablePlaces(layout)) {
    const zone = layout.zones.find(zone => zone.id === place.id)!;
    const arrival = layout.spawnPoint;
    const arrivesHere = arrival && Math.abs(arrival.x - zone.x) <= zone.width / 2 && Math.abs(arrival.z - zone.z) <= zone.depth / 2;
    assert.deepEqual(place.at, arrivesHere ? arrival : { x: zone.x, z: zone.z });
  }
});
