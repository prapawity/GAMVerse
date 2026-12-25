import assert from "node:assert/strict";
import test, { after, afterEach, mock } from "node:test";
import { getMessageBytes, matchMaker, Protocol, type AuthContext, type Client, type Room } from "@colyseus/core";
import { DEFAULT_CHARACTER_ID, INPUT_HEARTBEAT_INTERVAL_MS, LINE_ANSWER_LIMIT_MS, LINE_ASK_INTERVAL_MS, OFFICE_JOIN_REFUSAL, SESSION_REPLACED_CLOSE_CODE, SIGN_IN_CHANGED_CLOSE_CODE, type OfficeJoinOptions } from "@gammyverse/shared";

// The real Colyseus matchmaker with the real room. Only the database answers are replaced; no connection is made.
/** Long enough that reading the session does not extend it. */
const SESSION_LEFT_MS = 30 * 24 * 60 * 60 * 1000;
process.env.PGDATABASE = "office-join-test";
const { database } = await import("../infra/db.js");
const { OfficeRoom, officeRoomDefinition } = await import("./OfficeRoom.js");
const { ACCESS_CHECK_STEP_MS, UNCHECKED_RIGHTS_LIMIT_MS } = await import("./accessCheck.js");
const { OFFICE_JOIN_METHODS } = await import("./officeAdmission.js");
assert.ok(database);
const PEOPLE = 60;
/** Two answers of this length pass the 1.1 s that Colyseus lets others wait for a room. */
const SLOW_ANSWER_MS = 700;
/** Colyseus closes a room that is still opening after 15 s. The tests shorten that wait. */
const SHORT_OPENING_LIMIT_S = 0.05;
const LINE_LOST_CLOSE_CODE = 1006;
const CONSENTED_CLOSE_CODE = 4000;
const ORIGIN = (process.env.CLIENT_ORIGIN ?? "http://localhost:5173").split(",")[0]!.trim();
const officeId = (index: number) => `12345678-1234-1234-1234-${String(index).padStart(12, "0")}`;
const context = (username: string | null) => ({ headers: new Headers({ origin: ORIGIN, ...(username ? { cookie: `gv_session=${username}` } : {}) }), ip: undefined }) as AuthContext;
const rooms = new Set<Room>();
async function join(office: string, username: string | null, options: Partial<OfficeJoinOptions> = {}) {
  const seat = await matchMaker.controller.invokeMethod("joinOrCreate", "office", { officeId: office, ...options }, context(username)) as { roomId: string; sessionId: string };
  rooms.add(matchMaker.getLocalRoomById(seat.roomId));
  return seat;
}

