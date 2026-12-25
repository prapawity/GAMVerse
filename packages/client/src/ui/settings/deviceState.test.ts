import assert from "node:assert/strict";
import test from "node:test";
import { deviceFault, deviceNews, emptyListWord, NO_FAULTS, soundWord } from "./deviceState";

const refused = Object.assign(new Error("no"), { name: "NotAllowedError" }), missing = Object.assign(new Error("no"), { name: "NotFoundError" }), used = Object.assign(new Error("no"), { name: "NotReadableError" });

test("the fault of the browser becomes one plain reason", () => {
  assert.deepEqual([refused, missing, used, new Error("strange")].map((cause) => deviceFault("mic", cause)), ["blocked", "missing", "inUse", "failed"]);
  assert.equal(deviceFault("camera", refused), "blocked");
});

test("both blocked: each device is named, and the way to allow it stands once", () => {
  assert.deepEqual(deviceNews({ mic: "blocked", camera: "blocked" }), { problems: ["mic.blockedHelp", "camera.blockedHelp"], help: "set.blockedHelp" });
});

test("only one blocked: only that one is named", () => {
  assert.deepEqual(deviceNews({ mic: "blocked", camera: null }), { problems: ["mic.blockedHelp"], help: "set.blockedHelp" });
  assert.deepEqual(deviceNews({ mic: null, camera: "blocked" }), { problems: ["camera.blockedHelp"], help: "set.blockedHelp" });
});

test("a missing or busy device is no matter of permission, and without a fault there is nothing to say", () => {
  assert.deepEqual(deviceNews({ mic: "missing", camera: "inUse" }), { problems: ["step.micMissing", "step.cameraInUse"], help: null });
  assert.deepEqual(deviceNews({ mic: "missing", camera: "blocked" }), { problems: ["step.micMissing", "camera.blockedHelp"], help: "set.blockedHelp" });
  assert.deepEqual(deviceNews(NO_FAULTS), { problems: [], help: null });
});

test("an empty list says 'nothing found' only when there is nothing", () => {
  const unnamed = [{ kind: "audioinput" }, { kind: "videoinput" }] as const;
  assert.equal(emptyListWord("audioinput", "blocked", []), "set.blocked");
  assert.equal(emptyListWord("audioinput", null, unnamed), "set.notAsked", "the browser hides the names until it was allowed");
  assert.equal(emptyListWord("videoinput", null, []), "settings.noDevice");
  assert.equal(emptyListWord("videoinput", "missing", unnamed), "settings.noDevice");
});

test("another speaker is only suggested where there is another one", () => {
  assert.deepEqual([soundWord(true, 2), soundWord(true, 1), soundWord(true, 0)], ["wayIn.soundPlayed", "wayIn.soundPlayedOne", "wayIn.soundPlayedOne"]);
  assert.deepEqual([soundWord(false, 2), soundWord(false, 0)], ["wayIn.soundFailed", "wayIn.soundFailedOne"]);
});
