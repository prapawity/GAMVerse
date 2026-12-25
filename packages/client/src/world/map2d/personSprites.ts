import { facingOf, characterLook, heldPart, personSprite, personSpriteParts, pictureOf, poseOf, type PersonMoment, type PersonSpriteParts } from "@gammyverse/shared";
import { FigurePictures, type FigureDrawing } from "./figurePictures";

// People on the 2D map, painted from the same figures and poses as in 3D: one small picture per look, facing and moment.
// The name of a moment (pictureOf) also names the thing in the hand.

/** About 8 KB each. */
const MAX_PICTURES = 3000;
const pictures = new FigurePictures(MAX_PICTURES), parts = new Map<string, PersonSpriteParts>();
function partsOf(characterId: string): PersonSpriteParts {
  let own = parts.get(characterId);
  if (!own) parts.set(characterId, own = personSpriteParts(characterLook(characterId)));
  return own;
}

export type PersonDrawing = FigureDrawing & { rotationRad: number };

/** Draws somebody. False when nothing is painted yet; the frame then asks to be drawn again. */
export function drawPerson(ctx: CanvasRenderingContext2D, characterId: string, wanted: PersonMoment, { rotationRad, ...drawing }: PersonDrawing): boolean {
  const facing = facingOf(rotationRad), { id, moment } = pictureOf(wanted);
  return pictures.draw(ctx, `${characterId}|${facing}`, id, () => { const pose = poseOf(moment); return personSprite(partsOf(characterId), pose, facing, moment.thing && heldPart(moment.thing, pose.inUse)); }, drawing);
}
