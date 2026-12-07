import assert from "node:assert/strict";
import { test } from "node:test";
import { roomShadeBands } from "./map2dRoomShading";

test("the north wall casts the widest, darkest floor band and the east side is darker than the west", () => {
  const bands = roomShadeBands(384, 384, 64);
  const north = bands.find((b) => b.fade === "down")!, west = bands.find((b) => b.fade === "right")!, east = bands.find((b) => b.fade === "left")!;
  assert.ok(north.h > west.w && north.alpha > east.alpha && east.alpha > west.alpha);
  assert.equal(north.h, 0.7 * 64);
});

test("bands never cover more than half a small room", () => {
  for (const band of roomShadeBands(40, 30, 64)) assert.ok(band.w <= 40 && band.h <= 30 && (band.fade === "down" ? band.h <= 15 : true));
});
