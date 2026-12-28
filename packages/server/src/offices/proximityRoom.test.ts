import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { generateVillage, PlayerState, type RoomLayout } from "@gammyverse/shared";
import { realtimeRuntimeMetrics } from "../infra/realtimeRuntimeMetrics.js";
import { OfficeRoom } from "./OfficeRoom.js";
import { GROUP_JOIN_DWELL_MS, type ProximityGroups } from "./proximityGroups.js";
import { RoomServiceClient } from "livekit-server-sdk";
import { proximityRoomName } from "../media/service.js";

test("actual room buckets retain group incarnation, rotate on regroup, and immediately exclude private/away players", () => {
  const room = new OfficeRoom();
  const internal = room as unknown as {
    updateProximity(): void; refreshConversations(): void;
    world: { proximityRadius: number };
    proximityBySessionId: Map<string, Set<string>>;
    proximityGroups: ProximityGroups;
    privateZoneIdBySessionId: Map<string, string>;
    meetingMembersBySessionId: Set<string>;
  };
  mock.method(internal, "refreshConversations", () => {});
  const add = (id: string, x: number) => {
    const player = new PlayerState(); player.presence = "online"; player.x = x; player.z = 0;
    room.state.players.set(id, player); return player;
  };
  const radius = internal.world.proximityRadius;
  const first = add("first", 0); const second = add("second", 1);
  add("far", radius * 10);
  try {
    const before = realtimeRuntimeMetrics.snapshot().counters;
    internal.updateProximity();
    const after = realtimeRuntimeMetrics.snapshot().counters;
    assert.equal(after.proximityPairChecks - before.proximityPairChecks, 1, "sparse player is excluded before exact distance work");
    assert.equal(after.proximityPossiblePairs - before.proximityPossiblePairs, 3);
    const original = internal.proximityGroups.get("first"); assert.ok(original);
    second.x = radius + 0.25;
    internal.updateProximity();
    assert.equal(internal.proximityGroups.get("second"), original, "hysteresis retains the existing group ID");
    second.x = radius + 0.51;
    internal.updateProximity();
    assert.equal(internal.proximityGroups.size, 0);
    second.x = 1; internal.updateProximity();
    assert.notEqual(internal.proximityGroups.get("first"), original, "retired token incarnation cannot be reused");
    internal.privateZoneIdBySessionId.set("second", "locked-desk"); internal.updateProximity();
    assert.equal(internal.proximityBySessionId.has("second"), false);
    assert.equal(internal.proximityGroups.size, 0);
    internal.privateZoneIdBySessionId.clear(); internal.meetingMembersBySessionId.add("second"); internal.updateProximity();
    assert.equal(internal.proximityBySessionId.has("second"), false);
    internal.meetingMembersBySessionId.clear(); first.presence = "away"; internal.updateProximity();
    assert.equal(internal.proximityBySessionId.has("first"), false);
    assert.equal(internal.proximityGroups.size, 0);
    first.presence = "online"; internal.updateProximity();
    assert.ok(internal.proximityGroups.get("first"));
    room.state.players.delete("second"); internal.updateProximity();
    assert.equal(internal.proximityGroups.size, 0);
    assert.equal(internal.proximityBySessionId.get("first")!.size, 0);
  } finally { room.clock.stop(); mock.restoreAll(); }
});

test("retired proximity groups revoke their exact media identities and notify both affected recipients", async () => {
  const room = new OfficeRoom();
  const internal = room as unknown as {
    updateProximity(): void; refreshConversations(): void; officeId: string;
    proximityGroups: ProximityGroups; mediaIdentityBySessionId: Map<string, string>;
  };
  internal.officeId = "office";
  mock.method(internal, "refreshConversations", () => {});
  const originalEnvironment = { LIVEKIT_URL: process.env.LIVEKIT_URL, LIVEKIT_API_KEY: process.env.LIVEKIT_API_KEY, LIVEKIT_API_SECRET: process.env.LIVEKIT_API_SECRET };
  Object.assign(process.env, { LIVEKIT_URL: "ws://unused.invalid", LIVEKIT_API_KEY: "test-key", LIVEKIT_API_SECRET: "test-secret" });
  const removed: [string, string][] = [];
  mock.method(RoomServiceClient.prototype, "removeParticipant", async (name: string, identity: string) => { removed.push([name, identity]); return {} as never; });
  const events: { sessionId: string; event: string; payload: unknown }[] = [];
  for (const [id, x] of [["alice", 0], ["bob", 1]] as const) {
    const player = new PlayerState(); player.presence = "online"; player.x = x; player.z = 0;
    room.state.players.set(id, player); internal.mediaIdentityBySessionId.set(id, `${id}-media`);
    room.clients.push({ sessionId: id, send(event: string, payload: unknown) { events.push({ sessionId: id, event, payload }); } } as never);
  }
  try {
    internal.updateProximity();
    const retired = internal.proximityGroups.get("alice")!;
    events.length = 0;
    internal.updateProximity();
    assert.equal(events.length, 0, "unchanged group produces no recipient churn");
    room.state.players.get("bob")!.x = 100;
    internal.updateProximity();
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.deepEqual(removed.sort(), [[proximityRoomName("office", retired), "alice-media"], [proximityRoomName("office", retired), "bob-media"]]);
    for (const sessionId of ["alice", "bob"]) {
      assert.ok(events.some(event => event.sessionId === sessionId && event.event === "proximity-group" && (event.payload as { groupId: unknown }).groupId === null));
      assert.ok(events.some(event => event.sessionId === sessionId && event.event === "proximity" && (event.payload as { sessionIds: string[] }).sessionIds.length === 0));
    }
  } finally {
    for (const [name, value] of Object.entries(originalEnvironment)) { if (value === undefined) delete process.env[name]; else process.env[name] = value; }
    room.clock.stop(); mock.restoreAll();
  }
});

