import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { PlayerState, PRIVATE_ADMISSION_TTL_MS, ROOM_PROP_CATALOG, roomPropSeatReference, roomLayoutZoneAt, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { RoomSeatIndex } from "./roomSeatIndex.js";
import { DeskMessages } from "./deskMessages.js";
import { OfficeRoom } from "./OfficeRoom.js";
import type { PrivateConversations } from "./privateConversations.js";
import type { SessionSecurity } from "./sessionSecurity.js";
import { realtimeRuntimeMetrics } from "../infra/realtimeRuntimeMetrics.js";

const OFFICE_ID = "00000000-0000-4000-8000-000000000007";
const SESSION_ID = "availability-session";
const MOVE_INTENT = { x: 1, z: 0, sprint: false };
const SEAT_DEFINITION = ROOM_PROP_CATALOG.find(item => item.interaction === "sit")!;
const seatProp = (id: string, x = 0, z = 0): RoomLayoutProp => ({ id, asset: SEAT_DEFINITION.asset, x, z, width: 1, depth: 1, rotation: 0, collision: false });

test("actual room ticks use parsed zones and indexed seats, recheck occupancy and invalidate map edits", async () => {
  const room = new OfficeRoom();
  mock.method(room, "setMetadata", async () => {});
  mock.method(room, "setFixedTimestep", () => {});
  mock.method(room, "onMessage", () => () => {});
  mock.method(room, "broadcast", () => {});
  mock.method(console, "info", () => {});
  let nowMs = 10_000;
  mock.method(performance, "now", () => nowMs);
  try {
    await room.onCreate({ officeId: OFFICE_ID });
    const internals = room as unknown as {
      step(dt: number): void; applyMapConfig(config: unknown, version: number): void;
      mapLayout: RoomLayout; mapConfig: unknown; seatIndex: RoomSeatIndex;
      movementInputs: Map<string, { x: number; z: number; sprint: boolean; receivedAt: number }>;
    };
    const config = { version: 1, layout: { version: 1, dimensions: { width: 50, depth: 50 }, props: [seatProp("vx-chair-compact-wood-oak")], zones: [], walls: [], doors: [] } };
    internals.applyMapConfig(config, 2);
    const player = new PlayerState(); player.presence = "online"; player.x = 0; player.z = 1.5; player.sittingPropId = "";
    room.state.players.set(SESSION_ID, player);
    internals.movementInputs.set(SESSION_ID, { x: 0, z: 0, sprint: false, receivedAt: nowMs });
    // A steady-state tick must not even read the raw map. Boundary parsing is done.
    internals.mapConfig = new Proxy({}, { get() { throw new Error("hot-path map normalization"); } });
    const nearest = mock.method(internals.seatIndex, "nearest");
    const seatId = roomPropSeatReference("vx-chair-compact-wood-oak", 0);
    const offers: unknown[] = [];
    (room.clients as unknown as unknown[]).push({ sessionId: SESSION_ID, send: (event: string, payload: unknown) => { if (event === "seat-offer") offers.push(payload); } });
    internals.step(0.02);
    nowMs += 100;
    internals.step(0.02);
    assert.equal(nearest.mock.callCount(), 1);
    assert.deepEqual(offers, [{ seatId, lie: false }]);
    const other = new PlayerState(); other.presence = "online"; other.x = 20; other.z = 20; other.sittingPropId = seatId;
    room.state.players.set("second", other);
    nowMs += 3_000;
    internals.step(0.02);
    assert.equal(offers.at(-1), null, "a seat that somebody took is not offered any more");
    room.state.players.delete("second");
    nowMs += 3_000; internals.step(0.02);
    assert.equal(player.sittingPropId, "", "waiting beside a seat never seats anybody");
    player.sittingPropId = seatId;
    internals.movementInputs.set(SESSION_ID, { x: 1, z: 0, sprint: false, receivedAt: nowMs });
    internals.step(0.02);
    assert.equal(player.sittingPropId, "", "movement stands up from the walkable point");
    player.sittingPropId = seatId;
    internals.applyMapConfig({ ...config, layout: { ...config.layout, props: [] } }, 3);
    assert.equal(player.sittingPropId, "", "nobody sits on furniture that is gone");
    assert.equal(internals.seatIndex.nearest(player, 3, new Set()), undefined);
  } finally { room.onDispose(); room.clock.stop(); mock.restoreAll(); }
});

test("parsed room zones preserve overlaps, exit hysteresis and locked entry after accepted edits", async () => {
  const room = new OfficeRoom();
  mock.method(room, "setMetadata", async () => {});
  mock.method(room, "setFixedTimestep", () => {});
  mock.method(room, "onMessage", () => () => {});
  mock.method(console, "info", () => {});
  try {
    await room.onCreate({ officeId: OFFICE_ID });
    const internals = room as unknown as {
      applyMapConfig(config: unknown, version: number): void; step(dt: number): void;
      updatePlayerMediaZone(session: string, player: PlayerState): unknown;
      canEnterMediaZone(session: string, zone: string): boolean;
      mediaZoneBySessionId: Map<string, { id: string }>;
      movementInputs: Map<string, { x: number; z: number; sprint: boolean; receivedAt: number }>;
      mapConfig: unknown;
    };
    const zone = { id: "outer", kind: "meeting", name: "Outer", x: 0, z: 0, width: 8, depth: 8, color: "#ffffff" };
    const config = { version: 1, layout: { version: 1, props: [], walls: [], doors: [], zones: [zone, { ...zone, id: "inner", width: 4, depth: 4 }], dimensions: { width: 50, depth: 50 } } };
    internals.applyMapConfig(config, 2);
    const player = new PlayerState(); player.presence = "online";
    room.state.players.set(SESSION_ID, player);
    internals.mapConfig = new Proxy({}, { get() { throw new Error("hot-path zone normalization"); } });
    let previous: string | undefined;
    for (const x of [0, 2.3, 2.6, 4.3, 4.6, 0]) {
      player.x = x; player.z = 0;
      const expected = roomLayoutZoneAt(player, config, previous)?.id;
      internals.updatePlayerMediaZone(SESSION_ID, player);
      assert.equal(internals.mediaZoneBySessionId.get(SESSION_ID)?.id, expected, `x=${x}`);
      previous = expected;
    }
    const edited = { ...config, layout: { ...config.layout, zones: [{ ...zone, x: 15 }] } };
    internals.applyMapConfig(edited, 3);
    assert.equal(internals.mediaZoneBySessionId.has(SESSION_ID), false, "old zone membership is invalidated");
    mock.method(internals, "canEnterMediaZone", () => false);
    player.x = 10.99; player.z = 0;
    internals.movementInputs.set(SESSION_ID, { x: 1, z: 0, sprint: false, receivedAt: performance.now() });
    internals.mapConfig = new Proxy({}, { get() { throw new Error("hot-path locked entry normalization"); } });
    internals.step(0.02);
    assert.ok(player.x < 11, "server rejects entry into a denied room");
  } finally { room.onDispose(); room.clock.stop(); mock.restoreAll(); }
});

type Handler = (client: { sessionId: string; send(event: string, payload: unknown): void }, payload: unknown) => void;

test("departed session intent revisions are removed without allowing a reused id to inherit them", async () => {
  const room = new OfficeRoom();
  mock.method(room, "setMetadata", async () => {}); mock.method(room, "setFixedTimestep", () => {});
  mock.method(room, "onMessage", () => () => {}); mock.method(room, "broadcast", () => {}); mock.method(console, "info", () => {});
  try {
    await room.onCreate({ officeId: OFFICE_ID });
    const internals = room as unknown as {
      routeIntentRevisionBySessionId: Map<string, number>;
      invalidateRouteIntent(sessionId: string): void; clearSessionState(sessionId: string): void;
    };
    internals.invalidateRouteIntent(SESSION_ID);
    const departedRevision = internals.routeIntentRevisionBySessionId.get(SESSION_ID)!;
    internals.clearSessionState(SESSION_ID);
    assert.equal(internals.routeIntentRevisionBySessionId.has(SESSION_ID), false);
    internals.invalidateRouteIntent(SESSION_ID);
    assert.notEqual(internals.routeIntentRevisionBySessionId.get(SESSION_ID), departedRevision);
  } finally { room.onDispose(); room.clock.stop(); mock.restoreAll(); }
});

test("initial follow uses a worker route, tick repaths stay unique, and stop fences the pending result", async () => {
  const room = new OfficeRoom();
  const handlers = new Map<string, Handler>();
  const roomClass = OfficeRoom as unknown as { routeSearchPool?: unknown };
  const previousPool = roomClass.routeSearchPool;
  let nowMs = 10_000;
  const pending: Array<{ request: { priority: string }; resolve: (value: { points: { x: number; z: number }[] }) => void }> = [];
  roomClass.routeSearchPool = {
    setSnapshot: () => true,
    submit: (request: { priority: string }) => ({
      admission: { status: "queued", requestId: `follow-${pending.length}`, jobId: `follow-${pending.length}` },
      result: new Promise(resolve => { pending.push({ request, resolve }); }),
    }),
    removeSnapshot: () => true, cancelRoom: () => {}, cancelSession: () => {}, cancel: () => false, dispose: async () => {},
  };
  mock.method(room, "setMetadata", async () => {});
  mock.method(room, "setFixedTimestep", () => {});
  mock.method(room, "onMessage", (event: string, handler: Handler) => { handlers.set(event, handler); return () => {}; });
  mock.method(room, "broadcast", () => {});
  mock.method(performance, "now", () => nowMs);
  mock.method(console, "info", () => {});
  try {
    await room.onCreate({ officeId: OFFICE_ID });
    const internals = room as unknown as { activeFollowsBySessionId: Map<string, { repathPending?: boolean }>; autoRoutes: Map<string, unknown>; step(dt: number): void };
    const follower = new PlayerState(); follower.presence = "online"; follower.x = 0; follower.z = 0;
    const target = new PlayerState(); target.presence = "online"; target.x = 5; target.z = 0; target.displayName = "Target";
    room.state.players.set(SESSION_ID, follower); room.state.players.set("target-session", target);
    const followerEvents: unknown[] = []; const targetEvents: unknown[] = [];
    const followerClient = { sessionId: SESSION_ID, send: (_event: string, payload: unknown) => followerEvents.push(payload) };
    const targetClient = { sessionId: "target-session", send: (_event: string, payload: unknown) => targetEvents.push(payload) };
    (room.clients as unknown as unknown[]).push(followerClient, targetClient);

    handlers.get("follow-player")!(followerClient, { targetSessionId: "target-session" });
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(pending.length, 1);
    assert.equal(pending[0]!.request.priority, "follow");
    assert.deepEqual(followerEvents, [{ status: "started", targetSessionId: "target-session", targetName: "Target" }]);
    assert.deepEqual(targetEvents, []);
    pending[0]!.resolve({ points: [{ x: 3.65, z: 0 }] });
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(internals.activeFollowsBySessionId.has(SESSION_ID), true);
    assert.equal(internals.autoRoutes.has(SESSION_ID), true);
    assert.equal(followerEvents.some(event => typeof event === "object" && event !== null && "status" in event && event.status === "started"), true);
    assert.equal(targetEvents.some(event => typeof event === "object" && event !== null && "followerSessionId" in event), true);

    const currentRoute = internals.autoRoutes.get(SESSION_ID);
    target.x = 6;
    nowMs += 600;
    internals.step(0.02);
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(pending.length, 2, "target movement schedules one worker repath");
    for (let index = 0; index < 4; index += 1) { nowMs += 600; internals.step(0.02); }
    assert.equal(pending.length, 2, "ticks do not duplicate an outstanding repath");
    assert.equal(internals.autoRoutes.get(SESSION_ID), currentRoute, "the previous route stays active during repath");

    handlers.get("follow-stop")!(followerClient, "");
    pending[1]!.resolve({ points: [{ x: 4.65, z: 0 }] });
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(internals.activeFollowsBySessionId.has(SESSION_ID), false);
    assert.equal(internals.autoRoutes.has(SESSION_ID), false, "stopped follow is not resurrected by a late result");
  } finally { room.onDispose(); room.clock.stop(); roomClass.routeSearchPool = previousPool; mock.restoreAll(); }
});

test("initial follow discards results after a target position jump or departure", async () => {
  for (const change of ["jump", "departure"] as const) {
    const room = new OfficeRoom();
    const handlers = new Map<string, Handler>();
    const roomClass = OfficeRoom as unknown as { routeSearchPool?: unknown };
    const previousPool = roomClass.routeSearchPool;
    let complete!: (value: { points: { x: number; z: number }[] }) => void;
    roomClass.routeSearchPool = {
      setSnapshot: () => true,
      submit: () => ({ admission: { status: "queued", requestId: "follow", jobId: "follow" }, result: new Promise(resolve => { complete = resolve; }) }),
      removeSnapshot: () => true, cancelRoom: () => {}, cancelSession: () => {}, cancel: () => false, dispose: async () => {},
    };
    mock.method(room, "setMetadata", async () => {});
    mock.method(room, "setFixedTimestep", () => {});
    mock.method(room, "onMessage", (event: string, handler: Handler) => { handlers.set(event, handler); return () => {}; });
    mock.method(room, "broadcast", () => {});
    mock.method(console, "info", () => {});
    try {
      await room.onCreate({ officeId: OFFICE_ID });
      const internals = room as unknown as { autoRoutes: Map<string, unknown> };
      const follower = new PlayerState(); follower.presence = "online"; follower.x = 0; follower.z = 0;
      const target = new PlayerState(); target.presence = "online"; target.x = 5; target.z = 0;
      room.state.players.set(SESSION_ID, follower); room.state.players.set("target-session", target);
      const events: unknown[] = [];
      const client = { sessionId: SESSION_ID, send: (event: string, payload: unknown) => { if (event === "follow-status") events.push(payload); } };
      const targetClient = { sessionId: "target-session", send() {} };
      (room.clients as unknown as unknown[]).push(client, targetClient);
      handlers.get("follow-player")!(client, { targetSessionId: "target-session" });
      if (change === "jump") target.x = 7;
      else room.onLeave(targetClient as never);
      complete({ points: [{ x: 3.65, z: 0 }] });
      await new Promise<void>(resolve => setImmediate(resolve));
      assert.equal(internals.autoRoutes.has(SESSION_ID), false, `${change} must not commit a stale route`);
      if (change === "departure") assert.deepEqual(events.at(-1), { status: "target-left", targetSessionId: "target-session" });
    } finally { room.onDispose(); room.clock.stop(); roomClass.routeSearchPool = previousPool; mock.restoreAll(); }
  }
});

test("stationary realtime ticks expire unused private meeting reservations while rate-limiting seats", async () => {
  const room = new OfficeRoom();
  mock.method(room, "setMetadata", async () => {});
  mock.method(room, "setFixedTimestep", () => {});
  mock.method(room, "onMessage", () => () => {});
  mock.method(console, "info", () => {});
  let nowMs = 100_000;
  mock.method(Date, "now", () => nowMs);
  try {
    await room.onCreate({ officeId: OFFICE_ID });
    const internals = room as unknown as {
      step(deltaSeconds: number): void;
      applyMapConfig(config: unknown, version: number): void;
      refreshPrivateAccess(): void;
      privacy: PrivateConversations;
      sessionSecurity: SessionSecurity;
      lockedZoneIds: Set<string>;
      movementInputs: Map<string, { x: number; z: number; sprint: boolean; receivedAt: number }>;
      seatOffers: { scan(...args: unknown[]): void };
    };
    const seatScans = mock.method(internals.seatOffers, "scan");
    const zoneId = "reserved-meeting";
    internals.applyMapConfig({ version: 1, layout: { version: 1, dimensions: { width: 50, depth: 50 }, props: [], walls: [], doors: [], zones: [
      { id: zoneId, kind: "meeting", name: "Reserved", x: 15, z: 15, width: 4, depth: 4, color: "#ffffff" },
    ] } }, 2);
    for (const sessionId of [SESSION_ID, "other-session", "outsider"]) {
      const player = new PlayerState();
      player.x = 0; player.z = 0; player.presence = "online"; player.username = sessionId;
      room.state.players.set(sessionId, player);
      internals.sessionSecurity.activate(player.username, sessionId);
      internals.movementInputs.set(sessionId, { x: 0, z: 0, sprint: false, receivedAt: performance.now() });
    }
    internals.refreshPrivateAccess();
    internals.privacy.access.lockForMeeting(zoneId, [SESSION_ID, "other-session"], nowMs);
    internals.step(0.02);
    assert.equal(internals.lockedZoneIds.has(zoneId), true);
    assert.equal(internals.privacy.canEnter("outsider", zoneId), false);
    assert.equal(seatScans.mock.callCount(), 3);
    nowMs += PRIVATE_ADMISSION_TTL_MS;
    internals.step(0.02);
    assert.equal(seatScans.mock.callCount(), 3, "nobody is looked at again so soon");
    assert.equal(internals.lockedZoneIds.has(zoneId), false, "reservation expires without player movement");
    assert.equal(internals.privacy.lockedIds().has(zoneId), false);
    assert.equal(internals.privacy.canEnter("outsider", zoneId), true);
  } finally { room.onDispose(); room.clock.stop(); mock.restoreAll(); }
});

test("idle players skip repeated movement work until their next seat scan, while fresh facing input is applied", async () => {
  const room = new OfficeRoom();
  mock.method(room, "setMetadata", async () => {});
  mock.method(room, "setFixedTimestep", () => {});
  mock.method(room, "onMessage", () => () => {});
  mock.method(console, "info", () => {});
  let nowMs = 100_000;
  mock.method(performance, "now", () => nowMs);
  try {
    await room.onCreate({ officeId: OFFICE_ID });
    const internals = room as unknown as {
      step(dt: number): void;
      movementInputs: Map<string, { x: number; z: number; sprint: boolean; receivedAt: number; facingYaw?: number }>;
    };
    for (const id of ["idle-a", "idle-b", "idle-chair"]) {
      const player = new PlayerState(); player.presence = "online";
      player.rollingChair = id === "idle-chair";
      room.state.players.set(id, player);
      internals.movementInputs.set(id, { x: 0, z: 0, sprint: false, receivedAt: nowMs });
    }
    internals.step(0.02);
    const before = realtimeRuntimeMetrics.snapshot().counters.stationaryTickSkips;
    internals.step(0.02);
    assert.equal(realtimeRuntimeMetrics.snapshot().counters.stationaryTickSkips - before, 3);

    internals.movementInputs.set("idle-a", { x: 0, z: 0, sprint: false, receivedAt: nowMs, facingYaw: 1 });
    internals.step(0.02);
    assert.equal(room.state.players.get("idle-a")!.rotation, 1, "a new facing intent is applied instead of fast-skipped");
    assert.equal(realtimeRuntimeMetrics.snapshot().counters.stationaryTickSkips - before, 5);
  } finally { room.onDispose(); room.clock.stop(); mock.restoreAll(); }
});

test("office maintainers can acquire the map edit lock", async () => {
  const room = new OfficeRoom();
  const handlers = new Map<string, Handler>();
  mock.method(room, "setMetadata", async () => {});
  mock.method(room, "setFixedTimestep", () => {});
  mock.method(console, "info", () => {});
  try {
    mock.method(room, "onMessage", (event: string, handler: Handler) => { handlers.set(event, handler); return () => {}; });
    await room.onCreate({ officeId: OFFICE_ID });
    const internals = room as unknown as { officeRolesBySessionId: Map<string, string>; usernamesBySessionId: Map<string, string> };
    internals.officeRolesBySessionId.set(SESSION_ID, "maintainer");
    internals.usernamesBySessionId.set(SESSION_ID, "alice");
    const results: unknown[] = [];
    // The handler is async (it reads platform feature flags first), so it must be awaited.
    await handlers.get("map-edit-lock")!({ sessionId: SESSION_ID, send: (event, payload) => { if (event === "map-edit-lock-result") results.push(payload); } }, { active: true });
    assert.deepEqual(results, [{ granted: true }]);
  } finally { room.onDispose(); room.clock.stop(); mock.restoreAll(); }
});


test("actual movement, cancel and map handlers invalidate a delayed desk lookup", async () => {
  for (const action of ["input", "auto-move-cancel", "map"] as const) {
    const room = new OfficeRoom();
    const handlers = new Map<string, Handler>();
    mock.method(room, "setMetadata", async () => {});
    mock.method(room, "setFixedTimestep", () => {});
    mock.method(room, "onMessage", (event: string, handler: Handler) => { handlers.set(event, handler); return () => {}; });
    mock.method(console, "info", () => {});
    try {
      await room.onCreate({ officeId: OFFICE_ID });
      const player = new PlayerState(); player.username = "alice"; player.presence = "online";
      room.state.players.set(SESSION_ID, player);
      let finish!: () => void;
      let starts = 0;
      const zone = { id: "desk", kind: "private" as const, name: "Desk", ownerUsername: "alice", x: 0, z: 0, width: 4, depth: 4, color: "#ffffff" };
      const messages = new DeskMessages(OFFICE_ID, { username: () => "alice", player: () => player, start: () => { starts += 1; return true; } }, {
        destination: () => new Promise(resolve => { finish = () => resolve({ desk: { id: OFFICE_ID, officeId: OFFICE_ID, zoneId: zone.id, ownerUsername: "alice" }, zone }); }),
      });
      const internals = room as unknown as { deskTravel: DeskMessages; applyMapConfig(config: unknown): void };
      internals.deskTravel = messages;
      const events: unknown[] = [];
      const client = { sessionId: SESSION_ID, send: (_event: string, payload: unknown) => { events.push(payload); } };
      const command = messages.command(client, { deskId: OFFICE_ID });
      if (action === "map") internals.applyMapConfig({ version: 1, layout: { props: [], zones: [{ ...zone, ownerUsername: "bob" }], walls: [], doors: [] } });
      else handlers.get(action)!(client, MOVE_INTENT);
      const before = events.length;
      finish(); await command;
      assert.equal(starts, 0, action);
      assert.equal(events.length, before, `${action} suppresses late feedback`);
    } finally { room.onDispose(); room.clock.stop(); mock.restoreAll(); }
  }
});
