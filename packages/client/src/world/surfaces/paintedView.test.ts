import assert from "node:assert/strict";
import test from "node:test";
import { Fog, Scene, Vector3, type WebGLRenderer } from "three";
import { PaintedLight } from "./paintedLight";
import { followView } from "./paintedView";

const hazeAt = (fog: Fog, distanceM: number) => Math.min(1, Math.max(0, (distanceM - fog.near) / (fog.far - fog.near)));

test("a map seen from high above is not lost in the haze, also without shadows", () => {
  const scene = new Scene(), light = new PaintedLight({} as WebGLRenderer, scene), above = new Vector3(45, 230, 60), target = new Vector3(45, 0, 45);
  followView({ ground: null, light }, target, above, false);
  assert.equal(hazeAt(scene.fog as Fog, above.distanceTo(target)), 0);
  followView({ ground: null, light }, target, new Vector3(45, 1.6, 60), false);
  assert.equal(hazeAt(scene.fog as Fog, 200), 1, "far things fade when one stands on the ground");
  light.dispose();
});

test("the sharp ground and the shadows follow the place the camera looks at", () => {
  const ordered: number[][] = [], light = new PaintedLight({} as WebGLRenderer, new Scene()), target = new Vector3(150, 0, 120), camera = new Vector3(150, 12, 130);
  followView({ ground: { update: (x, z) => { ordered.push([x, z]); return false; } }, light }, target, camera, true);
  assert.deepEqual(ordered, [[150, 120]]);
  const sun = light.root.children.find((child) => child.castShadow) as unknown as { target: { position: Vector3 } };
  assert.ok(sun.target.position.distanceTo(target) < 3);
  light.dispose();
});
