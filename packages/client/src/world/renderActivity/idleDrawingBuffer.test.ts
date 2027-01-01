import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { BUFFER_KEPT_MS, WARM_BUFFER_KEPT_MS, drawingBufferRetentionMs, IdleDrawingBuffer } from "./idleDrawingBuffer";

test("warm buffer retention is bounded by the physical drawing buffer memory estimate", () => {
  assert.equal(drawingBufferRetentionMs(1920, 1080), WARM_BUFFER_KEPT_MS);
  assert.equal(drawingBufferRetentionMs(3840, 2160), BUFFER_KEPT_MS);
});

test("a modest buffer stays warm longer without rendering while hidden", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const calls: string[] = [];
    const buffer = new IdleDrawingBuffer(() => calls.push("shrink"), () => calls.push("restore"), () => WARM_BUFFER_KEPT_MS);
    buffer.seen(false);
    mock.timers.tick(BUFFER_KEPT_MS);
    assert.deepEqual(calls, []);
    mock.timers.tick(WARM_BUFFER_KEPT_MS - BUFFER_KEPT_MS);
    assert.deepEqual(calls, ["shrink"]);
    buffer.seen(true);
    assert.deepEqual(calls, ["shrink", "restore"]);
    buffer.dispose();
  } finally { mock.timers.reset(); }
});

test("a scene out of sight gives its picture back after a while, once, and has it again when it is shown", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const done: string[] = [], buffer = new IdleDrawingBuffer(() => done.push("shrink"), () => done.push("restore"));
    buffer.seen(false); mock.timers.tick(BUFFER_KEPT_MS - 1); buffer.seen(true); mock.timers.tick(BUFFER_KEPT_MS);
    assert.deepEqual(done, [], "a short look into the flat map changes nothing");
    buffer.seen(false); buffer.seen(false); mock.timers.tick(BUFFER_KEPT_MS); buffer.seen(false); mock.timers.tick(BUFFER_KEPT_MS);
    assert.deepEqual(done, ["shrink"]);
    buffer.seen(true); buffer.seen(true);
    assert.deepEqual(done, ["shrink", "restore"]);
    buffer.seen(false); buffer.dispose(); mock.timers.tick(BUFFER_KEPT_MS);
    assert.deepEqual(done, ["shrink", "restore"], "nothing happens after the end of the scene");
  } finally { mock.timers.reset(); }
});
