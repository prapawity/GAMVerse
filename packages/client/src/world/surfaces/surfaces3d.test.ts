import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { doorLeaves, wallPieces, type RoomLayout } from "@gammyverse/shared";
import { CameraOcclusion } from "../camera/cameraOcclusion";
import { doorLeafReach } from "../map2d/map2dWallDrawing";
import { MapDoors } from "./mapDoors";
import { MapGround3d } from "./mapGround3d";
import { MapWalls3d } from "./mapWalls3d";
import { PaintedLayers } from "./paintedLayers";
import { leafGeometry, leafMatrix, wallGeometry, wallMatrix } from "./wallGeometry";

const room = (axis: "horizontal" | "vertical"): RoomLayout => ({
  version: 1, props: [], ground: { look: "grass" }, dimensions: { width: 40, depth: 40 },
  zones: [{ id: "room", name: "Room", kind: "meeting", x: axis === "vertical" ? 4 : 0, z: axis === "vertical" ? 0 : 4, width: 8, depth: 8, color: "#ffffff" } as RoomLayout["zones"][number]],
  walls: [{ id: "room-wall-a", axis, x: 0, z: 0, length: 8, thickness: 0.2, height: 2.6, finish: "plaster" }, { id: "divider", axis: "horizontal", x: 0, z: 12, length: 4, thickness: 0.1, height: 2.4, finish: "glass" }],
  doors: [{ id: "room-entrance-a", wallId: "room-wall-a", offset: 1, width: 1.2 }, { id: "room-entrance-b", wallId: "room-wall-a", offset: -2, width: 2, leaves: 2 }],
});
const corner = (matrix: THREE.Matrix4, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(matrix);

test("a wall box covers its place on the map, with its front to the south or the east", () => {
  for (const axis of ["horizontal", "vertical"] as const) {
    const piece = wallPieces(room(axis)).find((candidate) => !candidate.post)!, geometry = wallGeometry(piece, { front: 3, back: 4 }), matrix = wallMatrix(piece, 0, 0);
    geometry.applyMatrix4(matrix).computeBoundingBox();
    const size = geometry.boundingBox!.getSize(new THREE.Vector3()), along = axis === "horizontal" ? size.x : size.z, across = axis === "horizontal" ? size.z : size.x;
    assert.ok(Math.abs(along - piece.length) < 1e-6 && Math.abs(across - piece.thickness) < 1e-6 && Math.abs(size.y - piece.height) < 1e-6);
    const normal = geometry.getAttribute("normal"), layer = geometry.getAttribute("wallTexel");
    for (let i = 0; i < normal.count; i += 1) if (layer.getZ(i) === 3) assert.ok((axis === "horizontal" ? normal.getZ(i) : normal.getX(i)) > 0.99, "the front picture looks south or east");
  }
});

test("a door leaf swings to the same place in 3D and in 2D", () => {
  for (const axis of ["horizontal", "vertical"] as const) for (const leaf of doorLeaves(room(axis))) for (const progress of [0, 0.4, 1]) {
    const end = corner(leafMatrix(leaf, progress, 0, 0), leaf.width, 0, 0), flat = doorLeafReach(leaf, progress);
    assert.ok(Math.abs(end.x - leaf.hingeX - flat.dx) < 1e-6 && Math.abs(end.z - leaf.hingeZ - flat.dz) < 1e-6, `${axis} ${leaf.id} at ${progress}`);
  }
  assert.equal(leafGeometry(doorLeaves(room("horizontal"))[0]!, { front: 0, back: 1 }, 0).getAttribute("position").count, 20);
});

test("all walls and doors are two batches, and each box can fade alone", () => {
  const layout = room("horizontal"), walls = new MapWalls3d(layout, { x: 20, z: 20 }), batches = walls.root.children as THREE.BatchedMesh[];
  assert.equal(batches.length, 2);
  assert.deepEqual(batches.map((batch) => batch.castShadow), [true, false], "glass throws no shadow");
  assert.equal(batches.reduce((sum, batch) => sum + batch.instanceCount, 0), wallPieces(layout).length + doorLeaves(layout).length);
  assert.equal(walls.fading.length, wallPieces(layout).length + doorLeaves(layout).length);
  const colour = new THREE.Vector4();
  walls.fading[0]!.setOpacity(0.15);
  batches[0]!.getColorAt(0, colour as unknown as THREE.Color);
  assert.ok(Math.abs(colour.w - 0.15) < 1e-6);
  batches[0]!.getColorAt(1, colour as unknown as THREE.Color);
  assert.equal(colour.w, 1);
  walls.dispose();
});

test("an open door leaf stands across the opening, and there it fades before the camera", () => {
  const layout = room("vertical"), walls = new MapWalls3d(layout, { x: 20, z: 20 }), occlusion = new CameraOcclusion(), leaf = doorLeaves(layout)[0]!;
  // The solid batch holds the wall pieces and then the leaves; the glass divider has its own.
  const solid = walls.root.children[0] as THREE.BatchedMesh, id = wallPieces(layout).filter((piece) => piece.post || piece.front.finish !== "glass").length;
  const place = new THREE.Matrix4(), colour = new THREE.Vector4(), closed = corner(leafMatrix(leaf, 0, 20, 20), leaf.width, 0, 0);
  occlusion.registerThings(walls.fading);
  walls.openDoor(leaf.doorId, 1);
  solid.getMatrixAt(id, place);
  const hinge = corner(place, 0, 0, 0), handle = corner(place, leaf.width, 0, 0), middle = hinge.lerp(handle, 0.5);
  assert.ok(handle.distanceTo(corner(leafMatrix(leaf, 1, 20, 20), leaf.width, 0, 0)) < 1e-4, "the leaf has turned");
  assert.ok(handle.distanceTo(closed) > 1, "and stands somewhere else now");
  // Somebody stands right behind the open leaf, seen from the south.
  occlusion.apply({ position: new THREE.Vector3(middle.x, 4, middle.z + 6), lookAt: new THREE.Vector3(middle.x, 1, middle.z - 0.6), fov: 50 }, "tpp", 1, true);
  solid.getColorAt(id, colour as unknown as THREE.Color);
  assert.ok(colour.w < 0.5, `the leaf has opacity ${colour.w}`);
  walls.dispose();
});

test("doors open for a person who comes near and close again behind them", () => {
  const doors = new MapDoors(room("horizontal")), moved = new Map<string, number>(), inside = { x: 0, z: 6 };
  const run = (people: { x: number; z: number }[], fromMs: number, seconds: number) => { for (let i = 0; i < seconds * 60; i += 1) doors.update(people, fromMs + (i * 1000) / 60, 1 / 60, (id, progress) => moved.set(id, progress)); };
  run([inside], 0, 3);
  assert.equal(moved.get("room-entrance-a") ?? 0, 0, "a used room keeps its door closed");
  run([inside, { x: 1, z: -1 }], 3000, 3);
  assert.equal(moved.get("room-entrance-a"), 1, "someone comes near");
  run([inside], 6000, 5);
  assert.equal(moved.get("room-entrance-a"), 0);
  run([], 11000, 3);
  assert.equal(moved.get("room-entrance-a"), 1, "an empty room stands open");
});

test("painted layers grow without losing a picture", () => {
  const layers = new PaintedLayers(2, 2, 1, true);
  assert.equal(layers.layer("a", () => [0xff0000, -1, 0x00ff00, 0x0000ff]), 0);
  assert.equal(layers.layer("b", () => [1, 2, 3, 4]), 1);
  assert.equal(layers.layer("a", () => assert.fail("painted twice")), 0);
  const image = layers.texture.image as { data: Uint8Array; depth: number };
  assert.equal(image.depth, 2);
  assert.deepEqual([...layers.texture.layerUpdates].sort(), [0, 1], "both pictures go to the graphics card again");
  assert.deepEqual([...image.data.slice(0, 8)], [255, 0, 0, 255, 255, 255, 255, 0]);
});

test("the ground paints the pictures around the viewer first and drops the farthest when it is full", () => {
  const ground = new MapGround3d({ ...room("horizontal"), dimensions: { width: 400, depth: 400 } });
  const lookup = (ground as unknown as { layerOfTile: THREE.DataTexture; columns: number }), used = () => [...(lookup.layerOfTile.image.data as Uint8Array)].filter(Boolean).length;
  for (let i = 0; i < 400 && ground.update(200, 200); i += 1);
  assert.equal(ground.update(200, 200), false, "all near pictures are there");
  const near = used();
  assert.ok(near > 80 && near <= 128, `${near} pictures`);
  assert.ok((lookup.layerOfTile.image.data as Uint8Array)[(200 / 8 + 6) * lookup.columns + 200 / 8 + 6]! > 0, "also the one under the viewer");
  for (let i = 0; i < 400 && ground.update(20, 20); i += 1);
  assert.ok(used() <= 128);
  assert.ok((lookup.layerOfTile.image.data as Uint8Array)[(2 + 6) * lookup.columns + 2 + 6]! > 0);
  ground.dispose();
});

test("the ground is cut into its pieces only when somebody looks at it in 3D", () => {
  const ground = new MapGround3d(room("horizontal"));
  assert.equal(ground.root.children.length, 0, "whoever opens the office in 2D does not wait for it");
  ground.update(20, 20);
  const pieces = ground.root.children.length, first = (ground.root.children[0] as THREE.Mesh).geometry;
  assert.ok(pieces > 0 && first.getAttribute("position").count > 0);
  ground.update(20, 20);
  assert.equal(ground.root.children.length, pieces);
  assert.equal((ground.root.children[0] as THREE.Mesh).geometry, first, "and only once");
  ground.dispose();
});
