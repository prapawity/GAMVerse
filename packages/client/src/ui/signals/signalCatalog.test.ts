import assert from "node:assert/strict";
import test from "node:test";
import { GESTURES, HAND_THINGS } from "@gammyverse/shared";
import { GESTURE_GROUPS, GESTURE_NAMES, THING_GROUPS, THING_NAMES, gestureChoices, thingChoices } from "./signalCatalog";

test("every shared gesture and hand thing appears exactly once in its menu group with both names", () => {
  assert.deepEqual(GESTURE_GROUPS.flatMap(gestureChoices).map(one => one.id), GESTURES.map(one => one.id));
  assert.deepEqual([...THING_GROUPS.flatMap(thingChoices).map(one => one.id)].sort(), HAND_THINGS.map(one => one.id).sort());
  for (const group of GESTURE_GROUPS) assert.ok(gestureChoices(group).length > 0);
  for (const group of THING_GROUPS) assert.ok(thingChoices(group).length > 0);
  for (const item of [...GESTURES, ...HAND_THINGS, ...Object.values(GESTURE_NAMES), ...Object.values(THING_NAMES)]) {
    const name = "name" in item ? item.name : item;
    assert.ok(name.th.trim()); assert.ok(name.en.trim());
  }
});
