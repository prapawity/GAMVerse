import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { ROOM_PROP_CATALOG, roomPropSeatReference, type JourneyStatus, type Position, type RoomLayoutProp, type RoomLayoutZone } from "@gammyverse/shared";
import { withWalkRoom, type WalkRoomOptions } from "./walkRoomKit.js";
import { AvailabilityRepository } from "./availabilityRepository.js";

const DIMENSIONS = { width: 60, depth: 60 };
const SEAT = ROOM_PROP_CATALOG.find(item => item.interaction === "sit")!;
const CAR = ROOM_PROP_CATALOG.find(item => item.vehicleId)!;
const chair = (id: string, x: number, z: number): RoomLayoutProp => ({ id, asset: SEAT.asset, x, z, width: 1, depth: 1, rotation: 0, collision: false });
const wall = (id: string, axis: "horizontal" | "vertical", x: number, z: number, length: number) => ({ id, axis, x, z, length, thickness: 0.3, height: 2.4 });
/** A room of 8 x 8 m at (15, 0) with one door on its west side. */
const ROOM: RoomLayoutZone = { id: "room", kind: "meeting", name: "Room", x: 15, z: 0, width: 8, depth: 8, color: "#ffffff" };
const ROOM_WALLS = [
  wall("north", "horizontal", 15, -4, 8), wall("south", "horizontal", 15, 4, 8), wall("east", "vertical", 19, 0, 8),
  wall("west-1", "vertical", 11, -2.5, 3), wall("west-2", "vertical", 11, 2.5, 3),
];
const office = (more: Partial<WalkRoomOptions["layout"]> = {}): WalkRoomOptions["layout"] => ({ dimensions: DIMENSIONS, zones: [ROOM], walls: ROOM_WALLS as never, ...more });
const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.z - b.z);
const words = (statuses: JourneyStatus[]) => statuses.map(item => item.status);

test("restroom travel requires saved status, rejects forged destinations, walks and can be cancelled", async () => {
  const restroom = { ...ROOM, id: "restroom", kind: "restroom" as const };
  await withWalkRoom({ layout: office({ zones: [restroom] }), people: { ann: { x: -10, z: 0 } } }, async kit => {
    await kit.say("ann", "auto-move-to-restroom", { requestId: "wrong-status" });
    assert.equal(kit.internals.journeys.has("ann"), false);
    kit.player("ann").status = "toilet";
    await kit.say("ann", "auto-move-to-restroom", { x: 5, z: 0, requestId: "forged" });
    assert.equal(kit.internals.journeys.has("ann"), false);
    await kit.say("ann", "auto-move-to-restroom", { requestId: "go-restroom" });
    assert.equal(kit.journey("ann").at(-1)?.aim, "restroom");
    assert.equal(kit.journey("ann").at(-1)?.requestId, "go-restroom");
    await kit.walk("ann");
    assert.equal(kit.journey("ann").at(-1)?.status, "arrived");
    assert.ok(Math.abs(kit.player("ann").x - restroom.x) < restroom.width / 2);
    kit.player("ann").x = -10;
    await kit.say("ann", "auto-move-to-restroom", { requestId: "cancel-restroom" });
    await kit.say("ann", "auto-move-cancel");
    assert.equal(kit.internals.journeys.has("ann"), false);
  });
});

test("a saved status change cancels the real room's pending restroom route", async () => {
  let release!: () => void;
  const restroom = { ...ROOM, id: "restroom", kind: "restroom" as const };
  await withWalkRoom({ layout: office({ zones: [restroom] }), people: { ann: { x: -10, z: 0 } }, answer: (_request, find) => new Promise(resolve => { release = () => resolve(find()); }) }, async kit => {
    mock.method(AvailabilityRepository.prototype, "save", async () => {});
    kit.player("ann").status = "toilet";
    await kit.say("ann", "auto-move-to-restroom", { requestId: "pending-restroom" });
    assert.equal(kit.internals.journeys.has("ann"), true);
    await kit.say("ann", "user-status", { status: "back-soon", requestId: "saved-status" });
    assert.equal(kit.player("ann").status, "back-soon");
    assert.equal(kit.internals.journeys.has("ann"), false);
    release(); await kit.settle();
    assert.equal(kit.journey("ann").at(-1)?.status, "cancelled");
    assert.deepEqual([kit.player("ann").x, kit.player("ann").z], [-10, 0]);
  });
});

