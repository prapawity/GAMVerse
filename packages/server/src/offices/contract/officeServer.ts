import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { mock, type TestContext } from "node:test";
import { defineServer, matchMaker } from "@colyseus/core";
import { DEFAULT_CHARACTER_ID, OfficeState, ROOM_PROP_CATALOG, isRoomWallProp, type OfficeJoinOptions } from "@gammyverse/shared";
import { RoomServiceClient } from "livekit-server-sdk";
import { ContractTransport } from "./memorySocket.js";
import { tokenHash } from "../../infra/tokenHash.js";
import { OFFICE_JOIN_METHODS } from "../officeAdmission.js";
import { observe, type Connection, type Office, type OfficeLine } from "./connection.js";
import { RawWebSocket, socketConnection, type RawSocket, type TestConnection } from "./socketConnection.js";

const CONNECTION_LIMIT_MS = 15_000;
const ORIGIN = "http://localhost:5173";
const HOST = "127.0.0.1";
const TEST_PING_INTERVAL_MS = 250;
const SESSION_LEFT_MS = 30 * 24 * 60 * 60 * 1000;
const chair = ROOM_PROP_CATALOG.find(item => item.interaction === "sit")!;
const car = ROOM_PROP_CATALOG.find(item => item.vehicleId)!;
const decor = ROOM_PROP_CATALOG.find(item => !item.collision && !item.interaction && !item.vehicleId && !isRoomWallProp(item))!;
export const decoration = { id: "decoration", asset: decor.asset, x: -20, z: -20, width: decor.width, depth: decor.depth, rotation: 0, collision: false };
const wall = (id: string, x: number) => ({ id, axis: "vertical", x, z: 0, length: 8, thickness: 0.3, height: 2.4 });
export function contractMap(version: number) {
  const prop = { width: 1, depth: 1, rotation: 0, collision: false };
  return { version: 1, layout: {
    version: 1, dimensions: { width: 60, depth: 60 }, doors: [],
    walls: version === 1 ? [wall("east", 3)] : [wall("east", 3), wall("west", -3)],
    props: [{ ...prop, id: "seat", asset: chair.asset, x: 0, z: 10 },
      { ...prop, id: "car", asset: car.asset, x: 0, z: -10, collision: true }],
    zones: [{ id: "studio", kind: "meeting", name: "Studio", x: 12, z: 0, width: 6, depth: 6, color: "#ffffff" },
      { id: "desk", kind: "private", name: "Personal desk", x: 24, z: -24, width: 6, depth: 6, color: "#ffffff", ownerUsername: "desk_speaker" },
      { id: "washroom", kind: "restroom", name: "Restroom", x: -20, z: -23, width: 5, depth: 5, color: "#ffffff" }],
  } };
}

// Resolve the browser's installed SDK, just like scripts/village-load-test. No server dependency.
const browser = createRequire(new URL("../../../../client/package.json", import.meta.url));
type BrowserRoom = {
  roomId: string;
  sessionId: string;
  state: OfficeState;
  send(event: string, value: unknown): void;
  onMessage(event: "*", listen: (event: string, payload: unknown) => void): void;
  onLeave(listen: (code: number, reason: string) => void): void;
  onDrop(listen: () => void): void;
  onReconnect(listen: () => void): void;
  connection: { close(): void; transport: { ws: RawSocket } };
  reconnection: { minUptime: number; enabled: boolean };
  leave(): Promise<unknown>;
};
// The SDK captures WebSocket at module load. ws supplies cookie headers and lets the receiver test pause reads.
let memory: ContractTransport | undefined;
globalThis.WebSocket = Object.assign(function (url: string, options: { headers: Record<string, string> }) {
  return memory ? memory.memorySocket(url, options.headers) : new RawWebSocket(url, options);
}, { OPEN: 1 }) as unknown as typeof WebSocket;
const { Client }: { Client: new (url: string, options: { headers: Record<string, string> }) => {
  joinOrCreate(type: string, options: OfficeJoinOptions, state: typeof OfficeState): Promise<BrowserRoom>;
  consumeSeatReservation(seat: { roomId: string; sessionId: string; name: string; processId?: string; reconnectionToken?: string }, state: typeof OfficeState): Promise<BrowserRoom>;
} } = await import(browser.resolve("@colyseus/sdk"));

/** Bound protocol operations too, including a server that accepts a socket but never completes the join. */
async function bounded<T>(pending: Promise<T>, label: string, late?: (value: T) => void): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      if (late) void pending.then(late, () => {});
      reject(new Error(`Timed out waiting for ${label}`));
    }, CONNECTION_LIMIT_MS);
  });
  try { return await Promise.race([pending, deadline]); }
  finally { clearTimeout(timer); }
}

