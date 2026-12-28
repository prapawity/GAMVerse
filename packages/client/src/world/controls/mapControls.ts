import { cameraZoomButtonEvent } from "../camera/cameraInput";
import type { CameraEvent, CameraState } from "../camera/cameraState";
import { CAMERA_ZOOM_BUTTON_RATIO } from "../camera/constants";
import { distanceZoomButtons } from "../camera/distanceZoom";
import { restingScale } from "../map2d/map2dPixels";
import { clampMap2dScale } from "../map2d/map2dProjection";

export type MapViewName = "2d" | "3d" | "eyes";
/** 1 is nearer, -1 is further away. */
export type ZoomStep = 1 | -1;
/** What the buttons around the map ask of it. The map fills this in; whoever draws the buttons holds it. */
export interface MapControls {
  show(view: MapViewName): void;
  openToys(): void;
  zoom(step: ZoomStep): void;
  backToMe(): void;
  /** The 3D view turns with the own person. */
  stayBehindMe(on: boolean): void;
}
export interface OfficeMapControls extends MapControls {
  prepareEditor(): Promise<boolean>;
}
export const NO_MAP_CONTROLS: OfficeMapControls = { prepareEditor: async () => false, show() {}, openToys() {}, zoom() {}, backToMe() {}, stayBehindMe() {} };

/** What the map shows now, for the buttons around it. */
export interface MapLook { readonly view: "2d" | "3d"; readonly behindMe: boolean; /** false: this browser cannot draw 3D. */ readonly loading3d?: boolean; readonly has3d: boolean }

/** Each press on the 2D map leads straight to a zoom with sharp art. Null: nothing would change. Through the own eyes the view zooms by itself. */
export function zoomEvent(state: CameraState, step: ZoomStep, maxDistanceM: number, dpr: number): CameraEvent | null {
  const factor = step === 1 ? CAMERA_ZOOM_BUTTON_RATIO : 1 / CAMERA_ZOOM_BUTTON_RATIO;
  if (state.view === "2d") {
    const now = state.map2dScalePxPerM, next = clampMap2dScale(restingScale({ pxPerM: now * factor, dpr }, now), dpr);
    return step === 1 ? next > now ? { type: "map2d-scale", pxPerM: next } : null : next < now ? { type: "map2d-scale", pxPerM: next } : null;
  }
  if (state.mode === "tpp" || (state.mode === "free" && !state.editing)) {
    const [out, closer] = distanceZoomButtons(state.distanceM, maxDistanceM), button = step === 1 ? closer : out;
    return button.disabled ? null : { type: "distance", distanceM: button.distanceM, maxDistanceM };
  }
  return state.mode === "fpp" ? null : cameraZoomButtonEvent(state, factor);
}
