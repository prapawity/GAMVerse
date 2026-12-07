import assert from "node:assert/strict";
import { test } from "node:test";
import type { RoomLayoutZone } from "@gammyverse/shared";
import { doorRoom, doorShouldOpen, roomOccupied } from "./doorOccupancy";
import { map2dDoorProgress } from "./map2d/map2dDoorAnimation";

const room: RoomLayoutZone = { id: "desk-1", name: "Desk", kind: "private", x: 10, z: 10, width: 4, depth: 4, color: "#fff" };

test("an empty room's door stands open and an occupied room's door closes, but still opens for someone walking up", () => {
  assert.equal(doorRoom("desk-1-entrance-s", [room]), room);
  assert.equal(roomOccupied(room, []), false);
  assert.equal(roomOccupied(room, [{ x: 11, z: 9 }]), true);
  assert.equal(roomOccupied(room, [{ x: 13, z: 9 }]), false);
  assert.equal(doorShouldOpen(false, false, false), true);
  assert.equal(doorShouldOpen(false, false, true), false);
  assert.equal(doorShouldOpen(true, false, true), true);
});

test("the 2D door eases open for an empty room with nobody near it", () => {
  let progress = 0;
  for (let t = 0; t <= 2000; t += 50) progress = map2dDoorProgress("door-empty", 0, 0, [], t, false).progress;
  assert.equal(progress, 1);
  for (let t = 0; t <= 2000; t += 50) progress = map2dDoorProgress("door-busy", 0, 0, [], t, true).progress;
  assert.equal(progress, 0);
});
