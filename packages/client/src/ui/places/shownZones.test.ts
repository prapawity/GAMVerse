import assert from "node:assert/strict";
import test from "node:test";
import { generateVillage, teamHouses } from "@gammyverse/shared";
import { shownZones, withShownName } from "./shownZones";
import { walkablePlaces } from "./walkablePlaces";

const { layout } = generateVillage({ teamCount: 3, peoplePerTeam: 4, teamNames: ["Accounts", "Sales", "Design"], seed: 1 }), tables = new Set(teamHouses(layout).map(({ tableId }) => tableId));
const shown = shownZones(layout.zones, walkablePlaces(layout), (team) => `Meeting table, ${team}`);

test("the table of a team is called a table, and every other place keeps its name", () => {
  assert.equal(tables.size, 3);
  for (const [at, zone] of layout.zones.entries()) assert.equal(shown[at]!.name, tables.has(zone.id) ? `Meeting table, ${zone.name}` : zone.name);
});

test("the stored zones stay as they are", () => {
  const before = JSON.stringify(layout.zones);
  shownZones(layout.zones, walkablePlaces(layout), () => "changed");
  assert.equal(JSON.stringify(layout.zones), before);
});

test("a booking of a team table is read with the same name as the table in the list", () => {
  const table = shown.find(({ id }) => tables.has(id))!;
  assert.equal(withShownName({ zoneId: table.id, zoneName: "Accounts" }, shown).zoneName, table.name);
  assert.equal(withShownName({ zoneId: "gone", zoneName: "Old room" }, shown).zoneName, "Old room");
});
