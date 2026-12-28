import assert from "node:assert/strict";
import test, { after, mock } from "node:test";
import type { Client } from "@colyseus/core";
import { ACCESS_REVOKED_CLOSE_CODE, BOOKING_NOTICES_EVENT, DEFAULT_CHARACTER_ID, OFFICE_ROLE_EVENT, PlayerState, SIGN_IN_CHANGED_CLOSE_CODE } from "@gammyverse/shared";

/** Long enough that reading the session does not extend it. */
const SESSION_LEFT_MS = 30 * 24 * 60 * 60 * 1000;
process.env.PGDATABASE = "member-access-test";
const { database } = await import("../infra/db.js");
const { OfficeRoom } = await import("./OfficeRoom.js");
const { tokenHash } = await import("../infra/tokenHash.js");
assert.ok(database);
after(async () => { await database?.end(); });
const officeId = (index: number) => `12345678-1234-1234-1234-${String(index).padStart(12, "0")}`;
type Handler = (client: Client, payload: unknown) => unknown;

/** A real room with one person in it; the database answers with what the test sets. */
async function fixture(index: number) {
  const answers = { role: "user" as "admin" | "user" | null, tokens: new Set(["token-alice"]), broken: false };
  mock.method(console, "error", () => {}); mock.method(console, "info", () => {});
  mock.method(database!, "query", async (sql: string, values: unknown[]) => {
    if (answers.broken) throw new Error("database is away");
    if (sql.includes("FROM app_sessions")) return { rows: [...answers.tokens].some(token => tokenHash(token) === values[0]) ? [{ username: "alice", nickname: null, is_maintainer: false, character_id: DEFAULT_CHARACTER_ID, created_at: new Date(), expires_at: new Date(Date.now() + SESSION_LEFT_MS) }] : [] };
    if (sql.includes("SELECT offices.owner_username")) return { rows: answers.role ? [{ owner_username: "owner", membership_role: answers.role }] : [] };
    if (sql.includes("app_platform_features") || sql.includes("platform")) return { rows: [] };
    return { rows: [] };
  });
  const handlers = new Map<string, Handler>();
  const room = new OfficeRoom();
  mock.method(room, "setMetadata", async () => {}); mock.method(room, "setFixedTimestep", () => {});
  mock.method(room, "onMessage", (event: string, handler: Handler) => { handlers.set(event, handler); return () => {}; });
  await room.onCreate({ officeId: officeId(index) });
  const sent: { event: string; payload: unknown }[] = [];
  const left: number[] = [];
  const client = { sessionId: "s1", send: (event: string, payload: unknown) => { sent.push({ event, payload }); }, raw() {}, leave: (code: number) => { left.push(code); } } as unknown as Client;
  room.clients.push(client as never);
  mock.method(room, "broadcast", (event: string, payload: unknown) => { sent.push({ event, payload }); });
  const internals = room as unknown as { sessionSecurity: { activate(username: string, id: string, token: string): void }; usernamesBySessionId: Map<string, string>; officeRolesBySessionId: Map<string, string>; editLock: { sessionId: string | null } };
  internals.sessionSecurity.activate("alice", "s1", "token-alice");
  internals.usernamesBySessionId.set("s1", "alice");
  internals.officeRolesBySessionId.set("s1", "user");
  const player = new PlayerState(); player.username = "alice"; player.presence = "online";
  room.state.players.set("s1", player);
  const editLock = async (active: boolean) => {
    sent.length = 0;
    await handlers.get("map-edit-lock")!(client, { active });
    return (sent.find(entry => entry.event === "map-edit-lock-result")?.payload as { granted: boolean } | undefined)?.granted;
  };
  return { room, answers, internals, sent, left, editLock, cleanup() { room.onDispose(); room.clock.stop(); mock.restoreAll(); } };
}

