import type { ArtModelDef } from "../artModelTypes.js";
import { GARDEN_BUILDING_MODELS } from "./gardenBuildings.js";
import { BUSH_MODELS } from "./gardenBushes.js";
import { GARDEN_EXTRA_MODELS } from "./gardenExtras.js";
import { FENCE_MODELS } from "./gardenFences.js";
import { GARDEN_FURNITURE_MODELS } from "./gardenFurniture.js";
import { INDOOR_PLANT_MODELS } from "./gardenIndoor.js";
import { PLANTER_MODELS } from "./gardenPlanters.js";
import { SMALL_PLANT_MODELS } from "./gardenSmall.js";
import { GARDEN_STREET_MODELS } from "./gardenStreet.js";
import { TREE_MODELS } from "./gardenTrees.js";
import { VILLAGE_GROUNDS_MODELS } from "./villageGrounds.js";
import { VILLAGE_WAY_MODELS } from "./villageWays.js";

/** Plants, trees and everything that stands outside. Each part lives in its own file next to this one. */
export const GARDEN_MODELS: readonly ArtModelDef[] = [
  ...INDOOR_PLANT_MODELS,
  ...SMALL_PLANT_MODELS,
  ...PLANTER_MODELS,
  ...TREE_MODELS,
  ...BUSH_MODELS,
  ...FENCE_MODELS,
  ...GARDEN_FURNITURE_MODELS,
  ...GARDEN_BUILDING_MODELS,
  ...GARDEN_STREET_MODELS,
  ...GARDEN_EXTRA_MODELS,
  ...VILLAGE_GROUNDS_MODELS,
  ...VILLAGE_WAY_MODELS,
];
