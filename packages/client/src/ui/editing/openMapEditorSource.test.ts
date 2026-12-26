import assert from "node:assert/strict";
import test from "node:test";
import { MapEditorLock } from "./mapEditorLock.js";
import { openMapEditorSource } from "./openMapEditorSource.js";
const source = { layoutKind: "original" as const };
function setup() {
  const sent: unknown[] = [], opened: unknown[] = [], errors: unknown[] = [];
  const room = { send: (...args: unknown[]) => { sent.push(args); } }, lock = new MapEditorLock(), lease = lock.grant(room);
  let valid = true, resolve!: (value: typeof source) => void, reject!: (cause: unknown) => void;
  const read = new Promise<typeof source>((yes, no) => { resolve = yes; reject = no; });
  const pending = openMapEditorSource({ lock, lease, capture: () => 1, accept: () => valid, current: () => valid, read: () => read,
    opened: value => { opened.push(value); }, failed: error => { errors.push(error); } });
  return { sent, opened, errors, lock, room, pending, resolve, reject, invalidate: () => { valid = false; } };
}
test("a rejected or failed read after a layout switch releases the captured grant", async () => {
  for (const fails of [false, true]) {
    const work = setup(); work.invalidate();
    if (fails) work.reject(new Error("Map and props differ")); else work.resolve(source);
    await work.pending;
    assert.deepEqual(work.sent, [["map-edit-lock", { active: false }]]);
    assert.equal(work.opened.length, 0);
    assert.equal(work.errors.length, 0);
  }
});
test("an older read cannot open under or release a newer grant", async () => {
  const work = setup(), newer = work.lock.grant(work.room);
  work.resolve(source); await work.pending;
  assert.equal(work.lock.current(newer), true);
  assert.equal(work.sent.length, 0);
  assert.equal(work.opened.length, 0);
});
test("a normal read opens under its grant and retains ownership for the editor or stored-work offer", async () => {
  const work = setup(); work.resolve(source); await work.pending;
  assert.deepEqual(work.opened, [source]); assert.equal(work.sent.length, 0);
});

test("accepting a source that closes its grant cannot open an unlocked editor", async () => {
  const lock = new MapEditorLock(), room = { send: () => {} }, lease = lock.grant(room);
  let opened = false;
  await openMapEditorSource({ lock, lease, capture: () => 1, accept: () => { lock.release(lease); return true; }, current: () => true,
    read: async () => source, opened: () => { opened = true; }, failed: () => {} });
  assert.equal(opened, false);
});

test("a live scope switch releases a pending grant immediately without waiting for HTTP", async () => {
  const work = setup(); work.invalidate(); work.lock.releasePending();
  assert.deepEqual(work.sent, [["map-edit-lock", { active: false }]], "the HTTP promise is still pending");
  work.resolve(source); await work.pending;
  assert.equal(work.sent.length, 1);
  assert.equal(work.opened.length, 0);
});

test("a departed read cannot open or report errors over a reconnect grant", async () => {
  for (const failure of [false, true]) {
    const work = setup(); work.lock.left(work.room);
    const current = work.lock.grant({ send: () => {} });
    if (failure) work.reject(new Error("Old request timed out")); else work.resolve(source);
    await work.pending;
    assert.equal(work.opened.length, 0);
    assert.equal(work.errors.length, 0);
    assert.equal(work.lock.current(current), true);
  }
});
