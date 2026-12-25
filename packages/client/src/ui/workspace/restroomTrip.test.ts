import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayoutZone } from "@gammyverse/shared";
import { nearestRestroom, restroomReturn } from "./restroomTrip";

const zone = (id: string, kind: RoomLayoutZone["kind"], x: number): RoomLayoutZone => ({ id, name: id, kind, x, z: 0, width: 4, depth: 4, color: "#ffffff" });
const zones = [zone("far", "restroom", 60), zone("near", "restroom", 20), zone("meeting", "meeting", 5)];
const desk = { x: 0, z: 0 };

test("the status leads to the nearest restroom, if there is one", () => {
  assert.equal(nearestRestroom(zones, desk)?.id, "near"); assert.equal(nearestRestroom(zones, { x: 50, z: 0 })?.id, "far");
  assert.equal(nearestRestroom([zones[2]!], desk), null);
});

test("back to Available leads out of the restroom to where the person came from", () => {
  assert.equal(restroomReturn(desk, { x: 21, z: 1 }, null, zones), desk);
  assert.equal(restroomReturn(desk, { x: 10, z: 0 }, { status: "started", destination: { x: 20, z: 0 } }, zones), desk, "still on the way there");
  assert.equal(restroomReturn(null, { x: 21, z: 1 }, null, zones), null, "nobody knows where the person came from");
});

test("whoever has walked into a meeting meanwhile is not taken out of it", () => {
  assert.equal(restroomReturn(desk, { x: 5, z: 0 }, null, zones), null);
  assert.equal(restroomReturn(desk, { x: 12, z: 0 }, { status: "started", destination: { x: 5, z: 0 } }, zones), null, "on the way to the meeting");
  assert.equal(restroomReturn(desk, undefined, { status: "arrived", destination: null }, zones), null);
});
