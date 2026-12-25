import assert from "node:assert/strict";
import { test } from "node:test";
import { desksPerTeam, newOfficeMap, NEW_OFFICE_MAPS, type NewOfficeMapKind } from "./newOfficeMap";

test("people who do not divide evenly still get a desk each", () => {
  assert.equal(desksPerTeam(20, 2), 10);
  assert.equal(desksPerTeam(20, 3), 7);
  assert.equal(desksPerTeam(1, 4), 1);
  for (const [people, teams] of [[0, 1], [10, 0], [1.5, 1], [33, 2], [Number.NaN, 1]] as const) assert.ok(Number.isNaN(desksPerTeam(people, teams)), `${people} people in ${teams} teams`);
});

test("every kind of map has a desk for everybody under the names of the teams", () => {
  for (const kind of Object.keys(NEW_OFFICE_MAPS) as NewOfficeMapKind[]) {
    const { zones, props, spawnPoint } = newOfficeMap({ kind, people: 7, teamNames: ["Sales", "Design"], seed: 3 }), desks = zones.filter((zone) => zone.kind === "private");
    assert.equal(desks.length, 8, kind);
    for (const team of ["Sales", "Design"]) assert.equal(desks.filter((desk) => desk.name.startsWith(team)).length, 4, kind);
    assert.ok(spawnPoint, kind);
    assert.equal(props.some((prop) => prop.asset.includes("-desk")), kind !== "campus-empty", kind);
  }
  assert.throws(() => newOfficeMap({ kind: "village", people: 40, teamNames: ["One"], seed: 1 }), /Add more teams/);
});
