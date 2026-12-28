import type { RoomZoneAccess } from "./roomZoneAccess.js";
import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { SIGNAL_TIME_EVENT, isSignalTime, PlayerState, type RoomLayoutZone } from "@gammyverse/shared";
import { MediaZones } from "./mediaZones.js";
import { OfficeRoom } from "./OfficeRoom.js";
import type { AccessCheck } from "./accessCheck.js";
import type { SessionSecurity } from "./sessionSecurity.js";
import type { ConnectionGrace } from "./connectionGrace.js";

const OFFICE_ID = "00000000-0000-4000-8000-000000000099";
const REQUEST_ID = "recording-request-0001";
const meeting: RoomLayoutZone = { id: "meeting", kind: "meeting", name: "Meeting", x: 0, z: 0, width: 8, depth: 8, color: "#ffffff" };
const desk: RoomLayoutZone = { ...meeting, id: "desk", kind: "private", name: "Desk", x: 12 };
type Event = { to: string; type: string; payload: Record<string, unknown> };
type Client = { sessionId: string; send(type: string, payload: unknown): void };
type Handler = (client: Client, payload: unknown) => void;
function person(name: string, x = 0) {
  const player = new PlayerState();
  player.displayName = name;
  player.username = name.toLowerCase();
  player.presence = "online";
  player.x = x;
  player.z = 0;
  return player;
}
function fixture() {
  const players = new Map<string, PlayerState>();
  const mediaZones = new Map<string, RoomLayoutZone>();
  const privateZones = new Map<string, string>();
  const meetingMembers = new Set<string>();
  const locks = new Set<string>();
  const events: Event[] = [];
  const activity: unknown[] = [];
  const handlers = new Map<string, Handler>();
  const client = (sessionId: string): Client => ({
    sessionId,
    send: (type, payload) => events.push({ to: sessionId, type, payload: payload as Record<string, unknown> }),
  });
  const zones = new MediaZones({
    players: () => players.entries(),
    player: (id) => players.get(id),
    zones: () => [meeting, desk],
    mediaZones,
    privateZones,
    meetingMembers,
    client,
    username: (id) => players.get(id)?.username || undefined,
    locked: (id) => locks.has(id),
    recordActivity: (username, type, name) => activity.push([username, type, name, [...mediaZones.keys()]]),
  });
  zones.registerMessages({ onMessage: (event, handler) => handlers.set(event, handler) });
  const control = (id: string, action: string, extra = {}) =>
    handlers.get("meeting-recording-control")!(client(id), { action, zoneId: meeting.id, requestId: REQUEST_ID, ...extra });
  const statuses = (id: string) =>
    events.filter((event) => event.to === id && event.type === "meeting-recording-state").map((event) => event.payload.status);
  return { zones, players, mediaZones, privateZones, meetingMembers, locks, events, activity, client, handlers, control, statuses };
}

test("simultaneous entry sends snapshots first and each entrant hears both arrivals exactly once", () => {
  const f = fixture();
  try {
    f.players.set("alice", person("Alice"));
    f.players.set("bob", person("Bob"));
    f.zones.reconcile();
    assert.deepEqual(
      f.events.map((event) => [event.to, event.type, event.payload.displayName]),
      [
        ["alice", "media-zone", undefined],
        ["bob", "media-zone", undefined],
        ["alice", "room-presence", "Alice"],
        ["bob", "room-presence", "Alice"],
        ["bob", "room-presence", "Bob"],
        ["alice", "room-presence", "Bob"],
      ],
    );
    assert.deepEqual(f.activity, [
      ["alice", "meeting.enter", "Meeting", ["alice"]],
      ["bob", "meeting.enter", "Meeting", ["alice", "bob"]],
    ]);
    f.events.length = 0;
    f.zones.reconcile();
    assert.deepEqual(f.events, [], "unchanged membership emits nothing");
  } finally {
    f.zones.dispose();
  }
});

