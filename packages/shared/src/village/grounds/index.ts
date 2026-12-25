import type { GroundsDesign } from "../designTypes.js";
import { POND_GARDEN } from "./pondGarden.js";

/** The square in the middle of the village, where everybody arrives. */
export const ARRIVAL_SQUARE: GroundsDesign = POND_GARDEN;
/** Open ground beside the square and on free places between the houses. */
export const GROUNDS: readonly GroundsDesign[] = [POND_GARDEN];
