import type { HouseDesign } from "../designTypes.js";
import { ARCADE_HOUSE } from "./arcade.js";
import { BAKERY_HOUSE } from "./bakery.js";
import { BOOK_TOWER_HOUSE } from "./bookTower.js";
import { GREENHOUSE_HOUSE } from "./greenhouse.js";
import { HARBOUR_HOUSE } from "./harbour.js";
import { WINTER_LODGE_HOUSE } from "./winterLodge.js";

/** In this order two neighbours always have clearly different colours. */
export const HOUSES_TWO: readonly HouseDesign[] = [HARBOUR_HOUSE, BAKERY_HOUSE, ARCADE_HOUSE, GREENHOUSE_HOUSE, WINTER_LODGE_HOUSE, BOOK_TOWER_HOUSE];
