import assert from "node:assert/strict";
import test from "node:test";
import { withWalkRoom } from "./walkRoomKit.js";
import { ROOM_PROP_CATALOG, roomPropSeatReference, PlayerState } from "@gammyverse/shared";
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
      await kit.say("ann", "auto-move", { x: 8, z: 0, requestId: "chair-journey" });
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
