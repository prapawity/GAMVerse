import assert from "node:assert/strict";
import test from "node:test";
import { PROP_SETS, roomPropDefinition, type RoomLayout } from "@gammyverse/shared";
import { planSet, SET_WORDS } from "./placeSet.js";

let count = 0;
const id = () => `new-${(count += 1)}`;
const map = (rest: Partial<RoomLayout> = {}): RoomLayout => ({ version: 1, props: [], zones: [], walls: [], doors: [], dimensions: { width: 60, depth: 60 }, spawnPoint: { x: 0, z: 0 }, ...rest });

test("every set stands around the pressed place, complete and with its small things on the table", () => {
  for (const set of PROP_SETS) for (const quarter of [0, 1, 2, 3]) {
    const plan = planSet(set.id, quarter, { x: 15.3, z: 14.8 }, map(), id)!;
    assert.equal(plan.refused, null, `${set.id} ${quarter}`);
    assert.equal(plan.props.length, set.items.length, set.id);
    assert.ok(plan.props.every((prop) => Math.abs(prop.x - 15) <= 4 && Math.abs(prop.z - 15) <= 5));
    assert.equal(plan.props.filter((prop) => prop.elevation).length, set.items.filter((item) => item.onSurface).length);
    assert.equal(new Set(plan.props.map((prop) => prop.id)).size, plan.props.length);
  }
  assert.equal(planSet("nothing", 0, { x: 0, z: 0 }, map(), id), null);
});

test("the place where people come in stays free, and a refusal names what is in the way", () => {
  assert.equal(planSet("lounge", 0, { x: 1, z: 1 }, map(), id)!.refused, SET_WORDS.entrance);
  const sofa = roomPropDefinition("vx-sofa-two-teal")!;
  const taken = map({ props: [{ id: "old", asset: sofa.asset, x: 15, z: 15, rotation: 0, collision: true, width: sofa.width, depth: sofa.depth }] });
  assert.match(planSet("lounge", 0, { x: 15, z: 15 }, taken, id)!.refused!, /does not fit here: .+ stands in something else/);
});
