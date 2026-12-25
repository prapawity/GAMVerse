import type { Facing } from "../../figures/figure.js";
import { personSprite, personSpriteParts, type PersonSpriteParts } from "../personFigure.js";
import type { PersonLook } from "../personLook.js";

/** For tests: the share of the eyes that hair, hat and glasses leave free in the picture of a standing person. */
export function shownEyes(look: PersonLook, facing: Facing): number {
  const plain: PersonLook = { ...look, hairStyle: "bald", hat: undefined, face: undefined }, open = personSpriteParts(plain);
  const bare = pixelsAt(open, facing), blind = pixelsAt(open, facing, "closed"), full = pixelsAt(personSpriteParts(look), facing);
  let eyes = 0, seen = 0;
  for (const [place, colour] of bare) {
    if (blind.get(place) === colour || near(colour, look.skin)) continue;
    eyes += 1;
    const now = full.get(place);
    if (now !== undefined && near(now, colour)) seen += 1;
  }
  return seen / eyes;
}
/** A fringe or a brim lays some shade over an eye that is still seen. */
const SHADE = 90;
const near = (a: number, b: number) => Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs((a & 255) - (b & 255)) < SHADE;
function pixelsAt(parts: PersonSpriteParts, facing: Facing, eyes?: "closed"): Map<string, number> {
  const { pixels, width, footX, footY } = personSprite(parts, { eyes }, facing), out = new Map<string, number>();
  pixels.forEach((pixel, i) => { if (pixel) out.set(`${(i % width) - footX},${Math.floor(i / width) - footY}`, pixel & 0xffffff); });
  return out;
}
