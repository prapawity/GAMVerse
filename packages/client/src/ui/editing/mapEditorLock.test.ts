import assert from "node:assert/strict";
import test from "node:test";
import { MapEditorLock } from "./mapEditorLock.js";
const room = () => { const sends: unknown[] = []; return { sends, send: (...args: unknown[]) => { sends.push(args); } }; };

test("an obsolete read releases its granting room once, without releasing a newer grant in that room", () => {
  const office = room(), lock = new MapEditorLock();
  const old = lock.grant(office), latest = lock.grant(office);
  lock.release(old);
  assert.equal(office.sends.length, 0);
  assert.equal(lock.current(latest), true);
  lock.release(latest); lock.release(latest);
  assert.deepEqual(office.sends, [["map-edit-lock", { active: false }]]);
});
test("an old office read can release only its own room", () => {
  const first = room(), second = room(), lock = new MapEditorLock();
  const old = lock.grant(first), latest = lock.grant(second);
  lock.release(old);
  assert.equal(first.sends.length, 1);
  assert.equal(second.sends.length, 0);
  assert.equal(lock.current(latest), true);
});

test("closing an old stored-work offer cannot release a newer pending read's grant", () => {
  const office = room(), lock = new MapEditorLock();
  const offer = lock.grant(office); lock.own(offer);
  const pending = lock.grant(office);
  lock.releaseEditor();
  assert.equal(office.sends.length, 0);
  assert.equal(lock.current(pending), true);
  lock.own(pending); lock.releaseEditor();
  assert.equal(office.sends.length, 1);
});

test("releasing a departed room never interrupts retaining or closing work", () => {
  const lock = new MapEditorLock(), lease = lock.grant({ send: () => { throw new Error("Room left"); } });
  lock.own(lease);
  assert.doesNotThrow(() => lock.releaseEditor());
  assert.equal(lock.capture(), null);
});

test("an HTTP-discovered layout can keep its fresh read grant until it becomes the editor", () => {
  const office = room(), lock = new MapEditorLock(), lease = lock.grant(office);
  // Only realtime invalidation calls releasePending; accepting the same HTTP read keeps its lease.
  lock.own(lease);
  lock.releasePending();
  assert.equal(lock.current(lease), true);
  assert.equal(office.sends.length, 0);
});

test("leaving a room invalidates its pending read without releasing a newer room's grant", () => {
  const first = room(), second = room(), lock = new MapEditorLock();
  const pending = lock.grant(first);
  lock.left(first);
  assert.equal(lock.current(pending), false);
  assert.equal(lock.capture(), null);
  const newGrant = lock.grant(second); lock.own(newGrant);
  lock.left(first);
  assert.equal(lock.current(newGrant), true);
  assert.equal(first.sends.length + second.sends.length, 0);
});