let member = true;
let mapAnswerMs = 0;
let mapFailures = 0;
/** Stands for the wait on one map answer; null when it comes at once. */
let mapWait: ((read: number) => Promise<void>) | null = null;
let mapReads = 0;
/** Every cookie is a person of its own. */
function answers() {
  mock.method(console, "error", () => {});
  mock.method(database!, "query", async (sql: string, values: unknown[]) => {
    if (sql.includes("FROM app_sessions")) return { rows: [{ username: `u${String(values[0]).slice(0, 12)}`, nickname: null, is_maintainer: false, character_id: DEFAULT_CHARACTER_ID, created_at: new Date(), expires_at: new Date(Date.now() + SESSION_LEFT_MS) }] };
    if (sql.includes("SELECT offices.owner_username")) return { rows: member ? [{ owner_username: "owner", membership_role: "user" }] : [] };
    if (!sql.includes("office_props")) return { rows: [] };
    mapReads += 1;
    await mapWait?.(mapReads);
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
type Internals = { connectionGrace: { expireNow(sessionId: string): void };
  _onJoin(client: Client, context: AuthContext, options: object): Promise<void>;
  _onLeave(client: Client, code: number): Promise<void>;
  _onMessage(client: Client, message: Uint8Array): void;
  resetAutoDisposeTimeout(seconds: number): void;
  _reservedSeatTimeouts: Record<string, NodeJS.Timeout>;
  state: InstanceType<typeof OfficeRoom>["state"];
  world: object;
};
const roomOf = (seat: { roomId: string }) => matchMaker.getLocalRoomById(seat.roomId) as unknown as Internals;
/** Opens the socket of a seat, as the transport does. */
async function openSocket(seat: { roomId: string; sessionId: string }, username: string, options: object = {}) {
  const closedWith: unknown[][] = [];
  const client = {
    sessionId: seat.sessionId, state: 0, readyState: 1, ref: { on() {}, once() {}, removeListener() {}, removeAllListeners() {} },
    raw() {}, send() {}, enqueueRaw() {}, leave: (...close: unknown[]) => { closedWith.push(close); },
  } as unknown as Client;
  await roomOf(seat)._onJoin(client, context(username), options);
  return { client, closedWith };
}

officeRoomDefinition.name = "office";
matchMaker.addRoomType(officeRoomDefinition);
matchMaker.controller.exposedMethods = OFFICE_JOIN_METHODS;
await matchMaker.setup();
await matchMaker.accept();
const CAPACITY_BEFORE = process.env.ROOM_MAX_CLIENTS;
afterEach(async () => {
  for (const room of rooms) for (const client of [...room.clients]) await (room as unknown as Internals)._onLeave(client, CONSENTED_CLOSE_CODE);
  mock.restoreAll(); member = true; mapAnswerMs = 0; mapFailures = 0; mapWait = null; mapReads = 0;
  if (CAPACITY_BEFORE === undefined) delete process.env.ROOM_MAX_CLIENTS; else process.env.ROOM_MAX_CLIENTS = CAPACITY_BEFORE;
});
after(async () => {
  await matchMaker.gracefullyShutdown();
  // Unused seats keep a timer of a minute each.
  for (const room of rooms) for (const timer of Object.values((room as unknown as Internals)._reservedSeatTimeouts)) clearTimeout(timer);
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

for (const lateRead of [1, 2]) {
  test(`a room whose map answer ${lateRead} comes after Colyseus closed it does not open beside the room that replaced it`, async () => {
    answers();
    const office = officeId(10 + lateRead);
    let answer = () => {};
    const late = new Promise<void>(resolve => { answer = resolve; });
    mapWait = read => read === lateRead ? late : Promise.resolve();
    const open = OfficeRoom.prototype.onCreate;
    let shortened = false;
    mock.method(OfficeRoom.prototype, "onCreate", function (this: InstanceType<typeof OfficeRoom>, options: { officeId: string }) {
      if (!shortened) { shortened = true; (this as unknown as Internals).resetAutoDisposeTimeout(SHORT_OPENING_LIMIT_S); }
      return open.call(this, options);
    });
    const first = assert.rejects(join(office, "first"), { code: OFFICE_JOIN_REFUSAL.starting }, "the browser of the first person tries again");
    const waiting = await join(office, "waiting");
    answer();
    await first;
    const later = await join(office, "first");
    assert.equal(later.roomId, waiting.roomId);
    const listed = (await matchMaker.query({ name: "office" })).filter(room => (room.metadata as { officeId?: string }).officeId === office);
    assert.deepEqual(listed.map(room => room.roomId), [waiting.roomId]);
    assert.equal((OfficeRoom as unknown as { roomsByOffice: Map<string, Set<unknown>> }).roomsByOffice.get(office)?.size, 1);
  });
}

test("a full office refuses the next person, on the request and when an older seat opens its socket", async () => {
  answers();
  process.env.ROOM_MAX_CLIENTS = "2";
  const office = officeId(20);
  const full = { code: OFFICE_JOIN_REFUSAL.full, message: "This office is full (2 people)." };
  const ann = await join(office, "ann");
  await openSocket(ann, "ann");
  const early = await join(office, "early");
  const bob = await openSocket(await join(office, "bob"), "bob");
  await assert.rejects(join(office, "cat"), full);
  await assert.rejects(openSocket(early, "early"), full);
  assert.equal(roomOf(ann).state.players.size, 2);
  assert.equal((await join(office, "ann")).roomId, ann.roomId, "somebody who is inside may open the office again");
  await roomOf(ann)._onLeave(bob.client, LINE_LOST_CLOSE_CODE);
  // Colyseus lets this timer run its 20 s even when the seat is given up earlier.
  roomOf(ann)._reservedSeatTimeouts[bob.client.sessionId]!.unref();
  await assert.rejects(join(office, "cat"), full, "a short loss of the line does not cost the place");
  roomOf(ann).connectionGrace.expireNow(bob.client.sessionId);
  assert.equal((await join(office, "cat")).roomId, ann.roomId, "after the hold the place is free for others");
  await openSocket(await join(office, "bob"), "bob");
  assert.equal(roomOf(ann).state.players.size, 2, "he comes back before somebody took it, and is in the office once");
});

test("a tab that comes back by itself never takes the office away from a newer tab", async () => {
  answers();
  const office = officeId(21);
  const elsewhere = { code: OFFICE_JOIN_REFUSAL.openElsewhere };
  const older = { tab: "tab-older", comeback: true } as const;
  const newer = { tab: "tab-newer" };
  const waitingSeat = await join(office, "ann", older);
  const inside = await openSocket(await join(office, "ann", newer), "ann");
  await assert.rejects(join(office, "ann", older), elsewhere, "on the request");
  await assert.rejects(openSocket(waitingSeat, "ann"), elsewhere, "and when an older seat opens its socket");
  assert.deepEqual(inside.closedWith, []);
  const again = await join(office, "ann", { ...newer, comeback: true });
  await openSocket(again, "ann");
  assert.equal(inside.closedWith[0]?.[0], SESSION_REPLACED_CLOSE_CODE, "the same tab comes back and its old line is closed");
  assert.deepEqual([...roomOf(again).state.players.keys()], [again.sessionId]);
});

test("a person for whom the furniture leaves no free place is told so and may try again", async () => {
  answers();
  const office = officeId(22);
  const bob = await join(office, "bob");
  await openSocket(bob, "bob");
  const room = roomOf(bob);
  const freeWorld = room.world;
  room.world = { ...freeWorld, accessOverlay: [{ x: 0, z: 0, width: 1_000, depth: 1_000 }] };
  // The page repeats the sentence of a "full" refusal and keeps trying; an "access" refusal would end the visit.
  await assert.rejects(openSocket(await join(office, "ann"), "ann"), { code: OFFICE_JOIN_REFUSAL.full, message: "There is no free place to stand in this office." });
  assert.deepEqual([...room.state.players.keys()], [bob.sessionId]);
  room.world = freeWorld;
  const again = await join(office, "ann", { tab: "tab-again", comeback: true });
  await openSocket(again, "ann");
  assert.deepEqual([...room.state.players.keys()], [bob.sessionId, again.sessionId]);
});

test("whoever goes on in a new window stays where they stood, whatever that window remembers", async () => {
  answers();
  const office = officeId(23), first = await join(office, "ann");
  await openSocket(first, "ann");
  const room = roomOf(first), before = room.state.players.get(first.sessionId)!;
  before.x = 7; before.z = -4;
  const second = await join(office, "ann");
  await openSocket(second, "ann", { officeId: office, lastPosition: { x: -12, z: 9 } });
  const { x, z, microphoneEnabled } = room.state.players.get(second.sessionId)!;
  assert.deepEqual([x, z, microphoneEnabled], [7, -4, false]);
});

test("a join that ends after the stop signal is refused, so nobody stays alone in the old office", async () => {
  answers();
  const office = officeId(24), ann = await join(office, "ann"), late = await join(office, "late");
  await openSocket(ann, "ann");
  const room = roomOf(ann) as unknown as InstanceType<typeof OfficeRoom>;
  const joining = openSocket(late, "late");
  room.onBeforeShutdown();
  await assert.rejects(joining, { code: OFFICE_JOIN_REFUSAL.starting });
  assert.deepEqual([...room.state.players.keys()].includes(late.sessionId), false);
});

test("the map file is for the sign-in that is inside this office now", async () => {
  answers();
  const office = officeId(25), other = officeId(26), seat = await join(office, "ann");
  assert.equal(OfficeRoom.mapForPersonInside(office, "ann"), null, "a seat is not inside");
  await openSocket(seat, "ann");
  assert.ok((await OfficeRoom.mapForPersonInside(office, "ann"))?.plain.length);
  assert.equal(OfficeRoom.mapForPersonInside(office, "bob"), null);
  assert.equal(OfficeRoom.mapForPersonInside(other, "ann"), null);
  OfficeRoom.kickAccountFromAllOffices((roomOf(seat).state.players.get(seat.sessionId) as { username: string }).username);
  assert.equal(OfficeRoom.mapForPersonInside(office, "ann"), null, "the end of the sign-in ends it at once");
});

test("nobody stays inside longer than 60 s after the last good access check, also on a line that never broke", async context => {
  answers();
  let passedMs = 0;
  const now = performance.now.bind(performance);
  mock.method(performance, "now", () => now() + passedMs);
  context.mock.timers.enable({ apis: ["setInterval"] });
  const seat = await join(officeId(27), "ann"), ann = await openSocket(seat, "ann");
  // From now on the database answers nothing. Nobody asks for anything: only the clock of the room runs.
  mock.method(database!, "query", async () => { throw new Error("connection refused"); });
  const pass = async (ms: number) => { for (let atMs = 0; atMs < ms; atMs += ACCESS_CHECK_STEP_MS) { passedMs += ACCESS_CHECK_STEP_MS; context.mock.timers.tick(ACCESS_CHECK_STEP_MS); await new Promise(resolve => setImmediate(resolve)); } };
  await pass(UNCHECKED_RIGHTS_LIMIT_MS - 2 * ACCESS_CHECK_STEP_MS);
  assert.deepEqual(ann.closedWith, [], "a short outage disturbs nobody");
  await pass(3 * ACCESS_CHECK_STEP_MS);
  assert.deepEqual(ann.closedWith.map(close => close[0]), [SIGN_IN_CHANGED_CLOSE_CODE]);
  context.mock.timers.reset();
});

test("the words of a line that was held up until just before it counts as dead come all at once and do not end it; a flood does", async () => {
  answers();
  const seat = await join(officeId(28), "ann"), ann = await openSocket(seat, "ann"), room = roomOf(seat);
  const word = getMessageBytes.raw(Protocol.ROOM_DATA, "input", { x: 1, z: 0, sprint: false }), dropped = mock.method(room as unknown as { onDrop(client: Client, code: number): void }, "onDrop", () => {});
  const closed = () => ann.closedWith.length + dropped.mock.callCount();
  const heldWords = (LINE_ASK_INTERVAL_MS + LINE_ANSWER_LIMIT_MS) / INPUT_HEARTBEAT_INTERVAL_MS, otherWords = 20;
  for (let count = 0; count < heldWords + otherWords; count += 1) room._onMessage(ann.client, word);
  assert.equal(closed(), 0);
  for (let count = 0; count < 200; count += 1) room._onMessage(ann.client, word);
  assert.ok(closed() > 0, "a browser that floods the office is still closed");
});
