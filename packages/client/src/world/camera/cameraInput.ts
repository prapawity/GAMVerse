import { CAMERA } from "@gammyverse/shared";
import type { Vector3 } from "three";
import { clamp, degToRad } from "./cameraMath";
import type { CameraEvent, CameraState } from "./cameraState";
import { CAMERA_BACKWARD_KEY_CODES, CAMERA_FORWARD_KEY_CODES, CAMERA_LEFT_KEY_CODES, CAMERA_MOVEMENT_KEY_CODES, CAMERA_RIGHT_KEY_CODES, CAMERA_WHEEL_SENSITIVITY_PER_PIXEL, FPP_PITCH_LIMIT_DEG, MAP_EDIT_PAN_SPEED_M_PER_SEC, MIN_CAMERA_VIEWPORT_HEIGHT_PIXEL } from "./constants";

export function rotateFirstPersonAim(yawRad: number, pitchRad: number, deltaXPixel: number, deltaYPixel: number, sensitivityRadPerPixel: number) {
  const limitRad = degToRad(FPP_PITCH_LIMIT_DEG);
  return {
    yawRad: yawRad - deltaXPixel * sensitivityRadPerPixel,
    pitchRad: clamp(pitchRad - deltaYPixel * sensitivityRadPerPixel, -limitRad, limitRad),
  };
}

type CameraPanInput = {
  target: Vector3;
  yawRad: number;
  distanceM: number;
  fovDeg: number;
  viewportHeightPixel: number;
  deltaXPixel: number;
  deltaYPixel: number;
};

export function hasExceededCameraDragThreshold(startX: number, startY: number, x: number, y: number, thresholdPx: number): boolean {
  return Math.hypot(x - startX, y - startY) >= thresholdPx;
}

export function isCameraClickGesture(startX: number, startY: number, x: number, y: number, dragThresholdPx: number): boolean {
  return Math.hypot(x - startX, y - startY) < dragThresholdPx;
}

export type CampusMapPointerAction = "drag-map" | "select-player" | "automove" | "ignore";

export type CameraPointerGestureIdentity = { pointerId: number; button: number; cancelled: boolean };

/** A gesture belongs to the exact pointer and button that started it. */
export function isConflictingCameraPointerDown(gesture: CameraPointerGestureIdentity, pointerId: number, button: number): boolean {
  return gesture.pointerId !== pointerId || gesture.button !== button;
}

/** Only the matching button release may finish an active camera gesture. */
export function canFinishCameraPointerGesture(
  gesture: CameraPointerGestureIdentity,
  pointerId: number,
  button: number,
  buttonsStillDown: number,
): boolean {
  return !gesture.cancelled && gesture.pointerId === pointerId && gesture.button === button && buttonsStillDown === 0;
}

export function classifyCampusMapPointerAction(button: number, movementPx: number, dragThresholdPx: number, playerSessionId: string | null): CampusMapPointerAction {
  if (button !== 0) return "ignore";
  if (movementPx >= dragThresholdPx) return "drag-map";
  return playerSessionId ? "select-player" : "automove";
}

/** Who was pressed: a name lies on top of everything, so it comes before the nearest body. The own name is no target. */
export function pressedPerson(named: string | null, localId: string | null | undefined, bodies: readonly { id: string; x: number; y: number }[], x: number, y: number, reachPx: number): string | null {
  return named && named !== localId ? named : findClosestScreenTarget(bodies, x, y, reachPx);
}

export function findClosestScreenTarget<T extends { id: string; x: number; y: number }>(targets: readonly T[], x: number, y: number, maxDistancePx: number): string | null {
  let closestId: string | null = null;
  let closestDistance = maxDistancePx;
  for (const target of targets) {
    const distance = Math.hypot(x - target.x, y - target.y);
    if (distance < closestDistance) {
      closestDistance = distance;
      closestId = target.id;
    }
  }
  return closestId;
}

export function panCameraTarget(input: CameraPanInput): Vector3 {
  const { target, yawRad, distanceM, fovDeg, viewportHeightPixel, deltaXPixel, deltaYPixel } = input;
  const worldMPerPixel = 2 * distanceM * Math.tan(degToRad(fovDeg / 2)) / Math.max(viewportHeightPixel, MIN_CAMERA_VIEWPORT_HEIGHT_PIXEL);
  return target.clone().set(
    target.x + (-Math.cos(yawRad) * deltaXPixel - Math.sin(yawRad) * deltaYPixel) * worldMPerPixel,
    target.y,
    target.z + (Math.sin(yawRad) * deltaXPixel - Math.cos(yawRad) * deltaYPixel) * worldMPerPixel,
  );
}

