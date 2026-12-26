import assert from "node:assert/strict";
import test from "node:test";
import { Mesh, Sprite, SpriteMaterial } from "three";
import type { CampusRoom } from "@gammyverse/shared";
import { makeCampusFloor, makeCampusRoom, ROOM_SIGN_HEIGHT_M } from "./campusRooms.js";

const sign = (text: string, height: number) => { const sprite = new Sprite(new SpriteMaterial()); sprite.name = text; sprite.scale.y = height; return sprite; };
const room = (kind: CampusRoom["kind"]): CampusRoom => ({ id: kind, name: "Team room", kind, floor: 0, x: 20, z: 30, width: 10, depth: 8, furniture: [] });

test("room templates keep floor/wall/fallback/sign child order and their original furniture counts", () => {
  const counts = { "private-office": 2, "daily-meeting": 16, townhall: 151, cafeteria: 60, restroom: 8, gym: 6, lobby: 0, corridor: 0 };
  for (const [kind, count] of Object.entries(counts)) {
    const group = makeCampusRoom(room(kind as CampusRoom["kind"]), 0, sign);
    assert.deepEqual(group.position.toArray(), [20, 0, 30]);
    assert.equal(group.userData.floor, 0);
    assert.equal(group.children.length, 8);
    assert.equal(group.children[0]?.type, "Mesh");
    assert.equal(group.children[6]?.name, "campus-furniture-fallback");
    assert.equal(group.children[6]?.children.length, count);
    const label = group.children[7] as Sprite;
    assert.equal(label.userData.campusRoomNameLabel, true);
    assert.equal(label.scale.y, ROOM_SIGN_HEIGHT_M);
    assert.equal(label.position.y, (kind === "townhall" ? 2.2 : kind === "private-office" ? 1.55 : 1.7) + 0.35);
    assert.ok(group.children.slice(1, 6).every(child => child.castShadow && child.receiveShadow));
  }
});
test("a campus floor owns its slab and four boundary occluders in the same coordinate frame", () => {
  const { group, boundaryWalls } = makeCampusFloor({ id: 0, name: "Floor", width: 20, depth: 10 }, 0x123456);
  assert.equal(group.children.length, 5);
  assert.deepEqual(group.children.slice(1), boundaryWalls);
  const slab = group.children[0] as Mesh;
  assert.deepEqual(slab.position.toArray(), [10, -0.12, 5]);
  assert.equal(slab.receiveShadow, true);
  assert.ok(boundaryWalls.every(wall => wall.castShadow && wall.receiveShadow));
  assert.equal((slab.material as import("three").MeshStandardMaterial).color.getHex(), 0x123456);
});
