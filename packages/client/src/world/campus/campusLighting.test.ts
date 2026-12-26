import assert from "node:assert/strict";
import test from "node:test";
import { DirectionalLight, Group, HemisphereLight, NoToneMapping, Scene, type WebGLRenderer } from "three";
import { addCampusLighting, addWorldLighting } from "./campusLighting.js";

test("legacy lighting preserves child order and has exactly one shadow-casting sun", () => {
  const scene = new Scene(), campus = new Group();
  assert.equal(addWorldLighting({} as WebGLRenderer, scene, false), null);
  addCampusLighting(campus, null);
  assert.ok(scene.children[0] instanceof HemisphereLight);
  const fill = scene.children[1] as DirectionalLight, sun = campus.children[1] as DirectionalLight;
  assert.ok(fill instanceof DirectionalLight); assert.equal(fill.castShadow, false); assert.equal(fill.intensity, 2.4);
  assert.deepEqual(fill.position.toArray(), [-7, 14, 8]);
  assert.ok(campus.children[0] instanceof HemisphereLight);
  assert.equal(sun.castShadow, true); assert.equal(sun.intensity, 2.3);
  assert.deepEqual(sun.position.toArray(), [-60, 100, 70]);
  assert.deepEqual(sun.shadow.mapSize.toArray(), [2048, 2048]);
  assert.deepEqual([sun.shadow.camera.left, sun.shadow.camera.right, sun.shadow.camera.top, sun.shadow.camera.bottom, sun.shadow.camera.far], [-125, 125, 125, -125, 280]);
});
test("painted lighting keeps PaintedLight ownership and suppresses both legacy light pairs", () => {
  const scene = new Scene(), campus = new Group(), renderer = { toneMapping: 0 } as WebGLRenderer;
  const painted = addWorldLighting(renderer, scene, true);
  assert.ok(painted); assert.deepEqual(scene.children, [painted.root]);
  assert.equal(renderer.toneMapping, NoToneMapping);
  addCampusLighting(campus, painted);
  assert.equal(campus.children.length, 0);
  painted.dispose();
});
