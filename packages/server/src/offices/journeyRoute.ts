import { travelSpeedMps, type PlayerState, type Position } from "@gammyverse/shared";
import type { JourneyAim } from "./journeys.js";
import { journeySpeedMps, routeLengthM } from "./journeySpeed.js";
import { standForMovement } from "./personSignals.js";

export const AUTO_CHAIR_ROUTE_MIN_M = 12;

/** Only a confirmed route to a chosen place, desk or seat can take the rolling chair. */
export function createJourneyRoute(player: PlayerState, points: Position[], baseSpeedMps: number, aim: JourneyAim) {
  const eligible = aim.kind === "place" || aim.kind === "desk" || aim.kind === "seat";
  const lengthM = routeLengthM(player, points);
  standForMovement(player);
  player.rollingChair = eligible && !player.vehicleId && lengthM >= AUTO_CHAIR_ROUTE_MIN_M;
  const usualMps = travelSpeedMps(baseSpeedMps, Boolean(player.vehicleId), player.rollingChair);
  const speedMps = eligible || player.vehicleId ? usualMps : journeySpeedMps(usualMps, lengthM);
  return { points, index: 0, stalledTicks: 0, speedMps };
}
