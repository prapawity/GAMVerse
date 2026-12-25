import assert from "node:assert/strict";
import test from "node:test";
import { PlayerState, ROOM_PROP_CATALOG, WORLD, isRoomPropBed, roomPropSeatReference, type RoomLayoutProp, type RoomLayoutZone, type SeatOffer } from "@gammyverse/shared";
import { RoomSeatIndex } from "./roomSeatIndex.js";
import { SeatOffers } from "./seatOffers.js";

const WORLD_OF_NOTHING = { ...WORLD, walls: [], obstacles: [], collisionGrid: undefined };
const seat = (id: string, x: number, bed = false): RoomLayoutProp => {
  const { asset, width, depth } = ROOM_PROP_CATALOG.find(item => item.interaction === "sit" && isRoomPropBed(item.asset) === bed)!;
  return { id, asset, x, z: 0, width, depth, rotation: 0, collision: true };
};
function office(props: RoomLayoutProp[], zones: RoomLayoutZone[] = []) {
  const people = new Map<string, PlayerState>(), offers: Array<[string, SeatOffer]> = [];
  const enter = (id: string, x: number, z: number, sittingPropId = "") => { const player = new PlayerState(); Object.assign(player, { x, z, sittingPropId, presence: "online" }); people.set(id, player); return player; };
  const seats = new SeatOffers({ players: () => people.values(), seats: () => new RoomSeatIndex(props), zones: () => zones, world: () => WORLD_OF_NOTHING, send: (id, _event, offer) => { offers.push([id, offer]); } });
  return { seats, offers, enter };
}

test("a free seat within reach is offered once, and taken back when the person walks on", () => {
  const { seats, offers, enter } = office([seat("chair", 0)]);
  const ann = enter("ann", 0, 1.2);
  assert.equal(seats.due("ann", 0), true);
  seats.scan("ann", ann, 0);
  assert.equal(seats.due("ann", 100), false, "nobody is looked at in every tick");
  seats.scan("ann", ann, 300);
  assert.deepEqual(offers, [["ann", { seatId: roomPropSeatReference("chair", 0), lie: false }]]);
  assert.equal(ann.sittingPropId, "", "an offer seats nobody");
  seats.moving("ann"); seats.moving("ann");
  assert.deepEqual(offers.slice(1), [["ann", null]]);
  assert.equal(seats.due("ann", 301), true, "the next stop is looked at at once");
});

test("no offer for a seat that is taken, too far away or behind the wall of a room", () => {
  const room: RoomLayoutZone = { id: "room", kind: "meeting", name: "Room", x: 0, z: 0, width: 4, depth: 2, color: "#ffffff" };
  const taken = office([seat("chair", 0)]);
  taken.enter("bob", 0, 1, roomPropSeatReference("chair", 0));
  taken.seats.scan("ann", taken.enter("ann", 0, 1.2), 0);
  const far = office([seat("chair", 0)]);
  far.seats.scan("ann", far.enter("ann", 0, 4), 0);
  const behind = office([seat("chair", 0)], [room]);
  behind.seats.scan("ann", behind.enter("ann", 0, 1.2), 0);
  assert.deepEqual([taken.offers, far.offers, behind.offers], [[], [], []]);
});

test("a bed offers to lie down, and an offer ends when somebody else takes the seat", () => {
  const { seats, offers, enter } = office([seat("bed", 0, true)]);
  const ann = enter("ann", 0, 1.8);
  seats.scan("ann", ann, 0);
  assert.equal(offers[0]?.[1]?.lie, true);
  enter("bob", 1, 1, offers[0]![1]!.seatId);
  seats.scan("ann", ann, 300);
  assert.equal(offers.at(-1)?.[1], null);
});