test("two people requesting the same restroom arrive on separate free spots", () => withWalkRoom({
  layout: office({ zones: [{ ...ROOM, kind: "restroom" }] }), people: { ann: { x: -10, z: 0 }, bob: { x: -12, z: 1 } },
}, async kit => {
  for (const id of ["ann", "bob"]) {
    kit.player(id).status = "toilet";
    await kit.say(id, "auto-move-to-restroom", { requestId: `restroom-${id}` });
  }
  await kit.walk("ann"); await kit.walk("bob");
  assert.equal(kit.journey("ann").at(-1)?.status, "arrived");
  assert.equal(kit.journey("bob").at(-1)?.status, "arrived");
  assert.ok(distance(kit.player("ann"), kit.player("bob")) >= 0.89);
}));

test("a press on the ground is walked, visibly and faster on a long way, and not jumped", () => withWalkRoom({ layout: office(), people: { ann: { x: -20, z: 0 } } }, async kit => {
  await kit.say("ann", "auto-move", { x: 8, z: 0, requestId: "press" });
  const [started] = kit.journey("ann");
  assert.equal(started?.status, "started"); assert.equal(started?.requestId, "press");
  assert.ok(distance(started!.destination!, { x: 8, z: 0 }) < 0.3, "the mark lies where the press was");
  assert.deepEqual({ x: kit.player("ann").x, z: kit.player("ann").z }, { x: -20, z: 0 }, "nobody jumps");
  let before = { x: kit.player("ann").x, z: kit.player("ann").z }, fastestMps = 0;
  for (let tick = 0; tick < 400 && kit.internals.journeys.has("ann"); tick += 1) {
    await kit.tick();
    const now = { x: kit.player("ann").x, z: kit.player("ann").z };
    fastestMps = Math.max(fastestMps, distance(before, now) / 0.05); before = now;
  }
  assert.ok(fastestMps > 0 && fastestMps < 17, `${fastestMps} m/s can be followed with the eye`);
  assert.ok(distance(kit.player("ann"), { x: 8, z: 0 }) < 0.3);
  assert.deepEqual(words(kit.journey("ann")), ["started", "arrived"]);
  assert.equal(kit.player("ann").vehicleId, "", "nobody gets a car they did not take");
}));

test("Stop ends the walk where the person is, and so does a movement key", async () => {
  for (const stop of [["auto-move-cancel", ""], ["input", { x: 0, z: 1, sprint: false }]] as const) await withWalkRoom({ layout: office(), people: { ann: { x: -20, z: 0 } } }, async kit => {
    await kit.say("ann", "auto-move", { x: 8, z: 0 });
    await kit.tick(0.5);
    await kit.say("ann", stop[0], stop[1]);
    assert.deepEqual(words(kit.journey("ann")), ["started", "cancelled"], stop[0]);
    const at = kit.player("ann").x;
    await kit.tick(1);
    assert.ok(Math.abs(kit.player("ann").x - at) < 0.1 && at < 0, `${stop[0]} stops the walk`);
  });
});

test("whoever loses the connection on the way stands still, and the walk is over", () => withWalkRoom({ layout: office(), people: { ann: { x: -20, z: 0 } } }, async kit => {
  mock.method(kit.room, "allowReconnection", () => Object.assign(new Promise(() => {}), { reject() {} }));
  await kit.say("ann", "auto-move", { x: 8, z: 0 });
  await kit.tick(0.5);
  kit.room.onDrop(kit.clients.ann as never, 1006);
  assert.equal(kit.internals.journeys.has("ann"), false, "nothing leads on after the return");
  const at = { x: kit.player("ann").x, z: kit.player("ann").z };
  // A change of the map makes a journey search again; a forgotten one would set the person walking.
  kit.applyLayout(office({ walls: [...ROOM_WALLS, wall("new", "vertical", 0, 0, 20)] as never }));
  await kit.tick(2);
  assert.deepEqual({ x: kit.player("ann").x, z: kit.player("ann").z }, at);
}));

