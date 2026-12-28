import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { BUFFER_KEPT_MS, IdleDrawingBuffer } from "./idleDrawingBuffer";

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
