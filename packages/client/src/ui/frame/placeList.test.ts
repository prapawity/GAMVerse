import assert from "node:assert/strict";
import test from "node:test";
import type { Place } from "./frameState";
import { found } from "./placeList";

const places: Place[] = [{ id: "a", name: "Village café", kind: "shared" }, { id: "b", name: "ห้องสมุด", kind: "shared" }, { id: "c", name: "Team 1", kind: "team" }];
const ids = (typed: string) => found(places, typed).map(({ id }) => id);

test("a part of the name finds a place, in Thai and in English, and nothing typed shows all", () => {
  assert.deepEqual(ids("  "), ["a", "b", "c"]);
  assert.deepEqual(ids("CAF"), ["a"]);
  assert.deepEqual(ids("สมุด"), ["b"]);
  assert.deepEqual(ids("pool"), []);
});

const paired: Place[] = [
  {id:"square",name:"Square",kind:"shared"},
  ...[1, 2, 10].flatMap(number => [
    { id:`team-${number}`,name:`Team ${String(number).padStart(2,"0")} · Sales`,kind:"team" as const,teamNumber:number },
    { id:`team-${number}-table`,name:`ห้องประชุม ${String(number).padStart(2,"0")} · การตลาด`,kind:"meeting" as const,teamNumber:number },
  ]),
];
test("number search identifies one team and its meeting, and combines with kind filters", () => {
  assert.deepEqual(found(paired,"1").map(p=>p.id),["team-1","team-1-table"]);
  assert.deepEqual(found(paired,"01").map(p=>p.id),["team-1","team-1-table"]);
  assert.deepEqual(found(paired,"10","meeting").map(p=>p.id),["team-10-table"]);
  assert.deepEqual(found(paired,"Sales","team").map(p=>p.id),["team-1","team-2","team-10"]);
  assert.equal(found(paired,"การตลาด","meeting").length,3);
  assert.equal(found(paired,"", "team").length,3);
  assert.equal(found(paired,"", "all"),paired);
});

test("All gives a numbered team and its meeting priority over incidental place numbers", () => {
  const numbered = [...paired, { id:"toilet",name:"Restroom 1",kind:"restroom" as const }, { id:"hall",name:"Hall 12",kind:"shared" as const }];
  assert.deepEqual(found(numbered,"1","all").map(p=>p.id),["team-1","team-1-table"]);
  assert.deepEqual(found(numbered,"01","all").map(p=>p.id),["team-1","team-1-table"]);
  assert.deepEqual(found(numbered,"1","meeting").map(p=>p.id),["team-1-table"]);
  assert.ok(found(numbered,"Restroom 1","all").some(p=>p.id === "toilet"));
  assert.deepEqual(found(numbered,"12","all").map(p=>p.id),["hall"]);
  const legacy = [{id:"old-team",name:"Team 1",kind:"team" as const},{id:"toilet",name:"Restroom 1",kind:"restroom" as const}];
  assert.deepEqual(found(legacy,"1","all").map(p=>p.id),["old-team","toilet"]);
});
