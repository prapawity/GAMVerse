const WALK_SPEED_MULTIPLIER = 1.5;
const DRIVE_SPEED_MULTIPLIER = 5;
const HORSE_SPEED_MULTIPLIER = 2;
const SPRINT_SPEED_MULTIPLIER = 1.5;

/** How fast somebody gets on. `journeySpeedMps` is set while the office walks or drives somebody to a place. */
export function travelSpeedMps(baseSpeedMps: number, driving: boolean, ridingHorse: boolean, journeySpeedMps?: number, sprint = false): number {
  if (journeySpeedMps !== undefined) return journeySpeedMps;
  return baseSpeedMps * (driving ? DRIVE_SPEED_MULTIPLIER : WALK_SPEED_MULTIPLIER * (ridingHorse ? HORSE_SPEED_MULTIPLIER : sprint ? SPRINT_SPEED_MULTIPLIER : 1));
}
