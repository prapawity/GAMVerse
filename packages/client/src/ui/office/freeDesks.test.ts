import assert from "node:assert/strict";
import test from "node:test";
import { generateVillage, teamHouses, TEN_TEAM_VILLAGE_VARIANT } from "@gammyverse/shared";
import { walkablePlaces } from "../places/walkablePlaces";
import { sayer } from "../words/words";
import { deskList, findDesks, freeDesks } from "./freeDesks";
import { zone } from "./testOffice";

const en = sayer("en");
const single = { props: [], zones: [zone("room", { kind: "private", name: "Sales Office 02" })] };
const desk = { id: "stable", zoneId: "room", officeId: "office", ownerUsername: null };
const source = { loading: false, configVersion: 1, error: null, desks: [desk] };

test("loading, failed and fully occupied are distinct, and only desks with a matching private room are offered", () => {
  assert.deepEqual(deskList(single, [], { ...source, loading: true }, en), { state: "loading" });
  assert.deepEqual(deskList(single, [], { ...source, error: "offline" }, en), { state: "failed" });
  assert.deepEqual(deskList(single, [], { ...source, desks: [{ ...desk, ownerUsername: "another" }] }, en), { state: "ready", items: [] });
  assert.deepEqual(freeDesks(single, [], [{ ...desk, zoneId: "retired" }], en), []);
  assert.deepEqual(freeDesks(single, [], [desk], en).map(row => row.name), ["Sales Office 02"]);
});

test("open desks keep their 2D plate number within each team, independent of server order, occupancy and search", () => {
  const { layout } = generateVillage({ teamCount: 2, peoplePerTeam: 4, seed: 1 });
  const [first, second] = teamHouses(layout);
  const desks = [first, second].flatMap(house => house.desks.map(({ zoneId, number }) =>
    ({ ...desk, id: "stable-" + zoneId, zoneId, ownerUsername: number === 1 ? "taken" : null }))).reverse();
  const list = freeDesks(layout, walkablePlaces(layout), desks, en);
  assert.deepEqual(list.map(row => row.name), ["Desk 2", "Desk 3", "Desk 4", "Desk 2", "Desk 3", "Desk 4"]);
  const match = findDesks(list, second.name + " 3");
  assert.deepEqual(match, [{ id: "stable-" + second.desks[2].zoneId, zoneId: second.desks[2].zoneId, name: "Desk 3", team: second.name }]);
});

test("paired village uses the same localised team sign and desk number as the map", () => {
  const { layout } = generateVillage({ teamCount: 10, peoplePerTeam: 14, variant: TEN_TEAM_VILLAGE_VARIANT, seed: 1 });
  const house = teamHouses(layout).find(house => house.id === "team-2")!, last = house.desks.at(-1)!;
  for (const language of ["th", "en"] as const) {
    const places = walkablePlaces(layout, language);
    const [free] = freeDesks(layout, places, [{ ...desk, zoneId: last.zoneId }], sayer(language));
    assert.equal(free.name, language === "th" ? "โต๊ะ 14" : "Desk 14");
    assert.equal(free.team, places.find(place => place.id === house.id)?.name);
    assert.ok(free.team?.includes("02"));
  }
});
