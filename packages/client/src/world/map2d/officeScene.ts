import { groundHeight, planGround, type RoomLayout } from "@gammyverse/shared";
import { drawCityBackdrop } from "../city/cityBackdrop2d";
import { existingWallPlan } from "../surfaces/wallPlan";
import { paintGroundJob } from "../surfaces/groundJobs";
import { preparePictureArt } from "./artSprites";
import { withSurroundings } from "./groundBeyond";
import type { PictureBase } from "./mapPictureBase";
import { putPicture } from "./map2dGround";
import { smoothsArt } from "./map2dPixels";
import { spritesOfMap } from "./map2dPropDrawing";
import type { Map2dProjection } from "./map2dProjection";
import { drawStanding } from "./map2dSceneCache";
import { inDrawingOrder, sceneItems, type SceneItem } from "./map2dSceneItems";
import { drawMap2dStaticDetail } from "./map2dStaticDrawing";
import { Map2dSurfaces } from "./map2dSurfaceDrawing";
import { treesBeyond } from "./treesBeyond";

const PROPS_PER_STEP = 32, ITEMS_PER_STEP = 32, GROUND_PIECE_PX = 48;

/** A cold start (for example, in 3D) needs the same overview but never queues work on
 * the foreground ground painter. Paint directly into the final canvas in small pieces. */
function* paintGround(ctx: CanvasRenderingContext2D, p: Map2dProjection, layout: RoomLayout, base?: PictureBase) {
  if (!layout.ground) {
    ctx.save();
    ctx.translate(p.widthPx / 2, p.heightPx / 2);
    new Map2dSurfaces(ctx, p.pxPerM).fill(p.widthPx, p.heightPx, null, Boolean(layout.roadways?.length));
    ctx.restore();
    drawMap2dStaticDetail(ctx, p, layout);
    return;
  }
  const ready = base?.ground.completedOverview;
  if (ready) {
    ctx.imageSmoothingEnabled = smoothsArt(p);
    ctx.drawImage(ready, 0, 0, p.widthPx, p.heightPx);
    return;
  }
  const plan = planGround(withSurroundings(layout));
  yield;
  for (let y = 0; y < p.heightPx; y += GROUND_PIECE_PX) for (let x = 0; x < p.widthPx; x += GROUND_PIECE_PX) {
    const width = Math.min(GROUND_PIECE_PX, p.widthPx - x), height = Math.min(GROUND_PIECE_PX, p.heightPx - y);
    const part = paintGroundJob(plan, "map", { kind: "overview", pxPerM: p.pxPerM, rows: [y, y + height], columns: [x, x + width] });
    putPicture(ctx.canvas, part, x, y, width);
    yield;
  }
}

/** Build in batches, but sort once across the whole map. A wall or a shadow can cross
 * many batches. Closed doors, no occupants, signs, editor state or animation clock. */
export function* paintOfficeScene(ctx: CanvasRenderingContext2D, projection: Map2dProjection, layout: RoomLayout, base?: PictureBase): Generator<void> {
  const p = { ...projection, overview: true, heightAt: base?.heightAt ?? existingWallPlan(layout)?.heightAt ?? groundHeight(layout) };
  yield;
  yield* paintGround(ctx, p, layout, base);
  yield;
  drawCityBackdrop(ctx, p, layout);
  const props = [...layout.props, ...treesBeyond(layout)];
  yield;
  yield* preparePictureArt(base?.sprites ?? spritesOfMap(layout, p.center));
  yield;
  const doors = new Map<string, number>(), items: SceneItem[] = [];
  items.push(...sceneItems(p, [], layout, doors).items);
  yield;
  for (let i = 0; i < props.length; i += PROPS_PER_STEP) {
    const batch = props.slice(i, i + PROPS_PER_STEP);
    items.push(...sceneItems(p, batch, layout, doors, { only: true }, items.length).items);
    yield;
  }
  items.sort(inDrawingOrder);
  yield;
  for (let i = 0; i < items.length; i += ITEMS_PER_STEP) {
    drawStanding(ctx, p, items.slice(i, i + ITEMS_PER_STEP), doors);
    yield;
  }
}
