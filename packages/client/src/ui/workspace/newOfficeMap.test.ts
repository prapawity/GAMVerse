import assert from "node:assert/strict";
import { test } from "node:test";
import { desksPerTeam, keptTeamCount, newOfficeMap, NEW_OFFICE_MAPS, teamsNeeded, type NewOfficeMapKind } from "./newOfficeMap";

test("people who do not divide evenly still get a desk each", () => {
  assert.equal(desksPerTeam(20, 2), 10);
  assert.equal(desksPerTeam(20, 3), 7);
  assert.equal(desksPerTeam(1, 4), 1);
  for (const [people, teams] of [[0, 1], [10, 0], [1.5, 1], [33, 2], [Number.NaN, 1]] as const) assert.ok(Number.isNaN(desksPerTeam(people, teams)), `${people} people in ${teams} teams`);
});

test("every kind of map has a desk for everybody under the names of the teams", () => {
  for (const kind of Object.keys(NEW_OFFICE_MAPS) as NewOfficeMapKind[]) {
    const { zones, props, spawnPoint } = newOfficeMap({ kind, people: 7, teamNames: ["Sales", "Design"], seed: 3, language: "en" }), desks = zones.filter((zone) => zone.kind === "private");
    assert.equal(desks.length, 8, kind);
    for (const team of ["Sales", "Design"]) assert.equal(desks.filter((desk) => desk.name.startsWith(team)).length, 4, kind);
    assert.ok(spawnPoint, kind);
    assert.equal(props.some((prop) => prop.asset.includes("-desk")), kind !== "campus-empty", kind);
  }
  assert.throws(() => newOfficeMap({ kind: "village", people: 40, teamNames: ["One"], seed: 1, language: "en" }), /Add more teams/);
});

test("100 people are not refused: the number of teams is found by itself", () => {
  assert.deepEqual([1, 16, 17, 20, 100, 4_000].map(teamsNeeded), [1, 1, 2, 2, 7, 250]);
  for (const people of [1, 33, 100, 150, 4_000]) assert.ok(!Number.isNaN(desksPerTeam(people, teamsNeeded(people))), `${people} people`);
  assert.equal(teamsNeeded(Number.NaN), 1);
  assert.equal(keptTeamCount(100, 10), 10, "a chosen number stays while it is enough");
  assert.deepEqual([keptTeamCount(100, 2), keptTeamCount(100, null)], [null, null]);
});

test("a village gets the names of its places in the language of the person who makes it", () => {
  const names = (language: "th" | "en") => newOfficeMap({ kind: "village", people: 20, teamNames: ["บัญชี", "ขาย"], seed: 3, language }).zones.filter(({ kind }) => kind !== "private").map(({ name }) => name);
  const thai = names("th"), english = names("en");
  for (const name of ["ลานหมู่บ้าน", "คาเฟ่"]) assert.ok(thai.includes(name), name);
  assert.deepEqual(thai.filter((name) => /[A-Za-z]/.test(name)), [], "no English name in a Thai village");
  for (const name of ["Village square", "Café"]) assert.ok(english.includes(name), name);
});
