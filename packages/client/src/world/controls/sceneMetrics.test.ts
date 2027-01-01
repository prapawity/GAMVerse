import assert from "node:assert/strict";
import test from "node:test";
import { beginSceneSwitch, cancelSceneSwitch, measureEditorPreparation, recordSceneFrame, recordScenePhase } from "./sceneMetrics";

test("the editor download is timed separately from the subsequent view switch", async () => {
  const name = "gamverse:3d:editor-preparation";
  assert.equal(await measureEditorPreparation(async () => true), true);
  beginSceneSwitch();
  assert.equal(performance.getEntriesByName(name).length, 1);
  cancelSceneSwitch();
  assert.equal(await measureEditorPreparation(async () => false), false);
  assert.equal(performance.getEntriesByName(name).length, 0);
});

test("3D timings stay bounded across warm switches and ignore cancelled frames", () => {
  const name = "gamverse:3d:first-frame";
  beginSceneSwitch(); recordScenePhase("code"); recordScenePhase("handoff"); recordSceneFrame();
  assert.equal(performance.getEntriesByName(name).length, 1);
  recordSceneFrame();
  assert.equal(performance.getEntriesByName(name).length, 1);
  beginSceneSwitch(); recordSceneFrame();
  assert.equal(performance.getEntriesByName(name).length, 1);
  beginSceneSwitch(); cancelSceneSwitch(); recordSceneFrame();
  assert.equal(performance.getEntriesByName(name).length, 0);
});
