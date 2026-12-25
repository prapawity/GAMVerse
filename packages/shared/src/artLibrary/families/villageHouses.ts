import type { ArtModelDef } from "../artModelTypes.js";
import { VILLAGE_CARPET_MODELS } from "./villageHouseCarpets.js";
import { VILLAGE_GATE_MODELS } from "./villageHouseGates.js";
import { VILLAGE_HEARTH_MODELS } from "./villageHouseHearths.js";
import { VILLAGE_LANDMARK_MODELS } from "./villageHouseLandmarks.js";
import { VILLAGE_SHIP_MODELS } from "./villageHouseShips.js";

/** Landmarks, gates and floor pictures of the team houses. Each file beside this one holds one group. */
export const VILLAGE_HOUSE_MODELS: readonly ArtModelDef[] = [...VILLAGE_HEARTH_MODELS, ...VILLAGE_SHIP_MODELS, ...VILLAGE_LANDMARK_MODELS, ...VILLAGE_GATE_MODELS, ...VILLAGE_CARPET_MODELS];
