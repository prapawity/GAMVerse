import type { RoomLayout } from "@gammyverse/shared";
import { SHIP_PALETTE } from "../shipPalette";
import { mergeRoadwayRectangles, visibleRoadRanges } from "./roadGeometry";

const ROAD_SURFACE_COLOR = SHIP_PALETTE.corridor;
/** Canvas commands only: the artwork has no dependency on Three or a render loop. */
export function paintRoadSurface(context: Pick<CanvasRenderingContext2D, "fillStyle" | "fillRect">,
  roadways: NonNullable<RoomLayout["roadways"]>, mapWidth: number, mapDepth: number, textureWidthPx: number, textureHeightPx: number) {
  const sx = textureWidthPx / mapWidth;
  const sz = textureHeightPx / mapDepth;
  const drawRect = (x: number, z: number, width: number, depth: number, color: string) => {
    context.fillStyle = color;
    context.fillRect((x - width / 2 + mapWidth / 2) * sx, (z - depth / 2 + mapDepth / 2) * sz, width * sx, depth * sz);
  };
  for (const rect of mergeRoadwayRectangles(roadways)) {
    drawRect((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2, rect.right - rect.left, rect.bottom - rect.top, ROAD_SURFACE_COLOR);
  }
  for (const road of roadways) {
    const horizontal = road.width >= road.depth;
    const length = horizontal ? road.width : road.depth;
    const width = horizontal ? road.depth : road.width;
    const major = road.kind === "major";
    const acrossPixelsPerMeter = (horizontal ? sz : sx);
    const paintWidth = Math.max(major ? 0.14 : 0.1, 1.4 / acrossPixelsPerMeter);
    const ranges = visibleRoadRanges(road, roadways);
    for (const [start, end] of ranges) {
      for (const side of [-1, 1]) {
        const offset = side * (width / 2 - 0.28);
        if (horizontal) drawRect(road.x + (start + end) / 2, road.z + offset, end - start, paintWidth, SHIP_PALETTE.corridorEdge);
        else drawRect(road.x + offset, road.z + (start + end) / 2, paintWidth, end - start, SHIP_PALETTE.corridorEdge);
      }
      const dashLength = major ? 2.8 : 1.5;
      const dashGap = major ? 2.4 : 2.5;
      const phaseStart = -length / 2 + 1.5;
      const firstDash = phaseStart + Math.max(0, Math.ceil((start - phaseStart) / (dashLength + dashGap))) * (dashLength + dashGap);
      for (let along = firstDash; along < end - 0.5; along += dashLength + dashGap) {
        const segment = Math.min(dashLength, end - 0.5 - along);
        if (segment <= 0) continue;
        const color = major ? SHIP_PALETTE.guideLight : SHIP_PALETTE.guideLightDim;
        if (horizontal) drawRect(road.x + along + segment / 2, road.z, segment, paintWidth, color);
        else drawRect(road.x, road.z + along + segment / 2, paintWidth, segment, color);
      }
    }
  }
}
