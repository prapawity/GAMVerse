import assert from "node:assert/strict";
import test from "node:test";
import { mediaControlError } from "./mediaControlError";

const FOREIGN = "Text of the browser";
/** What LiveKit throws: a plain error with a number. */
const liveKitError = Object.assign(new Error("publishing rejected as engine not connected within timeout"), { name: "PublishTrackError", code: 13, status: 408 });

test("every media failure has our own sentence that says what to do, and keeps the cause for the log", () => {
  const causes = [...["OverconstrainedError", "NotFoundError", "NotReadableError", "NotAllowedError", "AbortError", "InvalidStateError"].map((name) => new DOMException(FOREIGN, name)), liveKitError, new Error("Device disconnected"), new TypeError("x is undefined"), new Error(""), "text", undefined];
  for (const cause of causes) for (const source of ["microphone", "camera", "screen_share", undefined] as const) {
    const error = mediaControlError(cause, source), what = `${String(cause)} ${source}: "${error.message}"`;
    assert.match(error.message, /\b(try again|Try again)\b/, what);
    if (cause instanceof Error && cause.message) assert.ok(!error.message.includes(cause.message), what);
    assert.equal(error.cause, cause, what);
  }
});

test("a screen that cannot be shared is not called a cancelled one", () => {
  assert.match(mediaControlError(new DOMException("Permission denied", "NotAllowedError"), "screen_share").message, /cancelled or denied/);
  for (const name of ["NotReadableError", "AbortError", "NotFoundError"]) assert.match(mediaControlError(new DOMException("Could not start video source", name), "screen_share").message, /could not be shared.*another window or screen/, name);
});
