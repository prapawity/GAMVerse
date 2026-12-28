import assert from "node:assert/strict";
import test from "node:test";
import { generateTown, generateVillage } from "@gammyverse/shared";
import { Group, InstancedMesh } from "three";
import { cityBackdrop, isTownLayout } from "./cityBackdrop";
import { createCityBackdrop } from "./cityBackdrop3d";
import { drawCityBackdrop } from "./cityBackdrop2d";
import { treesBeyond } from "../map2d/treesBeyond";
import { disposeWorldObject } from "../disposeWorldObject";

test("new and saved Town offices receive a city beyond their playable boundary", () => {
  const town = generateTown({ teamCount: 2, peoplePerTeam: 10, seed: 7 }).layout;
  const saved = JSON.parse(JSON.stringify(town));
  const before = JSON.stringify(saved), boxes = cityBackdrop(saved);
  assert.ok(isTownLayout(saved));
  assert.ok(boxes.length > 100);
  const { width, depth } = town.dimensions!;
  for (const box of boxes) assert.ok(Math.abs(box.x) - box.width / 2 >= width / 2 - 0.01 || Math.abs(box.z) - box.depth / 2 >= depth / 2 - 0.01, "visual geometry stays outside playable map");
  assert.ok(new Set(boxes.filter(box => box.height > 5).map(box => box.height)).size >= 3, "varied office skyline");
  assert.ok(boxes.some(box => box.color === "#414b55"), "asphalt perimeter");
  assert.ok(boxes.some(box => box.color === "#f2eee1"), "pedestrian crossings");
  assert.ok(boxes.some(box => box.color === "#3c5b6c"), "rooftop equipment");
  assert.ok(boxes.some(box => box.width === 4.4 && box.height === 0.8), "parked cars populate district streets");
  assert.ok(boxes.some(box => box.color === "#414b55" && box.width === 9 && box.depth === 144), "cross streets divide office blocks");
  assert.ok(boxes.some(box => box.color === "#3c5b6c" && box.width === 1.5 && box.height === 1.9), "masonry window bays vary the facade styles");
  assert.equal(cityBackdrop(saved), boxes, "cached without modifying saved geometry");
  assert.equal(JSON.stringify(saved), before);
  assert.deepEqual(treesBeyond(saved), []);
  assert.deepEqual(cityBackdrop(generateVillage({ teamCount: 2, peoplePerTeam: 10 }).layout), []);
});

test("both renderers consume the same visual city without registering collision", () => {
  const town = generateTown({ teamCount: 2, peoplePerTeam: 10 }).layout;
  const boxes = cityBackdrop(town), group = createCityBackdrop(town);
  assert.ok(group instanceof Group);
  assert.equal(group.children.reduce((count, child) => count + (child as InstancedMesh).count, 0), boxes.length);
  assert.ok(group.children.length < 20, "instanced materials bound district draw calls");
  let rectangles = 0;
  const context = { fillStyle: "", fillRect: () => { rectangles++; } } as unknown as CanvasRenderingContext2D;
  drawCityBackdrop(context, { center: { x: 0, z: 0 }, widthPx: 1920, heightPx: 960, pxPerM: 3, dpr: 1 }, town);
  assert.ok(rectangles > 10, "2D paints streets, windows and roofs");
  group.traverse(disposeWorldObject);
});
