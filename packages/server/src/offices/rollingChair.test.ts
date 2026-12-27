import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { withWalkRoom } from "./walkRoomKit.js";
import { ROOM_PROP_CATALOG, roomPropSeatReference, PlayerState } from "@gammyverse/shared";
import { DeskRepository } from "./deskRepository.js";
import { registerRollingChairMessages } from "./rollingChair.js";

function fixture() {
  const player = new PlayerState();
  player.presence = "online";
  player.x = 5;
  player.z = 6;
  let handler: (client: { sessionId: string }, payload: unknown) => void = () => {};
  let journey = false;
  registerRollingChairMessages(
    {
      onMessage: (_event, fn) => {
        handler = fn;
      },
    },
    {
      player: (id) => (id === "member" ? player : undefined),
      busy: () => journey,
    },
  );
  return {
    player,
    send: (payload: unknown, id = "member") => handler({ sessionId: id }, payload),
    busy: () => {
      journey = true;
    },
  };
}
test("only a present member with valid intent changes chair state", () => {
  const f = fixture();
  for (const payload of [null, true, {}, { seated: "true" }, { seated: 1 }]) f.send(payload);
  f.send({ seated: true }, "stranger");
  assert.equal(f.player.rollingChair, false);
  f.player.presence = "reconnecting";
  f.send({ seated: true });
  assert.equal(f.player.rollingChair, false);
  f.player.presence = "online";
  f.send({ seated: true });
  assert.equal(f.player.rollingChair, true);
  assert.deepEqual([f.player.x, f.player.z], [5, 6]);
  f.send({ seated: true });
  assert.equal(f.player.rollingChair, true);
  f.send({ seated: false });
  assert.equal(f.player.rollingChair, false);
});
test("vehicles, fixed seats, journeys and following block chair entry", () => {
  for (const kind of ["vehicle", "seat", "journey"]) {
    const f = fixture();
    if (kind === "vehicle") f.player.vehicleId = "vehicle";
    else if (kind === "seat") f.player.sittingPropId = "seat";
    else f.busy();
    f.send({ seated: true });
    assert.equal(f.player.rollingChair, false, kind);
    f.player.rollingChair = true;
    f.send({ seated: false });
    assert.equal(f.player.rollingChair, false);
  }
});

test("real room chair waits for direction, doubles walking, ignores legacy sprint and stands for accepted journeys", () =>
  withWalkRoom(
    {
      layout: { dimensions: { width: 60, depth: 60 } },
      people: { ann: { x: -10, z: 0 } },
    },
    async (kit) => {
      const player = kit.player("ann");
      await kit.say("ann", "rollingChair", { seated: true });
      await kit.tick(0.15);
      assert.equal(player.x, -10);
      await kit.say("ann", "input", { x: 1, z: 0 });
      await kit.tick();
      const chairStep = player.x + 10;
      await kit.say("ann", "rollingChair", { seated: false });
      const before = player.x;
      await kit.say("ann", "input", { x: 1, z: 0, sprint: true });
      await kit.tick();
      assert.ok(Math.abs(chairStep - (player.x - before) * 2) < 0.00001);
      await kit.say("ann", "input", { x: 0, z: 0 });
      await kit.say("ann", "rollingChair", { seated: true });
      await kit.say("ann", "auto-move", { x: -6, z: 0, requestId: "chair-journey" });
      assert.equal(player.rollingChair, false);
      await kit.say("ann", "rollingChair", { seated: true });
      assert.equal(player.rollingChair, false, "active journey refuses chair");
    },
  ));