test("somebody walking past a conversation is the only one who is sent to a voice room and removed from it again", async () => {
  let nowMs = 1_000; mock.method(performance, "now", () => nowMs);
  const room = new OfficeRoom();
  const internal = room as unknown as {
    updateProximity(): void; refreshConversations(): void; officeId: string; proximityGroups: ProximityGroups;
    mediaIdentityBySessionId: Map<string, string>;
  };
  internal.officeId = "office";
  mock.method(internal, "refreshConversations", () => {});
  const environment = { LIVEKIT_URL: process.env.LIVEKIT_URL, LIVEKIT_API_KEY: process.env.LIVEKIT_API_KEY, LIVEKIT_API_SECRET: process.env.LIVEKIT_API_SECRET };
  Object.assign(process.env, { LIVEKIT_URL: "ws://unused.invalid", LIVEKIT_API_KEY: "test-key", LIVEKIT_API_SECRET: "test-secret" });
  const removed: unknown[][] = [];
  mock.method(RoomServiceClient.prototype, "removeParticipant", async (...call: unknown[]) => { removed.push(call); return {} as never; });
  const groupEvents: [string, unknown][] = [];
  const add = (id: string, x: number) => {
    const player = new PlayerState(); player.presence = "online"; player.x = x; player.z = 0;
    room.state.players.set(id, player); internal.mediaIdentityBySessionId.set(id, `${id}-media`);
    room.clients.push({ sessionId: id, send(event: string, payload: { groupId: unknown }) { if (event === "proximity-group") groupEvents.push([id, payload.groupId]); } } as never);
    return player;
  };
  try {
    add("alice", 0); add("bob", 1); internal.updateProximity();
    const groupId = internal.proximityGroups.get("alice")!;
    groupEvents.length = 0;
    const visitor = add("visitor", 2);
    internal.updateProximity(); nowMs += GROUP_JOIN_DWELL_MS; internal.updateProximity();
    visitor.x = 100; internal.updateProximity();
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.deepEqual(groupEvents, [["visitor", groupId], ["visitor", null]]);
    assert.deepEqual(removed, [[proximityRoomName("office", groupId), "visitor-media"]], "the room stays, so its tickets are not revoked");
  } finally {
    for (const [name, value] of Object.entries(environment)) { if (value === undefined) delete process.env[name]; else process.env[name] = value; }
    room.clock.stop(); mock.restoreAll();
  }
});

test("village team room spans beyond talk radius and never carries public audio across its doorway", () => {
  const room = new OfficeRoom();
  const internal = room as unknown as {
    map: { layout: RoomLayout }; proximityBySessionId: Map<string, Set<string>>; updateProximity(): void; refreshConversations(): void;
    proximityGroups: ProximityGroups; world: { proximityRadius: number };
  };
  mock.method(internal, "refreshConversations", () => {});
  try {
    internal.map.layout = generateVillage({ teamCount: 2, peoplePerTeam: 4, seed: 1 }).layout;
    const add = (id: string, x: number, z: number) => {
      const player = new PlayerState();
      player.presence = "online"; player.x = x; player.z = z;
      room.state.players.set(id, player);
      return player;
    };
    // South wall at z=-25.2. Both players begin on the path.
    const a = add("a", -18, -25), b = add("b", -19, -25);
    internal.updateProximity();
    const groups = internal.proximityGroups, street = groups.get("a");
    assert.ok(street);
    a.z = -25.4;
    internal.updateProximity();
    assert.equal(groups.size, 0);
    assert.equal(groups.members(street).size, 0);
    b.z = -25.5;
    internal.updateProximity();
    const team = groups.get("b");
    assert.ok(team);
    assert.notEqual(team, street);
    a.x = -23.5; a.z = -30; b.x = -13; b.z = -30;
    assert.ok(b.x - a.x > internal.world.proximityRadius);
    add("outside", -12.4, -30);
    internal.updateProximity();
    assert.equal(groups.get("a"), team);
    assert.equal(groups.get("b"), team);
    assert.equal(groups.get("outside"), undefined);
    assert.deepEqual(internal.proximityBySessionId.get("a"), new Set(["b"]));
    assert.deepEqual(internal.proximityBySessionId.get("b"), new Set(["a"]));
    assert.deepEqual(internal.proximityBySessionId.get("outside"), new Set());
    a.x = -12.2; b.x = -12.3;
    internal.updateProximity();
    assert.equal(groups.members(team).size, 0);
    assert.notEqual(groups.get("b"), team);
  } finally { room.clock.stop(); mock.restoreAll(); }
});
