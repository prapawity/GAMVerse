import { MAP2D_SCREEN_YAW_RAD } from "../map2d/constants";
import type { CameraState } from "./cameraState";
import { LOOK_TARGET_HEIGHT_M } from "./constants";

type Point = { x: number; y?: number; z: number };

/** The map faces north even when the avatar arrives before the new view or an eye-level request. */
export function viewYawRad(from: CameraState["view"], to: CameraState["view"], yawRad: number): number {
  return from === "2d" || to === "2d" ? MAP2D_SCREEN_YAW_RAD : yawRad;
}

/** The 3D renderer freezes its focus before it releases follow. The flat map keeps its own centre. */
export function editOnMap(state: CameraState, editing: boolean) {
  return state.view === "2d" && state.editing !== editing ? { type: "edit" as const, active: editing } : null;
}

/** A model can still be loading when the editor opens. A deliberately panned view keeps its existing position. */
export function editorFocus(
  following: boolean, avatar: Point | undefined, person: Point | undefined, previous: Required<Point>,
): Required<Point> | null {
  if (!following) return null;
  const target = avatar ?? person;
  return target ? { x: target.x, y: (target.y ?? 0) + LOOK_TARGET_HEIGHT_M, z: target.z } : previous;
}