test("accepted vehicle and fixed seat interactions stand up, denied ones keep the chair", () => {
  const car = ROOM_PROP_CATALOG.find((prop) => prop.vehicleId)!;
  const seat = ROOM_PROP_CATALOG.find((prop) => prop.interaction === "sit")!;
  return withWalkRoom(
    {
      layout: {
        dimensions: { width: 60, depth: 60 },
        props: [
          { id: "car", asset: car.asset, x: 0, z: 0, width: 2, depth: 2, rotation: 0, collision: false },
          { id: "seat", asset: seat.asset, x: 10, z: 0, width: 1, depth: 1, rotation: 0, collision: false },
        ],
      },
      people: { ann: { x: 2, z: 0 } },
    },
    async (kit) => {
      const player = kit.player("ann");
      await kit.say("ann", "rollingChair", { seated: true });
      await kit.say("ann", "vehicle-interact", { propId: "missing" });
      assert.equal(player.rollingChair, true);
      await kit.say("ann", "vehicle-interact", { propId: "car" });
      assert.equal(player.vehicleId, car.vehicleId);
      assert.equal(player.rollingChair, false);
      await kit.say("ann", "rollingChair", { seated: true });
      assert.equal(player.rollingChair, false);
      player.vehicleId = "";
      player.vehicleMode = "";
      await kit.say("ann", "rollingChair", { seated: true });
      const internal = kit.room as unknown as { seatPlayerOnProp(player: PlayerState, seatId: string): boolean };
      assert.equal(internal.seatPlayerOnProp(player, "missing"), false);
      assert.equal(player.rollingChair, true);
      assert.equal(internal.seatPlayerOnProp(player, roomPropSeatReference("seat", 0)), true);
      assert.equal(player.rollingChair, false);
    },
  );
});


test("two rapid Shift toggles use authoritative state and cancel each other", () => {
  const f = fixture();
  f.send({toggle:true}); assert.equal(f.player.rollingChair,true);
  f.send({toggle:true}); assert.equal(f.player.rollingChair,false);
  for(const payload of [{toggle:false},{toggle:"true"},{toggle:true,seated:false}]) f.send(payload);
  assert.equal(f.player.rollingChair,false);
});

test("taking a rolling chair withdraws an existing room seat offer immediately", () => {
  const seat = ROOM_PROP_CATALOG.find(prop => prop.interaction === "sit")!;
  return withWalkRoom({
    layout: { dimensions: {width:60,depth:60}, props:[
      {id:"offered-seat",asset:seat.asset,x:0,z:0,width:1,depth:1,rotation:0,collision:false},
    ]},people:{ann:{x:0,z:1.5}},
  },async kit => {
    await kit.tick();
    assert.ok(kit.sent("ann","seat-offer").at(-1));
    await kit.say("ann","rollingChair",{toggle:true});
    assert.equal(kit.sent("ann","seat-offer").at(-1),null);
  });
});

test("long accepted clicked routes use a chair at exactly double walking until arrival", async () => {
  for (const metres of [6, 12, 80]) await withWalkRoom({ layout: { dimensions: { width: 200, depth: 60 } }, people: { ann: { x: -40, z: 0 } } }, async kit => {
    const player = kit.player("ann");
    await kit.say("ann", "auto-move", { x: -40 + metres, z: 0 });
    assert.equal(player.rollingChair, metres >= 12);
    const before = player.x;
    await kit.tick();
    assert.ok(Math.abs(player.x - before - (metres >= 12 ? 12.6 : 6.3) * 0.05) < 1e-6);
    while (kit.internals.journeys.has("ann")) {
      assert.equal(player.rollingChair, metres >= 12);
      await kit.tick();
    }
    assert.equal(player.rollingChair, false);
    assert.ok(Math.abs(player.x - (-40 + metres)) < 0.06);
  });
});

test("automatic chairs are cleared by Stop, Shift, manual takeover and lost presence", async () => {
  for (const action of ["stop", "shift", "manual", "lost"] as const) await withWalkRoom({ layout: { dimensions: { width: 80, depth: 60 } }, people: { ann: { x: -20, z: 0 } } }, async kit => {
    const player = kit.player("ann");
    await kit.say("ann", "auto-move", { x: 20, z: 0 });
    assert.equal(player.rollingChair, true);
    await kit.tick();
    if (action === "stop") await kit.say("ann", "auto-move-cancel");
    if (action === "shift") await kit.say("ann", "rollingChair", { toggle: true });
    if (action === "manual") await kit.say("ann", "input", { x: -1, z: 0 });
    if (action === "lost") { player.presence = "reconnecting"; await kit.tick(); }
    assert.equal(player.rollingChair, false, action);
    assert.equal(kit.internals.journeys.has("ann"), false, action);
  });
});