test("Go to walks to a colleague behind corners, stands beside them, faces them and says their name", () => withWalkRoom({ layout: office(), people: { ann: { x: 25, z: 0 }, bob: { x: 16, z: 1 } } }, async kit => {
  await kit.say("ann", "auto-move-to-player", { targetSessionId: "bob" });
  await kit.walk("ann");
  const last = kit.journey("ann").at(-1)!;
  assert.equal(last.status, "arrived"); assert.equal(last.name, "Bob");
  const ann = kit.player("ann"), apartM = distance(ann, kit.player("bob"));
  assert.ok(apartM >= 1.2 && apartM <= 2, `${apartM} m apart: at talking distance, not face to face`);
  assert.ok(Math.abs(ann.x - ROOM.x) < 4 && Math.abs(ann.z - ROOM.z) < 4, "in the same room, so both hear each other");
  const facing = Math.atan2(16 - ann.x, 1 - ann.z);
  assert.ok(Math.abs(Math.sin((ann.rotation - facing) / 2)) < 0.01, "looks at Bob");
}));

test("a colleague who walks on is followed to where they are", () => withWalkRoom({ layout: office(), people: { ann: { x: -20, z: 0 }, bob: { x: 0, z: 10 } } }, async kit => {
  await kit.say("ann", "auto-move-to-player", { targetSessionId: "bob" });
  await kit.tick(0.5);
  kit.player("bob").x = 0; kit.player("bob").z = -20;
  await kit.walk("ann");
  assert.equal(kit.journey("ann").at(-1)!.status, "arrived");
  assert.ok(distance(kit.player("ann"), { x: 0, z: -20 }) < 3);
}));

test("a locked room is never entered: the reason is said for a place, a person and a seat in it", () => withWalkRoom({ layout: office({ props: [chair("chair", 17, 2)] }), people: { ann: { x: -5, z: 0 }, bob: { x: 15, z: 1 } } }, async kit => {
  await kit.tick(0.2);
  kit.lock("room", "bob");
  for (const [event, payload] of [["auto-move", { x: 15, z: -1 }], ["auto-move-to-player", { targetSessionId: "bob" }], ["sit", { seatId: roomPropSeatReference("chair", 0) }]] as const) {
    await kit.say("ann", event, payload);
    await kit.walk("ann");
    const last = kit.journey("ann").at(-1)!;
    assert.deepEqual([last.status, last.reason], ["unreachable", "locked"], event);
  }
  assert.deepEqual([kit.player("ann").x, kit.player("ann").z], [-5, 0]);
}));

test("a room that is locked while somebody walks to it ends the walk before the door", () => withWalkRoom({ layout: office(), people: { ann: { x: -20, z: 0 }, bob: { x: 15, z: 1 } } }, async kit => {
  await kit.say("ann", "auto-move-to-player", { targetSessionId: "bob" });
  await kit.tick(0.5);
  kit.lock("room", "bob");
  await kit.walk("ann");
  assert.equal(kit.journey("ann").at(-1)!.reason, "locked");
  assert.ok(kit.player("ann").x < 11);
}));

test("whoever leaves the office is not looked for any more, and their name is still said", () => withWalkRoom({ layout: office(), people: { ann: { x: -20, z: 0 }, bob: { x: 0, z: 10 } } }, async kit => {
  await kit.say("ann", "auto-move-to-player", { targetSessionId: "bob" });
  await kit.tick(0.5);
  kit.room.state.players.delete("bob");
  await kit.walk("ann");
  const last = kit.journey("ann").at(-1)!;
  assert.deepEqual([last.status, last.reason, last.name], ["unreachable", "person-left", "Bob"]);
}));

