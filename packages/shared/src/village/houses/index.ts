import type { HouseDesign } from "../designTypes.js";
import { HOUSES_ONE } from "./setOne.js";
import { HOUSES_TWO } from "./setTwo.js";

/** Neighbouring teams get neighbouring designs of this list, so the two sets take turns. */
export const HOUSE_DESIGNS: readonly HouseDesign[] = Array.from({ length: Math.max(HOUSES_ONE.length, HOUSES_TWO.length) }, (_, i) => [HOUSES_ONE[i], HOUSES_TWO[i]]).flat().filter((design) => design !== undefined);
