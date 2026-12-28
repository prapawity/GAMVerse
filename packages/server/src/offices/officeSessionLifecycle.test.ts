import assert from "node:assert/strict";
import test from "node:test";
import { ACCESS_REVOKED_CLOSE_CODE, CAMPUS_WORLD, NO_PLACE_CLOSE_CODE, SESSION_REPLACED_CLOSE_CODE, SIGN_IN_CHANGED_CLOSE_CODE } from "@gammyverse/shared";
import { arrivalSpawn, authenticateOfficeArrival, joinPlaceRefusal, NO_PLACE_LABEL, replacementSessions, replaceOfficeSession } from "./officeArrival.js";
import { prepareOfficeDeparture } from "./officeDeparture.js";
import { holdDroppedSession, restoreOfficeSession } from "./officeReconnection.js";
import { SessionSecurity } from "./sessionSecurity.js";
import type { InputState } from "./movementState.js";
import type { ReconnectAnswer } from "./accessCheck.js";

const openWorld = { ...CAMPUS_WORLD, width: 50, depth: 50, walls: [], obstacles: [], zones: [], collisionGrid: undefined };

test("a returning old tab is refused before full capacity is considered", () => {
  let counted = false;
  const places = { capacity: 1, onlineOthers: () => { counted = true; return 1; }, openElsewhere: () => true };
  const join = { officeId: "00000000-0000-4000-8000-000000000001", tab: "old", comeback: true as const };
  assert.deepEqual(joinPlaceRefusal(places, "ann", join), { reason: "openElsewhere", message: "This office is open in another tab or on another device." });
  assert.equal(counted, false);
  assert.deepEqual(joinPlaceRefusal(places, "ann", { officeId: join.officeId, tab: join.tab }), { reason: "full", message: "This office is full (1 people)." });
});

function authenticationFixture() {
  const events: string[] = [];
  const security = new SessionSecurity();
  security.activate("ann", "older", "old-token");
  const officeId = "00000000-0000-4000-8000-000000000001";
  const ports = {
    now: () => 42,
    readAccess: async () => ({ session: { username: "ann", nickname: "Ann", role: "user", characterId: "character" }, token: "token", join: { officeId, tab: "tab" }, role: "owner" }),
    officeId: () => officeId, identity: () => { events.push("identity"); return "media"; },
    markUserActive: async () => { events.push("user-active"); }, markOfficeActive: async () => { events.push("office-active"); },
    loadAvailability: () => { events.push("availability"); return undefined; }, shuttingDown: () => false,
    places: { capacity: 2, onlineOthers: () => 0, openElsewhere: () => false },
    people: () => new Map([["stale", { username: "ann" }], ["other", { username: "bob" }]]), security,
    checked: (_id: string, askedAtMs: number) => { assert.equal(askedAtMs, 42); events.push("checked"); },
    replace: (id: string) => { assert.equal(security.activeSession("ann"), "new"); events.push(`replace-${id}`); },
    refuse: (_reason: string, message: string) => new Error(message),
  };
  return { ports, events, security };
}

test("authentication retains the access, activity and availability await boundaries before replacing", async () => {
  const f = authenticationFixture();
  const authenticating = authenticateOfficeArrival("new", f.ports);
  assert.deepEqual(f.events, []);
  await Promise.resolve();
  assert.deepEqual(f.events, ["identity", "user-active"]);
  await Promise.resolve();
  assert.deepEqual(f.events, ["identity", "user-active", "office-active"]);
  await Promise.resolve();
  assert.deepEqual(f.events, ["identity", "user-active", "office-active", "availability"]);
  await Promise.resolve();
  assert.deepEqual(f.events, ["identity", "user-active", "office-active", "availability", "checked", "replace-older", "replace-stale"]);
  const auth = await authenticating;
  assert.equal(auth.officeRole, "owner");
  assert.equal(auth.mediaIdentity, "media");
  assert.equal(f.security.token("new"), "token");
});

test("shutdown discovered after the reads refuses authentication before activation or replacement", async () => {
  const f = authenticationFixture();
  f.ports.shuttingDown = () => true;
  await assert.rejects(authenticateOfficeArrival("new", f.ports), { message: "The office is starting again. Please try again." });
  assert.equal(f.security.activeSession("ann"), "older");
  assert.deepEqual(f.events, ["identity", "user-active", "office-active", "availability"]);
});

test("replacement finds the active reserved seat and every stale avatar in the same order", () => {
  const players = new Map([
    ["current", { username: "ann" }], ["stale", { username: "ann" }],
    ["other", { username: "bob" }], ["reserved", { username: "ann" }],
  ]);
  assert.deepEqual([...replacementSessions(players, "reserved", "current", "ann")], ["reserved", "stale"]);
  assert.deepEqual([...replacementSessions(players, "current", "current", "ann")], ["current", "stale", "reserved"]);
});

