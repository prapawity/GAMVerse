import { facingOf, characterLook, heldPart, personSprite, personSpriteParts, pictureOf, poseOf, GROUND_SHADOW, type Facing, type PersonMoment, type PersonSpriteParts } from "@gammyverse/shared";
import { blit, paintCanvas, withinBudget, type Picture } from "./spriteCanvas";

// People on the 2D map, painted from the same figures and poses as in 3D: one small picture per look, facing and moment.
// The name of a moment (pictureOf) also names the thing in the hand.

type PersonPicture = { body: Picture; shadow: Picture };
/** About 8 KB each; the least recently shown ones go first. */
const MAX_PICTURES = 3000;
const pictures = new Map<string, PersonPicture>();
const parts = new Map<string, PersonSpriteParts>();
/** The last picture shown per person and facing: it stands in while a new one waits for its turn to be painted. */
const lastShown = new Map<string, PersonPicture>();

function paint(characterId: string, facing: Facing, moment: PersonMoment): PersonPicture {
  let own = parts.get(characterId);
  if (!own) parts.set(characterId, own = personSpriteParts(characterLook(characterId)));
  const pose = poseOf(moment), sprite = personSprite(own, pose, facing, moment.thing && heldPart(moment.thing, pose.inUse)), dark = ((Math.round(GROUND_SHADOW.alpha * 255) << 24) | GROUND_SHADOW.colour) >>> 0;
  return {
    body: { canvas: paintCanvas(sprite.width, sprite.height, (i) => sprite.pixels[i]!), originX: sprite.footX, originY: sprite.footY },
    shadow: { canvas: paintCanvas(sprite.shadowWidth, sprite.shadowHeight, (i) => (sprite.shadow[i] ? dark : 0)), originX: sprite.shadowX, originY: sprite.shadowZ },
  };
}

function pictureFor(characterId: string, facing: Facing, wanted: PersonMoment): PersonPicture | undefined {
  const { id, moment } = pictureOf(wanted), key = `${characterId}|${facing}|${id}`, group = `${characterId}|${facing}`;
  let found = pictures.get(key);
  if (found) pictures.delete(key);
  else found = withinBudget(() => paint(characterId, facing, moment));
  if (!found) return lastShown.get(group);
  pictures.set(key, found);
  lastShown.set(group, found);
  if (pictures.size > MAX_PICTURES) pictures.delete(pictures.keys().next().value!);
  return found;
}

export type PersonDrawing = {
  rotationRad: number;
  /** The point between the feet on screen, in CSS pixels, already lifted by the elevation. */
  x: number;
  y: number;
  pxPerM: number;
  /** People on a seat or in a vehicle throw no shadow on the floor. */
  shadow?: boolean;
};

/** Draws somebody. False when nothing is painted yet; the frame then asks to be drawn again. */
export function drawPerson(ctx: CanvasRenderingContext2D, characterId: string, moment: PersonMoment, { rotationRad, x, y, pxPerM, shadow = true }: PersonDrawing): boolean {
  const picture = pictureFor(characterId, facingOf(rotationRad), moment);
  if (!picture) return false;
  if (shadow) blit(ctx, picture.shadow, x, y, pxPerM);
  blit(ctx, picture.body, x, y, pxPerM);
  return true;
}
