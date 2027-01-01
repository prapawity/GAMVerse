import { bakeSprite, gridFromBoxes } from "@gammyverse/shared";
import { isAnimatedTransporter } from "../vehicles/creatureRider";
import { creatureFrameBoxes } from "../vehicles/creatureMotion";
import { creatureFrameOf } from "./creatureFrames";
import { FigurePictures } from "./figurePictures";
import { quarterTurn } from "./artSprites";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";
import type { RoomLayoutProp } from "@gammyverse/shared";

const CREATURE_PICTURE_LIMIT = 512;
const pictures = new FigurePictures(CREATURE_PICTURE_LIMIT);

/** Each articulated frame is baked once and shared by every mount of that species. */
export function drawMap2dCreature(ctx: CanvasRenderingContext2D, p: Map2dProjection, prop: RoomLayoutProp): boolean {
  if (!isAnimatedTransporter(prop.asset)) return false;
  const { phase, moving, frame, flight = 0 } = creatureFrameOf(prop) ?? { phase: 0, moving: false, frame: 0 };
  const facing = quarterTurn(prop.rotation) as 0 | 1 | 2 | 3;
  const place = worldToScreen(p, prop, prop.elevation ?? 0);
  pictures.draw(ctx, prop.asset, facing, `${moving ? "run" : "idle"}-${frame}-${flight}`, () => {
    const grid = gridFromBoxes(creatureFrameBoxes(prop.asset, phase, moving, flight)).turned(facing);
    const sprite = bakeSprite(grid);
    return { ...sprite, footX: sprite.originX + grid.nx / 2, footY: sprite.originY + grid.nz / 2, shadowX: grid.nx / 2, shadowZ: grid.nz / 2 };
  }, { ...place, pxPerM: p.pxPerM, dpr: p.dpr, shadow: false });
  return true;
}
