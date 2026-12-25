import type { GroundsDesign } from "../designTypes.js";
import { VILLAGE_SQUARE } from "./arrivalSquare.js";
import { BEACH_CORNER } from "./beachCorner.js";
import { CAMP_HILL } from "./campHill.js";
import { FLOWER_HILL } from "./flowerHill.js";
import { FOOD_MARKET } from "./foodMarket.js";
import { OPEN_STAGE } from "./openStage.js";
import { ORCHARD } from "./orchard.js";
import { PLAY_CORNER } from "./playCorner.js";
import { POND_GARDEN } from "./pondGarden.js";
import { ROSE_GARDEN } from "./roseGarden.js";
import { THAI_GARDEN } from "./thaiGarden.js";
import { VEGETABLE_FARM } from "./vegetableFarm.js";

/** The square in the middle of the village, where everybody arrives. */
export const ARRIVAL_SQUARE: GroundsDesign = VILLAGE_SQUARE;
/** Open ground beside the square and on free places between the houses. The first ones lie next to the square most often. */
export const GROUNDS: readonly GroundsDesign[] = [POND_GARDEN, FOOD_MARKET, OPEN_STAGE, THAI_GARDEN, VEGETABLE_FARM, PLAY_CORNER, FLOWER_HILL, CAMP_HILL, ORCHARD, BEACH_CORNER, ROSE_GARDEN];
