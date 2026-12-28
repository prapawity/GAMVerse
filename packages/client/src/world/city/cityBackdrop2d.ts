import type { RoomLayout } from "@gammyverse/shared";
import { worldToScreen, type Map2dProjection } from "../map2d/map2dProjection";
import { cityBackdrop } from "./cityBackdrop";

const ordered = new WeakMap<RoomLayout, ReturnType<typeof cityBackdrop>>();

/** Paint the same box geometry used by 3D, including elevated roofs and front window bands. */
export function drawCityBackdrop(ctx: CanvasRenderingContext2D, projection: Map2dProjection, layout: RoomLayout) {
  let boxes = ordered.get(layout);
  if (!boxes) {
    boxes = [...cityBackdrop(layout)].sort((a, b) => (a.y + a.height < 0.3 ? -1 : 1) - (b.y + b.height < 0.3 ? -1 : 1) || a.z - b.z || a.y - b.y);
    ordered.set(layout, boxes);
  }
  for (const box of boxes) {
    const north = worldToScreen(projection, { x: box.x - box.width / 2, z: box.z - box.depth / 2 }, box.y + box.height);
    const south = worldToScreen(projection, { x: box.x - box.width / 2, z: box.z + box.depth / 2 }, box.y);
    const southTop = worldToScreen(projection, { x: box.x - box.width / 2, z: box.z + box.depth / 2 }, box.y + box.height);
    const width = box.width * projection.pxPerM;
    if (north.x + width < 0 || north.x > projection.widthPx || south.y < 0 || north.y > projection.heightPx) continue;
    ctx.fillStyle = box.color;
    ctx.fillRect(north.x, north.y, width, box.depth * projection.pxPerM);
    ctx.fillRect(southTop.x, southTop.y, width, south.y - southTop.y);
    if (box.height > 0.3) {
      ctx.fillStyle = "rgba(25,36,45,0.18)";
      ctx.fillRect(southTop.x, southTop.y, width, south.y - southTop.y);
    }
  }
}
