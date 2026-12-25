import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { groundHeight, groundRelief, planGround, wallPieces, type RoomLayout } from "@gammyverse/shared";
import { computeCameraFrame, NORTHWARD_YAW_RAD } from "../camera/cameraFrame";
import { createCameraState } from "../camera/cameraState";
import { groundSideGeometry, groundTopGeometry } from "./groundGeometry";
import { dragStep, groundUnderRay } from "./groundPicking";
import { highestGround } from "./highestGround";
import { MapWalls3d } from "./mapWalls3d";
import { wallGeometry, wallMatrix } from "./wallGeometry";

const garden = {
  version: 1, props: [], zones: [], doors: [], dimensions: { width: 40, depth: 40 }, ground: { look: "grass" },
  floors: [{ id: "hill", x: 0, z: 0, width: 10, depth: 6, look: "slabs", rise: 1 }, { id: "pond", x: 10, z: 10, width: 6, depth: 6, look: "water", shape: "round" }],
  walls: [{ id: "low", axis: "horizontal", x: 0, z: 10, length: 4, thickness: 0.2, height: 2.6 }, { id: "high", axis: "horizontal", x: 0, z: -3, length: 4, thickness: 0.2, height: 2.6 }],
} as unknown as RoomLayout;
const plan = planGround(garden), relief = groundRelief(plan), corners = (geometry: THREE.BufferGeometry) => {
  const place = geometry.getAttribute("position"), index = geometry.getIndex()!, all: THREE.Vector3[] = [];
  for (let i = 0; i < index.count; i += 1) all.push(new THREE.Vector3().fromBufferAttribute(place, index.getX(i)));
  return all;
};

test("every piece of ground shows its face to the outside", () => {
  const top = groundTopGeometry(relief, plan.widthPx, plan.depthPx, 256), side = groundSideGeometry(relief.sides, () => 0);
  for (const geometry of [top, side]) {
    const all = corners(geometry), normal = geometry.getAttribute("normal"), index = geometry.getIndex()!;
    for (let i = 0; i < all.length; i += 3) {
      const turned = all[i + 1]!.clone().sub(all[i]!).cross(all[i + 2]!.clone().sub(all[i]!)).normalize();
      assert.ok(turned.dot(new THREE.Vector3().fromBufferAttribute(normal, index.getX(i))) > 0.99);
    }
  }
  top.computeBoundingBox();
  assert.equal(top.boundingBox!.max.y, 1);
  assert.deepEqual([top.boundingBox!.min.x, top.boundingBox!.max.x], [-8, 48]);
});

test("the side of a hill looks away from it, toward the lower ground", () => {
  const south = relief.sides.filter(({ facing, high }) => facing === "south" && high === 32);
  assert.ok(south.length && south.every(({ at }) => at === plan.floors[0]!.bottom));
  const texel = groundSideGeometry(south, () => 7).getAttribute("wallTexel");
  assert.deepEqual([texel.getY(0), texel.getY(3), texel.getZ(0)], [32, 0, 7], "the picture of a side starts at its upper edge");
});

test("a click finds the ground one sees: the top of a hill, not the meadow behind it", () => {
  const heightAt = groundHeight(garden), eye = new THREE.Vector3(0, 12, 14), look = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).sub(eye).normalize();
  const top = groundUnderRay(eye, look(2, 1, 1), heightAt)!, meadow = groundUnderRay(eye, look(2, 0, 7), heightAt)!;
  assert.ok(Math.hypot(top.x - 2, top.z - 1) < 0.06, JSON.stringify(top));
  assert.ok(Math.hypot(meadow.x - 2, meadow.z - 7) < 0.06, JSON.stringify(meadow));
  assert.equal(groundUnderRay(eye, new THREE.Vector3(0, 0.1, -1), heightAt), null, "the sky");
});

test("a thing dragged over a hill stays under the pointer and on the ground", () => {
  const heightAt = groundHeight(garden), eye = new THREE.Vector3(0, 12, 14), grabbedAtM = 0.45, look = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).sub(eye).normalize();
  const lawn = groundUnderRay(eye, look(2, grabbedAtM, 7), heightAt, grabbedAtM)!, hill = groundUnderRay(eye, look(2, 1 + grabbedAtM, 0), heightAt, grabbedAtM)!;
  assert.ok(Math.hypot(lawn.x - 2, lawn.z - 7) < 0.06 && Math.hypot(hill.x - 2, hill.z) < 0.06, JSON.stringify({ lawn, hill }));
  const up = dragStep({ ...lawn, elevation: 0 }, { ...hill, elevation: 0 }, heightAt), down = dragStep({ ...hill, elevation: 0.75 }, { ...lawn, elevation: 0 }, heightAt);
  assert.ok(up.y === 1 && Math.abs(up.x - (hill.x - lawn.x)) < 1e-9 && Math.abs(up.z - (hill.z - lawn.z)) < 1e-9, JSON.stringify(up));
  assert.equal(down.y, -1.75, "down from a table on the hill");
});

