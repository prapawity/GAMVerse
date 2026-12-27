import { ART_VOXELS_PER_M, carriedTopPx, facingOf, isHandThingId } from "@gammyverse/shared";
import { NAME_TAG } from "../people/personTag";
import { map2dNamePillTopPx, NAME_PILL_HEIGHT_PADDING_PX } from "./avatarPortraitGeometry";
import { AVATAR_SCREEN_HEIGHT_M, avatarSpriteScreenRect } from "./avatarSpriteGeometry";
import type { Map2dPlayer } from "./map2dAvatarVisual";

export const MAP2D_MAX_NAME_WIDTH_PX = 180;
export const MAP2D_NAME_CLEARANCE_PX = 4;
const FRAME_GAP_PX = 8, BELOW_FEET_PX = 30;

/** The same fixed letter sizes are used by names and by the camera's room calculation. */
export function map2dTagSizes(scale: number) {
  const fontPx = Math.round(NAME_TAG.fontPx * scale), heightPx = fontPx + NAME_PILL_HEIGHT_PADDING_PX;
  return { fontPx, heightPx, badgePx: heightPx - NAME_TAG.frameWidthPx * 2, badgeFontPx: Math.round(13 * scale) };
}

export function map2dNameReachM({ thing, rotation }: Pick<Map2dPlayer, "thing" | "rotation">): number {
  return Math.max(AVATAR_SCREEN_HEIGHT_M, isHandThingId(thing) ? carriedTopPx(thing, facingOf(rotation)) / ART_VOXELS_PER_M : 0);
}

export type FigureRoom = { side: number; above: number; below: number };

/** Room around the actual renderer's feet, including its unscaled name and status badge. */
export function map2dFigureRoom(pxPerM: number, lettersScale: number, person?: Pick<Map2dPlayer, "characterId" | "thing" | "rotation">, measuredNameWidthPx?: number): FigureRoom {
  const { fontPx, badgePx } = map2dTagSizes(lettersScale);
  const nameTopPx = map2dNamePillTopPx(0, map2dNameReachM(person ?? { rotation: 0 }) * pxPerM, fontPx) - MAP2D_NAME_CLEARANCE_PX;
  const nameWidthPx = measuredNameWidthPx ?? MAP2D_MAX_NAME_WIDTH_PX * lettersScale + NAME_TAG.paddingPx * 2 + badgePx;
  // The uploaded-model frame is also a conservative envelope for our painted figures.
  // Its geometry is shared with drawUploadedAvatar, including the part below the feet.
  const sprite = avatarSpriteScreenRect(0, 0, pxPerM);
  return {
    side: Math.max(nameWidthPx / 2, sprite.width / 2) + FRAME_GAP_PX,
    above: Math.max(-nameTopPx, -sprite.y) + FRAME_GAP_PX,
    below: Math.max(BELOW_FEET_PX, sprite.y + sprite.height) + FRAME_GAP_PX,
  };
}
