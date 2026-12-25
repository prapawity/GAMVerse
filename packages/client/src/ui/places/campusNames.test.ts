import assert from "node:assert/strict";
import test from "node:test";
import { createCampusOfficeDraft } from "@gammyverse/shared";
import { sayer } from "../words/words";
import { withCampusNames } from "./campusNames";
import { walkablePlaces } from "./walkablePlaces";

const campus = (teamCount: number, peoplePerTeam: number) => createCampusOfficeDraft({ totalPeople: teamCount * peoplePerTeam, peoplePerTeam, teamCount, seed: 7 }, "furnished").layout;

test("every place of a space campus has a Thai name for a Thai reader, in a small and in a large one", () => {
  for (const [teams, people] of [[4, 5], [10, 15]] as const) {
    const names = walkablePlaces(withCampusNames(campus(teams, people), sayer("th"))).map(({ name }) => name);
    assert.ok(names.includes("ห้องประชุม 1") && names.includes("หอประชุม"), `${teams} teams`);
    assert.deepEqual(names.filter((name) => /[A-Za-z]/.test(name)), [], `${teams} teams`);
  }
});

test("the stored map and the English names stay as they are", () => {
  const layout = campus(4, 5), before = JSON.stringify(layout);
  withCampusNames(layout, sayer("th"));
  assert.equal(JSON.stringify(layout), before);
  assert.deepEqual(withCampusNames(layout, sayer("en")).zones, layout.zones);
});

test("a name that somebody gave stays, and so does a room that only sounds like one of the campus", () => {
  const layout = campus(10, 15), renamed = { ...layout, zones: layout.zones.map((zone) => zone.id === "shared-lobby" ? { ...zone, name: "Garden hall" } : zone.id === "shared-townhall" ? { ...zone, id: "zone-1" } : zone) }, shown = withCampusNames(renamed, sayer("th")).zones;
  assert.equal(shown.find(({ id }) => id === "shared-lobby")!.name, "Garden hall");
  assert.equal(shown.find(({ id }) => id === "zone-1")!.name, "Town Hall");
});
