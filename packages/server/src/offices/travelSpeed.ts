export { travelSpeedMps } from "@gammyverse/shared";
/**
 * Somebody walks on for this long without a word from their browser. One lost packet holds back everything behind it for
 * a round trip and a resend, about 400 ms on a line of 300 ms; a shorter time makes people stop and go. A longer one lets
 * them walk on after the keys are up.
 */
export const MOVEMENT_INPUT_TIMEOUT_MS = 450;
