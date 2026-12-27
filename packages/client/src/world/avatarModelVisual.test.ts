import assert from "node:assert/strict";
import test from "node:test";
import { advanceDeferredAvatarPosition, jumpHasExpired, shouldCreateAvatarRoot, shouldLoadAvatarModel } from "./avatarModelVisual";

test("3D avatar assets stay deferred in 2D, then load once when 3D returns", () => {
  assert.equal(shouldLoadAvatarModel(true, false, false, false), false);
  assert.equal(shouldLoadAvatarModel(false, false, false, false), true);
  assert.equal(shouldLoadAvatarModel(false, true, false, false), false);
  assert.equal(shouldLoadAvatarModel(false, false, true, false), false);
  assert.equal(shouldLoadAvatarModel(false, false, false, true), false);
});

test("main-scene avatar roots are deferred in 2D and created when 3D needs them", () => {
  assert.equal(shouldCreateAvatarRoot(false, false), false);
  assert.equal(shouldCreateAvatarRoot(true, false), true);
  assert.equal(shouldCreateAvatarRoot(true, true), false);
});

test("deferred avatar bookkeeping preserves movement state without accumulating idle drift", () => {
  const position = { x: 0, z: 0 };
  assert.equal(advanceDeferredAvatarPosition(position, { x: 1, z: 0 }, 1 / 60, true), true);
  assert.ok(position.x > 0 && position.x < 1);
  const nearlySettled = { x: position.x + 0.001, z: 0 };
  assert.equal(advanceDeferredAvatarPosition(position, nearlySettled, 1 / 60, true), false);
  assert.equal(position.x, nearlySettled.x);
});

test("deferred jump state expires at the normal animation deadline", () => {
  assert.equal(jumpHasExpired(100, 199, 100), false);
  assert.equal(jumpHasExpired(100, 200, 100), true);
});

test("a rolling chair turns with its rider, rests on the floor and detaches when they stand", async () => {
  const { Group } = await import("three");
  const { showRollingChair } = await import("./people/chairModel");
  const { CHAIR_SEAT_M } = await import("./people/chairSeat");
  const avatar = new Group();
  avatar.position.y = CHAIR_SEAT_M;
  showRollingChair(avatar, true, 0);
  const chair = avatar.children[0]!;
  assert.ok(CHAIR_SEAT_M > 0 && chair.children.length > 0);
  assert.equal(chair.position.y + avatar.position.y, 0);
  assert.equal(chair.rotation.y, Math.PI);
  showRollingChair(avatar, true, Math.PI);
  assert.equal(avatar.children.length, 1);
  assert.equal(chair.rotation.y, 0);
  const mesh = chair.children[0] as import("three").Mesh;
  const original = mesh.material;
  showRollingChair(avatar, true, 0, true);
  assert.notEqual(mesh.material, original);
  showRollingChair(avatar, false, 0);
  assert.equal(mesh.material, original, "a detached chair releases its private faded material");
  assert.equal(avatar.children.length, 0);
});

test("deferred own-avatar corrections after release do not leave a tail of walking or footsteps", () => {
  const current = { x: 1, z: 2 };
  assert.equal(advanceDeferredAvatarPosition(current, { x: 1.2, z: 2.1, manualMoving: false }, 0.05, true), false);
  assert.ok(current.x > 1 && current.x < 1.2, "deferred 3D and footstep poses finish forward without a snap");
  assert.ok(current.z > 2 && current.z < 2.1);
});
