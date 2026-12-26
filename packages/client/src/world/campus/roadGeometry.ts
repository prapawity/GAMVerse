import type { RoomLayout } from "@gammyverse/shared";

const ROAD_JOIN_OVERLAP_M = 0.08;
const ROAD_TEXTURE_PIXELS_PER_M = 8;
const ROAD_TEXTURE_MAX_EDGE_PX = 4096;
const ROAD_TEXTURE_MAX_AREA_PX2 = 8_000_000;

export type RoadSurfaceRect = { left: number; right: number; top: number; bottom: number };

/** Union axis-aligned roadway rectangles into non-overlapping surface patches. */
export function mergeRoadwayRectangles(roadways: NonNullable<RoomLayout["roadways"]>): RoadSurfaceRect[] {
  const halfJoin = ROAD_JOIN_OVERLAP_M / 2;
  const source = roadways.map((road) => ({
    left: road.x - road.width / 2 - halfJoin,
    right: road.x + road.width / 2 + halfJoin,
    top: road.z - road.depth / 2 - halfJoin,
    bottom: road.z + road.depth / 2 + halfJoin,
  }));
  const xEdges = [...new Set(source.flatMap(({ left, right }) => [left, right].map((value) => Math.round(value * 10_000) / 10_000)))].sort((a, b) => a - b);
  const active = new Map<string, RoadSurfaceRect>();
  const merged: RoadSurfaceRect[] = [];
  for (let index = 0; index < xEdges.length - 1; index += 1) {
    const left = xEdges[index]!;
    const right = xEdges[index + 1]!;
    if (right - left < 0.0001) continue;
    const midX = (left + right) / 2;
    const intervals = source.filter((rect) => midX > rect.left - 0.0001 && midX < rect.right + 0.0001)
      .map((rect) => [rect.top, rect.bottom] as const)
      .sort((a, b) => a[0] - b[0]);
    const union: Array<[number, number]> = [];
    for (const [top, bottom] of intervals) {
      const last = union[union.length - 1];
      if (last && top <= last[1] + 0.0001) last[1] = Math.max(last[1], bottom);
      else union.push([top, bottom]);
    }
    const keys = new Set(union.map(([top, bottom]) => `${top.toFixed(4)}:${bottom.toFixed(4)}`));
    for (const [key, rect] of active) {
      if (keys.has(key)) continue;
      merged.push(rect);
      active.delete(key);
    }
    for (const [top, bottom] of union) {
      const key = `${top.toFixed(4)}:${bottom.toFixed(4)}`;
      const rect = active.get(key);
      if (rect) rect.right = right;
      else active.set(key, { left, right, top, bottom });
    }
  }
  merged.push(...active.values());
  return merged;
}

/** Keep road paint out of crossings so each junction is drawn only once. */
export function visibleRoadRanges(road: NonNullable<RoomLayout["roadways"]>[number], roadways: NonNullable<RoomLayout["roadways"]>) {
  const horizontal = road.width >= road.depth;
  const length = horizontal ? road.width : road.depth;
  const blocked = roadways.flatMap((crossing) => {
    if (crossing === road || (crossing.width >= crossing.depth) === horizontal) return [];
    // Major roads own crossings. For equal priority, stable array order wins.
    const crossingWins = crossing.kind === "major" && road.kind === "small"
      || crossing.kind === road.kind && roadways.indexOf(crossing) < roadways.indexOf(road);
    if (!crossingWins) return [];
    if (horizontal) {
      if (road.z < crossing.z - crossing.depth / 2 || road.z > crossing.z + crossing.depth / 2) return [];
      return [[crossing.x - crossing.width / 2 - 0.12 - road.x, crossing.x + crossing.width / 2 + 0.12 - road.x] as const];
    }
    if (road.x < crossing.x - crossing.width / 2 || road.x > crossing.x + crossing.width / 2) return [];
    return [[crossing.z - crossing.depth / 2 - 0.12 - road.z, crossing.z + crossing.depth / 2 + 0.12 - road.z] as const];
  }).map(([start, end]) => [Math.max(-length / 2, start), Math.min(length / 2, end)] as const)
    .filter(([start, end]) => end > start)
    .sort((a, b) => a[0] - b[0]);
  const visible: Array<readonly [number, number]> = [];
  let cursor = -length / 2;
  for (const [start, end] of blocked) {
    if (start > cursor) visible.push([cursor, start]);
    cursor = Math.max(cursor, end);
  }
  if (cursor < length / 2) visible.push([cursor, length / 2]);
  return visible;
}

/** Bound texture dimensions exactly as the original static road painter did. */
export function roadSurfaceTextureSize(mapWidthM: number, mapDepthM: number) {
  const pixelsPerMeter = Math.min(ROAD_TEXTURE_PIXELS_PER_M, ROAD_TEXTURE_MAX_EDGE_PX / Math.max(mapWidthM, mapDepthM), Math.sqrt(ROAD_TEXTURE_MAX_AREA_PX2 / (mapWidthM * mapDepthM)));
  return { width: Math.max(1, Math.ceil(mapWidthM * pixelsPerMeter)), height: Math.max(1, Math.ceil(mapDepthM * pixelsPerMeter)) };
}