test("a rejected long trip keeps a manual idle chair and stale replies cannot revive cancelled travel", async () => {
  let finish!: () => void;
  await withWalkRoom({ layout: { dimensions: { width: 80, depth: 60 } }, people: { ann: { x: -20, z: 0 } },
    answer: async () => ({ points: null, reason: "no-way" }),
  }, async kit => {
    const player = kit.player("ann");
    await kit.say("ann", "rollingChair", { seated: true });
    await kit.say("ann", "auto-move", { x: 20, z: 0 });
    assert.equal(player.rollingChair, true);
    assert.equal(kit.internals.journeys.has("ann"), false);
  });
  await withWalkRoom({ layout: { dimensions: { width: 80, depth: 60 } }, people: { ann: { x: -20, z: 0 } },
    answer: (_request, find) => new Promise(resolve => { finish = () => resolve(find()); }),
  }, async kit => {
    const player = kit.player("ann");
    await kit.say("ann", "auto-move", { x: 20, z: 0 });
    assert.equal(player.rollingChair, false, "searching alone never seats or moves");
    await kit.say("ann", "auto-move-cancel");
    finish(); await kit.settle(); await kit.tick();
    assert.equal(player.rollingChair, false);
    assert.equal(player.x, -20);
    assert.equal(kit.internals.journeys.has("ann"), false);
  });
});

test("a short replacement ends automatic rolling and follows the short route walking", () =>
  withWalkRoom({ layout: { dimensions: { width: 80, depth: 60 } }, people: { ann: { x: -20, z: 0 } } }, async kit => {
    const player = kit.player("ann");
    await kit.say("ann", "auto-move", { x: 20, z: 0 });
    assert.equal(player.rollingChair, true);
    await kit.say("ann", "auto-move", { x: -18, z: 0 });
    assert.equal(player.rollingChair, false);
    await kit.walk("ann");
    assert.ok(Math.abs(player.x + 18) < 0.06);
  }));

test("long seat and own-desk routes roll first, then use the fixed seat", async () => {
  const seat = ROOM_PROP_CATALOG.find(prop => prop.interaction === "sit")!;
  const zone = { id: "own-desk", kind: "private" as const, name: "Desk", ownerUsername: "ann", x: 15, z: 0, width: 6, depth: 6, color: "#ffffff" };
  for (const desk of [false, true]) await withWalkRoom({ layout: { dimensions: { width: 80, depth: 60 }, zones: [zone], props: [
    { id: "destination-chair", asset: seat.asset, x: 15, z: 0, width: 1, depth: 1, rotation: 0, collision: false },
  ] }, people: { ann: { x: -20, z: 0 } } }, async kit => {
    const player = kit.player("ann");
    if (desk) { assert.equal(kit.internals.startDeskRoute("ann", player, zone), true); await kit.settle(); }
    else await kit.say("ann", "sit", { seatId: roomPropSeatReference("destination-chair", 0) });
    assert.equal(player.rollingChair, true);
    await kit.walk("ann");
    assert.equal(player.rollingChair, false);
    assert.equal(player.sittingPropId, roomPropSeatReference("destination-chair", 0));
  });
});

test("a blocked route releases its automatic chair while searching again and after failure", () =>
  withWalkRoom({ layout: { dimensions: { width: 80, depth: 60 } }, people: { ann: { x: -20, z: 0 } } }, async kit => {
    const player = kit.player("ann");
    await kit.say("ann", "auto-move", { x: 20, z: 0 });
    assert.equal(player.rollingChair, true);
    await kit.tick();
    kit.applyLayout({ dimensions: { width: 80, depth: 60 }, walls: [
      { id: "new-wall", axis: "vertical", x: 0, z: 0, length: 60, thickness: 0.3, height: 2.4 },
    ] });
    await kit.tick(0.5);
    assert.equal(player.rollingChair, false);
    assert.equal(kit.internals.journeys.has("ann"), false);
    assert.ok(player.x < 0);
  }));

