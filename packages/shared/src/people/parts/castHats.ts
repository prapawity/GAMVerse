import type { Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { CREATURE_HOODS, paintCreatureHood, type CreatureHood } from "./creatureHoods.js";
import { CROWNS, paintCrown, type Crown } from "./crowns.js";
import type { HeadPainter, HeadPlace } from "./headPlace.js";
import { paintWorkHat, WORK_HATS, type WorkHat } from "./workHats.js";

/** Hats of the cast, beside the plain ones of head/hats.ts. */
export const CAST_HATS = [...WORK_HATS, ...CREATURE_HOODS, ...CROWNS] as const;
export type CastHat = WorkHat | CreatureHood | Crown;
/** These are worn on top of the hair. All others press it flat. */
const OPEN: ReadonlySet<CastHat> = new Set<CastHat>(["goggles", "ear-muffs", "nurse", "leaf-crown", "ice-crown", "sun-crown", "moon-crown", "star-clip", "shell-crown", "knotted-band"]);
export const COVERING_CAST_HATS = CAST_HATS.filter((hat) => !OPEN.has(hat));

const PAINTERS: HeadPainter<CastHat> = { ...paintWorkHat, ...paintCreatureHood, ...paintCrown };
export const paintCastHat = (hat: CastHat, grid: ArtGrid, at: HeadPlace, colour: Rgb, trim: Rgb): void => PAINTERS[hat](grid, at, colour, trim);
