/** Evenly retain about 60% of the original roadside parking positions. */
export function keepRoadVehicleSpot(index: number): boolean {
  return Math.ceil((index + 1) * 0.6) !== Math.ceil(index * 0.6);
}
