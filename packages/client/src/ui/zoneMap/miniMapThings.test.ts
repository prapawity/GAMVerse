import assert from "node:assert/strict";
import { test } from "node:test";
import { dotsOf, teamNumbers } from "./miniMapThings";
import type { ZoneMapRegion } from "./zoneMapModel";

const region = (id: string, more: Partial<ZoneMapRegion>): ZoneMapRegion => ({ id, label: id, category: "team", x: 1, z: 2, width: 9, depth: 9, seats: [], ...more });

test("teams show their number, from the plan or from their name; rooms show none", () => {
  const numbers = teamNumbers([region("a", { teamNumber: 7, label: "บ้านทีม 3" }), region("b", { label: "Team 12" }), region("c", { label: "Design" }), region("d", { category: "meeting", label: "Meeting 4" })]);
  assert.deepEqual(numbers.map(({ id, text }) => [id, text]), [["a", "7"], ["b", "12"]]);
});

test("other people are dots, the own person is not", () => {
  const people = new Map([["me", { x: 1, z: 1 }], ["one", { x: -3.26, z: 40 }], ["two", { x: 0, z: 0 }]]);
  assert.equal(dotsOf(people, "me"), "M-3.3 40.0h0M0.0 0.0h0");
  assert.equal(dotsOf(new Map(), null), "");
});
