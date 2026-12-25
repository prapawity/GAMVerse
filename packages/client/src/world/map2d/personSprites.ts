import { facingOf, characterLook, personSprite, personSpriteParts, pictureOf, poseOf, GROUND_SHADOW, type Facing, type PersonMoment, type PersonSpriteParts } from "@gammyverse/shared";
import type { ArtScale } from "./map2dPixels";
import { blit, paintCanvas, withinBudget, type Picture } from "./spriteCanvas";

// People on the 2D map, painted from the same figures and poses as in 3D: one small picture per look, facing and moment.

type PersonPicture = { body: Picture; shadow: Picture };
/** About 8 KB each; the least recently shown ones go first. */
const MAX_PICTURES = 3000;
const pictures = new Map<string, PersonPicture>();
const parts = new Map<string, PersonSpriteParts>();
/** The last picture shown per person and facing: it stands in while a new one waits for its turn to be painted. */
const lastShown = new Map<string, PersonPicture>();
/** Better somebody who looks the wrong way for a moment than nobody: the facings to try, as quarter turns from the right one. */
const STAND_IN_TURNS = [0, 1, 3, 2] as const;

function paint(characterId: string, facing: Facing, moment: PersonMoment): PersonPicture {
  let own = parts.get(characterId);
  if (!own) parts.set(characterId, own = personSpriteParts(characterLook(characterId)));
  const sprite = personSprite(own, poseOf(moment), facing), dark = ((Math.round(GROUND_SHADOW.alpha * 255) << 24) | GROUND_SHADOW.colour) >>> 0;
  return {
    body: { canvas: paintCanvas(sprite.width, sprite.height, (i) => sprite.pixels[i]!), originX: sprite.footX, originY: sprite.footY },
    shadow: { canvas: paintCanvas(sprite.shadowWidth, sprite.shadowHeight, (i) => (sprite.shadow[i] ? dark : 0)), originX: sprite.shadowX, originY: sprite.shadowZ },
  };
}

function pictureFor(characterId: string, facing: Facing, wanted: PersonMoment): PersonPicture | undefined {
  const { id, moment } = pictureOf(wanted), key = `${characterId}|${facing}|${id}`, shownAs = (turn: number) => `${characterId}|${(facing + turn) % 4}`;
  let found = pictures.get(key);
  if (found) pictures.delete(key);
  else found = withinBudget("people", () => paint(characterId, facing, moment));
  if (!found) return STAND_IN_TURNS.map((turn) => lastShown.get(shownAs(turn))).find(Boolean);
  pictures.set(key, found);
  lastShown.set(shownAs(0), found);
  if (pictures.size > MAX_PICTURES) pictures.delete(pictures.keys().next().value!);
  return found;
}

export type PersonDrawing = ArtScale & {
  rotationRad: number;
  /** The point between the feet on screen, in CSS pixels, already lifted by the elevation. */
  x: number;
  y: number;
  /** People on a seat or in a vehicle throw no shadow on the floor. */
  shadow?: boolean;
};

/** Draws somebody. Until the first picture is painted that is a plain figure, never an empty place. */
export function drawPerson(ctx: CanvasRenderingContext2D, characterId: string, moment: PersonMoment, place: PersonDrawing): void {
  const { rotationRad, x, y, shadow = true } = place, picture = pictureFor(characterId, facingOf(rotationRad), moment);
  if (!picture) { drawPlainFigure(ctx, x, y, place.pxPerM); return; }
  if (shadow) blit(ctx, picture.shadow, x, y, place);
  blit(ctx, picture.body, x, y, place);
}

const PLAIN_FIGURE = { colour: "#7a4a25", headRadiusM: 0.34, headUpM: 1.05, bodyRadiusM: 0.24, bodyUpM: 0.36 } as const;
function drawPlainFigure(ctx: CanvasRenderingContext2D, x: number, y: number, pxPerM: number): void {
  const { colour, headRadiusM, headUpM, bodyRadiusM, bodyUpM } = PLAIN_FIGURE;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(x, y - bodyUpM * pxPerM, bodyRadiusM * pxPerM, bodyUpM * pxPerM, 0, 0, Math.PI * 2);
  ctx.arc(x, y - headUpM * pxPerM, headRadiusM * pxPerM, 0, Math.PI * 2);
  ctx.fill();
}
