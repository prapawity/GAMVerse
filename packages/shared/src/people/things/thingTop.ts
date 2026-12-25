import type { Facing, FigureSprite } from "../../figures/figure.js";
import { personSprite, personSpriteParts } from "../personFigure.js";
import type { PersonLook } from "../personLook.js";
import { personMoment, pictureOf, poseOf } from "../personMoment.js";
import { heldPart, type HeldPart } from "./heldPart.js";
import type { HandThingId } from "./index.js";

/** Somebody without hair or hat, so that only the thing counts. */
const PLAIN: PersonLook = { skin: 0xf3c49c, hair: 0x3b2a4a, hairStyle: "bald", top: 0x2a5cb8, legs: 0x3c4270, shoes: 0x3a3346 };
let parts: ReturnType<typeof personSpriteParts> | undefined;
const tops = new Map<string, number>();
/** Rows from the feet up to the highest painted pixel; a picture can have empty rows above it. */
export const paintedTopPx = ({ pixels, width, footY }: FigureSprite): number => footY - Math.floor(pixels.findIndex((pixel) => pixel !== 0) / width);
/** How far a carried thing that is higher than the head reaches above the point between the feet, in pixels of the art; 0 for all others. A name goes above it. */
export function carriedTopPx(thing: HandThingId, facing: Facing): number {
  const key = `${thing}|${facing}`;
  let top = tops.get(key);
  if (top === undefined) {
    const pose = poseOf(pictureOf(personMoment({ motion: "stand", thing }, 0)).moment), topWith = (held?: HeldPart) => paintedTopPx(personSprite(parts ??= personSpriteParts(PLAIN), pose, facing, held)), high = topWith(heldPart(thing));
    tops.set(key, top = high > topWith() ? high : 0);
  }
  return top;
}
