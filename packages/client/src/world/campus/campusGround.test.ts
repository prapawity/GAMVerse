import assert from "node:assert/strict";
import test from "node:test";
import { Group, Mesh, Texture } from "three";
import type { RoomLayout } from "@gammyverse/shared";
import type { MapGround3d } from "../surfaces/mapGround3d.js";
import { createCampusGround } from "./campusGround.js";
import { CAMPUS_GRASS_COLOR } from "../zoneFloorColor.js";

const size = { width: 20, depth: 12 }, floor = { id: 0, name: "Ground", ...size };
const empty: RoomLayout = { version: 1, zones: [], walls: [], doors: [], props: [] };
test("legacy ground appends floor, both hulls and roads after the existing campus children", () => {
  const root = new Group(), before = new Group(), occluders: Mesh[] = [];
  root.add(before);
  let queries = 0;
  const result = createCampusGround({ campusRoot: root, mapWorld: size, activeFloor: floor, roomLayout: empty,
    registerBoundary: wall => { occluders.push(wall); }, getMaxAnisotropy: () => { queries++; return 16; } });
  assert.equal(result.mapGround, null);
  assert.equal(result.campusFloorGroups.size, 1);
  assert.equal(root.children[0], before);
  assert.deepEqual(root.children.slice(1).map(child => child.name), ["Campus floor 0", "Ship hull rim", "Ship hull", "Generated office roads"]);
  assert.equal(occluders.length, 4);
  assert.equal(result.campusFloorGroups.get(0)?.visible, true);
  assert.equal(result.campusFloorGroups.get(0)?.userData.blasterSurface, "floor");
  assert.equal(queries, 0, "empty roads never ask the GPU for texture capabilities");
});
test("painted maps add only their ground and an empty roadway root, retaining caller-owned cleanup", () => {
  const painted = { root: new Group(), dispose: () => {} } as unknown as MapGround3d;
  const root = new Group(); let creates = 0;
  const result = createCampusGround({ campusRoot: root, mapWorld: size, activeFloor: floor, roomLayout: { ...empty, ground: {} as NonNullable<RoomLayout["ground"]> },
    makeGround: () => { creates++; return painted; }, registerBoundary: () => assert.fail("no legacy walls"), getMaxAnisotropy: () => { throw new Error("no roads"); } });
  assert.equal(creates, 1); assert.equal(result.mapGround, painted);
  assert.deepEqual(root.children, [painted.root, root.children[1]]);
  assert.equal(root.children[1]?.name, "Generated office roads");
  assert.equal(root.children[1]?.children.length, 0);
  assert.equal(result.campusFloorGroups.size, 0);
});
test("legacy road surface keeps its render flags, offset, material and bounded anisotropy", () => {
  const road = { id: "r", x: 0, z: 0, width: 20, depth: 2, kind: "major" as const };
  const root = new Group(), texture = new Texture(); let queries = 0;
  const result = createCampusGround({ campusRoot: root, mapWorld: size, activeFloor: floor, roomLayout: { ...empty, roadways: [road] },
    makeRoadTexture: (roads, width, depth) => { assert.deepEqual(roads, [road]); assert.deepEqual([width, depth], [20, 12]); return texture; },
    registerBoundary: () => {}, getMaxAnisotropy: () => { queries++; return 16; } });
  const surface = root.children.at(-1)?.children[0] as Mesh;
  assert.equal(queries, 1); assert.equal(texture.anisotropy, 8);
  assert.equal(surface.name, "Unified 2D-painted roadway texture");
  assert.deepEqual(surface.position.toArray(), [10, 0.026, 6]);
  assert.equal(surface.rotation.x, -Math.PI / 2);
  assert.equal(surface.renderOrder, 1); assert.equal(surface.receiveShadow, false);
  assert.equal(surface.userData.blasterSurface, "floor");
  const material = surface.material as import("three").MeshBasicMaterial;
  assert.equal(material.map, texture); assert.equal(material.transparent, true); assert.equal(material.depthWrite, false);
  const slab = result.campusFloorGroups.get(0)?.children[0]?.children[0] as Mesh;
  assert.equal((slab.material as import("three").MeshStandardMaterial).color.getHex(), CAMPUS_GRASS_COLOR);
});
