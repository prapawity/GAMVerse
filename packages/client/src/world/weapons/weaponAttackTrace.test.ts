import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { createWeaponAttackTrace, updateWeaponAttackTrace } from "./weaponAttackTrace";

test("blade attacks show a short forward-moving crescent rather than a full beam", () => {
  const start = new THREE.Vector3(0, 1, 0);
  const end = new THREE.Vector3(0, 1, -2);
  const wave = createWeaponAttackTrace(start, end, "blade");
  assert.ok(wave.children.length > 0);
  const first = wave.position.clone();
  updateWeaponAttackTrace(wave, 180);
  assert.ok(wave.position.z < first.z - 0.2);
  updateWeaponAttackTrace(wave, 10000);
  assert.ok(wave.position.distanceTo(start) <= 1.25);
  const material = (wave.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
  assert.equal(material.opacity, 0);
});
