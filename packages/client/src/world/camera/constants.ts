export const TPP_FOV_DEG = 38;
/** Up and down; on a wide screen this is about 85 degrees from left to right, calm enough for people who get dizzy. */
export const FPP_FOV_DEG = 60;
export const FPP_EYE_HEIGHT_M = 1.3;
/** Hands and walls come this close to the eyes. */
export const FPP_NEAR_M = 0.08;
export const LOOK_TARGET_HEIGHT_M = 0.95;
export const SHOULDER_OFFSET_M = 0.68;
export const SHOULDER_LOOK_RATIO = 0.55;
export const POSITION_RETAINED_PER_FRAME = 0.92;
export const SMOOTHING_REFERENCE_FPS = 60;
export const TPP_ELEVATION_MIN_DEG = 8;
export const TPP_ELEVATION_MAX_DEG = 68;
export const FPP_PITCH_LIMIT_DEG = 75;
export const FPP_INITIAL_PITCH_DEG = 0;
/** Entering an office (and Locate) frames the character from 15 m in 3D, the closest TPP zoom. */
export const LIVE_OFFICE_FOCUS_DISTANCE_M = 15;
const TPP_DEFAULT_RISE_M = 1.5;
const TPP_DEFAULT_RUN_M = 5.2;
export const DEFAULT_TPP_ELEVATION_RAD = Math.atan2(TPP_DEFAULT_RISE_M, TPP_DEFAULT_RUN_M);
export const DEFAULT_CAMPUS_ELEVATION_DEG = 42;
export const FOLLOW_FACING_RESPONSE_PER_SECOND = 10;
export const CAMPUS_3D_DISTANCE_LIMIT_RATIO = 0.25;
export const CAMPUS_MIN_ZOOM_RATIO = 0.025;
export const CAMPUS_MAX_ZOOM_RATIO = 1;
export const CAMERA_ZOOM_BUTTON_RATIO = 1.25;
export const CAMERA_PAN_DRAG_SENSITIVITY = 2;
export const CAMERA_WHEEL_SENSITIVITY_PER_PIXEL = 0.001;
export const CAMERA_NEAR_MAX_M = 0.1;
export const CAMERA_NEAR_DISTANCE_RATIO = 1 / 100;
// Far-away orbit cameras raise the near plane so far:near stays small enough that coplanar ground and road meshes do not z-fight.
export const CAMERA_NEAR_CEILING_M = 8;
export const CAMERA_FAR_MIN_M = 7_000;
export const CAMERA_FAR_DISTANCE_RATIO = 2;
export const CAMPUS_FIT_TANGENT_RATIO = 0.84;
export const CAMPUS_FIT_MIN_ASPECT_RATIO = 0.35;
export const CAMPUS_FIT_PADDING_M = 5;
export const FPP_POINTER_SENSITIVITY_RAD_PER_PIXEL = 0.0022;
export const CAMPUS_BOUNDARY_WALL_HEIGHT_M = 1.35;
export const MAP_EDIT_PAN_SPEED_M_PER_SEC = 18;
export const MIN_CAMERA_VIEWPORT_HEIGHT_PIXEL = 1;
export const CAMERA_FORWARD_KEY_CODES = ["KeyW", "ArrowUp"] as const;
export const CAMERA_BACKWARD_KEY_CODES = ["KeyS", "ArrowDown"] as const;
export const CAMERA_RIGHT_KEY_CODES = ["KeyD", "ArrowRight"] as const;
export const CAMERA_LEFT_KEY_CODES = ["KeyA", "ArrowLeft"] as const;
export const CAMERA_MOVEMENT_KEY_CODES = [...CAMERA_FORWARD_KEY_CODES, ...CAMERA_BACKWARD_KEY_CODES, ...CAMERA_RIGHT_KEY_CODES, ...CAMERA_LEFT_KEY_CODES] as const;
