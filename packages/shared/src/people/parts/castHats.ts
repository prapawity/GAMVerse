import { ANIMAL_HOODS, PAINT_ANIMAL_HOOD } from "./animalHoods.js";
import { CLOTH_HATS, PAINT_CLOTH_HAT } from "./clothHats.js";
import { CROWNS, PAINT_CROWN } from "./crowns.js";
import { GEAR_HOODS, PAINT_GEAR_HOOD } from "./gearHoods.js";
import type { HeadPainter } from "./headPlace.js";
import { PAINT_WORK_HAT, WORK_HATS } from "./workHats.js";

/** Hats of the cast, beside the plain ones of head/hats.ts. */
export const CAST_HATS = [...WORK_HATS, ...CLOTH_HATS, ...ANIMAL_HOODS, ...GEAR_HOODS, ...CROWNS] as const;
export type CastHat = (typeof CAST_HATS)[number];
/** These are worn on top of the hair. All others press it flat. */
const OPEN: ReadonlySet<CastHat> = new Set<CastHat>(["goggles", "headlamp", "visor", "ear-muffs", "nurse", "visitor", "leaf-crown", "ice-crown", "sun-crown", "moon-crown", "star-clip", "shell-crown", "knotted-band"]);
export const COVERING_CAST_HATS = CAST_HATS.filter((hat) => !OPEN.has(hat));

export const PAINT_CAST_HAT: HeadPainter<CastHat> = { ...PAINT_WORK_HAT, ...PAINT_CLOTH_HAT, ...PAINT_ANIMAL_HOOD, ...PAINT_GEAR_HOOD, ...PAINT_CROWN };
