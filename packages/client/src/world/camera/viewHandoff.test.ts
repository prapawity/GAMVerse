import test from "node:test";
import assert from "node:assert/strict";
import { MAP2D_SCREEN_YAW_RAD } from "../map2d/constants";
import { cameraReducer, createCameraState } from "./cameraState";
import { LOOK_TARGET_HEIGHT_M } from "./constants";
import { editOnMap, editorFocus, viewYawRad } from "./viewHandoff";

test("the first 3D or eye-level choice has the same heading before and after arrival on the flat map", () => {
  const initial = createCameraState(true, true, "2d");
  for (const state of [initial, cameraReducer(initial, { type: "avatar-ready" })]) {
    assert.equal(viewYawRad(state.view, "3d", Math.atan2(8.5, 12.5)), MAP2D_SCREEN_YAW_RAD);
  }
  assert.equal(viewYawRad("3d", "2d", 1.7), MAP2D_SCREEN_YAW_RAD);
  assert.equal(viewYawRad("3d", "3d", 1.7), 1.7, "keep manual rotation between 3D views");
});

test("furnishing in 2D keeps its map centre but the 3D editor first takes the focus from the live player", () => {
  const flat = cameraReducer(createCameraState(true, true, "2d"), { type: "avatar-ready" });
  const scene = cameraReducer(flat, { type: "set-view", view: "3d" });
  assert.deepEqual(editOnMap(flat, true), { type: "edit", active: true });
  assert.equal(editOnMap(scene, true), null, "do not drop follow before the 3D frame sees it");
  const person = { x: 9.25, z: 235.5 }, centre = { x: 100, y: 0, z: 125 };
  assert.deepEqual(editorFocus(scene.following, undefined, person, centre), { ...person, y: LOOK_TARGET_HEIGHT_M });
  assert.deepEqual(editorFocus(true, { ...person, x: 10, y: 1 }, person, centre), { x: 10, y: 1 + LOOK_TARGET_HEIGHT_M, z: person.z });
  assert.equal(editorFocus(true, undefined, undefined, centre), centre);
  assert.equal(editorFocus(false, undefined, person, centre), null, "a person who panned keeps that focus");
});
