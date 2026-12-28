/** A north-up local map. +X is east and +Z is south, matching the server. */
export const MINIMAP_LOCAL_SPAN_M = 72;
export function miniMapLocalView(own: { x: number; z: number }) {
  return { x: own.x - MINIMAP_LOCAL_SPAN_M / 2, z: own.z - MINIMAP_LOCAL_SPAN_M / 2, width: MINIMAP_LOCAL_SPAN_M, depth: MINIMAP_LOCAL_SPAN_M };
}
/** The SVG arrow points north before rotation. Server yaw0 points south. */
export const miniMapHeadingDeg = (rotationRad: number, cameraYawRad = 0) => 180 - (rotationRad - cameraYawRad) * 180 / Math.PI;
export const miniMapRotationDeg = (cameraYawRad: number) => cameraYawRad * 180 / Math.PI;