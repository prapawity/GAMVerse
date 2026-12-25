import assert from "node:assert/strict";
import test from "node:test";
import { MEET_WORDS } from "@gammyverse/shared";
import { cameraStoppedLabel } from "../media/voiceSessionNotices";
import { deviceTrouble, meetNews, recordingNews, voiceNews } from "./englishNews";

test("an unknown sentence gives the plain one of its kind, never English in a Thai office", () => {
  assert.deepEqual(voiceNews("ERR_SOMETHING 42"), ["media.failed"]);
  assert.deepEqual(recordingNews("ERR_SOMETHING 42"), ["record.failed"]);
  assert.deepEqual(meetNews("ERR_SOMETHING 42"), ["meet.failed"]);
});

test("a problem of a device says which and why; other news is no problem of a device", () => {
  assert.deepEqual(deviceTrouble("Microphone access was denied. Allow it."), { device: "mic", why: "blocked" });
  assert.deepEqual(deviceTrouble("No camera was found on this computer."), { device: "camera", why: "missing" });
  assert.equal(deviceTrouble("Your microphone was muted by a colleague."), null);
});

test("the sentences of the office about a call are known, also with a name in them", () => {
  for (const [problem, sentence] of Object.entries(MEET_WORDS.problems)) if (["gone", "room-locked", "not-here"].includes(problem)) assert.notDeepEqual(meetNews(sentence.replace("{name}", "Ann")), ["meet.failed"], problem);
});

test("why the camera went off has its own sentence, and none speaks of a screen", () => {
  const said = (["target-changed", "left", "unavailable", "connection-lost"] as const).map((reason) => voiceNews(cameraStoppedLabel(reason))[0]);
  assert.deepEqual(said, ["media.cameraMovedOn", "media.cameraLeft", "media.cameraNotHere", "media.cameraLineLost"]);
});
