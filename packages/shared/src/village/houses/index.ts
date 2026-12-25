import type { HouseDesign } from "../designTypes.js";
import { SUNFLOWER_HOUSE } from "./sunflower.js";

/** Neighbouring teams get neighbouring designs of this list, so designs that look alike stand far apart in it. */
export const HOUSE_DESIGNS: readonly HouseDesign[] = [SUNFLOWER_HOUSE];
