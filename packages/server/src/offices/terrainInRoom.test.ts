import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { groundHeight, PlayerState, ROOM_PROP_CATALOG, SEAT_OFFER_EVENT, type RoomLayout, type RoomLayoutFloor, type RoomLayoutProp } from "@gammyverse/shared";
import { OfficeRoom } from "./OfficeRoom.js";

const OFFICE_ID = "00000000-0000-4000-8000-000000000007", SESSION_ID = "alice", SCAN_MS = 250;
const SEAT = ROOM_PROP_CATALOG.find((item) => item.asset === "vx-chair-office-orange")!, CAR = ROOM_PROP_CATALOG.find((item) => item.vehicleId === "vehicle-speedster")!;
const prop = (id: string, { asset, width, depth }: typeof SEAT, x: number): RoomLayoutProp => ({ id, asset, x, z: 0, width, depth, rotation: 0, collision: true });
const garden = (part: Partial<RoomLayout>): RoomLayout => ({ version: 1, dimensions: { width: 60, depth: 60 }, ground: { look: "grass" }, props: [], zones: [], walls: [], doors: [], ...part });
const HILL: RoomLayoutFloor = { id: "hill", x: 10, z: 0, width: 10, depth: 20, look: "grass", rise: 2 };
const POND: RoomLayoutFloor = { id: "pond", x: 5.45, z: 0, width: 0.5, depth: 20, look: "water" };

type Internals = {
  onJoin: OfficeRoom["onJoin"]; applyMapConfig(config: unknown, version: number): void; step(dt: number): void; exitVehicle(sessionId: string, player: PlayerState): boolean;
  movementInputs: Map<string, { x: number; z: number; sprint: boolean; receivedAt: number }>;
};
/** The real room with one person in it. */
async function inRoom(layout: RoomLayout, x: number, use: (room: Internals, player: PlayerState, wait: (ms: number) => void, sent: string[]) => void) {
  const room = new OfficeRoom(), internals = room as unknown as Internals;
  let nowMs = 10_000;
  mock.method(room, "setMetadata", async () => {});
  mock.method(room, "setFixedTimestep", () => {});
  mock.method(room, "onMessage", () => () => {});
  mock.method(console, "info", () => {});
  mock.method(performance, "now", () => nowMs);
  try {
    await room.onCreate({ officeId: OFFICE_ID });
    internals.applyMapConfig({ version: 1, layout }, 2);
    const player = new PlayerState();
    Object.assign(player, { presence: "online", x, z: 0, rotation: 0, sittingPropId: "" });
    room.state.players.set(SESSION_ID, player);
    internals.movementInputs.set(SESSION_ID, { x: 0, z: 0, sprint: false, receivedAt: nowMs });
    const sent: string[] = [];
    (room.clients as unknown as object[]).push({ sessionId: SESSION_ID, enqueueRaw: () => {}, raw: () => {}, send: (event: string, offer: unknown) => { if (offer) sent.push(event); }, leave: () => {} });
    use(internals, player, (ms) => { nowMs += ms; internals.step(0.02); }, sent);
  } finally { room.onDispose(); room.clock.stop(); mock.restoreAll(); }
}

test("a person is offered only a seat that they could walk to", async () => {
  const offered = async (part: Partial<RoomLayout>) => {
    let offers: string[] = [];
    await inRoom(garden({ props: [prop("bench", SEAT, 6.3)], ...part }), 5 - 0.4, (_room, _player, wait, sent) => { wait(SCAN_MS); offers = sent; });
    return offers.includes(SEAT_OFFER_EVENT);
  };
  const wall = { id: "wall", axis: "vertical" as const, x: 5.4, z: 0, length: 20, thickness: 0.2, height: 2.4 };
  assert.equal(await offered({}), true, "on the same meadow");
  assert.equal(await offered({ floors: [HILL] }), false, "2 m higher on a hill");
  assert.equal(await offered({ floors: [POND] }), false, "on the other side of the water");
  assert.equal(await offered({ floors: [POND, { ...POND, id: "bridge", width: 3, depth: 2, look: "deck" }] }), true, "over a bridge");
  assert.equal(await offered({ walls: [wall] }), false, "behind a wall that stands alone");
});

test("a driver gets out beside the car, not on top of a cliff or behind a wall", async () => {
  const exit = async (part: Partial<RoomLayout>) => {
    let place = { x: 0, z: 0 };
    await inRoom(garden({ props: [prop("car", CAR, 4.35)], ...part }), 4.35, (room, player) => {
      Object.assign(player, { vehicleId: CAR.vehicleId, vehicleMode: "manual", vehiclePropId: "car", vehiclePropX: 4.35, vehiclePropZ: 0 });
      assert.equal(room.exitVehicle(SESSION_ID, player), true);
      place = { x: player.x, z: player.z };
    });
    return place;
  };
  assert.ok((await exit({})).x > 5, "free ground on the first side");
  const beside = await exit({ floors: [HILL] });
  assert.equal(groundHeight(garden({ floors: [HILL] }))(beside.x, beside.z), 0);
  assert.ok((await exit({ walls: [{ id: "wall", axis: "vertical", x: 4.9, z: 0, length: 20, thickness: 0.1, height: 2.4 }] })).x < 5);
});

test("a person at the foot of a new hill steps aside on the low ground", async () => {
  await inRoom(garden({}), 4.9, (room, player) => {
    room.applyMapConfig({ version: 1, layout: garden({ floors: [HILL] }) }, 3);
    assert.notEqual(player.x, 4.9, "the edge of the hill stops people here");
    assert.ok(player.x < 5 && Math.hypot(player.x - 4.9, player.z) < 1.5, `${player.x}, ${player.z}`);
  });
});

test("a person who comes back is not put on the closed hill that stands where they left", async () => {
  const comeBack = async (part: Partial<RoomLayout>) => {
    let place = { x: 0, z: 0 };
    await inRoom(garden(part), 0, (room) => {
      const client = { sessionId: "bob", enqueueRaw: () => {}, raw: () => {}, send: () => {}, leave: () => {} } as unknown as Parameters<OfficeRoom["onJoin"]>[0];
      room.onJoin(client, { officeId: "12345678-1234-1234-1234-000000000401", lastPosition: { x: 10, z: 0 } }, { username: "bob", mediaIdentity: "bob", characterId: null, officeRole: "user" });
      const { x, z } = (room as unknown as OfficeRoom).state.players.get("bob")!;
      place = { x, z };
    });
    return place;
  };
  assert.deepEqual(await comeBack({}), { x: 10, z: 0 });
  const { x, z } = await comeBack({ floors: [{ ...HILL, width: 9, depth: 9 }] });
  assert.equal(groundHeight(garden({ floors: [{ ...HILL, width: 9, depth: 9 }] }))(x, z), 0, `${x}, ${z}`);
});
