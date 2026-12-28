import type { RoomZoneAccess } from "./roomZoneAccess.js";
import { mock } from "node:test";
import { PlayerState, type JourneyStatus, type Position, type RoomLayout, type RoomLayoutZone, type WorldConfig } from "@gammyverse/shared";
import { OfficeRoom } from "./OfficeRoom.js";
import { executeRouteSearch } from "./routeSearchExecution.js";
import type { RouteSearchRequest, RouteSearchResult, RouteSearchSnapshot } from "./routeSearchProtocol.js";
import type { PrivateConversations } from "./privateConversations.js";
import type { SessionSecurity } from "./sessionSecurity.js";

/** For tests only: a real office room whose clock, connections and route worker are in the hand of the test. */
const OFFICE_ID = "00000000-0000-4000-8000-000000000041";
const TICK_S = 0.05;
const LONGEST_WALK_S = 60;

type Handler = (client: TestClient, payload: unknown) => unknown;
export type TestClient = { sessionId: string; send(event: string, payload: unknown): void; leave(code?: number, reason?: string): void };
export type Sent = { event: string; payload: unknown };
type Internals = {
  step(dt: number): void;
  applyMapConfig(config: unknown, version?: number): void;
  startDeskRoute(sessionId: string, player: PlayerState, zone: RoomLayoutZone): boolean;

  privacy: PrivateConversations;
  sessionSecurity: SessionSecurity;
  zoneAccess: RoomZoneAccess;
  usernamesBySessionId: Map<string, string>;
  movementInputs: Map<string, { x: number; z: number; sprint: boolean; receivedAt: number }>;
  autoRoutes: Map<string, { points: Position[]; index: number; speedMps?: number }>;
  journeys: { has(sessionId: string): boolean };
  world: WorldConfig;
  conversationActions: { authorize(sessionId: string, username: string): Promise<boolean> };
};
export type WalkRoomOptions = {
  layout: Partial<RoomLayout> & Pick<RoomLayout, "dimensions">;
  people: Record<string, Position>;
  /** Replaces the answer of the route worker. */
  answer?: (request: RouteSearchRequest, find: () => RouteSearchResult) => Promise<RouteSearchResult | null>;
};

export async function openWalkRoom({ layout, people, answer = async (_request, find) => find() }: WalkRoomOptions) {
  const room = new OfficeRoom(), handlers = new Map<string, Handler>(), sent = new Map<string, Sent[]>(), requests: RouteSearchRequest[] = [];
  const roomClass = OfficeRoom as unknown as { routeSearchPool?: unknown }, previousPool = roomClass.routeSearchPool;
  let snapshot: RouteSearchSnapshot | undefined, nowMs = 100_000;
  roomClass.routeSearchPool = {
    setSnapshot: (value: RouteSearchSnapshot) => { snapshot = value; return true; },
    submit: (request: RouteSearchRequest) => {
      requests.push(request);
      return { admission: { status: "queued", requestId: request.requestId, jobId: request.requestId }, result: answer(request, () => executeRouteSearch(snapshot!, request)) };
    },
    removeSnapshot: () => true, cancelRoom: () => {}, cancelSession: () => {}, cancel: () => false, dispose: async () => {},
  };
  // Plain functions, because a mock keeps a record of every one of the millions of calls.
  const clocks = { performance: performance.now, date: Date.now }, openedAtMs = Date.now() - nowMs;
  performance.now = () => nowMs;
  Date.now = () => openedAtMs + nowMs;
  mock.method(room, "setMetadata", async () => {});
  mock.method(room, "setFixedTimestep", () => {});
  mock.method(room, "onMessage", (event: string, handler: Handler) => { handlers.set(event, handler); return () => {}; });
  mock.method(room, "broadcast", () => {});
  mock.method(console, "info", () => {});
  await room.onCreate({ officeId: OFFICE_ID });
  const internals = room as unknown as Internals, members = { are: true };
  // Membership is read from the database; here the test decides it.
  mock.method(internals.conversationActions, "authorize", async () => members.are);
  let version = 1;
  const applyLayout = (next: WalkRoomOptions["layout"]) => internals.applyMapConfig({ version: 1, layout: { version: 1, props: [], zones: [], walls: [], doors: [], ...next } }, ++version);
  applyLayout(layout);
  const clients: Record<string, TestClient> = {};
  const enter = (id: string, at: Position) => {
    const player = new PlayerState();
    player.vehicleId = ""; player.sittingPropId = ""; player.presence = "online"; player.status = "available"; player.username = id; player.displayName = id[0]!.toUpperCase() + id.slice(1); player.x = at.x; player.z = at.z;
    sent.set(id, []);
    clients[id] = { sessionId: id, send: (event, payload) => { sent.get(id)!.push({ event, payload: structuredClone(payload) }); }, leave: () => {} };
    room.state.players.set(id, player);
    (room.clients as unknown as TestClient[]).push(clients[id]);
    internals.usernamesBySessionId.set(id, id);
    internals.sessionSecurity.activate(id, id);
    internals.movementInputs.set(id, { x: 0, z: 0, sprint: false, receivedAt: nowMs });
    return player;
  };
  for (const [id, at] of Object.entries(people)) enter(id, at);
  /** Lets answers of the worker and the database arrive. */
  const settle = async () => { for (let turn = 0; turn < 5; turn += 1) await new Promise<void>(resolve => setImmediate(resolve)); };
  const tick = async (seconds = TICK_S) => {
    for (let passedS = 0; passedS < seconds - 1e-9; passedS += TICK_S) { nowMs += TICK_S * 1000; internals.step(TICK_S); await settle(); }
  };
  return {
    room, internals, clients, requests, members, applyLayout, enter, settle, tick,
    player: (id: string) => room.state.players.get(id)!,
    say: async (id: string, event: string, payload: unknown = {}) => { await handlers.get(event)!(clients[id]!, payload); await settle(); },
    sent: (id: string, event: string) => sent.get(id)!.filter(item => item.event === event).map(item => item.payload),
    journey: (id: string) => sent.get(id)!.filter(item => item.event === "auto-move-status").map(item => item.payload as JourneyStatus),
    /** Runs the office until this person does not walk any more. */
    walk: async (id: string) => { await tick(); for (let passedS = 0; passedS < LONGEST_WALK_S && internals.journeys.has(id); passedS += TICK_S) await tick(); },
    /** Somebody inside locks the room behind them. */
    lock: (zoneId: string, insideId: string) => {
      internals.zoneAccess.refresh();
      internals.privacy.access.apply(insideId, { requestId: "lock", zoneId, expectedRevision: internals.privacy.access.revision(zoneId), action: "lock" }, Date.now(), "lock");
      internals.zoneAccess.refresh();
    },
    close: () => { room.onDispose(); room.clock.stop(); roomClass.routeSearchPool = previousPool; performance.now = clocks.performance; Date.now = clocks.date; mock.restoreAll(); },
  };
}
export type WalkRoom = Awaited<ReturnType<typeof openWalkRoom>>;

export async function withWalkRoom(options: WalkRoomOptions, run: (kit: WalkRoom) => Promise<void>) {
  const kit = await openWalkRoom(options);
  try { await run(kit); } finally { kit.close(); }
}