test("a frame around an area lies on the highest ground in it, also when only a corner is on the hill", () => {
  const under = highestGround(garden, groundHeight(garden));
  assert.deepEqual([under({ x: 0, z: 0, width: 4, depth: 4 }), under({ x: 7, z: 4.5, width: 5, depth: 4 }), under({ x: -12, z: 0, width: 4, depth: 4 })], [1, 1, 0]);
  assert.equal(highestGround(null, () => 0)({ x: 0, z: 0, width: 4, depth: 4 }), 0);
});

test("a frame lies above every step of a stairway and beside a pond on the lawn, and flat floors are not asked", () => {
  const room = { x: 0, z: 0, width: 4, depth: 4 }, crossing = { x: 0, z: 0, width: 10, depth: 0.3 };
  for (const [area, floor] of [
    [room, { x: -1, z: 1, width: 9, depth: 3, look: "slabs", rise: 1.5, steps: "west" }], [room, { x: 1, z: 1, width: 3, depth: 9, look: "slabs", rise: 1.5, steps: "south" }],
    [room, { x: 0, z: 0, width: 3, depth: 3, look: "water" }], [crossing, { x: 0, z: 0, width: 3, depth: 20, look: "asphalt" }],
  ] as const) {
    const layout = { ...garden, floors: [{ id: "floor", ...floor }] } as RoomLayout, heightAt = groundHeight(layout);
    let highest = -Infinity;
    for (let x = area.x - area.width / 2 + 0.01; x < area.x + area.width / 2; x += 0.03) for (let z = area.z - area.depth / 2 + 0.01; z < area.z + area.depth / 2; z += 0.03) highest = Math.max(highest, heightAt(x, z));
    assert.equal(highestGround(layout, heightAt)(area), highest, JSON.stringify(floor));
  }
  const flat = { ground: garden.ground, floors: [{ id: "floor", x: 0, z: 0, width: 9, depth: 9, look: "parquet" }] } as Pick<RoomLayout, "ground" | "floors">;
  assert.equal(highestGround(flat, () => assert.fail("asked"))(room), 0);
});

test("walls stand on the ground they are built on", () => {
  const walls = new MapWalls3d(garden, { x: 20, z: 20 }), pieces = wallPieces(garden), bottoms = walls.fading.map(({ bounds }) => bounds.min.y), high = bottoms.filter((y) => Math.abs(y - 1) < 1e-6).length;
  assert.equal(bottoms.filter((y) => Math.abs(y) < 1e-6).length + high, pieces.length);
  assert.ok(high > 0);
  walls.dispose();
});

test("a wall that is cut at a hill shows one pattern without a jump", () => {
  const texels = (axis: "horizontal" | "vertical") => wallPieces({ ...garden, floors: [{ id: "deck", x: 0, z: 0, width: 3, depth: 3, look: "deck" }], walls: [{ id: "fence", axis, x: 0, z: 0, length: 10, thickness: 0.2, height: 1 }], doors: [] }).flatMap((piece) => {
    const geometry = wallGeometry(piece, { front: 0, back: 0 }), position = geometry.getAttribute("position"), texel = geometry.getAttribute("wallTexel"), place = wallMatrix(piece, 0, 0);
    // The first four corners are the front, the next four the back.
    return [0, 1, 4, 5].map((corner) => { const at = new THREE.Vector3().fromBufferAttribute(position, corner).applyMatrix4(place); return { front: corner < 4, along: axis === "horizontal" ? at.x : -at.z, u: texel.getX(corner) }; });
  });
  for (const axis of ["horizontal", "vertical"] as const) for (const { front, along, u } of texels(axis)) assert.ok(Math.abs(u - (front ? along + 5 : 5 - along) * 32) < 1e-3, `${axis} ${front} ${along} ${u}`);
});

test("the camera opens looking north, as the 2D map is drawn", () => {
  const person = new THREE.Vector3(20, 0, 20), frame = computeCameraFrame({ state: createCameraState(true), localPosition: person, panTarget: person, width: 40, depth: 40, aspect: 1.6, yaw: NORTHWARD_YAW_RAD, pitch: 0, campusFitDistanceM: 60 });
  assert.ok(frame.pose.position.z > person.z + 2, "it stands south of the person");
});