test("furniture that is placed in the way is walked around", () => withWalkRoom({ layout: office(), people: { ann: { x: -20, z: 0 } } }, async kit => {
  await kit.say("ann", "auto-move", { x: 5, z: 0 });
  await kit.tick(0.3);
  kit.applyLayout(office({ walls: [...ROOM_WALLS, wall("new", "vertical", -5, 0, 20)] as never }));
  await kit.walk("ann");
  assert.equal(kit.journey("ann").at(-1)!.status, "arrived");
  assert.ok(distance(kit.player("ann"), { x: 5, z: 0 }) < 0.3);
}));

test("a chosen seat is walked to and taken; a seat that is taken meanwhile is said", () => withWalkRoom({ layout: office({ props: [chair("chair", 0, 10)] }), people: { ann: { x: -20, z: 0 }, bob: { x: 20, z: 20 } } }, async kit => {
  const seatId = roomPropSeatReference("chair", 0);
  await kit.say("ann", "sit", { seatId });
  await kit.walk("ann");
  assert.equal(kit.player("ann").sittingPropId, seatId);
  assert.equal(kit.journey("ann").at(-1)!.status, "arrived");
  await kit.say("bob", "sit", { seatId });
  await kit.walk("bob");
  assert.equal(kit.player("bob").sittingPropId, "");
  assert.deepEqual([kit.journey("bob").at(-1)!.status, kit.journey("bob").at(-1)!.reason], ["unreachable", "seat-taken"]);
  await kit.say("ann", "stand");
  assert.equal(kit.player("ann").sittingPropId, "");
}));

test("standing beside a seat only offers it; nobody is seated without asking", () => withWalkRoom({ layout: office({ props: [chair("chair", 0, 10)] }), people: { ann: { x: 0, z: 11.2 } } }, async kit => {
  await kit.tick(6);
  assert.equal(kit.player("ann").sittingPropId, "");
  assert.deepEqual(kit.sent("ann", "seat-offer"), [{ seatId: roomPropSeatReference("chair", 0), lie: false }]);
  await kit.say("ann", "auto-move", { x: 10, z: 20 });
  await kit.walk("ann");
  await kit.tick(1);
  assert.equal(kit.sent("ann", "seat-offer").at(-1), null, "the offer ends with the walk");
}));

test("whoever sits in a car drives there, whoever walks never gets one", () => withWalkRoom({ layout: office({ props: [{ id: "car", asset: CAR.asset, x: -20, z: 10, width: CAR.width, depth: CAR.depth, rotation: 0, collision: true }] }), people: { ann: { x: -20, z: 13 } } }, async kit => {
  await kit.say("ann", "vehicle-interact", { propId: "car" });
  assert.ok(kit.player("ann").vehicleId, "the person took the car");
  await kit.say("ann", "auto-move", { x: 0, z: 20 });
  await kit.walk("ann");
  assert.equal(kit.journey("ann").at(-1)!.status, "arrived");
  assert.ok(kit.player("ann").vehicleId);
  assert.ok(distance(kit.player("ann"), { x: 0, z: 20 }) < 0.5);
}));

test("broken and foreign messages move nobody", () => withWalkRoom({ layout: office(), people: { ann: { x: -20, z: 0 }, bob: { x: 0, z: 0 } } }, async kit => {
  for (const [event, payload] of [["auto-move", { x: "1", z: 0 }], ["auto-move", { x: Infinity, z: 0 }], ["auto-move-to-player", { targetSessionId: "" }], ["auto-move-to-player", null], ["sit", {}], ["auto-move-to-player", { targetSessionId: "nobody" }], ["auto-move-to-player", { targetSessionId: "ann" }], ["sit", { seatId: "nothing" }]] as const) {
    await kit.say("ann", event, payload);
    await kit.walk("ann");
    assert.equal(kit.journey("ann").at(-1)!.status, "unreachable", `${event} ${JSON.stringify(payload)}`);
  }
  assert.deepEqual([kit.player("ann").x, kit.player("bob").x], [-20, 0]);
}));

test("a search that is never answered ends with a reason instead of silence", () => withWalkRoom({ layout: office(), people: { ann: { x: -20, z: 0 } }, answer: async () => { throw new Error("The worker is gone."); } }, async kit => {
  await kit.say("ann", "auto-move", { x: 5, z: 0 });
  await kit.tick(12);
  assert.deepEqual(words(kit.journey("ann")), ["unreachable"]);
  assert.equal(kit.journey("ann")[0]!.reason, "busy");
}));

