import assert from "node:assert/strict";
import test, { after, afterEach, mock } from "node:test";
import { matchMaker, type AuthContext, type Client, type Room } from "@colyseus/core";
import { DEFAULT_CHARACTER_ID, OFFICE_JOIN_REFUSAL } from "@gammyverse/shared";

// The real Colyseus matchmaker with the real room. Only the database answers are replaced; no connection is made.
process.env.PGDATABASE = "office-join-test";
const { database } = await import("../infra/db.js");
const { OfficeRoom, officeRoomDefinition } = await import("./OfficeRoom.js");
const { OFFICE_JOIN_METHODS } = await import("./officeAdmission.js");
assert.ok(database);
const PEOPLE = 60;
/** Two answers of this length pass the 1.1 s that Colyseus lets others wait for a room. */
const SLOW_ANSWER_MS = 700;
const ORIGIN = (process.env.CLIENT_ORIGIN ?? "http://localhost:5173").split(",")[0]!.trim();
const officeId = (index: number) => `12345678-1234-1234-1234-${String(index).padStart(12, "0")}`;
const context = (username: string | null) => ({ headers: new Headers({ origin: ORIGIN, ...(username ? { cookie: `gv_session=${username}` } : {}) }), ip: undefined }) as AuthContext;
const rooms = new Set<Room>();
async function join(office: string, username: string | null) {
  const seat = await matchMaker.controller.invokeMethod("joinOrCreate", "office", { officeId: office }, context(username)) as { roomId: string; sessionId: string };
  rooms.add(matchMaker.getLocalRoomById(seat.roomId));
  return seat;
}

let member = true;
let mapAnswerMs = 0;
let mapFailures = 0;
/** Every cookie is a person of its own. */
function answers() {
  mock.method(console, "error", () => {});
  mock.method(database!, "query", async (sql: string, values: unknown[]) => {
    if (sql.includes("FROM app_sessions")) return { rows: [{ username: `u${String(values[0]).slice(0, 12)}`, nickname: null, is_maintainer: false, character_id: DEFAULT_CHARACTER_ID }] };
    if (sql.includes("SELECT offices.owner_username")) return { rows: member ? [{ owner_username: "owner", membership_role: "user" }] : [] };
    if (!sql.includes("office_props")) return { rows: [] };
    if (mapAnswerMs) await new Promise(resolve => setTimeout(resolve, mapAnswerMs));
    if (mapFailures > 0) { mapFailures -= 1; throw new Error("database is starting"); }
    return { rows: [] };
  });
}
async function crowd(office: string) {
  const seats = await Promise.allSettled(Array.from({ length: PEOPLE }, (_, index) => join(office, `person-${index}`)));
  const roomIds = seats.flatMap(seat => seat.status === "fulfilled" ? [seat.value.roomId] : []);
  return { rooms: new Set(roomIds).size, seated: roomIds.length };
}
/** Opens the socket of a seat, as the transport does. */
const openSocket = (seat: { roomId: string; sessionId: string }, username: string) =>
  (matchMaker.getLocalRoomById(seat.roomId) as unknown as { _onJoin(client: Client, context: AuthContext, options: object): Promise<void> })._onJoin({ sessionId: seat.sessionId, ref: { once() {}, removeListener() {} } } as unknown as Client, context(username), {});

officeRoomDefinition.name = "office";
matchMaker.addRoomType(officeRoomDefinition);
matchMaker.controller.exposedMethods = OFFICE_JOIN_METHODS;
await matchMaker.setup();
await matchMaker.accept();
afterEach(() => { mock.restoreAll(); member = true; mapAnswerMs = 0; mapFailures = 0; });
after(async () => {
  await matchMaker.gracefullyShutdown();
  // Unused seats keep a timer of a minute each.
  for (const room of rooms) for (const timer of Object.values((room as unknown as { _reservedSeatTimeouts: Record<string, NodeJS.Timeout> })._reservedSeatTimeouts)) clearTimeout(timer);
  await database?.end();
});

test("a crowd that arrives while the office opens slowly lands in one room", async () => {
  answers();
  mapAnswerMs = SLOW_ANSWER_MS;
  assert.deepEqual(await crowd(officeId(1)), { rooms: 1, seated: PEOPLE });
});

test("when the first try to open the office fails, the others still land in one room", async () => {
  answers();
  mapAnswerMs = SLOW_ANSWER_MS;
  mapFailures = 1;
  assert.deepEqual(await crowd(officeId(2)), { rooms: 1, seated: PEOPLE - 1 });
});

test("requests without a sign-in get no seat and open no room", async () => {
  answers();
  const before = matchMaker.stats.local.roomCount;
  const tries = await Promise.allSettled(Array.from({ length: PEOPLE }, (_, index) => join(officeId(100 + index), null)));
  assert.equal(tries.every(entry => entry.status === "rejected" && (entry.reason as { code: number }).code === OFFICE_JOIN_REFUSAL.signIn), true);
  assert.equal(matchMaker.stats.local.roomCount, before);
});

test("a person removed after the seat was given is refused when the socket opens", async () => {
  answers();
  const seat = await join(officeId(3), "person");
  member = false;
  await assert.rejects(openSocket(seat, "person"), { code: OFFICE_JOIN_REFUSAL.access });
  assert.equal(OfficeRoom.getOperationsCounts().activeParticipantCount, 0);
});

test("nobody can create a second room or enter by room id", async () => {
  answers();
  const seat = await join(officeId(4), "person");
  for (const method of ["create", "join", "joinById", "reconnect"]) {
    await assert.rejects(matchMaker.controller.invokeMethod(method, method === "joinById" ? seat.roomId : "office", { officeId: officeId(4) }, context("person")), /invalid method/);
  }
  await assert.rejects(matchMaker.create("office", { officeId: officeId(4) }), { code: OFFICE_JOIN_REFUSAL.starting }, "the room itself refuses to be a copy");
  assert.equal((await join(officeId(4), "colleague")).roomId, seat.roomId);
});

test("the socket of a seat in one office cannot name another office", async () => {
  answers();
  const seat = await join(officeId(5), "person");
  const room = matchMaker.getLocalRoomById(seat.roomId) as InstanceType<typeof OfficeRoom>;
  await assert.rejects(room.onAuth({ sessionId: seat.sessionId } as Client, { officeId: officeId(6) }, context("person")), { code: OFFICE_JOIN_REFUSAL.access });
});
