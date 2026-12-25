import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { computeCameraFrame } from "./cameraFrame";
import { cameraReducer, createCameraState, isBehindCharacterLocked } from "./cameraState";
import { CAMPUS_MAX_ZOOM_RATIO, CAMPUS_MIN_ZOOM_RATIO, DEFAULT_TPP_ELEVATION_RAD, LIVE_OFFICE_FOCUS_DISTANCE_M } from "./constants";

const FREE_ZOOM_RATIO = CAMPUS_MAX_ZOOM_RATIO / 2;
const CUSTOM_DISTANCE_M = 20;
const MAP_WIDTH_M = 200;
const MAP_DEPTH_M = 250;
const TEST_ASPECT_RATIO = 1.5;
const TEST_CAMPUS_FIT_DISTANCE_M = 300;
const CUSTOM_ELEVATION_RAD = Math.PI / 6;
const DOOR_STEP_M = 0.1;
const POSE_TOLERANCE_M = 1e-9;

function readyState() {
  return cameraReducer(createCameraState(true), { type: "avatar-ready" });
}

test("camera starts following the character without locking behind it", () => {
  const state = createCameraState(false);
  assert.equal(state.following, true);
  assert.equal(isBehindCharacterLocked(state), false);
  assert.equal(isBehindCharacterLocked(cameraReducer(state, { type: "set-camera-lock", locked: true })), true);
});

test("manual drag detaches; walking resumes TPP follow", () => {
  const free = cameraReducer(readyState(), { type: "manual-drag" });
  assert.equal(free.mode, "free");
  assert.equal(free.following, false);
  const walking = cameraReducer(free, { type: "walk-input" });
  assert.equal(walking.mode, "tpp");
  assert.equal(walking.following, true);
});

test("walking preserves FPP, followed map2d, and editing views", () => {
  const ready = readyState();
  const protectedStates = [
    cameraReducer(ready, { type: "toggle-fpp" }),
    cameraReducer(ready, { type: "toggle-2d" }),
    cameraReducer(ready, { type: "edit", active: true }),
  ];
  for (const state of protectedStates) assert.deepEqual(cameraReducer(state, { type: "walk-input" }), state);
});

test("leaving FPP gives the map back as it was: height, distance and zoom", () => {
  let map = readyState();
  for (const event of [{ type: "zoom", ratio: FREE_ZOOM_RATIO }, { type: "distance", distanceM: CUSTOM_DISTANCE_M }, { type: "elevation", radians: CUSTOM_ELEVATION_RAD }] as const) map = cameraReducer(map, event);
  let state = cameraReducer(map, { type: "toggle-fpp" });
  // A wheel or a drag meanwhile must not change the map unseen.
  for (const event of [{ type: "zoom", ratio: CAMPUS_MAX_ZOOM_RATIO }, { type: "distance", distanceM: LIVE_OFFICE_FOCUS_DISTANCE_M }, { type: "elevation", radians: DEFAULT_TPP_ELEVATION_RAD }] as const) assert.equal(cameraReducer(state, event), state, event.type);
  state = cameraReducer(state, { type: "toggle-fpp" });
  assert.equal(state.mode, "tpp");
  assert.equal(state.following, true);
  assert.deepEqual([state.distanceM, state.zoomRatio, state.elevationRad], [CUSTOM_DISTANCE_M, FREE_ZOOM_RATIO, CUSTOM_ELEVATION_RAD]);
});

test("zoom keeps followed, detached and first-person cameras in the selected 3D mode", () => {
  const ready = readyState();
  const states = [ready, cameraReducer(ready, { type: "manual-drag" }), cameraReducer(ready, { type: "toggle-fpp" })];
  for (const before of states) {
    for (const ratio of [CAMPUS_MAX_ZOOM_RATIO, CAMPUS_MIN_ZOOM_RATIO]) {
      const after = cameraReducer(before, { type: "zoom", ratio });
      assert.equal(after.view, "3d");
      assert.equal(after.mode, before.mode);
    }
  }
});

