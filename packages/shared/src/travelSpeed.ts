const WALK_SPEED_MULTIPLIER = 1.5;
const DRIVE_SPEED_MULTIPLIER = 5;
const ROLLING_CHAIR_SPEED_MULTIPLIER = 2;

/** How fast somebody gets on. `journeySpeedMps` is set while the office walks or drives somebody to a place. */
export function travelSpeedMps(baseSpeedMps: number, driving: boolean, rollingChair: boolean, journeySpeedMps?: number): number {
  if (journeySpeedMps !== undefined) return journeySpeedMps;
  return baseSpeedMps * (driving ? DRIVE_SPEED_MULTIPLIER : WALK_SPEED_MULTIPLIER * (rollingChair ? ROLLING_CHAIR_SPEED_MULTIPLIER : 1));
}
