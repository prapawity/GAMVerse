import type { WordKey } from "../words/words";

/** The boxes of the meter, and what the loudest moment of the last seconds says about the mic. */
export const LEVEL_BOXES = 14;
const HEARD_FROM = .12, WELL_FROM = .35, TOO_LOUD_FROM = .95;
/** The word follows the loudest moment of this time (ms); a word that jumps cannot be read. */
export const LEVEL_KEPT_MS = 2_000;
export const levelBoxes = (level: number): number => Math.round(Math.min(1, Math.max(0, level)) * LEVEL_BOXES);
export function levelWord(loudest: number): Extract<WordKey, `settings.${string}`> {
  if (loudest < HEARD_FROM) return "settings.noSound";
  if (loudest < WELL_FROM) return "settings.heardWeak";
  return loudest < TOO_LOUD_FROM ? "settings.heardWell" : "settings.heardLoud";
}