test("editing exits FPP, rejects FPP toggle, and does not auto-follow on exit", () => {
  const fpp = cameraReducer(readyState(), { type: "toggle-fpp" });
  const editing = cameraReducer(fpp, { type: "edit", active: true });
  assert.equal(editing.mode, "free");
  assert.equal(cameraReducer(editing, { type: "toggle-fpp" }), editing);
  const exited = cameraReducer(editing, { type: "edit", active: false });
  assert.equal(exited.mode, "free");
  assert.equal(exited.following, false);
});

test("room arrival resets FPP and awaits avatar alignment; editing arrival stays detached", () => {
  const fpp = cameraReducer(readyState(), { type: "toggle-fpp" });
  const arrival = cameraReducer(fpp, { type: "room-change", campus: false, alignBehind: true });
  assert.equal(arrival.mode, "tpp");
  assert.equal(arrival.arrival, "awaiting-avatar");
  assert.equal(arrival.campus, false);
  const editing = cameraReducer(arrival, { type: "edit", active: true });
  const ready = cameraReducer(editing, { type: "avatar-ready" });
  assert.equal(ready.mode, "free");
  assert.equal(ready.following, false);
});

test("room arrival while walking keeps the current yaw instead of aligning behind", () => {
  const walkingArrival = cameraReducer(readyState(), { type: "room-change", campus: false, alignBehind: false });
  assert.equal(walkingArrival.arrival, "awaiting-avatar");
  assert.equal(walkingArrival.alignBehind, false);
  assert.equal(cameraReducer(readyState(), { type: "room-change", campus: false, alignBehind: true }).alignBehind, true);
});

test("character focus preserves FPP instead of desynchronizing its mode", () => {
  const fpp = cameraReducer(readyState(), { type: "toggle-fpp" });
  assert.equal(cameraReducer(fpp, { type: "focus-character" }).mode, "fpp");
});

test("entering and leaving a media zone preserves zoom, elevation and the live camera frame", () => {
  const zoomed = cameraReducer(readyState(), { type: "zoom", ratio: FREE_ZOOM_RATIO });
  const before = cameraReducer(zoomed, { type: "elevation", radians: CUSTOM_ELEVATION_RAD });
  const input = { panTarget: new Vector3(), width: MAP_WIDTH_M, depth: MAP_DEPTH_M, aspect: TEST_ASPECT_RATIO, yaw: 0, pitch: 0, campusFitDistanceM: TEST_CAMPUS_FIT_DISTANCE_M };
  const initialFrame = computeCameraFrame({ ...input, state: before, localPosition: new Vector3() });
  let state = before;
  for (const z of [DOOR_STEP_M, 0]) {
    state = cameraReducer(state, { type: "room-change", campus: true, alignBehind: false, preserveFraming: true });
    assert.equal(state, before);
    assert.equal(state.arrival, "ready");
    const frame = computeCameraFrame({ ...input, state, localPosition: new Vector3(0, 0, z) });
    assert.equal(frame.pose.fov, initialFrame.pose.fov);
    assert.ok(Math.abs(frame.pose.position.distanceTo(frame.pose.lookAt) - initialFrame.pose.position.distanceTo(initialFrame.pose.lookAt)) < POSE_TOLERANCE_M);
  }
});

test("media-zone crossings preserve FPP, detached, 2D and editor views", () => {
  const ready = readyState();
  const states = [
    cameraReducer(ready, { type: "toggle-fpp" }),
    cameraReducer(ready, { type: "manual-drag" }),
    cameraReducer(ready, { type: "toggle-2d" }),
    cameraReducer(ready, { type: "edit", active: true }),
    createCameraState(true),
  ];
  for (const state of states) {
    assert.equal(cameraReducer(state, { type: "room-change", campus: true, alignBehind: true, preserveFraming: true }), state);
  }
});


