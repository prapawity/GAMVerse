import { SUPPLIED_HEROES } from "./looks/suppliedHeroes.js";
import { ORIGINAL_HEROES } from "./looks/originalHeroes.js";
import { CAST } from "./looks/cast.js";
import { OFFICE_PEOPLE } from "./looks/officePeople.js";
import type { Rgb } from "../voxelArt/artColour.js";
import { colourDistance } from "./colours.js";
import type { PersonLook } from "./personLook.js";
import { CLOTH_TONES, HAIR_TONES, LEG_TONES, SHOE_TONES, SKIN_TONES, type HairStyle, type Top } from "./personLook.js";

/** Looks that were designed for a preset. Every other id gets a mixed one, always the same for the same id. */
const DESIGNED: Readonly<Record<string, PersonLook>> = Object.fromEntries(Object.entries({ ...OFFICE_PEOPLE, ...CAST, ...ORIGINAL_HEROES, ...SUPPLIED_HEROES }).map(([id, { look }]) => [id, look]));

const STYLES: readonly HairStyle[] = ["short", "side", "messy", "bob", "long", "pony", "bun", "curly", "buns", "spiky", "parted", "pixie", "slick", "braids"];
const TOPS: readonly Top[] = ["plain", "hoodie", "stripes", "shirt", "sweater", "overalls", "vest", "cardigan", "jacket"];

const looks = new Map<string, PersonLook>();
export function characterLook(id: string): PersonLook {
  let look = looks.get(id);
  if (!look) looks.set(id, look = DESIGNED[id] ?? mixedLook(id));
  return look;
}

/** So many of the first hair tones grow by themselves; the rest is dyed and rarer. */
const NATURAL_HAIR = 9;
/** Two colours this far apart are told from each other at the size of a person on the map. */
const CLEARLY_APART = 95;

function mixedLook(id: string): PersonLook {
  let seed = 2166136261;
  for (let i = 0; i < id.length; i += 1) seed = Math.imul(seed ^ id.charCodeAt(i), 16777619) >>> 0;
  const pick = <T>(list: readonly T[]): T => { seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) ^ (seed >>> 13)) >>> 0; return list[seed % list.length]!; };
  const pickApart = (list: readonly Rgb[], ...others: Rgb[]) => pick(list.filter((colour) => others.every((other) => colourDistance(colour, other) > CLEARLY_APART)));
  const skin = pick(SKIN_TONES), hair = pickApart([...HAIR_TONES.slice(0, NATURAL_HAIR), ...HAIR_TONES], skin), top = pickApart(CLOTH_TONES, skin, hair);
  return { skin, hair, hairStyle: pick(STYLES), top, topStyle: pick(TOPS), trim: pickApart(CLOTH_TONES, top), legs: pickApart(LEG_TONES, top), shoes: pick(SHOE_TONES) };
}
