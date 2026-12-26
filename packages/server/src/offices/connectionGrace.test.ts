import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { CONNECTION_GRACE_MS, PlayerState, RECONNECTION_SEAT_TIMEOUT_SECONDS, SERVER_RESTART_CLOSE_CODE } from "@gammyverse/shared";
import { Room, type Client } from "@colyseus/core";
import { RoomServiceClient } from "livekit-server-sdk";
import { proximityRoomName } from "../media/service.js";
import { ConnectionGrace } from "./connectionGrace.js";
import { OfficeRoom } from "./OfficeRoom.js";
import type { ProximityGroups } from "./proximityGroups.js";
import type { SessionSecurity } from "./sessionSecurity.js";
import type { Spotlight } from "./spotlight.js";
import { leavingVoice } from "./voiceDeparture.js";

const OFFICE_ID = "00000000-0000-4000-8000-000000000012";
const DROP_CODE = 1006;
type Internals = { applyMapConfig(config: unknown, version: number): void; updateProximity(): void; updateMeetingMembership(): void; sessionSecurity: SessionSecurity; proximityGroups: ProximityGroups; spotlight: Spotlight;
  mediaIdentityBySessionId: Map<string, string>; usernamesBySessionId: Map<string, string>; movementInputs: Map<string, { x: number; z: number; sprint: boolean; receivedAt: number }> };

async function office() {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000_000 });
  const room = new OfficeRoom();
  mock.method(room, "setMetadata", async () => {}); mock.method(room, "setFixedTimestep", () => {});
  mock.method(room, "onMessage", () => () => {}); mock.method(console, "info", () => {}); mock.method(console, "warn", () => {});
  mock.method(room, "allowReconnection", () => Object.assign(new Promise(() => {}), { reject() {} }));
  await room.onCreate({ officeId: OFFICE_ID });
  const internal = room as unknown as Internals;
  internal.applyMapConfig({ version: 1, layout: { version: 1, dimensions: { width: 50, depth: 50 }, props: [], walls: [], doors: [], zones: [] } }, 2);
  for (const [index, id] of ["alice", "bob", "carol"].entries()) {
    const player = new PlayerState(); player.presence = "online"; player.username = id; player.x = index * 3; player.z = 0;
    room.state.players.set(id, player); internal.sessionSecurity.activate(id, id, `${id}-token`);
    internal.usernamesBySessionId.set(id, id); internal.mediaIdentityBySessionId.set(id, `${id}-media`);
  }
  const tick = () => { internal.updateMeetingMembership(); internal.updateProximity(); };
  tick();
  const group = internal.proximityGroups.get("bob")!;
  const client = { sessionId: "bob", send() {}, leave() {} } as unknown as Client;
  const inVoice = () => OfficeRoom.mediaAudiences().get(proximityRoomName(OFFICE_ID, group))?.has("bob-media") === true;
  return { room, internal, tick, group, client, inVoice, bob: room.state.players.get("bob")!,
    pass(ms: number) { for (let left = ms; left > 0; left -= 500) { mock.timers.tick(Math.min(500, left)); tick(); } },
    cleanup() { room.onDispose(); room.clock.stop(); mock.restoreAll(); mock.timers.reset(); } };
}

test("a short drop keeps voice, group and place; the person does not move meanwhile", async () => {
  const f = await office();
  try {
    assert.ok(f.group); f.internal.movementInputs.set("bob", { x: 1, z: 0, sprint: false, receivedAt: 0 });
    f.room.onDrop(f.client, DROP_CODE);
    assert.equal(f.internal.movementInputs.has("bob"), false);
    f.pass(CONNECTION_GRACE_MS - 1_000);
    assert.equal(f.bob.presence, "online"); assert.equal(f.inVoice(), true);
    for (const id of ["alice", "bob", "carol"]) assert.equal(f.internal.proximityGroups.get(id), f.group);
  } finally { f.cleanup(); }
});

test("a person who does not come back in time leaves voice, and the others keep their room", async () => {
  const f = await office();
  try {
    f.room.onDrop(f.client, DROP_CODE); f.pass(CONNECTION_GRACE_MS + 500);
    assert.equal(f.bob.presence, "away"); assert.equal(f.inVoice(), false);
    assert.equal(f.internal.proximityGroups.get("bob"), undefined);
    assert.equal(f.internal.proximityGroups.get("alice"), f.group);
  } finally { f.cleanup(); }
});

