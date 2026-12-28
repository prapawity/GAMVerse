import { CAMERA, roomPropDefinition, type RoomLayout } from "@gammyverse/shared";
import type { FreeBox } from "../controls/freeMiddle";

const CONTENT_MARGIN_RATIO = 1.12;
const EXTRA_ZOOM_OUT_RATIO = 1.8;
const MIN_OCCUPIED_SPAN_M = 48;
const cache = new WeakMap<RoomLayout, { width: number; depth: number }>();
/** Unused terrain and planted scenery do not determine how far a camera can retreat. */
export function occupiedMapSize(layout: RoomLayout | null | undefined, fallback: { width: number; depth: number }) {
  if (!layout) return fallback;
  const cached = cache.get(layout);
  if (cached) return cached;
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  const add = (x: number, z: number, width: number, depth: number) => {
    left = Math.min(left, x - width / 2); right = Math.max(right, x + width / 2);
    top = Math.min(top, z - depth / 2); bottom = Math.max(bottom, z + depth / 2);
  };
  for (const zone of layout.zones) add(zone.x, zone.z, zone.width, zone.depth);
  for (const wall of layout.walls) add(wall.x, wall.z, wall.axis === "horizontal" ? wall.length : wall.thickness, wall.axis === "vertical" ? wall.length : wall.thickness);
  for (const prop of layout.props) {
    const definition = roomPropDefinition(prop.asset);
    if (!definition || /tree|plant|flower|grass|rock|terrain|road|floor|path|hedge|bush/i.test(`${prop.asset} ${definition.group}`)) continue;
    const width = prop.width ?? definition.width, depth = prop.depth ?? definition.depth;
    const sine = Math.abs(Math.sin(prop.rotation ?? 0)), cosine = Math.abs(Math.cos(prop.rotation ?? 0));
    add(prop.x, prop.z, width * cosine + depth * sine, width * sine + depth * cosine);
  }
  const hasContent = Number.isFinite(left);
  if (hasContent && layout.spawnPoint) add(layout.spawnPoint.x, layout.spawnPoint.z, 1, 1);
  const size = hasContent ? { width: Math.max(MIN_OCCUPIED_SPAN_M, right - left), depth: Math.max(MIN_OCCUPIED_SPAN_M, bottom - top) } : fallback;
  cache.set(layout, size);
  return size;
}

export function usableViewport(widthPx: number, heightPx: number, free?: FreeBox | null) {
  return { width: Math.max(1, free ? Math.min(widthPx, free.right) - Math.max(0, free.left) : widthPx), depth: Math.max(1, free ? Math.min(heightPx, free.bottom) - Math.max(0, free.top) : heightPx) };
}
/** Cover the available screen, allowing the long map axis to be explored by panning. */
export function minimumMapScale(size: { width: number; depth: number }, viewport: { width: number; depth: number }) {
  return Math.max(viewport.width / size.width, viewport.depth / size.depth) / CONTENT_MARGIN_RATIO / EXTRA_ZOOM_OUT_RATIO;
}

/** Perspective cover distance in computeCameraPose's distance units, including near/far corner depth. */
export function maximumOrbitDistance(size: { width: number; depth: number }, aspect: number, yaw: number, elevation: number, fovDeg: number) {
  const verticalTangent = Math.tan(fovDeg * Math.PI / 360), horizontalTangent = verticalTangent * Math.max(0.1, aspect);
  const run = Math.cos(elevation), rise = Math.tan(elevation), length = Math.hypot(run, rise);
  const sinElevation = rise / length, cosElevation = run / length;
  let horizontal = 0, vertical = 0;
  for (const x of [-size.width / 2, size.width / 2]) for (const z of [-size.depth / 2, size.depth / 2]) {
    const along = Math.sin(yaw) * x + Math.cos(yaw) * z;
    const across = Math.cos(yaw) * x - Math.sin(yaw) * z;
    const toward = along * cosElevation;
    horizontal = Math.max(horizontal, toward + Math.abs(across) / horizontalTangent);
    vertical = Math.max(vertical, toward + Math.abs(along * sinElevation) / verticalTangent);
  }
  return Math.max(CAMERA.minZoom, Math.min(horizontal, vertical) * CONTENT_MARGIN_RATIO * EXTRA_ZOOM_OUT_RATIO / length);
}

/** Use the short occupied span at every heading so rotating never changes the chosen zoom. */
export function orbitZoomLimit(size: { width: number; depth: number }, viewport: { width: number; depth: number }, elevation: number, fovDeg: number) {
  const side = Math.min(size.width, size.depth);
  return maximumOrbitDistance({ width: side, depth: side }, viewport.width / viewport.depth, 0, elevation, fovDeg);
}
