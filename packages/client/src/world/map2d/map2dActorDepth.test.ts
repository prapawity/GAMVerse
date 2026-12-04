import assert from "node:assert/strict";
import { test } from "node:test";
import { actorSortDepth } from "./map2dActorDepth";

const bed = { left: 0, right: 1, far: -1, near: 1 };

test("M2: a person beside a deep prop draws over it", () => {
  assert.ok(actorSortDepth({ x: 1.5, z: 0 }, [bed]) > bed.near);
});

test("M3: a person behind a deep prop, overlapping it left to right, stays behind", () => {
  assert.equal(actorSortDepth({ x: 0.5, z: -1.5 }, [bed]), -1.5);
});

test("a person far to the side or in front is not changed", () => {
  assert.equal(actorSortDepth({ x: 5, z: 0 }, [bed]), 0);
  assert.equal(actorSortDepth({ x: 0.5, z: 1.5 }, [bed]), 1.5);
});
