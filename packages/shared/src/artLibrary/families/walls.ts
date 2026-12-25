import type { ArtModelDef } from "../artModelTypes.js";
import { BOARD_MODELS } from "./wallsBoards.js";
import { CLOCK_MODELS } from "./wallsClocks.js";
import { CURTAIN_MODELS } from "./wallsCurtains.js";
import { FITTING_MODELS } from "./wallsFittings.js";
import { HANGING_MODELS } from "./wallsHangings.js";
import { LIGHT_MODELS } from "./wallsLights.js";
import { PICTURE_MODELS } from "./wallsPictures.js";
import { POSTER_MODELS } from "./wallsPosters.js";
import { SCREEN_MODELS } from "./wallsScreens.js";
import { SHELF_MODELS } from "./wallsShelves.js";
import { SIGN_MODELS } from "./wallsSigns.js";
import { SPORT_MODELS } from "./wallsSport.js";
import { STAGE_MODELS } from "./wallsStage.js";
import { STRUCTURE_MODELS } from "./wallsStructure.js";
import { WINDOW_MODELS } from "./wallsWindows.js";

// Everything that hangs on a wall, and the standing structure between rooms. Each file beside this one holds one group.

export const WALL_MODELS: readonly ArtModelDef[] = [
  ...WINDOW_MODELS,
  ...CURTAIN_MODELS,
  ...PICTURE_MODELS,
  ...POSTER_MODELS,
  ...BOARD_MODELS,
  ...SCREEN_MODELS,
  ...CLOCK_MODELS,
  ...LIGHT_MODELS,
  ...HANGING_MODELS,
  ...SHELF_MODELS,
  ...FITTING_MODELS,
  ...SPORT_MODELS,
  ...SIGN_MODELS,
  ...STRUCTURE_MODELS,
  ...STAGE_MODELS,
];
