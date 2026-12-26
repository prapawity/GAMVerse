import { PLAYER_HEIGHT_M, PLAYER_MIN_HEIGHT_M } from "@gammyverse/shared";

// People are 1.3 to 1.5 m tall and slim, in real scale with props (a desk is about 0.8 m).
// Fitting is uniform, so a wide model shrinks as a whole instead of being squashed,
// but never below the minimum height: height wins over the width envelope.
export const CHARACTER_MAX_HEIGHT_M = PLAYER_HEIGHT_M;
export const CHARACTER_MIN_HEIGHT_M = PLAYER_MIN_HEIGHT_M;
export const CHARACTER_MAX_WIDTH_M = 0.7;
export const CHARACTER_MAX_DEPTH_M = 0.7;
