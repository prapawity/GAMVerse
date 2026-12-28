import { DEFAULT_MAP_SIZE_M, type RoomLayout } from "@gammyverse/shared";

export type CityBox = { x: number; z: number; y: number; width: number; depth: number; height: number; color: string };
const DISTRICT_REACH_M = 144, ROAD_WIDTH_M = 12, SIDEWALK_WIDTH_M = 4, BLOCK_PITCH_M = 30;
const CROSS_STREET_WIDTH_M = 9, DISTRICT_ROW_OFFSETS_M = [29, 64, 99];
const cache = new WeakMap<RoomLayout, readonly CityBox[]>();
const FACADES = ["#c5c9c9", "#b7c5ce", "#d8cbb5", "#c2bdb5", "#aab7bc"];
/** The saved Town marker also enables the city around offices created before the backdrop existed. */
export const isTownLayout = (layout: RoomLayout | null | undefined) => Boolean(layout?.zones.some(zone => zone.id === "town-square"));

/** Render-only city geometry. It never enters saved props, collision or the playable world bounds. */
export function cityBackdrop(layout: RoomLayout): readonly CityBox[] {
  if (!isTownLayout(layout)) return [];
  const cached = cache.get(layout);
  if (cached) return cached;
  const { width, depth } = layout.dimensions ?? DEFAULT_MAP_SIZE_M, boxes: CityBox[] = [];
  const box = (x: number, z: number, w: number, d: number, y: number, height: number, color: string) => boxes.push({ x, z, width: w, depth: d, y, height, color });
  // Four separate strips leave every playable square metre untouched.
  for (const side of [-1, 1]) {
    box(side * (width / 2 + DISTRICT_REACH_M / 2), 0, DISTRICT_REACH_M, depth + DISTRICT_REACH_M * 2, 0, 0.04, "#bcc2c4");
    box(0, side * (depth / 2 + DISTRICT_REACH_M / 2), width, DISTRICT_REACH_M, 0, 0.04, "#bcc2c4");
  }
  const building = (x: number, z: number, index: number) => {
    const style = index % 3;
    const w = 15 + index % 3 * 2, d = 15 + index % 2 * 3, height = style === 2 ? 6 : 9 + index % 5 * 3, facade = FACADES[index % FACADES.length]!;
    box(x, z, w, d, 0.08, height, facade);
    // Recessed blue glass ribbons wrap all four facades beneath pale floor slabs.
    for (let level = 2; level < height - 1; level += 3) {
      if (style === 1) {
        // Masonry offices have individual tall bays, alternating with the glass ribbon buildings.
        for (let column = -w / 2 + 2; column < w / 2 - 1; column += 3.4) {
          box(x + column, z + d / 2 + 0.04, 1.5, 0.08, level, 1.9, "#3c5b6c");
          box(x + column, z - d / 2 - 0.04, 1.5, 0.08, level, 1.9, "#3c5b6c");
        }
      } else box(x, z + d / 2 + 0.03, w - 1.2, 0.08, level, 1.65, "#577d8e");
      box(x, z - d / 2 - 0.03, w - 1.2, 0.08, level, 1.65, "#70919d");
      box(x + w / 2 + 0.03, z, 0.08, d - 1.2, level, 1.65, "#70919d");
      box(x - w / 2 - 0.03, z, 0.08, d - 1.2, level, 1.65, "#577d8e");
    }
    box(x, z, w + 0.6, d + 0.6, height, 0.45, "#e0dfd6");
    box(x, z, w - 1.4, d - 1.4, height + 0.45, 0.08, "#6d777c");
    box(x - 3, z + 2, 3.4, 3.8, height + 0.5, 1.4, "#b4bdc0");
    box(x + 2, z - 3, 3.2, 5, height + 0.5, 0.22, "#3c5b6c");
    box(x + 3, z + 2, 1.5, 2, height + 0.5, 0.8, "#b4bdc0");
    if (style === 2) {
      box(x, z + d / 2 + 1, w + 1.5, 2.6, 3, 0.25, "#3c5b6c");
      box(x, z + d / 2 + 0.05, w - 2.5, 0.12, 0.4, 2.3, "#70919d");
      box(x - w / 2 + 1, z, 0.5, d, 0.1, height, "#e0dfd6");
    }
  };
  const parkedCar = (x: number, z: number, horizontal: boolean, index: number) => {
    const w = horizontal ? 4.4 : 1.9, d = horizontal ? 1.9 : 4.4;
    box(x, z, w, d, 0.2, 0.8, index % 3 === 0 ? "#9d5250" : FACADES[index % FACADES.length]!);
    box(x, z, w * 0.55, d * 0.7, 1, 0.6, "#3c5b6c");
    box(x, z, w * 0.4, d * 0.6, 1.6, 0.06, "#b7c5ce");
  };
  let ordinal = 0;
  for (const horizontal of [true, false]) for (const sign of [-1, 1]) {
    const span = horizontal ? width : depth, edge = (horizontal ? depth : width) / 2;
    const rect = (along: number, away: number, w: number, d: number, y: number, h: number, color: string) => horizontal ? box(along, sign * away, w, d, y, h, color) : box(sign * away, along, d, w, y, h, color);
    rect(0, edge + ROAD_WIDTH_M / 2, span + ROAD_WIDTH_M * 2, ROAD_WIDTH_M, 0.05, 0.03, "#414b55");
    rect(0, edge + ROAD_WIDTH_M + SIDEWALK_WIDTH_M / 2, span + ROAD_WIDTH_M * 2, SIDEWALK_WIDTH_M, 0.09, 0.12, "#d3d4cf");
    for (const offset of [47, 82, 117]) {
      rect(0, edge + offset, span + DISTRICT_REACH_M * 2, CROSS_STREET_WIDTH_M, 0.05, 0.03, "#414b55");
      for (const curb of [-1, 1]) rect(0, edge + offset + curb * 5.5, span + DISTRICT_REACH_M * 2, 2, 0.09, 0.12, "#d3d4cf");
      for (let along = -span / 2 - DISTRICT_REACH_M + 3; along < span / 2 + DISTRICT_REACH_M; along += 6) rect(along, edge + offset, 2.8, 0.14, 0.09, 0.02, "#f2eee1");
    }
    for (let along = -span / 2; along < span / 2; along += 6) rect(along + 1.5, edge + ROAD_WIDTH_M / 2, 2.8, 0.14, 0.09, 0.02, "#f2eee1");
    let block = 0;
    for (let along = -span / 2 + 12; along < span / 2; along += BLOCK_PITCH_M, block++) {
      if (block % 2 === 1 && along + BLOCK_PITCH_M < span / 2) {
        const crossing = along + BLOCK_PITCH_M / 2;
        rect(crossing, edge + DISTRICT_REACH_M / 2, CROSS_STREET_WIDTH_M, DISTRICT_REACH_M, 0.05, 0.03, "#414b55");
        for (let away = edge + 3; away < edge + DISTRICT_REACH_M; away += 6) rect(crossing, away, 0.14, 2.8, 0.1, 0.02, "#f2eee1");
      }
      for (const offset of DISTRICT_ROW_OFFSETS_M) {
        const away = edge + offset;
        building(horizontal ? along : sign * away, horizontal ? sign * away : along, ordinal++);
        const carAway = edge + offset + 13;
        parkedCar(horizontal ? along + 4 : sign * carAway, horizontal ? sign * carAway : along + 4, horizontal, ordinal);
      }
      // Zebra crossings, paving joints and street-light posts identify the urban perimeter at small scale.
      for (let stripe = 0; stripe < 7; stripe++) rect(along, edge + 1 + stripe * 1.5, 3.5, 0.65, 0.1, 0.025, "#f2eee1");
      rect(along + 9, edge + ROAD_WIDTH_M + 2, 0.22, 0.22, 0.2, 5, "#59676e");
      rect(along + 9, edge + ROAD_WIDTH_M + 1.3, 0.7, 1.8, 5.2, 0.2, "#e0dfd6");
      rect(along, edge + 15.2, 22, 0.08, 0.22, 0.01, "#bcc2c4");
    }
  }
  for (const east of [-1, 1]) for (const south of [-1, 1]) {
    for (const x of DISTRICT_ROW_OFFSETS_M) for (const z of DISTRICT_ROW_OFFSETS_M) building(east * (width / 2 + x), south * (depth / 2 + z), ordinal++);
  }
  cache.set(layout, boxes);
  return boxes;
}
