import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { alsoInVoice, officeOfVoiceRoom, VOICE_REMOVAL_CHECK_MS, VOICE_REMOVAL_WATCH_MS, VoiceRemoval } from "./voiceRemoval.js";
import { zoneRoomName } from "./zoneMediaDescriptor.js";
import { proximityRoomName } from "./service.js";

const OFFICE = "abcdef00-0000-4000-8000-000000000001", OTHER = "00000000-0000-4000-8000-000000000002";
const GROUP = "a".repeat(24), TALK = proximityRoomName(OFFICE, GROUP), MEETING = zoneRoomName(OFFICE, GROUP), ELSEWHERE = proximityRoomName(OTHER, GROUP);
/** Lets everything that waits for no timer finish. */
const settle = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };

function fixture(t: TestContext) {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const rooms = new Map<string, Set<string>>([[TALK, new Set(["host", "guest"])], [MEETING, new Set(["guest"])], [ELSEWHERE, new Set(["host", "guest"])]]);
  const noAccess = new Set(["guest"]), log = { looks: 0, removed: 0, failed: 0 };
  const services = {
    rooms: async () => { log.looks++; return ["check-1", ...rooms.keys()]; },
    identities: async (room: string) => [...rooms.get(room) ?? []],
    withoutAccess: async <T extends { identity: string }>(people: readonly T[]) => people.filter(person => noAccess.has(person.identity)),
    remove: async (room: string, identities: string[]) => { for (const identity of identities) rooms.get(room)!.delete(identity); },
    removed: (count: number) => { log.removed += count; }, failed: () => { log.failed++; },
  };
  const removal = new VoiceRemoval(services);
  const pass = async (ms = VOICE_REMOVAL_CHECK_MS) => { for (let done = 0; done < ms; done += VOICE_REMOVAL_CHECK_MS) { t.mock.timers.tick(VOICE_REMOVAL_CHECK_MS); await settle(); } };
  return { rooms, noAccess, services, log, removal, pass, inside: (room: string) => [...rooms.get(room)!] };
}

test("the names of all voice rooms tell the office, and a room of anything else does not", () => {
  for (const name of [TALK, MEETING, `office-${OFFICE}-spotlight-ab`]) assert.equal(officeOfVoiceRoom(name), OFFICE);
  for (const name of ["check-0123", `zone-${GROUP}`, "office-lobby-1", OFFICE]) assert.equal(officeOfVoiceRoom(name), undefined);
});

test("somebody without access is out of every room of the office at once, and nobody else is touched", async t => {
  const f = fixture(t); f.removal.begin(OFFICE.toUpperCase()); await settle();
  assert.deepEqual([f.inside(TALK), f.inside(MEETING), f.inside(ELSEWHERE)], [["host"], [], ["host", "guest"]]);
  assert.equal(f.log.removed, 2);
});

test("an ended sign-in or account counts in every office", async t => {
  const f = fixture(t); f.removal.begin(); await settle();
  assert.deepEqual([f.inside(TALK), f.inside(ELSEWHERE)], [["host"], ["host"]]);
});

test("who comes back with the old ticket is taken out again for as long as a conversation can go on without the office; then the looking ends", async t => {
  const f = fixture(t); f.removal.begin(OFFICE); await settle();
  for (let ms = VOICE_REMOVAL_CHECK_MS; ms < VOICE_REMOVAL_WATCH_MS; ms += VOICE_REMOVAL_CHECK_MS) { f.rooms.get(TALK)!.add("guest"); await f.pass(); assert.deepEqual(f.inside(TALK), ["host"], `${ms} ms`); }
  await f.pass(3 * VOICE_REMOVAL_CHECK_MS); const { looks } = f.log;
  await f.pass(5 * VOICE_REMOVAL_CHECK_MS); assert.equal(f.log.looks, looks, "no timer goes on");
  f.rooms.get(TALK)!.add("guest"); f.removal.begin(OFFICE); await settle(); assert.deepEqual(f.inside(TALK), ["host"], "the next removal starts anew");
});

test("somebody who was invited again meanwhile stays", async t => {
  const f = fixture(t); f.removal.begin(OFFICE); await settle();
  f.noAccess.clear(); f.rooms.get(TALK)!.add("guest"); await f.pass(5_000); assert.deepEqual(f.inside(TALK), ["host", "guest"]);
});

test("a removal during a look is looked at right after it, not a second later", async t => {
  const f = fixture(t); f.noAccess.clear(); let answer = () => {}; const read = f.services.withoutAccess;
  f.services.withoutAccess = async people => { const early = await read(people); await new Promise<void>(resolve => { answer = resolve; }); f.services.withoutAccess = read; return early; };
  f.removal.begin(OFFICE); await settle();
  f.noAccess.add("guest"); f.removal.begin(OFFICE); answer(); await settle();
  assert.deepEqual(f.inside(TALK), ["host"]);
});

test("a removal between two looks does not wait for the next one", async t => {
  const f = fixture(t); f.noAccess.clear(); f.removal.begin(OFFICE); await settle();
  f.noAccess.add("guest"); f.removal.begin(OFFICE); await settle();
  assert.deepEqual(f.inside(TALK), ["host"]);
});

test("without LiveKit nothing fails for the caller; it is said once and tried again until it works", async t => {
  const f = fixture(t); const list = f.services.rooms; f.services.rooms = async () => { throw new Error("unreachable"); };
  assert.equal(f.removal.begin(OFFICE), undefined); await settle(); await f.pass(5_000);
  assert.deepEqual([f.log.failed, f.inside(TALK)], [1, ["host", "guest"]]);
  f.services.rooms = list; await f.pass(); assert.deepEqual(f.inside(TALK), ["host"]);
});

test("a room that does not answer keeps nobody in the others", async t => {
  const f = fixture(t); const list = f.services.identities;
  f.services.identities = async room => { if (room === MEETING) throw new Error("no answer"); return list(room); };
  f.removal.begin(OFFICE); await settle(); assert.deepEqual([f.inside(TALK), f.log.failed], [["host"], 1]);
});

test("every message that ends access ends voice too, before the realtime service answers; other messages do not", async () => {
  const begun: unknown[] = [], removal = { begin: (officeId?: string) => { begun.push(officeId ?? "every office"); } };
  const send = alsoInVoice(removal, () => new Promise<boolean>(() => {}));
  void send("members/recheck", { officeId: OFFICE, username: "guest" }); void send("offices/close", { officeId: OTHER });
  void send("members/recheck", { username: "guest" }); void send("members/kick-account", { username: "guest" });
  assert.deepEqual(begun, [OFFICE, OTHER, "every office", "every office"]);
  void send("offices/map", { officeId: OFFICE }); void send("members/bookings", { username: "guest" }); assert.equal(begun.length, 4);
  assert.equal(await alsoInVoice(removal, async () => false)("offices/close", { officeId: OFFICE }), false, "the answer is the one of the realtime service");
});

test("while the database does not answer nobody is taken out, and afterwards only who has no access", async t => {
  const f = fixture(t), read = f.services.withoutAccess; f.services.withoutAccess = async () => { throw new Error("no database"); };
  f.removal.begin(OFFICE); await settle(); await f.pass(3_000); assert.deepEqual([f.inside(TALK), f.inside(MEETING), f.log.failed], [["host", "guest"], ["guest"], 1]);
  f.services.withoutAccess = read; await f.pass(); assert.deepEqual(f.inside(TALK), ["host"]);
});
