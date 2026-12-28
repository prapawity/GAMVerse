import assert from "node:assert/strict";
import test from "node:test";
import { ROOM_PROP_CATALOG, roomPropSeatReference, type Position, type RoomLayoutProp } from "@gammyverse/shared";
import { withWalkRoom, type WalkRoomOptions } from "./walkRoomKit.js";

/** Every automatic walk used to end at its first corner, because a route was dropped when its first point was reached. */
const START: Position = { x: -10, z: -10 };
const CORNERS: Position[] = [{ x: -10, z: 0 }, { x: 6, z: 0 }];
const SEAT = ROOM_PROP_CATALOG.find(item => item.interaction === "sit")!;
const CHAIR: RoomLayoutProp = { id: "chair", asset: SEAT.asset, x: 6, z: 8, width: 1, depth: 1, rotation: 0, collision: false };
const SEAT_ID = roomPropSeatReference(CHAIR.id, 0);
const room = (end: Position, propId?: string): WalkRoomOptions => ({
  layout: { dimensions: { width: 50, depth: 50 }, props: [CHAIR] }, people: { ann: START, bob: { x: 6, z: 8 } },
  answer: async () => ({ points: [...CORNERS, end], destination: end, propId }),
});
const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.z - b.z);

for (const [name, end, event, payload, propId] of [
  ["Go to a colleague", { x: 6, z: 6.5 }, "auto-move-to-player", { targetSessionId: "bob" }, undefined],
  ["a walk to a place", { x: 6, z: 5 }, "auto-move", { x: 6, z: 5 }, undefined],
  ["a double-click walk to a place", { x: 6, z: 5 }, "auto-move", { x: 6, z: 5, doubleClick: true }, undefined],
  ["a walk to a seat", { x: 6, z: 6.9 }, "sit", { seatId: SEAT_ID }, SEAT_ID],
] as const) test(`${name} goes on behind two corners and arrives`, () => withWalkRoom(room(end, propId), async kit => {
  await kit.say("ann", event, payload);
  await kit.walk("ann");
  const ann = kit.player("ann");
  assert.ok(distance(ann, end) < 0.1, `stopped at ${ann.x}, ${ann.z}`);
  assert.equal(kit.journey("ann").at(-1)!.status, "arrived");
  assert.equal(ann.sittingPropId, propId ?? "");
  assert.equal(ann.vehicleId, "");
}));
