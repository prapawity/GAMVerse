import { VEHICLE_MODEL_LENGTH_M, VOXEL_ANIM } from "@gammyverse/shared";
import type { Box } from "./boxModelTypes";

const HALF_LENGTH_M = VEHICLE_MODEL_LENGTH_M / 2;
const HOVER_BASE_HEIGHT_M = 0.22;
const CYAN = "#6fe3ff", GLASS = "#5aa8e0", DARK = "#303847", WHITE = "#edf1ee";
const GLOW = VOXEL_ANIM.glow, BLINK = VOXEL_ANIM.blink, SPIN = VOXEL_ANIM.spin;

function navLights(widthM: number, zM: number, yM: number): Box[] {
  return [[-widthM / 2 + 0.04, yM, zM, 0.07, 0.04, 0.08, "#ff6b6b", BLINK],
    [widthM / 2 - 0.04, yM, zM, 0.07, 0.04, 0.08, "#8df5a0", BLINK]];
}

/** Hover altitude is part of each authored model; the existing ground movement remains authoritative. */
export const AERIAL_TRANSPORTER_BUILDERS: Readonly<Record<string, (widthM: number) => Box[]>> = {
  "transport-airplane": (w) => [
    [0, HOVER_BASE_HEIGHT_M, 0, 0.32, 0.05, 1.6, CYAN, GLOW],
    [0, 0.32, 0, 0.42, 0.27, 1.95, WHITE], [0, 0.35, HALF_LENGTH_M - 0.07, 0.28, 0.18, 0.14, "#e8742a"],
    [0, 0.59, 0.25, 0.34, 0.19, 0.65, GLASS], [0, 0.39, -0.05, w, 0.07, 0.43, "#e8742a"],
    [0, 0.46, -0.85, w * 0.6, 0.05, 0.23, WHITE], [0, 0.57, -0.85, 0.07, 0.27, 0.25, "#e8742a"],
    [-w * 0.28, 0.31, -0.05, 0.2, 0.13, 0.48, DARK], [w * 0.28, 0.31, -0.05, 0.2, 0.13, 0.48, DARK],
    ...navLights(w, -0.05, 0.47),
  ],
  "transport-helicopter": (w) => [
    [-0.29, HOVER_BASE_HEIGHT_M, 0.12, 0.07, 0.06, 1.15, DARK], [0.29, HOVER_BASE_HEIGHT_M, 0.12, 0.07, 0.06, 1.15, DARK],
    [0, 0.28, 0.18, 0.26, 0.04, 0.8, CYAN, GLOW], [0, 0.35, 0.25, 0.66, 0.4, 1.1, "#4aa36c"],
    [0, 0.49, 0.71, 0.53, 0.23, 0.24, GLASS], [0, 0.5, -0.61, 0.16, 0.16, 0.82, "#4aa36c"],
    [0, 0.65, -0.95, 0.07, 0.26, 0.18, "#4aa36c"], [0, 0.76, 0, 0.08, 0.16, 0.08, DARK],
    [0, 0.94, 0, w, 0.04, 0.08, DARK, SPIN], [0, 0.94, 0, 0.08, 0.04, w, DARK, SPIN],
    [0.07, 0.7, -0.95, 0.03, 0.05, 0.3, WHITE], [0.07, 0.6, -0.95, 0.03, 0.25, 0.05, WHITE],
    ...navLights(0.65, 0.3, 0.72),
  ],
  "transport-shuttle": (w) => [
    [0, HOVER_BASE_HEIGHT_M, 0, 0.7, 0.07, 1.6, CYAN, GLOW], [0, 0.31, 0, 0.76, 0.31, 1.9, WHITE],
    [0, 0.43, 0.88, 0.54, 0.12, 0.28, WHITE], [0, 0.61, 0.4, 0.58, 0.2, 0.65, GLASS],
    [0, 0.36, -0.32, w, 0.08, 0.7, "#3f74c9"], [0, 0.6, -0.78, 0.08, 0.28, 0.35, "#3f74c9"],
    [-0.23, 0.37, -0.99, 0.2, 0.17, 0.16, DARK], [0.23, 0.37, -0.99, 0.2, 0.17, 0.16, DARK],
    [-0.23, 0.4, -1.07, 0.14, 0.11, 0.03, CYAN, GLOW], [0.23, 0.4, -1.07, 0.14, 0.11, 0.03, CYAN, GLOW],
    ...navLights(w, -0.25, 0.45),
  ],
  "transport-starfighter": (w) => [
    [0, HOVER_BASE_HEIGHT_M, 0, 0.26, 0.04, 1.75, CYAN, GLOW], [0, 0.29, 0.12, 0.36, 0.2, 1.9, "#c25bd6"],
    [0, 0.49, 0.1, 0.29, 0.19, 0.65, GLASS], [0, 0.34, -0.15, w, 0.06, 0.38, "#c25bd6"],
    [-w / 2 + 0.09, 0.29, 0.08, 0.18, 0.19, 1.4, DARK], [w / 2 - 0.09, 0.29, 0.08, 0.18, 0.19, 1.4, DARK],
    [-w / 2 + 0.09, 0.33, -0.66, 0.12, 0.11, 0.08, CYAN, GLOW], [w / 2 - 0.09, 0.33, -0.66, 0.12, 0.11, 0.08, CYAN, GLOW],
    [0, 0.49, -0.78, 0.06, 0.17, 0.28, WHITE], ...navLights(w, 0.7, 0.4),
  ],
  "transport-airship": (w) => [
    [0, HOVER_BASE_HEIGHT_M, 0, 0.34, 0.06, 0.75, CYAN, GLOW], [0, 0.3, 0, 0.48, 0.24, 0.8, "#8a5a2b"],
    [0, 0.44, 0.35, 0.4, 0.11, 0.13, GLASS], [-0.18, 0.5, 0, 0.04, 0.16, 0.55, DARK], [0.18, 0.5, 0, 0.04, 0.16, 0.55, DARK],
    [0, 0.64, 0, w * 0.8, 0.39, 1.85, "#eac77c"], [0, 0.75, 0, w, 0.22, 1.55, "#eac77c"],
    [0, 1.03, 0, w * 0.6, 0.14, 1.55, WHITE], [0, 0.75, 0, w + 0.01, 0.07, 0.16, "#c25bd6"],
    [0, 0.8, -0.96, w * 0.66, 0.04, 0.25, WHITE], [0, 0.91, -0.9, 0.05, 0.28, 0.25, WHITE],
    ...navLights(w * 0.8, 0, 0.8),
  ],
};
