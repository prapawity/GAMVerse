import { CAST } from "./looks/cast.js";
import type { PersonLook } from "./personLook.js";
import { CLOTH_TONES, HAIR_TONES, LEG_TONES, SHOE_TONES, SKIN_TONES, type HairStyle, type Top } from "./personLook.js";

/** Looks that were designed for a preset. Every other id gets a mixed one, always the same for the same id. */
const DESIGNED: Readonly<Record<string, PersonLook>> = Object.fromEntries(Object.entries(CAST).map(([id, { look }]) => [id, look]));

const STYLES: readonly HairStyle[] = ["short", "side", "messy", "bob", "long", "pony", "bun", "curly", "buns", "spiky"];
const TOPS: readonly Top[] = ["plain", "hoodie", "stripes", "shirt", "sweater", "overalls", "vest"];

const looks = new Map<string, PersonLook>();
export function characterLook(id: string): PersonLook {
  let look = looks.get(id);
  if (!look) looks.set(id, look = DESIGNED[id] ?? mixedLook(id));
  return look;
}

function mixedLook(id: string): PersonLook {
  let seed = 2166136261;
  for (let i = 0; i < id.length; i += 1) seed = Math.imul(seed ^ id.charCodeAt(i), 16777619) >>> 0;
  const pick = <T>(list: readonly T[]): T => { seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) ^ (seed >>> 13)) >>> 0; return list[seed % list.length]!; };
  return { skin: pick(SKIN_TONES), hair: pick(HAIR_TONES), hairStyle: pick(STYLES), top: pick(CLOTH_TONES), topStyle: pick(TOPS), trim: pick(CLOTH_TONES), legs: pick(LEG_TONES), shoes: pick(SHOE_TONES) };
}