test("an answer that comes after a newer press or after Stop changes nothing", () => {
  let release: (() => void) | undefined;
  return withWalkRoom({ layout: office(), people: { ann: { x: -20, z: 0 } }, answer: (request, find) => new Promise(resolve => { const first = !release; const result = find(); if (first) release = () => resolve(result); else resolve(result); }) }, async kit => {
    await kit.say("ann", "auto-move", { x: 5, z: 0, requestId: "old" });
    await kit.say("ann", "auto-move", { x: -20, z: 15, requestId: "new" });
    release!(); await kit.settle();
    await kit.walk("ann");
    assert.ok(distance(kit.player("ann"), { x: -20, z: 15 }) < 0.3);
    assert.ok(kit.journey("ann").every(item => item.requestId === "new"));
  });
});

test("whoever is Busy, in a meeting or Away may still walk, with the keys and with a press", () => withWalkRoom({ layout: office(), people: { ann: { x: -20, z: 0 } } }, async kit => {
  for (const [index, status] of ["do-not-disturb", "in-meeting", "away"].entries()) {
    kit.player("ann").status = status;
    await kit.say("ann", "input", { x: 1, z: 0, sprint: false });
    assert.equal(kit.internals.movementInputs.get("ann")?.x, 1, status);
    await kit.say("ann", "auto-move", { x: -10 + index, z: 5 });
    await kit.walk("ann");
    assert.ok(distance(kit.player("ann"), { x: -10 + index, z: 5 }) < 0.3, status);
  }
}));

const DESK: RoomLayoutZone = { id: "desk", kind: "private", name: "Desk", ownerUsername: "ann", x: 15, z: 15, width: 6, depth: 6, color: "#ffffff" };
test("the walk to the own desk ends on its chair", () => withWalkRoom({ layout: office({ zones: [DESK], props: [chair("desk-chair", 15, 15)] }), people: { ann: { x: -20, z: 0 } } }, async kit => {
  assert.equal(kit.internals.startDeskRoute("ann", kit.player("ann"), DESK), true);
  await kit.settle(); await kit.walk("ann");
  assert.equal(kit.player("ann").sittingPropId, roomPropSeatReference("desk-chair", 0));
  assert.deepEqual(words(kit.journey("ann")), ["started", "arrived"]);
}));

test("a desk that is given to somebody else ends the walk with words; an unrelated change does not", () => withWalkRoom({ layout: office({ zones: [DESK] }), people: { ann: { x: -20, z: 0 } } }, async kit => {
  kit.internals.startDeskRoute("ann", kit.player("ann"), DESK);
  await kit.tick(0.3);
  kit.applyLayout(office({ zones: [DESK], walls: [] }));
  await kit.tick(0.3);
  assert.equal(kit.internals.journeys.has("ann"), true);
  kit.applyLayout(office({ zones: [{ ...DESK, ownerUsername: "bob" }], walls: [] }));
  assert.deepEqual(kit.journey("ann").at(-1), { status: "cancelled", message: "The office desk map changed. Choose your desk again.", aim: "desk" });
  const at = kit.player("ann").x;
  await kit.tick(0.5);
  assert.equal(kit.player("ann").x, at);
  assert.equal(kit.internals.startDeskRoute("ann", kit.player("ann"), DESK), false, "the desk of somebody else is no way home");
}));

test("a flood of presses costs two searches a second at most, and the last press wins", () => withWalkRoom({ layout: office(), people: { ann: { x: -20, z: 0 } } }, async kit => {
  for (let press = 0; press < 100; press += 1) await kit.say("ann", "auto-move", { x: press % 20, z: -15 });
  await kit.tick(1);
  assert.ok(kit.requests.length <= 4, `${kit.requests.length} searches`);
  await kit.walk("ann");
  assert.ok(distance(kit.player("ann"), { x: 19, z: -15 }) < 0.3);
}));
