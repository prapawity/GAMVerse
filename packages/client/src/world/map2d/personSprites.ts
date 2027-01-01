import { facingOf, characterLook, heldPart, personSprite, personSpriteParts, pictureOf, poseOf, type PersonPose, type PersonMoment, type PersonSpriteParts } from "@gammyverse/shared";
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

/** Draws somebody. Until the first picture is painted that is a plain figure, never an empty place. */
export function drawPerson(ctx: CanvasRenderingContext2D, characterId: string, wanted: PersonMoment, { rotationRad, ...drawing }: PersonDrawing, signature?: {id:string; pose:PersonPose}): void {
  const facing = facingOf(rotationRad), { id, moment } = pictureOf(wanted);
  const shown = pictures.draw(ctx, characterId, facing, signature?.id ?? id, () => { const pose = signature?.pose ?? poseOf(moment); return personSprite(partsOf(characterId), pose, facing, !signature && moment.thing ? heldPart(moment.thing, pose.inUse) : undefined); }, drawing);
  if (!shown) drawPlainFigure(ctx, drawing.x, drawing.y, drawing.pxPerM);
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
