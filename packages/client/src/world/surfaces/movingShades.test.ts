import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { castIntoSunShadow, contactScale, MovingShades, standingSize, sunMatrix, type Shaded } from "./movingShades";

const person = (x: number, z: number, more: Partial<Shaded> = {}): Shaded => ({ x, z, groundM: 0, aboveM: 0, halfWidthM: 0.45, halfLengthM: 0.45, heightM: 1.5, rotation: 0, ...more });
const layer = (scene: THREE.Scene, name: RegExp) => scene.children.find((child) => name.test(child.name)) as THREE.InstancedMesh;
const place = (mesh: THREE.InstancedMesh, index: number) => { const matrix = new THREE.Matrix4(); mesh.getMatrixAt(index, matrix); return new THREE.Vector3().setFromMatrixPosition(matrix); };
/** How far the shade reaches from its middle in a direction. */
const reach = (matrix: THREE.Matrix4, x: number, z: number) => { const e = matrix.elements; return Math.hypot(e[0]! * x + e[2]! * z, e[8]! * x + e[10]! * z) / Math.hypot(x, z); };

test("the shade is under the feet in the same frame, on the ground also during a jump", () => {
  const scene = new THREE.Scene(), shades = new MovingShades(scene);
  shades.begin(); shades.add(person(3, -4, { groundM: 1.5 })); shades.add(person(5, 6, { aboveM: 0.8 })); shades.end();
  const mesh = layer(scene, /under/), standing = place(mesh, 0), jumping = place(mesh, 1);
  assert.equal(mesh.count, 2);
  assert.deepEqual([standing.x, standing.z, jumping.x, jumping.z], [3, -4, 5, 6]);
  assert.ok(standing.y > 1.5 && standing.y < 1.53 && jumping.y > 0 && jumping.y < 0.03);
  assert.ok(contactScale(0) === 1 && contactScale(0.8) < 1 && contactScale(50) > 0);
  shades.begin(); shades.add(person(9, 9)); shades.end();
  assert.equal(place(mesh, 0).x, 9, "it moves with the person, not some frames later");
  shades.dispose();
});

test("the sun shade falls to the south-east, reaches back to the feet and moves away in a jump", () => {
  const standing = sunMatrix(person(0, 0), new THREE.Matrix4()), at = new THREE.Vector3().setFromMatrixPosition(standing);
  assert.ok(at.x > 0 && at.z > 0);
  assert.ok(reach(standing, at.x, at.z) > Math.hypot(at.x, at.z), "no gap between the feet and the shade");
  assert.ok(reach(standing, at.x, at.z) > reach(standing, -at.z, at.x), "drawn out along the light");
  const jumping = new THREE.Vector3().setFromMatrixPosition(sunMatrix(person(0, 0, { aboveM: 1 }), new THREE.Matrix4()));
  assert.ok(jumping.x > at.x && jumping.z > at.z && jumping.y === at.y);
});

test("a long vehicle keeps its length in the shade whichever way it stands", () => {
  const car = { halfWidthM: 0.8, halfLengthM: 2, heightM: 1 };
  const north = sunMatrix(person(0, 0, car), new THREE.Matrix4()), east = sunMatrix(person(0, 0, { ...car, rotation: Math.PI / 2 }), new THREE.Matrix4());
  assert.ok(reach(north, 0, 1) >= 2 && reach(north, 1, 0) < 1.2);
  assert.ok(reach(east, 1, 0) >= 2 && reach(east, 0, 1) < 1.2);
});

test("a crowd is two objects, nobody is lost when it grows, and people who leave take their shade along", () => {
  const scene = new THREE.Scene(), shades = new MovingShades(scene);
  shades.begin(); for (let i = 0; i < 140; i += 1) shades.add(person(i, 0)); shades.end();
  assert.equal(scene.children.length, 2);
  for (const i of [0, 31, 32, 139]) assert.equal(place(layer(scene, /under/), i).x, i);
  shades.begin(); shades.end();
  assert.ok(scene.children.every((child) => !child.visible));
  shades.dispose();
  assert.equal(scene.children.length, 0);
});

test("moving figures leave the sun's shadow map; sitting ones return, parts that never cast stay out", () => {
  const root = new THREE.Group(), body = new THREE.Mesh(), glass = new THREE.Mesh();
  body.castShadow = true; root.add(body, glass);
  castIntoSunShadow(root, false); castIntoSunShadow(root, false);
  assert.equal(body.castShadow, false);
  castIntoSunShadow(root, true);
  assert.deepEqual([body.castShadow, glass.castShadow], [true, false]);
});

test("a vehicle is measured without its turn, and again when its model arrives", () => {
  const root = new THREE.Group();
  root.rotation.y = 1;
  assert.equal(standingSize(root).halfLengthM, 0);
  root.add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 1, 4)));
  const size = standingSize(root);
  assert.ok(Math.abs(size.halfWidthM - 0.8) < 1e-6 && Math.abs(size.halfLengthM - 2) < 1e-6 && Math.abs(size.heightM - 1) < 1e-6);
  assert.equal(root.rotation.y, 1);
});
