import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { createDoorLeafMesh } from "./doorLeafMesh";
import { createZoneOutlineBatch } from "./zoneOutlineBatch";

test("a door leaf is one mesh: panel, inset and handle share one vertex-coloured geometry", () => {
  const leaf = createDoorLeafMesh({ axis: "horizontal", panelWidth: 0.9, panelHeight: 2, hingeThickness: 0.075, leafWidth: 0.95, wallThickness: 0.18, inward: 1, along: 1 });
  assert.ok(leaf.geometry.getAttribute("color"));
  const box = new THREE.Box3().setFromObject(leaf);
  assert.ok(Math.abs(box.min.y) < 1e-6 && box.max.y > 1.99, "stands from the floor to the panel height");
  assert.ok(box.min.x >= -0.01 && box.max.x <= 0.96, "swings from its hinge at x = 0");
});

test("all zone outlines are one line batch, four edges per zone", () => {
  const lines = createZoneOutlineBatch([{ x: 0, z: 0, width: 4, depth: 2, color: "#ff0000" }, { x: 10, z: 0, width: 4, depth: 2, color: "#00ff00" }], 0.03);
  assert.equal(lines.geometry.getAttribute("position").count, 16);
});