test("a replacement takes the old position ahead of storage, while an unmatched takeover is discarded", () => {
  const takeovers = new Map([["ann", { sessionId: "new", x: 7, z: -4 }]]);
  const occupied = new Map([["new", { x: 7, z: -4 }]]);
  assert.deepEqual(arrivalSpawn("new", "ann", { officeId: "00000000-0000-4000-8000-000000000001", lastPosition: { x: -12, z: 9 } }, occupied, () => openWorld, takeovers), { x: 7, z: -4 });
  assert.equal(takeovers.has("ann"), false);
  takeovers.set("ann", { sessionId: "older", x: 7, z: -4 });
  assert.deepEqual(arrivalSpawn("new", "ann", { officeId: "00000000-0000-4000-8000-000000000001", lastPosition: { x: -12, z: 9 } }, occupied, () => openWorld, takeovers), { x: -12, z: 9 });
  assert.equal(takeovers.has("ann"), false);
});

test("a remembered position cannot bypass the authoritative access overlay", () => {
  const blocked = { ...openWorld, accessOverlay: [{ x: 0, z: 0, width: 100, depth: 100 }] };
  const takeovers = new Map([["ann", { sessionId: "new", x: 0, z: 0 }]]);
  assert.equal(arrivalSpawn("new", "ann", {}, [], () => blocked, takeovers), null);
});

test("replacement invalidates its seat before closing, retains the position, then clears the old session", () => {
  const events: string[] = [];
  const takeovers = new Map<string, { sessionId: string; x: number; z: number }>();
  const security = new SessionSecurity();
  security.activate("ann", "old", "token");
  security.reserve("ann", "old", { reject: () => { events.push("cancel-seat"); } });
  security.activate("ann", "new", "new-token");
  replaceOfficeSession("old", "new", "ann", {
    security, takeovers,
    revokeSpotlight: () => { events.push("spotlight"); }, expireGrace: () => { events.push("grace"); },
    report: () => { events.push("report"); }, leave: () => { events.push("leave"); },
    ghostOff: () => { events.push("ghost"); }, player: () => ({ x: 7, z: -4 }),
    removePlayer: () => { events.push("remove"); assert.deepEqual(takeovers.get("ann"), { sessionId: "new", x: 7, z: -4 }); },
    refreshVehicles: () => { events.push("vehicles"); }, clearSession: () => { events.push("clear"); },
  });
  assert.deepEqual(events, ["spotlight", "grace", "cancel-seat", "report", "leave", "ghost", "remove", "vehicles", "clear"]);
  assert.equal(security.activeSession("ann"), "new");
  assert.equal(security.token("old"), undefined);
});

function dropFixture() {
  const security = new SessionSecurity();
  security.activate("ann", "a");
  const player = { ridingHorse: true, rollingChair: true };
  const inputs = new Map<string, InputState>([["a", { x: 1, z: 0, receivedAt: 1 }]]);
  const routes = new Map([["a", {}]]);
  const events: string[] = [];
  let expire: (() => void) | undefined;
  const ports = {
    security, movementInputs: inputs, routes,
    forgetJourney: (id: string) => { events.push(`journey-${id}`); },
    grace: { hold: (id: string, departed: () => void) => { events.push(`hold-${id}`); expire = departed; } },
    departed: (id: string) => { events.push(`depart-${id}`); },
    revokeSpotlight: (_id: string, reason: string) => { events.push(`revoke-${reason}`); },
  };
  return { security, player, inputs, routes, events, ports, expire: () => expire?.() };
}

test("a dropped active session stops all movement and holds its place until expiry", () => {
  const f = dropFixture();
  assert.equal(holdDroppedSession("a", "ann", f.player, false, 1006, f.ports), true);
  assert.equal(f.inputs.has("a"), false);
  assert.equal(f.routes.has("a"), false);
  assert.deepEqual(f.player, { ridingHorse: false, rollingChair: false });
  assert.deepEqual(f.events, ["journey-a", "hold-a"]);
  f.expire();
  assert.deepEqual(f.events, ["journey-a", "hold-a", "depart-a"]);
});

test("shutdown and superseded drops never hold a seat, and security drops revoke immediately", () => {
  const f = dropFixture();
  assert.equal(holdDroppedSession("a", "ann", f.player, true, 1006, f.ports), false);
  f.security.activate("ann", "new");
  assert.equal(holdDroppedSession("a", "ann", f.player, false, 1006, f.ports), false);
  assert.deepEqual(f.events, []);
  f.security.activate("ann", "a");
  assert.equal(holdDroppedSession("a", "ann", f.player, false, SIGN_IN_CHANGED_CLOSE_CODE, f.ports), false);
  assert.deepEqual(f.events, ["revoke-security"]);
  assert.equal(f.inputs.has("a"), true);
});