test("an accepted Shift from standing or riding withdraws a delayed return-to-desk request", async () => {
  for (const riding of [false, true]) await withWalkRoom({ layout: { dimensions: { width: 80, depth: 60 }, zones: [
    { id: "desk-zone", kind: "private", ownerUsername: "ann", name: "Desk", x: 15, z: 0, width: 6, depth: 6, color: "#fff" },
  ] }, people: { ann: { x: -20, z: 0 } } }, async kit => {
    const deskId = "00000000-0000-4000-8000-000000000002";
    let finish!: () => void;
    mock.method(DeskRepository.prototype, "destination", () => new Promise<Awaited<ReturnType<DeskRepository["destination"]>>>(resolve => {
      finish = () => resolve({ desk: { id: deskId, officeId: "office", zoneId: "desk-zone", ownerUsername: "ann" }, zone: { id: "desk-zone", kind: "private", ownerUsername: "ann", name: "Desk", x: 15, z: 0, width: 6, depth: 6, color: "#fff" } });
    }));
    const player = kit.player("ann");
    if (riding) await kit.say("ann", "auto-move", { x: 20, z: 0 });
    assert.equal(player.rollingChair, riding);
    await kit.say("ann", "return-to-desk", { deskId });
    await kit.tick(0.25);
    const stoppedX = player.x;
    await kit.say("ann", "rollingChair", { toggle: true });
    assert.equal(player.rollingChair, !riding);
    await kit.tick(1.55);
    assert.equal(player.x, stoppedX, "Shift leaves the person still while the lookup runs");
    finish(); await kit.settle(); await kit.tick(0.7);
    assert.equal(player.rollingChair, !riding);
    assert.equal(kit.internals.journeys.has("ann"), false);
    assert.equal(player.x, stoppedX, "a late desk lookup cannot start travel after Shift");
  });
});

test("following during an automatic ride returns to following without a chair", () =>
  withWalkRoom({ layout: { dimensions: { width: 80, depth: 60 } }, people: { ann: { x: -20, z: 0 }, bob: { x: 0, z: 5 } } }, async kit => {
    const player = kit.player("ann");
    await kit.say("ann", "auto-move", { x: 20, z: 0 });
    assert.equal(player.rollingChair, true);
    await kit.tick(0.6);
    await kit.say("ann", "follow-player", { targetSessionId: "bob" });
    await kit.tick(1);
    assert.equal(player.rollingChair, false);
    assert.equal(kit.internals.journeys.has("ann"), false);
    assert.ok(player.x > -20, "the follow route remains active");
  }));

test("a long clicked route stays driving with no automatic chair", () => {
  const car = ROOM_PROP_CATALOG.find(prop => prop.vehicleId)!;
  return withWalkRoom({ layout: { dimensions: { width: 100, depth: 100 }, props: [
    { id: "travel-car", asset: car.asset, x: -20, z: 0, width: car.width, depth: car.depth, rotation: 0, collision: true },
  ] }, people: { ann: { x: -20, z: 3 } } }, async kit => {
    const player = kit.player("ann");
    await kit.say("ann", "vehicle-interact", { propId: "travel-car" });
    assert.ok(player.vehicleId);
    await kit.say("ann", "auto-move", { x: 20, z: 10 });
    assert.equal(player.rollingChair, false);
    await kit.walk("ann");
    assert.equal(kit.journey("ann").at(-1)!.status, "arrived");
    assert.ok(player.vehicleId);
    assert.equal(player.rollingChair, false);
  });
});

test("only an accepted chair state change cancels stale travel", () => {
  const player = new PlayerState();
  player.presence = "online";
  let busy = false;
  let cancelled = 0;
  let send!: (client: { sessionId: string }, payload: unknown) => void;
  registerRollingChairMessages({ onMessage: (_event, handler) => { send = handler; } }, {
    player: id => id === "ann" ? player : undefined,
    busy: () => busy,
    cancelTravel: () => { cancelled++; },
  });
  const request = (payload: unknown) => send({ sessionId: "ann" }, payload);
  request({ seated: false });
  assert.equal(cancelled, 0, "an already standing request leaves navigation alone");
  request({ seated: true });
  assert.equal(player.rollingChair, true);
  assert.equal(cancelled, 1);
  request({ seated: true });
  assert.equal(cancelled, 1, "a duplicate explicit request has no cancellation side effect");
  request({ seated: false });
  assert.equal(player.rollingChair, false);
  assert.equal(cancelled, 2);
  request({ seated: false });
  for (const blocked of ["journey or follow", "vehicle", "fixed seat", "offline"] as const) {
    busy = blocked === "journey or follow";
    player.vehicleId = blocked === "vehicle" ? "car" : "";
    player.sittingPropId = blocked === "fixed seat" ? "seat" : "";
    player.presence = blocked === "offline" ? "reconnecting" : "online";
    request({ toggle: true });
    assert.equal(player.rollingChair, false, blocked);
    assert.equal(cancelled, 2, "a refused request keeps existing travel intact");
  }
  request({ seated: "true" });
  send({ sessionId: "stranger" }, { toggle: true });
  assert.equal(cancelled, 2);
});
