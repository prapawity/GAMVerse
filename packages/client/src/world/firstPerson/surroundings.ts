import { artNoise, FLOOR_LOOKS, groundHeight, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { slopeHeightM } from "../surfaces/meadowSlopes";
import { houseAt, type House, type HouseDoor } from "./houses";

// Things that only make the world whole at eye level: windows on the outside of the houses, something along bare walls,
// and plants on the meadow around the map. They are drawn by each browser from the same map, so everybody sees the same.
// Nobody can bump into them: they hang on walls, stand close to them, or stand where nobody walks.

export type Extra = { asset: string; /** Map coordinates. */ x: number; z: number; rotation: number; /** Height over the world's zero. */ y: number };

const WINDOW = /^gv-window-/, WALL_REACH_M = 0.7, OUTSIDE_M = 0.6;
/** Beside a window or a door this much stays free. */
const APART_M = 0.35, DOOR_FREE_M = 1.1, CORNER_FREE_M = 0.6;
const BARE_FROM_M = 2.2, BARE_EVERY_M = 4.4, HANGS_AT_M = 0.95, BUSH_FROM_WALL_M = 0.62, OTHER_THINGS_M = 1.1;
const ON_WALLS = ["gv-board-cork-walnut", "gv-board-chalk-walnut", "gv-board-menu-walnut"] as const;
const BESIDE_WALLS = ["gv-bush-hydrangea-blue", "gv-bush-flowers-red", "gv-bush-hydrangea-pink", "gv-bush-flowers-yellow"] as const;

type Side = { house: House; index: number; axis: "horizontal" | "vertical"; line: number; from: number; to: number; out: readonly [number, number] };
const sidesOf = (house: House, index: number): Side[] => {
  const left = house.x - house.width / 2, right = house.x + house.width / 2, top = house.z - house.depth / 2, bottom = house.z + house.depth / 2;
  return [{ house, index, axis: "horizontal", line: top, from: left, to: right, out: [0, -1] }, { house, index, axis: "horizontal", line: bottom, from: left, to: right, out: [0, 1] },
    { house, index, axis: "vertical", line: left, from: top, to: bottom, out: [-1, 0] }, { house, index, axis: "vertical", line: right, from: top, to: bottom, out: [1, 0] }];
};
/** A model with rotation 0 looks south. */
const facing = ([x, z]: readonly [number, number]) => Math.atan2(x, z);
type Taken = { from: number; to: number };

/** What the outer walls of all houses get. */
export function houseFronts(layout: RoomLayout, houses: readonly House[], doors: readonly HouseDoor[]): Extra[] {
  const extras: Extra[] = [], heightAt = groundHeight(layout), windows = layout.props.filter((prop) => WINDOW.test(prop.asset));
  for (const side of houses.flatMap(sidesOf)) {
    const { house, axis, line, from, to, out } = side, flat = axis === "horizontal", at = (along: number, away: number) => (flat ? { x: along, z: line + out[1] * away } : { x: line + out[0] * away, z: along });
    const alongOf = (place: { x: number; z: number }) => (flat ? place.x : place.z), awayOf = (place: { x: number; z: number }) => Math.abs((flat ? place.z : place.x) - line), taken: Taken[] = [];
    for (const door of doors) if (awayOf(door) < WALL_REACH_M && alongOf(door) > from && alongOf(door) < to && door.out[0] === out[0] && door.out[1] === out[1]) taken.push({ from: alongOf(door) - door.widthM / 2 - DOOR_FREE_M, to: alongOf(door) + door.widthM / 2 + DOOR_FREE_M });
    for (const window of windows) {
      const along = alongOf(window), away = awayOf(window), half = (window.width ?? 2) / 2;
      if (away > WALL_REACH_M || along < from || along > to || houseAt([house], window) !== 0 || houseAt(houses, at(along, OUTSIDE_M)) !== -1) continue;
      extras.push({ asset: outerWindow(window, side), ...at(along, away), rotation: facing(out), y: house.baseY + (window.elevation ?? 0.8) });
      taken.push({ from: along - half - APART_M, to: along + half + APART_M });
    }
    for (const along of barePlaces(from + CORNER_FREE_M, to - CORNER_FREE_M, taken)) {
      const beside = at(along, BUSH_FROM_WALL_M), pick = Math.floor(artNoise(Math.round(along * 4), Math.round(line * 4), 3) * 97);
      if (houseAt(houses, at(along, OUTSIDE_M)) !== -1) continue;
      const y = heightAt(beside.x, beside.z), free = !layout.props.some((prop) => Math.hypot(prop.x - beside.x, prop.z - beside.z) < OTHER_THINGS_M);
      if (free && pick % 3 && isGrass(layout, beside.x, beside.z)) extras.push({ asset: BESIDE_WALLS[pick % BESIDE_WALLS.length]!, ...beside, rotation: facing(out), y });
      else extras.push({ asset: ON_WALLS[pick % ON_WALLS.length]!, ...at(along, 0.34), rotation: facing(out), y: house.baseY + HANGS_AT_M });
    }
  }
  return extras;
}

/** The same window from outside; every house has its own shutters, and neighbours differ. */
function outerWindow({ asset, width = 2 }: RoomLayoutProp, { index, line }: Side): string {
  if (width > 3) return asset;
  const shutters = ["gv-window-wide-white", "gv-window-wide-honey", "gv-window-wide-dark"] as const;
  return width < 2.2 ? asset : shutters[(index + (line > 0 ? 1 : 0)) % shutters.length]!;
}

/** Middles of the stretches of a wall where nothing is. */
function barePlaces(from: number, to: number, taken: readonly Taken[]): number[] {
  const places: number[] = [];
  let start = from;
  for (const { from: next, to: after } of [...taken].sort((a, b) => a.from - b.from).concat({ from: to, to })) {
    const length = next - start, count = length >= BARE_FROM_M ? Math.max(1, Math.round(length / BARE_EVERY_M)) : 0;
    for (let i = 0; i < count; i += 1) places.push(start + ((i + 0.5) / count) * length);
    start = Math.max(start, after);
  }
  return places;
}

/** Whether the uppermost floor at this place is grass. */
export function isGrass({ floors = [], ground }: Pick<RoomLayout, "floors" | "ground">, x: number, z: number): boolean {
  for (let i = floors.length - 1; i >= 0; i -= 1) {
    const floor = floors[i]!, dx = (x - floor.x) / (floor.width / 2), dz = (z - floor.z) / (floor.depth / 2);
    if (floor.shape === "round" ? dx * dx + dz * dz <= 1 : Math.abs(dx) <= 1 && Math.abs(dz) <= 1) return FLOOR_LOOKS[floor.look].side === "turf";
  }
  return FLOOR_LOOKS[ground?.look ?? "grass"].side === "turf";
}

const MEADOW_PLANTS = [["gv-bush-wide-green", 5], ["gv-bush-round-deep", 4], ["gv-bush-flowers-yellow", 2], ["gv-bush-hydrangea-blue", 1], ["gv-tree-round-green", 3], ["gv-tree-round-deep", 2], ["gv-tree-maple-spring", 2], ["gv-tree-pine-deep", 2]] as const;
const MEADOW_WEIGHT = MEADOW_PLANTS.reduce((sum, [, weight]) => sum + weight, 0);
/** The meadow around the map; trees at its end hide where it stops. */
export const MEADOW = { fromM: 2.5, toM: 33, everyM: 8.5, growShare: 0.62 } as const;

/** Bushes and trees at uneven distances on the meadow around the map. */
export function meadowPlants(size: { width: number; depth: number }, heightAt: (x: number, z: number) => number = () => 0): Extra[] {
  const plants: Extra[] = [], halfX = size.width / 2 + MEADOW.toM, halfZ = size.depth / 2 + MEADOW.toM, columns = Math.ceil((halfX * 2) / MEADOW.everyM), rows = Math.ceil((halfZ * 2) / MEADOW.everyM);
  for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) {
    const chance = (what: number) => artNoise(column, row, what, 57), x = -halfX + (column + 0.15 + chance(1) * 0.7) * MEADOW.everyM, z = -halfZ + (row + 0.15 + chance(2) * 0.7) * MEADOW.everyM;
    const outside = Math.hypot(Math.max(0, Math.abs(x) - size.width / 2), Math.max(0, Math.abs(z) - size.depth / 2));
    if (outside < MEADOW.fromM || outside > MEADOW.toM || chance(3) > MEADOW.growShare) continue;
    let pick = chance(4) * MEADOW_WEIGHT;
    const asset = MEADOW_PLANTS.find(([, weight]) => (pick -= weight) < 0)?.[0] ?? MEADOW_PLANTS[0][0];
    // Trees keep away from the edge: from above they would cover the map.
    if (asset.startsWith("gv-tree") && outside < 9) continue;
    plants.push({ asset, x, z, rotation: Math.floor(chance(5) * 4) * (Math.PI / 2), y: slopeHeightM(x + size.width / 2, z + size.depth / 2, size.width, size.depth, (px, pz) => heightAt(px - size.width / 2, pz - size.depth / 2)) });
  }
  return plants;
}
