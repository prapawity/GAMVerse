const AERIAL_HOVER_HEIGHT_M = 0.65;
const AERIAL_VEHICLE_IDS = new Set(["transport-airplane", "transport-helicopter", "transport-shuttle", "transport-starfighter", "transport-airship"]);

/** Presentation only: mounted aircraft rise above their parked model; the server still moves on the ground. */
export function mountedVehicleHoverHeightM(vehicleId: string): number {
  return AERIAL_VEHICLE_IDS.has(vehicleId) ? AERIAL_HOVER_HEIGHT_M : 0;
}
