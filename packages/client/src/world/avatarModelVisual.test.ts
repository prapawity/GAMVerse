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

test("a horse follows its rider heading, stays on the ground and releases private resources on dismount", async () => {
  const { Group } = await import("three");
  const { showHorseMount } = await import("./mounts/horseModel");
  const { HORSE_RIDER_ROOT_M } = await import("./mounts/horseFigure");
  const avatar = new Group(); avatar.position.y = HORSE_RIDER_ROOT_M;
  showHorseMount(avatar, true, 0, .016, false, false);
  const horse = avatar.children[0]!;
  assert.ok(horse.children.length > 0);
  assert.equal(horse.position.y + avatar.position.y, 0);
  assert.ok(Math.abs(horse.rotation.y) < 1e-12);
  showHorseMount(avatar, true, Math.PI, .016, false, false);
  assert.equal(avatar.children.length, 1);
  assert.equal(horse.rotation.y, -Math.PI);
  const mesh = horse.getObjectByProperty("isSkinnedMesh", true) as import("three").SkinnedMesh;
  const original = mesh.material;
  showHorseMount(avatar, true, 0, .016, false, true);
  assert.notEqual(mesh.material, original);
  showHorseMount(avatar, false, 0, .016, false, false);
  assert.equal(mesh.material, original, "dismount releases the private faded material");
  assert.equal(avatar.children.length, 0);
});

test("deferred own-avatar corrections after release do not leave a tail of walking or footsteps", () => {
  const current = { x: 1, z: 2 };
  assert.equal(advanceDeferredAvatarPosition(current, { x: 1.2, z: 2.1, manualMoving: false }, 0.05, true), false);
  assert.ok(current.x > 1 && current.x < 1.2, "deferred 3D and footstep poses finish forward without a snap");
  assert.ok(current.z > 2 && current.z < 2.1);
});