function reconnectFixture() {
  const security = new SessionSecurity();
  security.activate("ann", "a");
  const player = { x: 7, z: -4, rotation: 1, worldVersion: 4, isMaintainer: true, presence: "away" };
  const events: unknown[] = [];
  let access: ReconnectAnswer = { accountActive: true, officeMember: true, officeRole: "member" };
  const ports = {
    security, players: new Map([["a", player]]), grace: { expireNow: () => { events.push("expire"); } },
    loadAvailability: (_username: string, _maintainer: boolean): Promise<{ status: "available"; customStatus: null }> | undefined => undefined,
    applyAvailability: () => { events.push("profile"); }, worldVersion: () => 4, accessWorld: () => openWorld,
    setRole: (_id: string, role: string) => { events.push(["role", role]); },
    revokeSpotlight: (_id: string, reason: string) => { events.push(["revoke", reason]); },
    leave: (code: number, reason: string) => { events.push(["leave", code, reason]); },
    close: (_id: string, code: number, reason: string) => { events.push(["close", code, reason]); },
    readAccess: async () => access, reportAccessError: (error: unknown) => { events.push(error); },
    restored: () => { events.push("restored"); },
  };
  return { security, player, events, ports, setAccess: (value: ReconnectAnswer) => { access = value; } };
}

test("restoration uses fresh role and completes in the original access continuation when no status loads", async () => {
  const f = reconnectFixture();
  const restoring = restoreOfficeSession("a", "ann", f.ports);
  await Promise.resolve();
  assert.deepEqual(f.events, [["role", "member"], "restored"]);
  assert.equal(f.player.presence, "online");
  assert.equal(f.player.isMaintainer, false);
  assert.deepEqual([f.player.x, f.player.z, f.player.rotation], [7, -4, 1]);
  await restoring;
});

test("membership refusal and an ended sign-in keep their distinct close codes", async () => {
  for (const [accountActive, expectedCode] of [[true, ACCESS_REVOKED_CLOSE_CODE], [false, SIGN_IN_CHANGED_CLOSE_CODE]] as const) {
    const f = reconnectFixture();
    f.setAccess({ accountActive, officeMember: false });
    await restoreOfficeSession("a", "ann", f.ports);
    assert.deepEqual(f.events, [["revoke", "security"], "expire", ["leave", expectedCode, "Office access changed. Reopen the office."]]);
    assert.equal(f.player.presence, "away");
  }
});

test("replacement during the status await prevents stale restoration", async () => {
  const f = reconnectFixture();
  let finish!: (profile: { status: "available"; customStatus: null }) => void;
  const profile = new Promise<{ status: "available"; customStatus: null }>(resolve => { finish = resolve; });
  f.ports.loadAvailability = () => profile;
  const restoring = restoreOfficeSession("a", "ann", f.ports);
  await Promise.resolve();
  f.security.activate("ann", "replacement");
  finish({ status: "available", customStatus: null });
  await restoring;
  assert.deepEqual(f.events, ["expire", ["leave", SESSION_REPLACED_CLOSE_CODE, "Office access changed. Reopen the office."]]);
  assert.equal(f.player.presence, "away");
});

test("known rights after a database timeout do not start another status read", async () => {
  const f = reconnectFixture();
  const error = new Error("unavailable");
  f.setAccess({ accountActive: true, officeMember: true, officeRole: "owner", unchecked: true, error });
  f.ports.loadAvailability = () => { assert.fail("status must stay as known while access is unchecked"); };
  await restoreOfficeSession("a", "ann", f.ports);
  assert.deepEqual(f.events, [error, ["role", "owner"], "restored"]);
});

test("a changed map with no accessible spawn closes before presence or movement is restored", async () => {
  const f = reconnectFixture();
  f.player.worldVersion = 3;
  f.ports.accessWorld = () => ({ ...openWorld, accessOverlay: [{ x: 0, z: 0, width: 100, depth: 100 }] });
  await restoreOfficeSession("a", "ann", f.ports);
  assert.deepEqual(f.events, [["role", "member"], ["close", NO_PLACE_CLOSE_CODE, NO_PLACE_LABEL]]);
  assert.equal(f.player.presence, "away");
  assert.equal(f.player.worldVersion, 3);
});

test("departure withdraws private access, then changes presence before following ends", () => {
  const events: string[] = [];
  const player = { presence: "online", handRaised: true };
  prepareOfficeDeparture("a", player, {
    removeConversation: () => { events.push("conversation"); },
    removePrivateSession: (_id, departed) => { assert.equal(departed, true); events.push("private"); },
    mediaZoneId: () => "meeting",
    stopFollowing: () => { assert.equal(player.presence, "away"); assert.equal(player.handRaised, false); events.push("following"); },
  });
  assert.deepEqual(events, ["conversation", "private", "following"]);
});