test("simultaneous exit and entry notify the final occupants, including the newcomer but excluding the leaver", () => {
  const f = fixture();
  try {
    const alice = person("Alice");
    const bob = person("Bob", 25);
    f.players.set("alice", alice);
    f.players.set("bob", bob);
    f.zones.reconcile();
    f.events.length = 0;
    alice.x = 25;
    bob.x = 0;
    f.zones.reconcile();
    assert.deepEqual(f.events, [
      { to: "alice", type: "media-zone", payload: { zoneId: null, kind: "public", name: "Public", locked: false } },
      { to: "bob", type: "media-zone", payload: { zoneId: "meeting", kind: "meeting", name: "Meeting", locked: false } },
      { to: "bob", type: "room-presence", payload: { direction: "exit", displayName: "Alice", zoneId: "meeting" } },
      { to: "bob", type: "room-presence", payload: { direction: "enter", displayName: "Bob", zoneId: "meeting" } },
    ]);
    assert.deepEqual([...f.meetingMembers], ["bob"]);
    assert.deepEqual([...f.mediaZones.keys()], ["bob"]);
  } finally {
    f.zones.dispose();
  }
});

test("meeting to private and offline transitions clear hands and preserve live lock snapshots and activity order", () => {
  const f = fixture();
  try {
    const alice = person("Alice");
    f.players.set("alice", alice);
    f.zones.reconcile();
    f.events.length = 0;
    f.activity.length = 0;
    alice.handRaised = true;
    alice.x = 12;
    f.locks.add(desk.id);
    f.zones.reconcile();
    assert.equal(alice.handRaised, false);
    assert.equal(f.meetingMembers.has("alice"), false);
    assert.equal(f.privateZones.get("alice"), desk.id);
    assert.deepEqual(f.activity, [
      ["alice", "meeting.leave", "Meeting", ["alice"]],
      ["alice", "private.enter", "Desk", ["alice"]],
    ]);
    assert.deepEqual(f.events[0]?.payload, { zoneId: "desk", kind: "private", name: "Desk", locked: true });
    f.locks.clear();
    f.events.length = 0;
    f.zones.sendSnapshot(f.client("alice"), "alice");
    assert.equal(f.events[0]?.payload.locked, false);
    alice.presence = "away";
    alice.handRaised = true;
    f.zones.reconcile();
    assert.equal(alice.handRaised, false);
    assert.equal(f.mediaZones.size, 0);
    assert.equal(f.privateZones.size, 0);
  } finally {
    f.zones.dispose();
  }
});

test("registered recording control rejects malformed and non-member requests while status remains available", () => {
  const f = fixture();
  try {
    f.handlers.get("meeting-recording-control")!(f.client("stranger"), { action: "request", zoneId: meeting.id, requestId: "short" });
    f.control("stranger", "request", { sessionId: "alice" });
    assert.equal(f.events.length, 0);
    f.control("stranger", "request");
    assert.deepEqual(f.statuses("stranger"), ["error"]);
    assert.equal(f.events[0]?.payload.message, "Join the meeting room before recording.");
    f.control("stranger", "status");
    assert.deepEqual(f.statuses("stranger"), ["error", "none"]);
    f.players.set("alice", person("Alice"));
    f.zones.reconcile();
    f.events.length = 0;
    f.meetingMembers.delete("alice");
    f.control("alice", "request");
    assert.deepEqual(f.statuses("alice"), ["error"]);
  } finally {
    f.zones.dispose();
  }
});

test("recording control preserves requester ownership, departure approval, returning consent and newcomer cancellation", () => {
  const f = fixture();
  try {
    const alice = person("Alice");
    const bob = person("Bob");
    const carol = person("Carol");
    f.players.set("alice", alice);
    f.players.set("bob", bob);
    f.players.set("carol", carol);
    f.zones.reconcile();
    f.events.length = 0;
    f.control("alice", "request");
    f.control("bob", "consent", { accepted: true });
    f.control("bob", "started");
    assert.equal(f.statuses("bob").at(-1), "error");
    carol.x = 25;
    f.zones.reconcile();
    assert.equal(f.statuses("alice").at(-1), "approved", "departing unanswered member no longer blocks approval");
    f.control("alice", "started");
    assert.equal(f.statuses("alice").at(-1), "recording");
    f.events.length = 0;
    f.zones.disconnect("bob");
    bob.presence = "away";
    f.zones.reconcile();
    bob.presence = "online";
    f.zones.reconcile();
    assert.deepEqual(f.statuses("alice"), [], "same accepted member returning keeps recording running");
    f.control("bob", "status");
    assert.equal(f.statuses("bob").at(-1), "recording");
    carol.x = 0;
    f.zones.reconcile();
    assert.equal(f.statuses("alice").at(-1), "cancelled");
    assert.match(
      String(f.events.find((event) => event.type === "meeting-recording-state" && event.payload.status === "cancelled")?.payload.message),
      /Somebody new entered/,
    );
    f.control("alice", "status");
    assert.equal(f.statuses("alice").at(-1), "none");
  } finally {
    f.zones.dispose();
  }
});

