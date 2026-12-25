const WALK_SPEED_MULTIPLIER = 1.5;
const DRIVE_SPEED_MULTIPLIER = 5;
/**
 * Somebody walks on for this long without a word from their browser. One lost packet holds back everything behind it for
 * a round trip and a resend, about 400 ms on a line of 300 ms; a shorter time makes people stop and go. A longer one lets
 * them walk on after the keys are up.
 */
export const MOVEMENT_INPUT_TIMEOUT_MS = 450;

/** `journeySpeedMps` is set while the office walks or drives somebody to a place. */
export function travelSpeedMps(baseSpeedMps: number, driving: boolean, sprinting: boolean, journeySpeedMps?: number): number {
  if (journeySpeedMps !== undefined) return journeySpeedMps;
  return baseSpeedMps * (driving ? DRIVE_SPEED_MULTIPLIER : WALK_SPEED_MULTIPLIER) * (sprinting ? 2 : 1);
}
