import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { PlayerState, ROOM_PROP_CATALOG, roomPropSeatReference, type Position, type RoomLayoutProp } from "@gammyverse/shared";
import { OfficeRoom } from "./OfficeRoom.js";
import type { MeetRoutePlan } from "./meetRoutePlanner.js";

const OFFICE_ID = "00000000-0000-4000-8000-000000000041";
const WALKER = "walker-session";
const COLLEAGUE = "colleague-session";
const TICK_S = 0.05;
const MAX_TICKS = 600;
const START: Position = { x: -10, z: -10 };
/** Two corners between the start and the end. */
const CORNERS: Position[] = [{ x: -10, z: 0 }, { x: 6, z: 0 }];
const SEAT = ROOM_PROP_CATALOG.find(item => item.interaction === "sit")!;
const CHAIR: RoomLayoutProp = { id: "chair", asset: SEAT.asset, x: 6, z: 8, width: 1, depth: 1, rotation: 0, collision: false };
type Handler = (client: { sessionId: string; send(event: string, payload: unknown): void }, payload: unknown) => void;

async function withRoom(run: (kit: Awaited<ReturnType<typeof openRoom>>) => Promise<void> | void) {
  const kit = await openRoom();
  try { await run(kit); } finally { kit.close(); }
}

async function openRoom() {
  const room = new OfficeRoom();
  const handlers = new Map<string, Handler>();
  const roomClass = OfficeRoom as unknown as { routeSearchPool?: unknown };
  const previousPool = roomClass.routeSearchPool;
  roomClass.routeSearchPool = {
    setSnapshot: () => true,
    submit: (request: { requestId: string; destination: Position }) => ({
      admission: { status: "queued", requestId: request.requestId, jobId: request.requestId },
      result: Promise.resolve({ points: [...CORNERS, request.destination], destination: request.destination }),
    }),
    removeSnapshot: () => true, cancelRoom: () => {}, cancelSession: () => {}, cancel: () => false, dispose: async () => {},
  };
  let nowMs = 100_000;
  mock.method(performance, "now", () => nowMs);
  mock.method(room, "setMetadata", async () => {});
  mock.method(room, "setFixedTimestep", () => {});
  mock.method(room, "onMessage", (event: string, handler: Handler) => { handlers.set(event, handler); return () => {}; });
  mock.method(room, "broadcast", () => {});
  mock.method(console, "info", () => {});
  await room.onCreate({ officeId: OFFICE_ID });
  const internals = room as unknown as {
    step(dt: number): void; applyMapConfig(config: unknown, version: number): void; navigationGeometryRevision: number;
    commitConversationRoute(route: MeetRoutePlan["routes"][number]): void; autoRoutes: Map<string, unknown>;
  };
  internals.applyMapConfig({ version: 1, layout: { version: 1, dimensions: { width: 50, depth: 50 }, props: [CHAIR], zones: [], walls: [], doors: [] } }, 2);
  const events: Array<{ event: string; payload: { status?: string } }> = [];
  const clients = [WALKER, COLLEAGUE].map(sessionId => ({ sessionId, send: (event: string, payload: unknown) => { if (sessionId === WALKER) events.push({ event, payload: payload as { status?: string } }); } }));
  for (const [index, at] of [START, { x: 6, z: 8 }].entries()) {
    const player = new PlayerState(); player.presence = "online"; player.x = at.x; player.z = at.z;
    room.state.players.set(clients[index]!.sessionId, player);
    (room.clients as unknown as unknown[]).push(clients[index]);
  }
  const walker = room.state.players.get(WALKER)!;
  const walk = () => {
    for (let tick = 0; tick < MAX_TICKS && internals.autoRoutes.has(WALKER); tick += 1) { nowMs += TICK_S * 1000; internals.step(TICK_S); }
  };
  (internals as unknown as { movementInputs: Map<string, unknown> }).movementInputs.set(WALKER, { x: 0, z: 0, sprint: false, receivedAt: nowMs });
  return {
    room, internals, handlers, walker, events, walk, client: clients[0]!,
    statuses: () => events.filter(item => item.event === "auto-move-status").map(item => item.payload.status),
    close: () => { room.onDispose(); room.clock.stop(); roomClass.routeSearchPool = previousPool; mock.restoreAll(); },
  };
}

const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.z - b.z);

test("Go to a colleague arrives beside them behind two corners and leaves no vehicle", () => withRoom(async kit => {
  kit.handlers.get("auto-move-to-player")!(kit.client, { targetSessionId: COLLEAGUE });
  await new Promise<void>(resolve => setImmediate(resolve));
  kit.walk();
  assert.ok(distance(kit.walker, { x: 6, z: 8 }) <= 2.5, `stopped at ${kit.walker.x}, ${kit.walker.z}`);
  assert.equal(kit.walker.vehicleId, "");
  assert.equal(kit.statuses().at(-1), "arrived");
}));

test("a meeting walk arrives behind two corners and says so", () => withRoom(kit => {
  const end = { x: 6, z: 5 };
  kit.internals.commitConversationRoute({ sessionId: WALKER, points: [...CORNERS, end], destination: end });
  kit.walk();
  assert.ok(distance(kit.walker, end) < 0.1, `stopped at ${kit.walker.x}, ${kit.walker.z}`);
  assert.equal(kit.statuses().at(-1), "arrived");
}));

test("walking to a seat arrives behind two corners and sits down", () => withRoom(kit => {
  const end = { x: 6, z: 6.9 };
  kit.internals.autoRoutes.set(WALKER, { points: [...CORNERS, end], index: 0, stalledTicks: 0, sitOnArrivalPropId: roomPropSeatReference(CHAIR.id, 0) });
  kit.walk();
  assert.ok(distance(kit.walker, end) < 0.1, `stopped at ${kit.walker.x}, ${kit.walker.z}`);
  assert.equal(kit.walker.sittingPropId, roomPropSeatReference(CHAIR.id, 0));
}));
