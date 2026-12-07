import assert from "node:assert/strict";
import test from "node:test";
import { ROOM_PROP_CATALOG, roomPropSeatReference, type RoomLayoutProp } from "@gammyverse/shared";
import { RoomSeatIndex } from "./roomSeatIndex.js";

const SEAT_DEFINITION = ROOM_PROP_CATALOG.find(item => item.asset === "vx-bench-slat-oak")!;
const seatProp = (id: string, x = 0, z = 0): RoomLayoutProp => ({ id, asset: SEAT_DEFINITION.asset, x, z, width: 1, depth: 1, rotation: 0, collision: false });

test("seat metadata preserves ties, occupied places and rotated deep benches", () => {
  const first = seatProp("first"), second = seatProp("second");
  const index = new RoomSeatIndex([first, second]);
  assert.equal(index.nearest({ x: 0, z: 0 }, 3, new Set())?.seatId, roomPropSeatReference(first.id, 0));
  assert.equal(index.nearest({ x: 0, z: 0 }, 3, new Set([roomPropSeatReference(first.id, 0)]))?.seatId, roomPropSeatReference(second.id, 0));
  const bench = { ...seatProp("bench", 16, 16), width: 1, depth: 4, rotation: Math.PI / 2 };
  const rotated = new RoomSeatIndex([bench]);
  assert.equal(rotated.nearest({ x: 17.5, z: 16 }, 0, new Set())?.seatIndex, 0);
  assert.equal(rotated.nearest({ x: 14.5, z: 16 }, 0, new Set())?.seatIndex, 3);
  assert.equal(rotated.nearest({ x: -100, z: -100 }, 3, new Set()), undefined);
});

test("auto-sit ignores a seat in the room next door, behind the shared wall", async () => {
  const { sameRoom } = await import("./seatRoom.js");
  const zones = [
    { id: "a", name: "A", kind: "private" as const, x: 0, z: 0, width: 6, depth: 6, color: "#fff" },
    { id: "b", name: "B", kind: "private" as const, x: 6, z: 0, width: 6, depth: 6, color: "#fff" },
  ];
  assert.equal(sameRoom({ x: 2.6, z: 0 }, { x: 3.6, z: 0 }, zones), false, "1 m away but across the wall");
  assert.equal(sameRoom({ x: 2.6, z: 0 }, { x: 1, z: 1 }, zones), true);
  assert.equal(sameRoom({ x: 20, z: 0 }, { x: 21, z: 0 }, zones), true, "both outside every room");
});
