import assert from "node:assert/strict";
import test from "node:test";
import { campusCivicDesign, generateCampusMap } from "@gammyverse/shared";
import { alignGeneratedAircraft } from "./alignGeneratedAircraft";

test("only unedited aircraft at former stands are moved to the new stands", () => {
  const { layout } = generateCampusMap({ totalPeople: 50, peoplePerTeam: 10, teamCount: 5 });
  const design = campusCivicDesign(layout)!;
  const centre = (design.airfield.x + design.football.x) / 2;
  const gap = Math.min(12, (design.airfield.width + design.football.width - 12) / 2);
  // New offices have mounts. Recreate only the old, previously saved stands.
  const props = ["transport-helicopter", "transport-shuttle", "transport-starfighter"].map((asset, index) => ({
    id: "campus-airfield-aircraft-" + (index + 1), asset, x: centre + (index - 1) * gap, z: 0,
    width: 2, depth: 2.4, rotation: 0, collision: true,
  }));
  const ops = alignGeneratedAircraft(layout, props);
  assert.equal(ops.length, 3);
  for (const [index, op] of ops.entries()) assert.deepEqual({ x: op.prop.x, z: op.prop.z }, design.pads[index]);
  const edited = props.map(prop => prop.id === "campus-airfield-aircraft-2" ? { ...prop, z: 1 } : prop);
  assert.ok(!alignGeneratedAircraft(layout, edited).some(op => op.base.id === "campus-airfield-aircraft-2"));
  const occupied = [...props, { ...props.find(prop => prop.id === "campus-airfield-aircraft-1")!, id: "custom", ...design.pads[0]! }];
  assert.ok(!alignGeneratedAircraft(layout, occupied).some(op => op.base.id === "campus-airfield-aircraft-1"));
});

test("the one-time aircraft alignment is available only in the original layout", async () => {
  const { mayAlignGeneratedAircraft } = await import("./alignGeneratedAircraft.js");
  assert.equal(mayAlignGeneratedAircraft("village"), false);
  assert.equal(mayAlignGeneratedAircraft("original"), true);
});
