import { facingOf, PET_CLIPS, petClipAt, petFrame, petLook, petPoseOf, petSprite, petSpriteParts, type PetActivity, type PetSpriteParts } from "@gammyverse/shared";
import { FigurePictures, type FigureDrawing } from "./figurePictures";

// Pets on the 2D map, painted from the same figures and poses as in 3D.

/** About 5 KB each: enough for some thirty kinds of pets on screen in every pose and facing. */
const MAX_PICTURES = 2400;
const pictures = new FigurePictures(MAX_PICTURES);
const parts = new Map<string, PetSpriteParts>();
function partsOf(petId: string): PetSpriteParts {
  let own = parts.get(petId);
  if (!own) parts.set(petId, own = petSpriteParts(petLook(petId)));
  return own;
}

/** @param timeS the clock of idle movement @param shift differs per pet, so that they do not breathe in step */
export function drawPet(ctx: CanvasRenderingContext2D, petId: string, activity: PetActivity, timeS: number, shift: number, rotationRad: number, drawing: FigureDrawing): boolean {
  const { clip } = activity, frame = petFrame(clip, petClipAt(activity, timeS, shift)), facing = facingOf(rotationRad);
  return pictures.draw(ctx, `${petId}|${facing}`, `${clip}${frame}`, () => {
    const own = partsOf(petId);
    return petSprite(own, petPoseOf(facing % 2 ? own.side : own.front, clip, frame / PET_CLIPS[clip].frames), facing);
  }, drawing);
}
