import { travelSpeedMps, type PlayerState, type Position } from "@gammyverse/shared";
import type { JourneyAim } from "./journeys.js";
import { journeySpeedMps, routeLengthM } from "./journeySpeed.js";
import { standForMovement } from "./personSignals.js";

export const AUTO_HORSE_ROUTE_MIN_M = 12;
export const DOUBLE_CLICK_SPEED_FACTOR = 3;

/** Place travel rides immediately. Other long journeys ride after the route is accepted, except restroom walks. */
export function createJourneyRoute(player: PlayerState, points: Position[], baseSpeedMps: number, aim: JourneyAim) {
  const lengthM = routeLengthM(player, points);
  standForMovement(player);
  player.rollingChair = false;
  player.ridingHorse = aim.kind !== "restroom" && !player.vehicleId && (aim.kind === "place" || lengthM >= AUTO_HORSE_ROUTE_MIN_M);
  const usualMps = travelSpeedMps(baseSpeedMps, Boolean(player.vehicleId), player.ridingHorse);
  const speedMps = player.ridingHorse || player.vehicleId || aim.kind === "restroom" ? usualMps : journeySpeedMps(usualMps, lengthM);
  return { points, index: 0, stalledTicks: 0, speedMps: aim.kind === "place" && aim.doubleClick ? speedMps * DOUBLE_CLICK_SPEED_FACTOR : speedMps };
}
