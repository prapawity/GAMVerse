import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { HAND_THINGS } from "@gammyverse/shared";
import { MAX_HAND_THING_ABOVE_PALM_M, MAX_HAND_THING_DEPTH_FROM_PALM_M, MAX_HAND_THING_EXTENT_M, ThingInHand } from "./thingInHand";

test("every first-person item is capped around the palm and stable frames reuse its mesh", () => {
  const carry = new ThingInHand();
  let held: THREE.Object3D | null = null, changes = 0;
  const hands = { hold(item: THREE.Object3D | null) { held = item; changes++; } };
  for (const { id } of HAND_THINGS) {
    carry.update(hands, { motion: "stand", thing: id }, 0, true);
    assert.ok(held, id);
    const box = new THREE.Box3().setFromObject(held!), size = box.getSize(new THREE.Vector3());
    assert.ok(Math.max(size.x, size.y, size.z) <= MAX_HAND_THING_EXTENT_M + 1e-6, id);
    assert.ok(box.max.y <= MAX_HAND_THING_ABOVE_PALM_M + 1e-6, id);
    assert.ok(Math.max(Math.abs(box.min.z), Math.abs(box.max.z)) <= MAX_HAND_THING_DEPTH_FROM_PALM_M + 1e-6, id);
    const before = changes; carry.update(hands, { motion: "stand", thing: id }, 1, true); assert.equal(changes, before);
  }
  carry.update(hands, { motion: "stand", thing: "coffee" }, 1, false);
  assert.equal(held, null);
  carry.update(hands, { motion: "stand", thing: "coffee" }, 1, true);
  assert.ok(held);
});

test("raising a hand puts a two-handed book away and lowering it restores the selected book", () => {
  const carry = new ThingInHand();
  let held: THREE.Object3D | null = null;
  const hands = { hold(item: THREE.Object3D | null) { held = item; } };
  carry.update(hands, { motion: "stand", thing: "book" }, 0, true);
  assert.ok(held);
  carry.update(hands, { motion: "stand", thing: "book", handRaised: true }, 0.5, true);
  assert.equal(held, null);
  carry.update(hands, { motion: "stand", thing: "book", handRaised: false }, 1, true);
  assert.ok(held);
  carry.update(hands, { motion: "stand", thing: "book", dancing: true }, 1.5, true);
  assert.ok(held);
});

test("the first-person phone screen stands above the fingers with a visible face", () => {
  const carry = new ThingInHand();
  let held: THREE.Object3D | null = null;
  carry.update({ hold(item) { held = item; } }, { motion: "stand", gesture: { id: "phone-call", elapsedS: 1 } }, 1, true);
  assert.ok(held);
  const item = held as THREE.Object3D, box = new THREE.Box3().setFromObject(item);
  assert.equal(item.rotation.x, -Math.PI / 2);
  assert.ok(item.position.y > 0);
  assert.ok(box.max.y - box.min.y > 0.15, "the long screen remains legible");
  assert.ok(box.max.y <= MAX_HAND_THING_ABOVE_PALM_M + 1e-6);
});
