import type { ArtModelDef } from "../artModelTypes.js";
import { HOUSES_ONE_FLOORS } from "./housesOneFloors.js";
import { HOUSES_ONE_GATES } from "./housesOneGates.js";
import { HOUSES_ONE_LANDMARKS } from "./housesOneLandmarks.js";
import { HOUSES_ONE_RUNNERS } from "./housesOneRunners.js";
import { HOUSES_ONE_SHEETS } from "./housesOneSheets.js";
import { HOUSES_ONE_THINGS } from "./housesOneThings.js";

/** Things made for six team houses of the village: sunflower house, brick loft, forest cabin, observatory, teak house and music house. */
export const HOUSES_ONE_MODELS: readonly ArtModelDef[] = [...HOUSES_ONE_FLOORS, ...HOUSES_ONE_GATES, ...HOUSES_ONE_LANDMARKS, ...HOUSES_ONE_RUNNERS, ...HOUSES_ONE_SHEETS, ...HOUSES_ONE_THINGS];
