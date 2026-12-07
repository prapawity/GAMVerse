import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayoutZone } from "@gammyverse/shared";
import { map2dFrostRect } from "./map2dFrostedZones";

const PROJECTION = { center: { x: 0, z: 0 }, pxPerM: 10, widthPx: 400, heightPx: 300, dpr: 2 };
const zone = (x: number, z: number): RoomLayoutZone => ({ id: "r", name: "R", kind: "meeting", x, z, width: 10, depth: 6, color: "#fff" });

test("frost covers the room floor plus its rising walls", () => {
  const rect = map2dFrostRect(PROJECTION, zone(0, 0));
  assert.ok(rect);
  assert.equal(rect.width, 100);
  assert.ok(rect.height > 60);
});
test("off-screen rooms are skipped and edge rooms are clipped to the viewport", () => {
  assert.equal(map2dFrostRect(PROJECTION, zone(500, 0)), null);
  const edge = map2dFrostRect(PROJECTION, zone(-20, 0));
  assert.ok(edge && edge.x === 0 && edge.width === 50);
});
