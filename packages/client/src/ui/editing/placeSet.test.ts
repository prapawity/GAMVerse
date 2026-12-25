import assert from "node:assert/strict";
import test from "node:test";
import { PROP_SETS, roomPropDefinition, type RoomLayout } from "@gammyverse/shared";
import { EMPTY_HAND, planSet, readySetInHand, SET_WORDS, thingInHand } from "./placeSet.js";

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

test("the hand holds one thing or one set, and nothing of a set is left when it is put away", () => {
  const set = PROP_SETS[1]!, held = readySetInHand(set.id, 1);
  assert.deepEqual([held.set, held.hint, held.asset], [{ id: set.id, quarter: 1 }, SET_WORDS.hint(set.label), set.items[0]!.asset]);
  assert.deepEqual(thingInHand("office-townhall-stage"), { asset: "office-townhall-stage", set: null, hint: null });
  assert.equal(thingInHand(null), EMPTY_HAND);
  assert.equal(readySetInHand("no such set", 0), EMPTY_HAND);
});