test("a person whose sign-in ends loses voice at once, also during the hold", async () => {
  const f = await office();
  try {
    f.room.onDrop(f.client, DROP_CODE); assert.equal(f.inVoice(), true);
    OfficeRoom.kickAccountFromAllOffices("bob");
    assert.equal(f.bob.presence, "away"); assert.equal(f.inVoice(), false); assert.equal(f.internal.proximityGroups.get("bob"), undefined);
  } finally { f.cleanup(); }
});

test("a hold ends exactly once, and is shorter than the reserved seat", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    assert.ok(CONNECTION_GRACE_MS < RECONNECTION_SEAT_TIMEOUT_SECONDS * 1_000);
    let expired = 0; const grace = new ConnectionGrace(100); const hold = () => grace.hold("a", () => { expired++; });
    hold(); grace.end("a"); mock.timers.tick(200); assert.equal(expired, 0, "back in time");
    hold(); grace.expireNow("a"); grace.expireNow("a"); mock.timers.tick(200); assert.equal(expired, 1, "ended early, not again by the clock");
    hold(); mock.timers.tick(60); hold(); mock.timers.tick(60); assert.equal(expired, 1, "a second drop starts a new period"); mock.timers.tick(60); assert.equal(expired, 2);
    hold(); grace.clear(); mock.timers.tick(200); assert.equal(expired, 2);
  } finally { mock.timers.reset(); }
});

for (const planned of [true, false]) test(`${planned ? "a planned restart leaves the voice rooms to the people in them" : "without a restart whoever leaves is taken out of voice"}`, async () => {
  const environment = { LIVEKIT_URL: process.env.LIVEKIT_URL, LIVEKIT_API_KEY: process.env.LIVEKIT_API_KEY, LIVEKIT_API_SECRET: process.env.LIVEKIT_API_SECRET };
  Object.assign(process.env, { LIVEKIT_URL: "ws://unused.invalid", LIVEKIT_API_KEY: "test-key", LIVEKIT_API_SECRET: "test-secret" });
  const f = await office(); const removed: string[] = []; mock.method(RoomServiceClient.prototype, "removeParticipant", async (_room: string, identity: string) => { removed.push(identity); return {} as never; });
  try {
    mock.method(Room.prototype, "onBeforeShutdown", () => {}); // The framework would close the lines here.
    if (planned) f.room.onBeforeShutdown();
    for (const id of ["alice", "bob"]) f.room.onLeave({ sessionId: id, send() {}, leave() {} } as unknown as Client, SERVER_RESTART_CLOSE_CODE);
    await Promise.resolve(); assert.deepEqual([...new Set(removed)].sort(), planned ? [] : ["alice-media", "bob-media", "carol-media"]);
  } finally {
    f.cleanup(); for (const [name, value] of Object.entries(environment)) { if (value === undefined) delete process.env[name]; else process.env[name] = value; }
  }
});

test("only in a planned restart does somebody stay in voice, and never with a revoked sign-in", () => {
  const identities = new Map([["a", "a-media"], ["b", "b-media"]]); const revoked = (id: string) => id === "b";
  assert.deepEqual(leavingVoice(["a", "b", "unknown"], identities, false, revoked), ["a-media", "b-media"]);
  assert.deepEqual(leavingVoice(["a", "b"], identities, true, revoked), ["b-media"]);
});

test("reconnecting keeps the rolling chair but clears the old direction", async () => {
  const f = await office();
  try {
    f.bob.rollingChair = true;
    f.internal.movementInputs.set("bob", { x: 1, z: 0, sprint: false, receivedAt: 0 });
    f.room.onDrop(f.client, DROP_CODE);
    assert.equal(f.bob.rollingChair, true);
    assert.equal(f.internal.movementInputs.has("bob"), false);
    const access = f.room as unknown as { accessCheck: { reconnect(...args: unknown[]): Promise<unknown> } };
    mock.method(access.accessCheck, "reconnect", async () => ({ accountActive: true, officeMember: true, officeRole: "member", unchecked: true }));
    await f.room.onReconnect(f.client);
    assert.equal(f.bob.rollingChair, true);
    const input = f.internal.movementInputs.get("bob");
    assert.deepEqual([input?.x, input?.z], [0, 0]);
  } finally { f.cleanup(); }
});