test("explicit 2D survives arrival, ignores FPP toggle and 3D toggle resets overview", () => {
  const map = cameraReducer(readyState(), { type: "toggle-2d" });
  assert.equal(map.view, "2d");
  assert.equal(map.mode, "map2d");
  assert.equal(cameraReducer(cameraReducer(map, { type: "room-change", campus: false, alignBehind: false }), { type: "avatar-ready" }).mode, "map2d");
  const free = cameraReducer(map, { type: "manual-drag" });
  assert.equal(cameraReducer(free, { type: "walk-input" }).following, true);
  assert.equal(cameraReducer(map, { type: "edit", active: true }).mode, "map2d", "editing from the 2D map stays in 2D");
  const fpp = cameraReducer(readyState(), { type: "toggle-fpp" });
  assert.equal(cameraReducer(fpp, { type: "toggle-2d" }).mode, "map2d");
  const zoomed = cameraReducer(map, { type: "zoom", ratio: CAMPUS_MAX_ZOOM_RATIO });
  const three = cameraReducer(zoomed, { type: "toggle-2d" });
  assert.equal(three.view, "3d");
  assert.equal(three.mode, "tpp");
  assert.equal(three.zoomRatio, CAMPUS_MIN_ZOOM_RATIO);
});

test("set-view is idempotent across StrictMode restoration and Locate requests", () => {
  const fpp = cameraReducer(readyState(), { type: "toggle-fpp" });
  const first = cameraReducer(fpp, { type: "set-view", view: "2d" });
  assert.equal(first.view, "2d");
  assert.equal(first.mode, "map2d");
  assert.equal(cameraReducer(first, { type: "set-view", view: "2d" }), first);
  const third = cameraReducer(first, { type: "set-view", view: "3d" });
  assert.equal(third.view, "3d");
  assert.equal(third.mode, "tpp");
  assert.equal(cameraReducer(third, { type: "set-view", view: "3d" }), third);
});

test("only an explicit mode request changes a zoomed 3D view to 2D", () => {
  const zoomed = cameraReducer(readyState(), { type: "zoom", ratio: CAMPUS_MAX_ZOOM_RATIO });
  assert.equal(cameraReducer(zoomed, { type: "set-view", view: "3d" }), zoomed);
  const map = cameraReducer(zoomed, { type: "toggle-2d" });
  assert.equal(map.view, "2d");
  assert.equal(map.mode, "map2d");
  const zoomedMap = cameraReducer(map, { type: "zoom", ratio: CAMPUS_MIN_ZOOM_RATIO });
  assert.equal(zoomedMap.mode, "map2d");
  assert.equal(cameraReducer(zoomedMap, { type: "toggle-2d" }).mode, "tpp");
});

test("V preserves explicit 2D and can enter FPP from zoomed 3D", () => {
  const ready = readyState();
  const map = cameraReducer(ready, { type: "toggle-2d" });
  assert.equal(cameraReducer(map, { type: "toggle-fpp" }), map);
  const overview = cameraReducer(ready, { type: "zoom", ratio: CAMPUS_MAX_ZOOM_RATIO });
  assert.equal(cameraReducer(overview, { type: "toggle-fpp" }).mode, "fpp");
});

test("opening an editor keeps the current view", () => {
  const ready = cameraReducer(createCameraState(true), { type: "avatar-ready" });
  const in2d = cameraReducer(ready, { type: "set-view", view: "2d" });
  assert.equal(cameraReducer(in2d, { type: "edit", active: true }).mode, "map2d");
  assert.equal(cameraReducer(ready, { type: "edit", active: true }).mode, "free");
});

test("entering an office frames the character in 3D from 15 m", () => {
  const entered = cameraReducer(createCameraState(true), { type: "avatar-ready" });
  assert.equal(entered.view, "3d");
  assert.equal(entered.mode, "tpp");
  assert.equal(entered.distanceM, 15);
});
