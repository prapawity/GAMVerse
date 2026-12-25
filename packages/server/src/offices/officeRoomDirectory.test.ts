import assert from "node:assert/strict";
import test from "node:test";
import { OFFICE_JOIN_REFUSAL } from "@gammyverse/shared";
import { OfficeRoomDirectory } from "./officeRoomDirectory.js";

const OFFICE = "office-a";
const PEOPLE = 100;
const tick = () => new Promise(resolve => setImmediate(resolve));

/** Starts `PEOPLE` joins at once and counts how many may go on. */
function crowd(directory: OfficeRoomDirectory<object>) {
  const state = { admitted: 0, refused: 0 };
  const done = Promise.all(Array.from({ length: PEOPLE }, () => directory.admit(OFFICE).then(ok => { if (ok) state.admitted += 1; else state.refused += 1; })));
  return { state, done };
}

test("while the room opens slowly only one person opens it and all others wait for that room", async () => {
  const directory = new OfficeRoomDirectory<object>();
  const { state, done } = crowd(directory);
  await tick();
  assert.equal(state.admitted, 1, "one person opens the room");
  const room = {};
  assert.equal(directory.begin(OFFICE, room), true);
  await tick();
  assert.equal(state.admitted, 1);
  assert.equal(directory.openRoom(OFFICE), undefined);
  directory.opened(room);
  await done;
  assert.deepEqual(state, { admitted: PEOPLE, refused: 0 });
  assert.equal(directory.openRoom(OFFICE), room);
});

test("when opening fails, exactly one of the waiting people tries again", async () => {
  const directory = new OfficeRoomDirectory<object>();
  const { state, done } = crowd(directory);
  await tick();
  const broken = {};
  directory.begin(OFFICE, broken);
  directory.closed(broken);
  await tick();
  assert.equal(state.admitted, 2, "the failed one and one new one");
  const room = {};
  directory.begin(OFFICE, room);
  directory.opened(room);
  await done;
  assert.equal(state.admitted, PEOPLE);
});

test("a second room for an office with a room, open or opening, is refused", () => {
  const directory = new OfficeRoomDirectory<object>();
  const room = {};
  assert.equal(directory.begin(OFFICE, room), true);
  assert.equal(directory.begin(OFFICE, {}), false);
  directory.opened(room);
  const copy = {};
  assert.equal(directory.begin(OFFICE, copy), false);
  directory.closed(copy);
  assert.equal(directory.openRoom(OFFICE), room, "the refused copy does not take the real room away");
  assert.equal(directory.begin("office-b", {}), true, "another office is not affected");
  directory.closed(room);
  assert.equal(directory.begin(OFFICE, {}), true, "a new room may open after the old one is gone");
});

test("a person who was allowed to open the room and never did does not block the others", async () => {
  const directory = new OfficeRoomDirectory<object>(1_000, 20);
  assert.equal(await directory.admit(OFFICE), true);
  assert.equal(await directory.admit(OFFICE), true);
});

test("a room that never finishes opening gives a refusal instead of an endless wait", async () => {
  const directory = new OfficeRoomDirectory<object>(30, 1_000);
  await directory.admit(OFFICE);
  directory.begin(OFFICE, {});
  assert.equal(await directory.admit(OFFICE), false);
});

test("an answer that arrives after the room was closed does not open it any more", async () => {
  const directory = new OfficeRoomDirectory<object>();
  const late = {};
  directory.begin(OFFICE, late);
  assert.equal(await directory.whileOpening(OFFICE, late, Promise.resolve("map")), "map");
  directory.closed(late);
  await assert.rejects(directory.whileOpening(OFFICE, late, Promise.resolve("map")), { code: OFFICE_JOIN_REFUSAL.starting }, "nobody else came");
  const next = {};
  directory.begin(OFFICE, next);
  await assert.rejects(directory.whileOpening(OFFICE, late, Promise.resolve("map")), { code: OFFICE_JOIN_REFUSAL.starting }, "somebody opened another room");
  assert.equal(await directory.whileOpening(OFFICE, next, Promise.resolve("map")), "map");
});