test("a new role reaches the connected person without a new connection, and its rights with it", async () => {
  const f = await fixture(1);
  try {
    assert.equal(await f.editLock(true), false);
    f.answers.role = "admin";
    await OfficeRoom.recheckMember("alice", officeId(1));
    assert.deepEqual(f.sent.filter(entry => entry.event === OFFICE_ROLE_EVENT).map(entry => entry.payload), [{ role: "admin" }]);
    assert.equal(await f.editLock(true), true, "an admin may edit the map at once");
    f.answers.role = "user";
    await OfficeRoom.recheckMember("alice", officeId(1));
    assert.equal(f.internals.editLock.sessionId, null, "the edit lock is free again");
    assert.equal(await f.editLock(true), false, "and is refused after the demotion");
    assert.deepEqual(f.left, []);
  } finally { f.cleanup(); }
});

test("a removed member is disconnected for good", async () => {
  const f = await fixture(2);
  try {
    f.answers.role = null;
    await OfficeRoom.recheckMember("alice", officeId(2));
    assert.deepEqual(f.left, [ACCESS_REVOKED_CLOSE_CODE]);
  } finally { f.cleanup(); }
});

test("a new password closes the connection of the old sign-in, and leaves one with a valid sign-in open", async () => {
  const f = await fixture(3);
  try {
    await OfficeRoom.recheckMember("alice");
    assert.deepEqual(f.left, []);
    f.answers.tokens = new Set(["token-new"]);
    await OfficeRoom.recheckMember("someone-else");
    assert.deepEqual(f.left, []);
    await OfficeRoom.recheckMember("alice");
    assert.deepEqual(f.left, [SIGN_IN_CHANGED_CLOSE_CODE]);
  } finally { f.cleanup(); }
});

test("a database error throws nobody out and is reported to the caller", async () => {
  const f = await fixture(4);
  try {
    f.answers.broken = true;
    await assert.rejects(OfficeRoom.recheckMember("alice", officeId(4)), /database is away/);
    assert.deepEqual(f.left, []);
  } finally { f.cleanup(); }
});

test("news about a booking reaches the person it belongs to, and nobody else", async () => {
  const f = await fixture(5);
  try {
    await OfficeRoom.tellAboutBookings("bob", officeId(5));
    await OfficeRoom.tellAboutBookings("alice", officeId(99));
    assert.deepEqual(f.sent.filter(entry => entry.event === BOOKING_NOTICES_EVENT), []);
    await OfficeRoom.tellAboutBookings("alice", officeId(5));
    assert.equal(f.sent.filter(entry => entry.event === BOOKING_NOTICES_EVENT).length, 1);
  } finally { f.cleanup(); }
});

test("a single ended sign-in closes its active or reconnecting room and preserves another sign-in", async () => {
  for (const dropped of [false, true]) {
    const ended = await fixture(dropped ? 61 : 60);
    const kept = await fixture(dropped ? 63 : 62);
    let rejectedSeats = 0;
    try {
      kept.internals.sessionSecurity.activate("alice", "s1", "token-other-sign-in");
      kept.answers.tokens = new Set(["token-alice", "token-other-sign-in"]);
      if (dropped) {
        mock.method(ended.room, "allowReconnection", () =>
          Object.assign(new Promise(() => {}), {
            reject() {
              rejectedSeats++;
            },
          }),
        );
        const client = ended.room.clients[0]!;
        ended.room.onDrop(client, 1006);
      }
      kept.answers.tokens = new Set(["token-other-sign-in"]);
      await OfficeRoom.recheckMember("alice");
      assert.deepEqual(ended.left, [SIGN_IN_CHANGED_CLOSE_CODE]);
      assert.deepEqual(kept.left, [], "another cookie for the same username remains authorized");
      if (dropped) {
        assert.equal(rejectedSeats, 1, "the ended token cannot keep its reconnection reservation");
        await ended.room.onReconnect(ended.room.clients[0]!);
        assert.equal(ended.left.at(-1), SIGN_IN_CHANGED_CLOSE_CODE);
        assert.equal(ended.room.state.players.get("s1")!.presence, "away");
      }
    } finally {
      ended.cleanup();
      kept.cleanup();
    }
  }
});
