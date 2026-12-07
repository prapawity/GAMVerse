export const MAP2D_REFERENCE_SCALE_PX_PER_M = 60;
/** Gather-like framing at a whole-number scale (2 × the 32 px art grid), so pixel art stays crisp; a person is ~one tile wide. */
export const MAP2D_DEFAULT_SCALE_PX_PER_M = 64;
/** The zoom readout is scale / reference; 2D zoom spans 10 %–130 % of it. */
export const MAP2D_MIN_SCALE_PX_PER_M = MAP2D_REFERENCE_SCALE_PX_PER_M * 0.1;
export const MAP2D_MAX_SCALE_PX_PER_M = MAP2D_REFERENCE_SCALE_PX_PER_M * 1.3;
export const MAP2D_DRAG_THRESHOLD_PX = 5;
export const MAP2D_PICK_RADIUS_PX = 18;
export const MAP2D_SCREEN_YAW_RAD = 0;
export const MAP2D_ZOOM_WHEEL_FACTOR_PER_PX = 0.001;
/** Chrome and Safari report a trackpad pinch as ctrl+wheel with deltaY = -100·ln(scale), so this factor
 * makes the map scale exactly with the fingers. */
export const MAP2D_PINCH_FACTOR_PER_PX = 0.01;
export const MAP2D_AVATAR_RADIUS_PX = 9;
export const MAP2D_NAME_OFFSET_PX = 19;
export const MAP2D_FONT_PX = 11;
export const MAP2D_SCALE_BUCKETS_PER_UNIT = 4;
export const MAP2D_BITMAP_MAX_EDGE_PX = 4096;
export const LOCATE_PULSE_MS = 3000;
export const MAP2D_VIEW_STORAGE_KEY = "gammyverse.camera.view";
export const MAP2D_TOGGLE_KEY_CODE = "KeyN";
export const MAP2D_COLORS = {
  outside: "#070b1a",
  floor: "#f7f8f4",
  road: "#98a8a6",
  zone: "#e2e8e3",
  wall: "#23495a",
  door: "#e4bc70",
  prop: "#a2b2ad",
  local: "#159bb4",
  avatar: "#51647c",
  text: "#183b4b",
  speaking: "#42c87b",
  white: "#ffffff",
};