test("requester disconnect sends stopped before membership snapshots; disposal sends no extra messages", () => {
  const f = fixture();
  try {
    const alice = person("Alice");
    f.players.set("alice", alice);
    f.players.set("bob", person("Bob"));
    f.zones.reconcile();
    f.control("alice", "request");
    f.control("bob", "consent", { accepted: true });
    f.control("alice", "started");
    f.events.length = 0;
    f.zones.disconnect("alice");
    alice.presence = "away";
    f.zones.reconcile();
    assert.deepEqual(
      f.events.map((event) => [event.to, event.type, event.payload.status]),
      [
        ["alice", "meeting-recording-state", "stopped"],
        ["bob", "meeting-recording-state", "stopped"],
        ["alice", "media-zone", undefined],
        ["bob", "room-presence", undefined],
      ],
    );
    f.events.length = 0;
    f.zones.dispose();
    assert.equal(f.events.length, 0);
  } finally {
    f.zones.dispose();
  }
});

async function roomFixture() {
  const room = new OfficeRoom();
  const handlers = new Map<string, Handler>();
  const events: Event[] = [];
  mock.method(room, "setMetadata", async () => {});
  mock.method(room, "setFixedTimestep", () => {});
  mock.method(room, "broadcast", () => {});
  mock.method(room, "onMessage", (event: string, handler: Handler) => {
    handlers.set(event, handler);
    return () => {};
  });
  mock.method(console, "info", () => {});
  const internal = room as unknown as {
    map: { layout: { zones: RoomLayoutZone[] } };
    worldVersion: number;
    updatePrivateMembership(): void;
    mediaZoneBySessionId: Map<string, RoomLayoutZone>;
    meetingMembersBySessionId: Set<string>;
    zoneAccess: RoomZoneAccess;
    usernamesBySessionId: Map<string, string>;
    sessionSecurity: SessionSecurity;
    accessCheck: AccessCheck;
    connectionGrace: ConnectionGrace;
  };
  await room.onCreate({ officeId: OFFICE_ID });
  internal.map.layout.zones = [meeting, desk];
  mock.method(internal.accessCheck, "reconnect", async () => ({ accountActive: true, officeMember: true, officeRole: "user", unchecked: true }));
  const add = (id: string) => {
    const player = person(id);
    player.worldVersion = internal.worldVersion;
    room.state.players.set(id, player);
    internal.usernamesBySessionId.set(id, id);
    internal.sessionSecurity.activate(id, id);
    const client = {
      sessionId: id,
      send: (type: string, payload: unknown) => events.push({ to: id, type, payload: payload as Record<string, unknown> }),
      leave: () => {
        throw new Error("unexpected disconnect");
      },
    };
    room.clients.push(client as never);
    return client;
  };
  const control = (client: Client, action: string, extra = {}) =>
    handlers.get("meeting-recording-control")!(client, { action, zoneId: meeting.id, requestId: REQUEST_ID, ...extra });
  const record = (host: Client, peer: Client) => {
    internal.updatePrivateMembership();
    events.length = 0;
    control(host, "request");
    control(peer, "consent", { accepted: true });
    control(host, "started");
    assert.equal(
      events.filter((event) => event.to === host.sessionId && event.type === "meeting-recording-state").at(-1)?.payload.status,
      "recording",
    );
    events.length = 0;
  };
  const drop = (client: Client) => {
    let reject!: (reason: unknown) => void;
    const seat = Object.assign(
      new Promise((_resolve, rejectPromise) => {
        reject = rejectPromise;
      }),
      { reject: (reason: unknown) => reject(reason) },
    );
    mock.method(room, "allowReconnection", () => seat as never);
    room.onDrop(client as never, 1006);
  };
  return {
    room,
    internal,
    handlers,
    events,
    add,
    control,
    record,
    drop,
    dispose: () => {
      room.onDispose();
      room.clock.stop();
      mock.restoreAll();
    },
  };
}

