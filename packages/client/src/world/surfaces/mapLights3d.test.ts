import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { ART_MODELS, type RoomLayoutProp } from "@gammyverse/shared";
import { MapLights3d } from "./mapLights3d";

// Any two models that shine during this test.
const [LAMP, LANTERN, DESK] = ART_MODELS as [typeof ART_MODELS[number], typeof ART_MODELS[number], typeof ART_MODELS[number]];
Object.assign(LAMP, { light: { radiusM: 2, colour: 0xffd28a } });
Object.assign(LANTERN, { light: { radiusM: 1, colour: 0xff9a6a } });
const prop = (id: string, asset: string, x: number, z: number): RoomLayoutProp => ({ id, asset, x, z, width: 0.5, depth: 0.5, rotation: 0, collision: true });
const LAMPS = [prop("a", LAMP.asset, 1, 2), prop("b", LAMP.asset, 3, 2), prop("c", LANTERN.asset, 5, 2)];

test("each kind of lamp is one mesh with a light on the ground under every lamp, and none stays behind", () => {
  const lights = new MapLights3d({ x: 20, z: 10 }, (x) => (x > 2 ? 1 : 0)), meshes = () => lights.root.children as THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[], matrix = new THREE.Matrix4(), freed: string[] = [];
  lights.show([...LAMPS, prop("desk", DESK.asset, 0, 0)]);
  assert.deepEqual(meshes().map((mesh) => mesh.count), [2, 1]);
  const places = [0, 1].map((i) => { meshes()[0]!.getMatrixAt(i, matrix); return new THREE.Vector3().setFromMatrixPosition(matrix); });
  assert.deepEqual(places.map(({ x, z }) => [x, z]), [[21, 12], [23, 12]]);
  assert.ok(Math.abs(places[1]!.y - places[0]!.y - 1) < 1e-6 && places[0]!.y > 0 && places[0]!.y < 0.1, "just above the ground, also on a hill");
  for (const { geometry, material } of meshes()) { geometry.addEventListener("dispose", () => freed.push("geometry")); material.map!.addEventListener("dispose", () => freed.push("picture")); }
  lights.show(LAMPS.slice(2));
  assert.deepEqual(meshes().map((mesh) => mesh.count), [1]);
  assert.deepEqual(freed.sort(), ["geometry", "geometry", "picture", "picture"], "the old ones are given back");
  lights.dispose();
  assert.equal(meshes().length, 0);
});
