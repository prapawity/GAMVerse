import assert from "node:assert/strict";
import test from "node:test";
import { CAMERA } from "@gammyverse/shared";
import { cameraReducer, createCameraState, type CameraState } from "../camera/cameraState";
import { largestScale, restingScale } from "../map2d/map2dPixels";
import { zoomEvent, type ZoomStep } from "./mapControls";

const START_M = CAMERA.minZoom + CAMERA.zoomStep, MAX_M = START_M + 2 * CAMERA.zoomStep;
const map2d = (pxPerM: number): CameraState => ({ ...createCameraState(true, true, "2d"), map2dScalePxPerM: pxPerM });
/** Where a press leads on the 2D map, or null when it changes nothing. */
const press = (pxPerM: number, dpr: number, step: ZoomStep) => {
  const event = zoomEvent(map2d(pxPerM), step, MAX_M, dpr);
  return event?.type === "map2d-scale" ? event.pxPerM : null;
};

test("nearer leads from one sharp zoom of the 2D map to the next and ends at the largest one of the screen", () => {
  for (const [dpr, steps] of [[1, [128, 160]], [1.25, [128, 153.6]], [1.5, [128, 448 / 3]], [2, [128, 160]]] as const) {
    const seen: number[] = [];
    for (let at = press(restingScale({ pxPerM: 96, dpr }), dpr, 1); at !== null && seen.length < 9; at = press(at, dpr, 1)) seen.push(at);
    assert.deepEqual(seen.map((value) => value.toFixed(3)), steps.map((value) => value.toFixed(3)), `ratio ${dpr}`);
    assert.equal(press(largestScale(dpr), dpr, 1), null);
  }
});

test("further away ends when the whole campus is on the screen", () => {
  assert.equal(press(6, 1, -1), null);
  assert.equal(press(7, 1, -1), 6);
  assert.equal(press(32, 1, -1), 25.6);
});

test("in 3D a press moves the camera one step and stops at its limits", () => {
  const near = { ...createCameraState(true), distanceM: START_M };
  assert.deepEqual(zoomEvent(near, 1, MAX_M, 1), { type: "distance", distanceM: START_M - CAMERA.zoomStep, maxDistanceM: MAX_M });
  assert.deepEqual(zoomEvent(near, -1, MAX_M, 1), { type: "distance", distanceM: START_M + CAMERA.zoomStep, maxDistanceM: MAX_M });
  assert.equal(zoomEvent({ ...near, distanceM: MAX_M }, -1, MAX_M, 1), null);
  assert.equal(zoomEvent({ ...near, distanceM: CAMERA.minZoom }, 1, MAX_M, 1), null);
});

test("through the own eyes the camera does not move", () => {
  assert.equal(zoomEvent(cameraReducer(createCameraState(true), { type: "toggle-fpp" }), 1, MAX_M, 1), null);
});
