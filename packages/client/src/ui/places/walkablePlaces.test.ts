import assert from "node:assert/strict";
import test from "node:test";
import { campusWorldFromConfig, generateVillage, isPositionWalkable, teamHouses } from "@gammyverse/shared";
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