test("actual room reconnect within grace keeps meeting recording and spatial snapshot event order", async () => {
  const f = await roomFixture();
  try {
    const host = f.add("host");
    const peer = f.add("peer");
    f.record(host, peer);
    f.drop(peer);
    assert.equal(f.internal.meetingMembersBySessionId.has("peer"), true);
    assert.equal(
      f.events.some((event) => event.type === "media-zone" || event.type === "room-presence"),
      false,
    );
    await f.room.onReconnect(peer as never);
    f.control(peer, "status");
    assert.equal(
      f.events.filter((event) => event.to === "peer" && event.type === "meeting-recording-state").at(-1)?.payload.status,
      "recording",
    );
    f.events.length = 0;
    f.internal.zoneAccess.locks = new Set([meeting.id]);
    const beforeSignalMs = performance.timeOrigin + performance.now();
    f.handlers.get("request-spatial-state")!(peer, undefined);
    assert.deepEqual(
      f.events.map((event) => event.type),
      [
        "spotlight-state",
        "proximity",
        "proximity-group",
        "meeting-zone",
        "media-zone",
        "zone-locks",
        "map-edit-lock",
        "map-revision",
        SIGNAL_TIME_EVENT,
      ],
    );
    const signal = f.events.at(-1)?.payload;
    assert.ok(isSignalTime(signal));
    assert.ok(signal.nowMs >= beforeSignalMs && signal.nowMs <= performance.timeOrigin + performance.now());
    assert.deepEqual(f.events.find((event) => event.type === "media-zone")?.payload, {
      zoneId: meeting.id,
      kind: "meeting",
      name: "Meeting",
      locked: true,
    });
    f.internal.zoneAccess.locks = new Set();
    f.events.length = 0;
    f.handlers.get("request-spatial-state")!(peer, undefined);
    assert.equal(f.events.find((event) => event.type === "media-zone")?.payload.locked, false);
  } finally {
    f.dispose();
  }
});

test("actual room grace expiry removes the recording host before reconnect, and status cannot resurrect recording", async () => {
  const f = await roomFixture();
  try {
    const host = f.add("host");
    const peer = f.add("peer");
    f.record(host, peer);
    f.drop(host);
    f.internal.connectionGrace.expireNow("host");
    assert.equal(f.internal.meetingMembersBySessionId.has("host"), false);
    const relevant = f.events.filter(
      (event) => event.type === "meeting-recording-state" || event.type === "media-zone" || event.type === "room-presence",
    );
    assert.deepEqual(
      relevant.map((event) => [event.to, event.type, event.payload.status ?? event.payload.direction]),
      [
        ["host", "meeting-recording-state", "stopped"],
        ["peer", "meeting-recording-state", "stopped"],
        ["host", "media-zone", undefined],
        ["peer", "room-presence", "exit"],
      ],
    );
    await f.room.onReconnect(host as never);
    f.control(host, "status");
    assert.equal(f.internal.meetingMembersBySessionId.has("host"), true);
    assert.equal(f.events.filter((event) => event.to === "host" && event.type === "meeting-recording-state").at(-1)?.payload.status, "none");
  } finally {
    f.dispose();
  }
});

test("actual room leave stops host recording before notifying peers of the room exit", async () => {
  const f = await roomFixture();
  try {
    const host = f.add("host");
    const peer = f.add("peer");
    f.record(host, peer);
    f.room.onLeave(host as never);
    assert.equal(f.room.state.players.has("host"), false);
    assert.equal(f.internal.mediaZoneBySessionId.has("host"), false);
    const peerEvents = f.events.filter(
      (event) => event.to === "peer" && (event.type === "meeting-recording-state" || event.type === "room-presence"),
    );
    assert.deepEqual(
      peerEvents.map((event) => [event.type, event.payload.status ?? event.payload.direction]),
      [
        ["meeting-recording-state", "stopped"],
        ["room-presence", "exit"],
      ],
    );
  } finally {
    f.dispose();
  }
});

test("actual room expired participant may reconnect with prior consent without ending the host's recording", async () => {
  const f = await roomFixture();
  try {
    const host = f.add("host");
    const peer = f.add("peer");
    f.record(host, peer);
    f.drop(peer);
    f.internal.connectionGrace.expireNow("peer");
    assert.equal(f.internal.meetingMembersBySessionId.has("peer"), false);
    assert.equal(
      f.events.some((event) => event.type === "meeting-recording-state"),
      false,
    );
    await f.room.onReconnect(peer as never);
    f.control(peer, "status");
    assert.equal(f.internal.meetingMembersBySessionId.has("peer"), true);
    assert.deepEqual(
      f.events.filter((event) => event.type === "meeting-recording-state").map((event) => [event.to, event.payload.status]),
      [["peer", "recording"]],
    );
  } finally {
    f.dispose();
  }
});
