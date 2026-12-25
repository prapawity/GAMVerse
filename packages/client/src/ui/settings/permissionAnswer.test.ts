import assert from "node:assert/strict";
import test from "node:test";
import { permissionWord, refusedAnswer } from "./permissionAnswer";

test("a refused mic says how to allow it, a closed choice of screens does not sound like a fault", () => {
  assert.deepEqual(refusedAnswer("microphone", "NotAllowedError"), { say: "set.blockedHelp", now: "denied" });
  assert.deepEqual(refusedAnswer("camera", "SecurityError"), { say: "set.blockedHelp", now: "denied" });
  assert.deepEqual(refusedAnswer("camera", "NotFoundError"), { say: "settings.noDevice" });
  assert.deepEqual(refusedAnswer("screen", "NotAllowedError"), { say: "set.shareStopped" });
  assert.deepEqual(refusedAnswer("screen", "NotSupportedError"), { say: "set.cannot" });
  assert.deepEqual(refusedAnswer("microphone", ""), { say: "set.notChecked" });
});
test("what the browser does not tell counts as not asked yet", () => {
  assert.deepEqual((["granted", "denied", "prompt", "unknown"] as const).map(permissionWord), ["set.allowed", "set.blocked", "set.notAsked", "set.notAsked"]);
});