export function cameraPanDistanceM(state: CameraState, campusFitDistanceM: number): number {
  return state.campus && (state.mode === "map2d" || state.editing)
    ? campusFitDistanceM * state.zoomRatio
    : state.distanceM;
}

/** Chrome/Safari report a trackpad pinch as ctrl+wheel with deltaY = -100·ln(scale); this makes zoom follow the fingers. */
export const CAMERA_PINCH_SENSITIVITY_PER_PIXEL = 0.01;

/**
 * Where the camera target moves so the ground point under the cursor stays put while the view zooms by `factor`
 * (new distance / old distance). The camera is a homothety about that point: T' = P + (T - P)·factor.
 */
export function zoomAnchorTarget(target: { x: number; z: number }, anchor: { x: number; z: number }, factor: number): { x: number; z: number } {
  return { x: anchor.x + (target.x - anchor.x) * factor, z: anchor.z + (target.z - anchor.z) * factor };
}

export function cameraWheelEvent(state: CameraState, deltaYPixel: number, maxDistanceM: number = CAMERA.maxZoom, pinch = false): CameraEvent {
  if (state.campus && (state.mode === "tpp" || state.mode === "free" && !state.editing) && state.arrival === "ready") {
    const distanceM = state.distanceM + Math.sign(deltaYPixel) * CAMERA.zoomStep;
    return { type: "distance", distanceM, maxDistanceM };
  }
  if (state.campus) {
    const ratio = state.zoomRatio * Math.exp(deltaYPixel * (pinch ? CAMERA_PINCH_SENSITIVITY_PER_PIXEL : CAMERA_WHEEL_SENSITIVITY_PER_PIXEL));
    return { type: "zoom", ratio };
  }
  return { type: "distance", distanceM: state.distanceM + Math.sign(deltaYPixel) * CAMERA.zoomStep };
}

function anyKeyPressed(keys: ReadonlySet<string>, codes: readonly string[]): boolean {
  return codes.some((code) => keys.has(code));
}

export function hasCameraMovement(keys: ReadonlySet<string>): boolean {
  return anyKeyPressed(keys, CAMERA_MOVEMENT_KEY_CODES);
}

function keyboardPanDirection(keys: ReadonlySet<string>) {
  const right = Number(anyKeyPressed(keys, CAMERA_RIGHT_KEY_CODES)) - Number(anyKeyPressed(keys, CAMERA_LEFT_KEY_CODES));
  const forward = Number(anyKeyPressed(keys, CAMERA_FORWARD_KEY_CODES)) - Number(anyKeyPressed(keys, CAMERA_BACKWARD_KEY_CODES));
  return { right, forward, magnitude: Math.hypot(right, forward) };
}

export function panEditorCamera(target: Vector3, keys: ReadonlySet<string>, yawRad: number, deltaSec: number, widthM: number, depthM: number): Vector3 {
  const { right, forward, magnitude } = keyboardPanDirection(keys);
  if (magnitude === 0) return target.clone();
  const stepM = MAP_EDIT_PAN_SPEED_M_PER_SEC * deltaSec / magnitude;
  return target.clone().set(
    clamp(target.x + (right * Math.cos(yawRad) - forward * Math.sin(yawRad)) * stepM, 0, widthM),
    target.y,
    clamp(target.z + (-right * Math.sin(yawRad) - forward * Math.cos(yawRad)) * stepM, 0, depthM),
  );
}

export function cameraZoomButtonEvent(state: CameraState, factor: number): CameraEvent {
  return state.view === "2d" ? { type: "map2d-scale", pxPerM: state.map2dScalePxPerM * factor } : { type: "zoom", ratio: state.zoomRatio / factor };
}

/** Radians of yaw per pixel of sideways two-finger scroll. */
export const TRACKPAD_ROTATE_RAD_PER_PX = 0.006;

/**
 * How a wheel event drives the 3D camera. Two fingers sideways on a trackpad rotate it (mouse wheels never scroll
 * sideways, so mice keep zooming); a pinch (the browser adds ctrlKey) and up/down scrolling zoom.
 */
export function wheelGesture(event: { deltaX: number; deltaY: number; ctrlKey: boolean }): "rotate" | "zoom" {
  return !event.ctrlKey && Math.abs(event.deltaX) > Math.abs(event.deltaY) ? "rotate" : "zoom";
}