type BrowserClient = InstanceType<typeof Client>;
function connect(room: BrowserRoom, client: BrowserClient): TestConnection {
  room.reconnection.enabled = false; // Only dropAndReturn asks to reclaim a seat.
  const inbox: { event: string; payload: unknown }[] = [];
  const history: string[] = [];
  room.onMessage("*", (event, payload) => { history.push(event); inbox.push({ event, payload }); });
  let end: { code: number; reason: string } | undefined;
  room.onLeave((code, reason) => { end = { code, reason }; });
  return {
    id: room.sessionId,
    receivedEvents: () => history,
    person: (id = room.sessionId) => room.state.players.get(id),
    send: (event, payload) => room.send(event, payload),
    message: <T>(event: string, accept?: (payload: T) => boolean) => observe(event, () => {
      const index = inbox.findIndex(entry => entry.event === event && (!accept || accept(entry.payload as T)));
      if (index >= 0) return inbox.splice(index, 1)[0]!.payload as T;
    }),
    async dropAndReturn() {
      let dropped = false, returned = false;
      room.onDrop(() => { dropped = true; });
      room.onReconnect(() => { returned = true; });
      room.reconnection.enabled = true;
      room.reconnection.minUptime = 0;
      room.connection.close();
      await observe("drop and reconnection", () => dropped && returned || undefined);
    },
    closed: () => observe("close", () => end),
    leave: async () => { room.connection.transport.ws.resume(); if (!end) await bounded(room.leave(), "leave"); },
    raw: bytes => room.connection.transport.ws.send(bytes),
    pauseReading: () => room.connection.transport.ws.pause(),
    resumeReading: () => room.connection.transport.ws.resume(),
    staleReturn: async () => { await bounded(client.consumeSeatReservation({
      roomId: room.roomId, sessionId: room.sessionId, name: "office", processId: matchMaker.processId,
      reconnectionToken: "expired-return-ticket",
    }, OfficeState), "stale return"); },
  };
}

