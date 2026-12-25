import type { ArtModelDef } from "../artModelTypes.js";
import { KITCHEN_CAFE_MODELS } from "./kitchenCafe.js";
import { KITCHEN_CART_MODELS } from "./kitchenCarts.js";
import { KITCHEN_DRINK_MODELS } from "./kitchenDrinks.js";
import { KITCHEN_MACHINE_MODELS } from "./kitchenMachines.js";
import { KITCHEN_MEAL_MODELS } from "./kitchenMeals.js";
import { KITCHEN_RUN_MODELS } from "./kitchenRun.js";
import { KITCHEN_SEAT_MODELS } from "./kitchenSeats.js";
import { KITCHEN_SERVICE_MODELS } from "./kitchenService.js";
import { KITCHEN_SWEET_MODELS } from "./kitchenSweets.js";
import { KITCHEN_THAI_FOOD_MODELS } from "./kitchenThaiFood.js";

export const KITCHEN_MODELS: readonly ArtModelDef[] = [
  ...KITCHEN_RUN_MODELS,
  ...KITCHEN_MACHINE_MODELS,
  ...KITCHEN_CAFE_MODELS,
  ...KITCHEN_CART_MODELS,
  ...KITCHEN_SEAT_MODELS,
  ...KITCHEN_SERVICE_MODELS,
  ...KITCHEN_DRINK_MODELS,
  ...KITCHEN_SWEET_MODELS,
  ...KITCHEN_MEAL_MODELS,
  ...KITCHEN_THAI_FOOD_MODELS,
];
