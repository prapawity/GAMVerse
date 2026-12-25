import assert from "node:assert/strict";
import test from "node:test";
import { firstPersonWeaponPose } from "./firstPersonWeaponPose";

test("swords are held upright and visibly swing around the hand", () => {
  const rest = firstPersonWeaponPose("blade", 0);
  const mid = firstPersonWeaponPose("blade", 175);
  assert.ok(rest.model.pitch > 1);
  assert.ok(Math.abs(rest.rotation.z) < 1e-10);
  assert.ok(mid.rotation.x < -0.9 && mid.position.z < rest.position.z - 0.2);
  assert.ok(Math.abs(firstPersonWeaponPose("blade", 350).rotation.z) < 1e-10);
  assert.notEqual(firstPersonWeaponPose("staff", 175).rotation.z, mid.rotation.z);
});

test("blasters and bows keep their forward orientation and recoil", () => {
  for (const kind of ["blaster", "bow"] as const) {
    const rest = firstPersonWeaponPose(kind, 0);
    const shot = firstPersonWeaponPose(kind, 110);
    assert.equal(rest.model.pitch, 0);
    assert.ok(shot.position.z > rest.position.z);
    assert.equal(shot.rotation.z, 0);
  }
});

test("the middle of a sword strike drives the blade tip forward", async () => {
  const THREE = await import("three");
  const { mountWeaponAtGrip } = await import("./weaponGrip");
  const pivot = new THREE.Group();
  const sword = new THREE.Group();
  pivot.add(sword);
  mountWeaponAtGrip(sword, "weapon-wado");
  const tipAt = (remainingMs: number) => {
    const pose = firstPersonWeaponPose("blade", remainingMs);
    pivot.position.set(pose.position.x, pose.position.y, pose.position.z);
    pivot.rotation.set(pose.rotation.x, pose.rotation.y, pose.rotation.z);
    pivot.updateMatrixWorld(true);
    return sword.localToWorld(new THREE.Vector3(0, 0.11, -0.48));
  };
  const resting = tipAt(0);
  const striking = tipAt(175);
  assert.ok(striking.z < resting.z - 0.25, "strike moves toward the crosshair, away from the camera");
});

test("a blaster points away from the person who holds it", async () => {
  const THREE = await import("three"), { mountWeaponAtGrip } = await import("./weaponGrip"), { boxModelFor, createBoxModelObject } = await import("../../assets/boxModels/boxModels"), { KENNEY_BLASTER_IDS } = await import("@gammyverse/shared");
  for (const id of KENNEY_BLASTER_IDS.filter((candidate) => candidate.startsWith("blaster-"))) {
    const hand = new THREE.Group(), toy = createBoxModelObject(boxModelFor(id)!);
    hand.add(toy);
    mountWeaponAtGrip(toy, id);
    const { min, max } = new THREE.Box3().setFromObject(hand);
    assert.ok(-min.z > max.z, `${id}: the barrel is the long end in front of the hand, ${min.z} ${max.z}`);
  }
});
