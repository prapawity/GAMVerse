import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { FLOOR_LOOKS } from "@gammyverse/shared";
import { createProximityDome, createProximityDomeSet, VOICE_RING, voiceRingDashes } from "./proximityDome";

test("the ring fits the shape it is given and covers only its own line, never the area inside", () => {
  const dome = createProximityDome();
  dome.update(true, { x: 4, z: -6, radius: 12 });
  assert.equal(dome.group.visible, true);
  assert.deepEqual([dome.group.position.x, dome.group.position.y, dome.group.position.z], [4, 0.03, -6]);
  assert.equal(dome.group.scale.x, 12);
  const corners = ((dome.group.children[0] as THREE.Mesh).geometry as THREE.BufferGeometry).attributes.position!;
  for (let i = 0; i < corners.count; i += 1) assert.ok(Math.hypot(corners.getX(i), corners.getZ(i)) * 12 > 12 - VOICE_RING.widthM - 0.05);
  assert.ok(corners.count / 12 === voiceRingDashes(12).count && voiceRingDashes(24).count > voiceRingDashes(12).count * 1.8, "a larger ring gets more dashes, not longer ones");
  dome.update(false, null);
  assert.equal(dome.group.visible, false);
  dome.dispose();
});

test("the own ring is seen on every floor, and each light dash has a dark border all around", () => {
  const dome = createProximityDome();
  dome.update(true, { x: 0, z: 0, radius: 10 });
  const { geometry, material } = dome.group.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>, { position, color } = geometry.attributes;
  const luminance = ({ r, g, b }: THREE.Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b, contrast = (a: THREE.Color, b: THREE.Color) => { const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y); return (high! + 0.05) / (low! + 0.05); };
  const [dark, light] = [0, 6].map((vertex) => new THREE.Color().fromBufferAttribute(color as THREE.BufferAttribute, vertex)) as [THREE.Color, THREE.Color];
  for (const [id, { colour }] of Object.entries(FLOOR_LOOKS)) {
    const floor = new THREE.Color(colour), seen = [dark, light].map((line) => contrast(new THREE.Color().copy(floor).convertLinearToSRGB().lerp(new THREE.Color().copy(line).convertLinearToSRGB(), material.opacity).convertSRGBToLinear(), floor));
    assert.ok(Math.max(...seen) >= 3, `${id}: ${seen.map((ratio) => ratio.toFixed(2)).join(" and ")}`);
  }
  const reach = (first: number) => { const box = new THREE.Box2(); for (let i = first; i < first + 6; i += 1) box.expandByPoint(new THREE.Vector2(Math.hypot(position!.getX(i), position!.getZ(i)) * 10, Math.atan2(position!.getZ(i), position!.getX(i)) * 10)); return box; };
  const border = reach(0), dash = reach(6);
  for (const side of [dash.min.clone().sub(border.min), border.max.clone().sub(dash.max)]) for (const metres of side.toArray()) assert.ok(metres > 0.03 && metres < 0.05, `a border of ${metres} m`);
  dome.dispose();
});

test("the set keeps one dome per group, lighter for other people's, and releases dissolved groups", () => {
  const parent = new THREE.Group();
  const set = createProximityDomeSet(parent);
  set.update([
    { key: "a", shape: { x: 0, z: 0, radius: 6 }, own: true },
    { key: "b", shape: { x: 30, z: 0, radius: 5 }, own: false },
  ], { x: 100, z: 50 });
  assert.equal(parent.children.length, 2);
  const [own, other] = parent.children as THREE.Group[];
  assert.deepEqual([own!.position.x, own!.position.z], [100, 50]);
  assert.equal(((own!.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity, VOICE_RING.ownOpacity);
  assert.equal(((other!.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity, VOICE_RING.otherOpacity);
  set.update([{ key: "a", shape: { x: 0, z: 0, radius: 6 }, own: true }], { x: 0, z: 0 });
  assert.equal(parent.children.length, 1);
  set.dispose();
  assert.equal(parent.children.length, 0);
});
