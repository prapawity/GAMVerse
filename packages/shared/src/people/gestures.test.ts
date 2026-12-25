import assert from "node:assert/strict";
import { test } from "node:test";
import { GESTURE_GROUPS, GESTURES, gestureOf, isGestureId } from "./gestures.js";
import { personMoment, pictureOf, poseOf } from "./personMoment.js";
import { poseClip } from "./personPoses.js";
import { handThing } from "./things/index.js";

test("every gesture names a clip that exists, a thing that fits, both names and a group", () => {
  assert.equal(new Set(GESTURES.map(({ id }) => id)).size, GESTURES.length);
  for (const { id, name, group, clip, lasts, iconAt } of GESTURES) {
    const shown = poseClip(clip);
    assert.ok(shown, `${id} shows ${clip}`);
    assert.equal(lasts, shown.loop ? "loop" : shown.lengthS, id);
    assert.ok(name.en && /[\u0e00-\u0e7f]/.test(name.th) && GESTURE_GROUPS.includes(group) && iconAt >= 0 && iconAt < 1, id);
    const needs = gestureOf(id)!.thing;
    if (needs) assert.equal(handThing(needs)?.use, clip, `${needs} is made for ${id}`);
  }
});

test("only ids from the list are accepted", () => {
  for (const { id } of GESTURES) assert.ok(isGestureId(id));
  for (const wrong of ["", "idle", "sleep", "Wave", "wave ", "constructor", "__proto__", 1, null, undefined, {}, ["wave"]]) assert.equal(isGestureId(wrong), false, String(wrong));
});

const gesture = (id: string, elapsedS = 0.6) => ({ id, elapsedS });

test("a gesture takes its thing into the hand, or uses the one that is there", () => {
  assert.equal(personMoment({ motion: "stand", gesture: gesture("drink") }, 0).thing, "coffee");
  assert.equal(personMoment({ motion: "stand", thing: "bubble-tea", gesture: gesture("drink") }, 0).thing, "bubble-tea");
  assert.equal(personMoment({ motion: "stand", thing: "flag", gesture: gesture("drink") }, 0).thing, "coffee");
  assert.equal(personMoment({ motion: "sit", gesture: gesture("read") }, 0).thing, "book", "people read while they sit");
});

test("who carries something waves with the other hand and keeps the thing", () => {
  const pose = poseOf(personMoment({ motion: "stand", thing: "coffee", gesture: gesture("wave") }, 0)), carrying = poseOf(personMoment({ motion: "stand", thing: "coffee" }, 0));
  assert.deepEqual(pose.armR, carrying.armR);
  assert.notDeepEqual(pose.armL, carrying.armL);
  const both = personMoment({ motion: "stand", thing: "box", gesture: gesture("wave") }, 0);
  assert.equal(both.thing, undefined, "with both hands full the box is put down for a moment");
});

test("a party popper goes off only at the height of the cheer", () => {
  const fired = (thing: string | undefined, id: string, elapsedS: number) => Boolean(poseOf(personMoment({ motion: "stand", thing, gesture: gesture(id, elapsedS) }, 0)).inUse);
  assert.equal(fired("party-popper", "cheer", 0.05), false);
  assert.equal(fired("party-popper", "cheer", 0.7), true);
  assert.equal(fired("watering-can", "cheer", 0.7), false, "no water is spilled");
});

test("talking shows on the picture, a gesture comes first, and sleepers and typists hold nothing", () => {
  const name = (activity: Parameters<typeof personMoment>[0]) => pictureOf(personMoment(activity, 0)).id;
  assert.match(name({ motion: "stand", talking: true }), /\+talk/);
  assert.match(name({ motion: "walk", stride: 0, talking: true, handRaised: true }), /^walk0\+raise-hand/);
  assert.match(name({ motion: "stand", talking: true, gesture: gesture("nod") }), /\+nod/);
  assert.equal(personMoment({ motion: "sleep", thing: "coffee" }, 0).thing, undefined);
  assert.equal(personMoment({ motion: "sit", working: true, thing: "coffee" }, 0).thing, undefined);
  assert.equal(personMoment({ motion: "stand", thing: "sword" }, 0).thing, undefined, "an unknown thing is an empty hand");
});
