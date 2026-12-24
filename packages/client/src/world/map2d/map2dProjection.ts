import { ART_LIFT } from "@gammyverse/shared";
import {
  MAP2D_MIN_SCALE_PX_PER_M,
  MAP2D_MAX_SCALE_PX_PER_M,
  MAP2D_ZOOM_WHEEL_FACTOR_PER_PX,
  MAP2D_PINCH_FACTOR_PER_PX,
} from "./constants";

export type Map2dPoint = { x: number; z: number };
export type ScreenPoint = { x: number; y: number };
/** Projection uses CSS pixels. DPR affects canvas backing resolution only. */
export type Map2dProjection = {
  center: Map2dPoint;
  pxPerM: number;
  widthPx: number;
  heightPx: number;
  dpr: number;
};

/** How far a metre of height moves up the screen, compared with a metre of ground. The sprites are painted with it. */
export const MAP2D_VERTICAL_LIFT_RATIO = ART_LIFT;

const CAMPUS_OVERVIEW_MIN_FIT_SCALE = 0.6;
export function worldToScreen(
  projection: Map2dProjection,
  point: Map2dPoint,
  elevationM = 0,
): ScreenPoint {
  return {
    x:
      projection.widthPx / 2 +
      (point.x - projection.center.x) * projection.pxPerM,
    y:
      projection.heightPx / 2 +
      (point.z - projection.center.z) * projection.pxPerM - elevationM * MAP2D_VERTICAL_LIFT_RATIO * projection.pxPerM,
  };
}
export function screenToWorld(
  projection: Map2dProjection,
  point: ScreenPoint,
): Map2dPoint {
  return {
    x:
      projection.center.x +
      (point.x - projection.widthPx / 2) / projection.pxPerM,
    z:
      projection.center.z +
      (point.y - projection.heightPx / 2) / projection.pxPerM,
  };
}

export function fitMap2dProjection(
  widthM: number,
  depthM: number,
  widthPx: number,
  heightPx: number,
): Map2dProjection {
  return {
    center: { x: 0, z: 0 },
    pxPerM: Math.min(widthPx / widthM, heightPx / depthM),
    widthPx,
    heightPx,
    dpr: 1,
  };
}

/**
 * Convert the 3D campus overview's fit-relative zoom into the map canvas scale.
 * At the 3D-to-overview threshold the whole map fits; farther camera distance
 * progressively zooms the canvas map out by the same ratio.
 */
export function campusOverviewMapScalePxPerM(
  widthM: number,
  depthM: number,
  widthPx: number,
  heightPx: number,
  zoomRatio: number,
  overviewThresholdRatio: number,
): number {
  const fitPxPerM = Math.min(widthPx / widthM, heightPx / depthM);
  const zoomOutScale = overviewThresholdRatio / Math.max(overviewThresholdRatio, zoomRatio);
  return fitPxPerM * Math.max(CAMPUS_OVERVIEW_MIN_FIT_SCALE, zoomOutScale);
}

export function clampMap2dScale(pxPerM: number): number {
  return Math.min(
    MAP2D_MAX_SCALE_PX_PER_M,
    Math.max(MAP2D_MIN_SCALE_PX_PER_M, pxPerM),
  );
}

/** Wheel zoom: scrolling up (negative deltaY) zooms in. A pinch (ctrl+wheel) follows the fingers. Result is clamped. */
export function map2dWheelScale(pxPerM: number, deltaYPx: number, pinch = false): number {
  const factor = pinch ? MAP2D_PINCH_FACTOR_PER_PX : MAP2D_ZOOM_WHEEL_FACTOR_PER_PX;
  return clampMap2dScale(pxPerM * Math.exp(-deltaYPx * factor));
}