export async function startOfficeServer() {
  // Node workers cannot always resolve TypeScript .js imports via the tsx loader.
  // Emit the same route worker as dev:realtime, including on a clean checkout.
  await build({
    absWorkingDir: fileURLToPath(new URL("../../../", import.meta.url)),
    entryPoints: ["src/offices/routeSearchWorker.ts"], outfile: "dist/routeSearchWorker.js",
    bundle: true, platform: "node", format: "esm", external: ["@colyseus/*", "pg", "express"],
  });
  // Test files run in separate processes. Only the database and outbound media service are replaced.
  Object.assign(process.env, {
    PGDATABASE: "office-contract-test", CLIENT_ORIGIN: ORIGIN,
    LIVEKIT_URL: "ws://127.0.0.1", LIVEKIT_API_KEY: "test", LIVEKIT_API_SECRET: "test",
  });
  const { deskAssignmentControl } = await import("../../http/deskAssignmentControl.js");
  const fenceToken = randomUUID();
  const fenceHandler = deskAssignmentControl(fenceToken);
  const { database } = await import("../../infra/db.js");
  const { OfficeRoom, officeRoomDefinition } = await import("../OfficeRoom.js");
  const { conversationTokenEndpoint } = await import("../../entrypoints/conversationEndpoint.js");
  const { spotlightTokenEndpoint } = await import("../../entrypoints/spotlightEndpoint.js");
  const { mediaModerationEndpoint } = await import("../../entrypoints/mediaModerationEndpoint.js");
  const { connectionCheckEndpoint } = await import("../../entrypoints/connectionCheckEndpoint.js");
  const { voiceProblemEndpoint } = await import("../../entrypoints/voiceProblemEndpoint.js");
  const mediaEndpoints = new Map([
    ["proximity-token", conversationTokenEndpoint("proximity")], ["meeting-token", conversationTokenEndpoint("meeting")],
    ["private-token", conversationTokenEndpoint("private")], ["spotlight-token", spotlightTokenEndpoint],
    ["moderate", mediaModerationEndpoint], ["check", connectionCheckEndpoint()], ["problem", voiceProblemEndpoint()],
  ]);

  const users = new Map<string, string>();
  const removed = new Set<string>();
  const changed = new Set<string>();
  const deskOwners = new Map<string, string>();
  const deskVersions = new Map<string, number>();
  const cleared = new Set<string>();
  const decorated = new Set<string>();
  const movedMeetings = new Set<string>();
  const versionOf = (id: string) => changed.has(id) || movedMeetings.has(id) ? 2 : 1;
  const mapFor = (id: string) => {
    const config = contractMap(changed.has(id) ? 2 : 1);
    if (cleared.has(id)) config.layout.props = [];
    if (decorated.has(id)) config.layout.props.push({ ...decoration });
    if (movedMeetings.has(id)) Object.assign(config.layout.zones[0]!, { x: 22, z: 10 });
    return config;
  };
  const roles = new Map<string, "admin" | "user">();
  const nicknames = new Map<string, string>();
  const availability = new Map<string, {status:string; custom_status_text:string; custom_status_emoji:string; custom_status_expires_at:Date|null}>();
  const role = (office: string, username: string) => ({ owner_username: "owner",
    membership_role: removed.has(office + username) || username === "visitor" ? null : roles.get(office + username) ?? "user" });
  function rows(sql: string, values: string[]) {
    if (sql.includes("SELECT sessions.token_hash")) return [...users].map(([token_hash, username]) =>
      ({ token_hash, username, ...role(values[0]!, username) }));
    if (sql.includes("FROM app_sessions sessions")) {
      const username = users.get(values[0]!);
      return username ? [{ username, nickname:nicknames.get(username) ?? null, character_id: DEFAULT_CHARACTER_ID, created_at: new Date(), expires_at: new Date(Date.now() + SESSION_LEFT_MS) }] : [];
    }
    if (sql.includes("SELECT nickname FROM app_users")) return [{ nickname:nicknames.get(values[0]!) ?? null }];
    if (sql.includes("SELECT status, custom_status_text")) { const saved=availability.get(values[0]!+values[1]!); return saved ? [saved] : []; }
    if (sql.includes("INSERT INTO app_office_user_availability")) { availability.set(values[0]!+values[1]!,{status:values[2]!,custom_status_text:values[3]!,custom_status_emoji:values[4]!,custom_status_expires_at:values[5] == null ? null : new Date(values[5])}); return []; }
    if (sql.includes("AS membership_role")) return [role(values[0]!, values[1]!)];
    if (sql.includes("SELECT maps.config")) {
      const version = versionOf(values[0]!);
      return [{ config: mapFor(values[0]!), config_version: version, desks_version: deskVersions.get(values[0]!) ?? 0, layout_kind: "original" }];
    }
    if (sql.startsWith("SELECT config, config_version")) return [{ config: mapFor(values[0]!), config_version: versionOf(values[0]!) }];
    if (sql.includes("SELECT 1 FROM app_offices")) return removed.has(values[0]! + values[1]!) ? [] : [{}];
    if (sql.includes("FROM app_platform_feature_flags")) return [];
    if (/^(BEGIN|COMMIT|ROLLBACK)$/.test(sql)) return [];
    if (sql.includes("INSERT INTO app_runtime_diagnostics")) return [];
    if (sql.includes("INSERT INTO app_office_chat_messages")) return [{ id: "1", created_at: new Date() }];
    if (sql.includes("FROM app_office_desks")) return [{ id: "00000000-0000-4000-8000-000000000001", office_id: values[0], zone_id: "desk", owner_username: deskOwners.get(values[0]!) ?? "desk_speaker" }];
    if (/app_office_desks|app_office_user_availability|app_office_activity|^UPDATE app_(users|offices)/.test(sql)) return [];
    throw new Error(`Unexpected database query: ${sql}`);
  }
  const query = async (sql: string, values: string[] = []) => { const found = rows(sql, values); return { rows: found, rowCount: found.length }; };
  mock.method(database!, "query", query);
  mock.method(database!, "connect", async () => ({ query, release() {} }));
  mock.method(RoomServiceClient.prototype, "listParticipants", async () => []);
  mock.method(RoomServiceClient.prototype, "removeParticipant", async () => {});
  mock.method(RoomServiceClient.prototype, "deleteRoom", async () => {});
  mock.method(RoomServiceClient.prototype, "sendData", async () => {});
  matchMaker.controller.exposedMethods = OFFICE_JOIN_METHODS;
  const http = createServer();
  const transport = new ContractTransport({ server: http, pingInterval: TEST_PING_INTERVAL_MS }, () => true);
  const server = defineServer({ transport, rooms: { office: officeRoomDefinition }, greet: false, gracefullyShutdown: false });
  async function stop() {
    try { await bounded(server.gracefullyShutdown(false), "shutdown"); }
    finally {
      if (http.listening) http.close();
      await database!.end();
      mock.restoreAll();
    }
  }
  let url: string, listeningOnLoopback = true;
  try {
    const listening = Promise.race([server.listen(0, HOST), new Promise<never>((_, reject) => http.once("error", reject))]);
    await bounded(listening, "listening socket");
    const address = http.address();
    if (!address || typeof address === "string") throw new Error("Missing office listener");
    url = `http://${HOST}:${address.port}`;
  } catch (error) {
    const failure = error as NodeJS.ErrnoException;
    if (failure.syscall !== "listen" || failure.code !== "EPERM") { await stop(); throw error; }
    // The matchmaker is already accepting. The additional in-memory checks never claim a loopback result.
    url = "http://office.invalid";
    listeningOnLoopback = false;
    memory = transport;
  }
  return {
    stop, listeningOnLoopback,
    office(t: TestContext, defaultLine: OfficeLine = "colyseus"): Office {
      const officeId = randomUUID();
      const people: Connection[] = [];
      const cookies = new Map<string, string>();
      t.after(async () => { await Promise.all(people.map(person => person.leave())); });
      return {
        async join(name, lastPosition, comeback, testOptions = {}) {
          const token = randomUUID();
          users.set(tokenHash(token), name);
          const headers = { origin: testOptions.origin ?? ORIGIN, ...(!testOptions.noCookie && { cookie: "gv_session=" + token }) };
          const options = { officeId, tab: randomUUID(), lastPosition, mapByHttp: testOptions.mapByHttp, ...(comeback && { comeback: true as const }) };
          const client = new Client(url, { headers });
          const sdkJoin = () => memory
            ? matchMaker.joinOrCreate("office", options, { headers: new Headers(headers), ip: HOST })
              .then(seat => client.consumeSeatReservation(seat, OfficeState))
            : client.joinOrCreate("office", options, OfficeState);
          const joining = (testOptions.line ?? defaultLine) === "office-v1"
            ? socketConnection(url, headers, options, listeningOnLoopback ? undefined : transport.memorySocket.bind(transport))
            : sdkJoin().then(room => connect(room, client));
          const line = await bounded(joining, "join", line => { void line.leave(); });
          people.push(line);
          cookies.set(name, token);
          cookies.set(line.id, token);
          await observe("own avatar", () => line.person()?.presence === "online" ? line.person() : undefined);
          return line;
        },
        // The same two notifications the API sends after a committed change. All assertions use the socket.
        async media(path, identity, body) {
          let status = 200, result: unknown;
          const handler = mediaEndpoints.get(path);
          if (!handler) throw new Error("Unknown media test endpoint");
          const token = cookies.get(identity);
          const response = {
            status(code: number) { status = code; return this; },
            json(value: unknown) { result = value; return this; },
            setHeader() {},
            clearCookie() { return this; },
            cookie() { return this; },
            send(value: Buffer) { result = value; },
            sendStatus(code: number) { status = code; },
          };
          await handler({ headers: {}, method: "POST", path: `/media/${path}`, params: {}, on() {}, destroy() {}, body: path === "problem" ? body : { officeId, ...body }, header: (name: string) => name.toLowerCase() === "cookie" && token ? `gv_session=${token}` : undefined }, response);
          return { status, body: result };
        },
        async notifyBookings(username, allOffices) { await OfficeRoom.tellAboutBookings(username, allOffices ? undefined : officeId); },
        async setNickname(name, nickname) { nicknames.set(name, nickname); },
        async setRole(name, role) { roles.set(officeId + name, role); await OfficeRoom.recheckMember(name, officeId); },
        async removeMember(name) { removed.add(officeId + name); await OfficeRoom.recheckMember(name, officeId); },
        async addWall() { changed.add(officeId); await OfficeRoom.updateMap(officeId); },
        async deskFence(body) {
          let status = 200, result: unknown;
          await fenceHandler({ body: { officeId, ...body }, header: () => fenceToken } as never, {
            status(code: number) { status = code; return this; },
            json(value: unknown) { result = value; return this; },
            sendStatus(code: number) { status = code; },
          } as never);
          return { status, body: result };
        },
        async deskId() { return "00000000-0000-4000-8000-000000000001"; },
        async assignDesk(owner) { deskOwners.set(officeId, owner); deskVersions.set(officeId, (deskVersions.get(officeId) ?? 0) + 1); await OfficeRoom.updateMap(officeId); },
        async moveMeeting() { movedMeetings.add(officeId); await OfficeRoom.updateMap(officeId); },
        async clearFurniture() { cleared.add(officeId); await OfficeRoom.updateMap(officeId); },
        async moveDecoration() { decorated.add(officeId); await OfficeRoom.updateMap(officeId); },
      };
    },
  };
}
