import { artNoise as noise, mixRgb, toneRgb as tone, type Rgb } from "../voxelArt/artColour.js";
import { ART_VOXELS_PER_M } from "../voxelArt/artGrid.js";
import { ART_LIFT, GROUND_SHADOW } from "../voxelArt/spriteBake.js";
import { continues, depthInside, levelOf, liftsOthers, MIDDLE_PX, reachesSouth, RIM_PX, RIM_RELIEF, type ContactShadow, type FloorPlan, type GroundPlan } from "./groundPlan.js";

/** The ground is painted in square pictures, one art pixel per 1/32 m. Both views of the map show the same pictures. */
export const GROUND_TILE_PX = 256;
export const GROUND_TILE_M = GROUND_TILE_PX / ART_VOXELS_PER_M;
/**
 * above: every place where it is, for the 3D view, which has real heights.
 * map: as the 2D map looks at it, with higher ground moved up the picture and its front side in sight.
 */
export type GroundView = "above" | "map";

const FRINGE_PX = 5, SHALLOW_PX = 11;
/** How far away a neighbour can still change the edge of a floor. */
const EDGE_REACH_PX = 16;
/** Sunlight goes this many pixels east and south while it falls one cube, a little flatter than on the models. */
const SUN_DX = 0.8, SUN_DZ = 0.5, SUN_SHADE = 0.36, SUN_REACH_CUBES = 40;
/** An edge this high catches the light on the sunny sides; a really high one also gets an outline on the far sides. */
const LIT_EDGE_CUBES = 3, OUTLINED_EDGE_CUBES = 8;

type Floors = readonly FloorPlan[];
/** Result of the last question about a pixel; one object for all of them, because there are millions. */
const hit = { colour: 0, relief: 0 };

const RIM_STONE: Rgb = 0x9b92a8, FOAM: Rgb = 0xe6f8ff;
/** Fills `hit` with the floor at this pixel. False where something below shows through its edge. */
function floorPixel(floor: FloorPlan, x: number, y: number): boolean {
  const inside = depthInside(floor, x, y);
  if (inside < 0) return false;
  hit.relief = floor.relief;
  hit.colour = floor.paint(x, y);
  if (floor.edge === "fringe") {
    if (inside > FRINGE_PX || continues(floor, x, y, FRINGE_PX + 1)) return true;
    return inside >= noise(x >> 1, y >> 1, 11) * FRINGE_PX;
  }
  if (floor.edge === "bound") { if (inside < 2) hit.colour = tone(hit.colour, inside === 0 ? 0.82 : 0.92); return true; }
  if (floor.edge !== "shore" || inside >= MIDDLE_PX) { if (floor.edge === "shore") hit.colour = tone(hit.colour, 0.88); return true; }
  // Water: a stone rim, a light strip along the shore, then deeper and darker toward the middle.
  const open = continues(floor, x, y, MIDDLE_PX);
  if (inside < RIM_PX && !open) {
    const stone = noise(Math.floor((x + y) / 9), Math.floor((x - y) / 9), 12), joint = (x + y) % 9 === 0 || (x - y + 65536) % 9 === 0;
    hit.relief = RIM_RELIEF;
    hit.colour = joint ? tone(RIM_STONE, 0.78) : tone(RIM_STONE, (inside === 0 ? 0.92 : 1.05) + (stone - 0.5) * 0.14);
    return true;
  }
  const wobble = inside + Math.floor(noise(x >> 3, y >> 3, 13) * 4);
  if (open) hit.colour = tone(hit.colour, 0.88);
  else if (inside < RIM_PX + 2 && (x + y) % 9 < 5) hit.colour = FOAM;
  else if (wobble < RIM_PX + SHALLOW_PX) hit.colour = mixRgb(hit.colour, 0xb8f0e6, 0.38);
  return true;
}

const SOIL: Rgb = 0x7b4a2d, SOIL_STONE: Rgb = 0xa3826a;
/**
 * The front side of higher ground, `down` pixels below its edge. `height` is the whole side in pixels, `top` the
 * colour of the ground at the edge.
 */
function sidePixel(plan: GroundPlan, floor: FloorPlan | undefined, top: Rgb, x: number, down: number, height: number): Rgb {
  const side = floor?.side ?? plan.groundSide, colour = floor ? (floor.edge === "shore" ? RIM_STONE : floor.colour) : plan.groundColour;
  const foot = down >= height - 2 && height > 4 ? 0.8 : 1;
  if (side === "turf") {
    // Grass hangs over the edge in uneven tufts; below it is earth with stones.
    const lip = 1 + Math.floor(noise(x >> 1, 1, 31) * Math.min(5, height / 2));
    if (down < lip) return tone(top, down === lip - 1 ? 0.7 : 0.9);
    if (down === lip) return tone(SOIL, 0.62);
    const stone = noise(Math.floor(x / 6), Math.floor((down + (Math.floor(x / 6) % 2) * 3) / 6), 32);
    return tone(stone > 0.74 ? SOIL_STONE : SOIL, (stone > 0.74 && (down % 6 === 0 || x % 6 === 0) ? 0.72 : 0.94 - (0.2 * down) / height) * foot);
  }
  if (side === "cloth") return tone(colour, 0.7);
  if (side === "boards") {
    if (x % 32 < 4 && height > 6) return tone(colour, x % 32 === 0 ? 0.74 : 0.58);
    return tone(colour, (down % 6 === 5 ? 0.46 : down % 6 === 0 ? 0.8 : 0.68) * foot);
  }
  const block = mixRgb(colour, 0x8f8794, 0.3);
  if (floor?.steps || height < 6) return tone(block, down === 0 ? 0.86 : 0.74);
  if (down < 3) return tone(block, down === 2 ? 0.58 : 1.02);
  const course = Math.floor((down - 3) / 8), along = x + (course % 2) * 8;
  if ((down - 3) % 8 === 7 || along % 16 === 0) return tone(block, 0.56);
  return tone(block, (0.76 + noise(Math.floor(along / 16), course, 33) * 0.12 + ((down - 3) % 8 === 0 ? 0.08 : 0)) * foot);
}

/** The whole front side of a floor, `height` pixels tall with its upper edge in row 0. Floor -1 is the ground of the map. */
export function paintGroundSide(plan: GroundPlan, floorIndex: number, width: number, height: number): Uint32Array {
  const floor = plan.floors[floorIndex], top = floor ? (floor.edge === "shore" ? RIM_STONE : floor.colour) : plan.groundColour, pixels = new Uint32Array(width * height);
  for (let down = 0, at = 0; down < height; down += 1) for (let x = 0; x < width; x += 1, at += 1) pixels[at] = sidePixel(plan, floor, top, x, down, height);
  return pixels;
}

/** A piece of ground seen straight from above, in samples that are `step` pixels apart. */
type Patch = { left: number; top: number; step: number; width: number; height: number; colour: Uint32Array; level: Int16Array; floor: Int16Array };

/** Samples in a row and in a column for which the floors are looked up together. */
const STRETCH_SAMPLES = 16;
function samplePatch(plan: GroundPlan, floors: Floors, left: number, top: number, width: number, height: number, step: number): Patch {
  const patch: Patch = { left, top, step, width, height, colour: new Uint32Array(width * height), level: new Int16Array(width * height), floor: new Int16Array(width * height).fill(-1) };
  const across = Array.from({ length: Math.ceil(width / STRETCH_SAMPLES) }, (_, i) => { const from = left + i * STRETCH_SAMPLES * step; return floors.flatMap((floor, number) => (floor.left < from + STRETCH_SAMPLES * step && floor.right > from ? [number] : [])); });
  // A few rows and columns at a time: of the hundreds of floors of a village only some lie there.
  for (let rows = 0; rows < height; rows += STRETCH_SAMPLES) for (let part = 0; part < across.length; part += 1) {
    const south = Math.min(height, rows + STRETCH_SAMPLES), from = part * STRETCH_SAMPLES, to = Math.min(width, from + STRETCH_SAMPLES), first = Math.floor(top + rows * step), last = Math.floor(top + (south - 1) * step);
    const numbers = across[part]!.filter((i) => floors[i]!.top <= last && reachesSouth(floors[i]!) > first), here = numbers.map((i) => floors[i]!), uneven = here.some(liftsOthers);
    for (let row = rows; row < south; row += 1) {
      const y = Math.floor(top + row * step);
      for (let column = from, at = row * width + from; column < to; column += 1, at += 1) {
        const x = Math.floor(left + column * step);
        let found = here.length - 1;
        while (found >= 0 && !floorPixel(here[found]!, x, y)) found -= 1;
        if (found < 0) { patch.colour[at] = plan.ground(x, y); continue; }
        patch.floor[at] = numbers[found]!;
        patch.colour[at] = hit.colour;
        patch.level[at] = hit.relief + (uneven ? levelOf(here, found, x, y) : 0);
      }
    }
  }
  return patch;
}

/** Lowest and highest ground that these floors can make, in cubes. */
function heightRange(floors: Floors): { low: number; high: number } {
  let low = 0, high = 0, carried = 0;
  for (const { rise, from, relief, edge } of floors) {
    const top = Math.max(rise ?? 0, from);
    if (relief > 0) carried += relief;
    low = Math.min(low, relief);
    high = Math.max(high, top + (edge === "shore" ? RIM_RELIEF : 0));
  }
  return { low, high: high + carried };
}

/** Sunlight from the north-west: shade beside everything higher, and a light line along edges. `from` leaves out the margin. */
function light(patch: Patch, reach: number, from: { column: number; row: number }): void {
  const { width, height, level, colour } = patch, stride = reach > 16 ? 2 : 1, source = colour.slice();
  const offsets = Array.from({ length: Math.floor(reach / stride) }, (_, i) => { const up = (i + 1) * stride; return { up, at: Math.round(up * SUN_DZ) * width + Math.round(up * SUN_DX) }; }).filter(({ at }) => at > 0);
  for (let row = from.row; row < height - 1; row += 1) for (let column = from.column; column < width - 1; column += 1) {
    const at = row * width + column, here = level[at]!;
    let shaded = false;
    for (const offset of offsets) if (level[at - offset.at]! >= here + offset.up) { shaded = true; break; }
    if (shaded) { colour[at] = mixRgb(source[at]!, GROUND_SHADOW.colour, SUN_SHADE); continue; }
    if (here - level[at + 1]! >= OUTLINED_EDGE_CUBES || here - level[at - width]! >= OUTLINED_EDGE_CUBES) colour[at] = tone(source[at]!, 0.6);
    else if (here - level[at + width]! >= LIT_EDGE_CUBES || here - level[at - 1]! >= LIT_EDGE_CUBES) colour[at] = tone(source[at]!, 1.2);
  }
}

const touches = (area: { left: number; right: number; top: number; bottom: number }, left: number, top: number, width: number, height: number) => area.left < left + width && area.right > left && area.top < top + height && area.bottom > top;

function darken(patch: Patch, shadow: ContactShadow): void {
  const { left, top, width, height, colour } = patch;
  for (let y = Math.max(shadow.top, top); y < Math.min(shadow.bottom, top + height); y += 1) for (let x = Math.max(shadow.left, left); x < Math.min(shadow.right, left + width); x += 1) {
    const away = shadow.from === "north" ? y - shadow.top : shadow.from === "south" ? shadow.bottom - 1 - y : shadow.from === "west" ? x - shadow.left : shadow.right - 1 - x;
    if (shadow.slant && (x < shadow.left + (away >> 1) || x >= shadow.right - (shadow.alpha.length >> 1) + (away >> 1))) continue;
    const at = (y - top) * width + x - left;
    colour[at] = mixRgb(colour[at]!, GROUND_SHADOW.colour, shadow.alpha[away]!);
  }
}

/**
 * Looks at the patch as the 2D map does. Each column is drawn from the far end to the near one, so that nearer ground
 * covers what lies behind it. Returns `columns` × `rows` samples from (column, row) of the patch on.
 */
function lookAtMap(plan: GroundPlan, floors: Floors, patch: Patch, fromColumn: number, columns: number, firstRow: number, rows: number): Uint32Array {
  const { width, height, level, colour, floor, step } = patch, picture = new Uint32Array(columns * rows), lift = ART_LIFT / step;
  for (let column = 0; column < columns; column += 1) for (let row = 0; row < height - 1; row += 1) {
    const at = row * width + fromColumn + column, up = Math.round(level[at]! * lift), below = Math.round(level[at + width]! * lift), place = row - firstRow - up;
    if (place >= 0 && place < rows) picture[place * columns + column] = colour[at]!;
    for (let down = 0; down < up - below; down += 1) {
      const line = place + 1 + down;
      if (line >= 0 && line < rows) picture[line * columns + column] = sidePixel(plan, floors[floor[at]!], colour[at]!, Math.floor(patch.left + (fromColumn + column) * step), Math.floor(down * step), Math.round((up - below) * step));
    }
  }
  return picture;
}

/** Paints tile (column, row) as 0xRRGGBB pixels. Outside of the map the ground continues. */
export function paintGroundTile(plan: GroundPlan, column: number, row: number, view: GroundView = "above"): Uint32Array {
  const size = GROUND_TILE_PX, left = column * size, top = row * size;
  // Neighbours just outside still matter: a path next door decides whether an edge is drawn, a hill in the south may cover the tile.
  const near = (margin: number, south: number) => plan.floors.filter((floor) => touches(floor, left - margin, top - margin, size + margin * 2, size + margin + south));
  const all = heightRange(plan.floors), floors = near(EDGE_REACH_PX + SUN_REACH_CUBES, EDGE_REACH_PX + Math.ceil(all.high * ART_LIFT)), { low, high } = heightRange(floors);
  const reach = Math.min(SUN_REACH_CUBES, high - low), west = Math.ceil(reach * SUN_DX) + 1;
  const above = view === "above" ? 0 : Math.ceil(-low * ART_LIFT), below = view === "above" ? 0 : Math.ceil(high * ART_LIFT), north = above + Math.ceil(reach * SUN_DZ) + 1;
  const patch = samplePatch(plan, floors, left - west, top - north, size + west + 1, size + north + below + 2, 1);
  if (reach > 0) light(patch, reach, { column: west, row: north - above });
  for (const shadow of plan.shadows) if (touches(shadow, patch.left, patch.top, patch.width, patch.height)) darken(patch, shadow);
  if (view === "map" && reach > 0) return lookAtMap(plan, floors, patch, west, size, north, size);
  const pixels = new Uint32Array(size * size);
  for (let y = 0; y < size; y += 1) pixels.set(patch.colour.subarray((y + north) * patch.width + west, (y + north) * patch.width + west + size), y * size);
  return pixels;
}

/** A small picture of the whole map, `pxPerM` pixels per metre: for far away ground, the minimap and as a stand-in. */
export function groundOverviewSize(plan: Pick<GroundPlan, "widthPx" | "depthPx">, pxPerM: number): { width: number; height: number } {
  const step = ART_VOXELS_PER_M / pxPerM;
  return { width: Math.max(1, Math.round(plan.widthPx / step)), height: Math.max(1, Math.round(plan.depthPx / step)) };
}
/** Rows `from` to `to` of the small picture, or only some of its columns there, so that a large map can be painted over several frames. */
export function paintGroundOverview(plan: GroundPlan, pxPerM: number, from = 0, to = groundOverviewSize(plan, pxPerM).height, view: GroundView = "above", columns?: readonly [from: number, to: number]): { width: number; height: number; pixels: Uint32Array } {
  // Two samples per pixel in each direction, then their average.
  const step = ART_VOXELS_PER_M / pxPerM / 2, [west, east] = columns ?? [0, groundOverviewSize(plan, pxPerM).width], width = east - west, height = to - from, all = view === "map" ? heightRange(plan.floors) : { low: 0, high: 0 };
  const north = Math.ceil((-all.low * ART_LIFT) / step), rows = height * 2 + north + Math.ceil((all.high * ART_LIFT) / step) + 1, top = (from * 2 - north) * step, left = west * 2 * step;
  const floors = plan.floors.filter((floor) => touches(floor, left, top, width * 2 * step, rows * step)), patch = samplePatch(plan, floors, left + step * 0.4, top + step * 0.4, width * 2, rows, step);
  const fine = lookAtMap(plan, floors, view === "map" ? patch : { ...patch, level: new Int16Array(patch.level.length) }, 0, width * 2, north, height * 2), pixels = new Uint32Array(width * height);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < 4; i += 1) { const colour = fine[(y * 2 + (i >> 1)) * width * 2 + x * 2 + (i & 1)]!; r += colour >> 16; g += (colour >> 8) & 255; b += colour & 255; }
    pixels[y * width + x] = (Math.round(r / 4) << 16) | (Math.round(g / 4) << 8) | Math.round(b / 4);
  }
  return { width, height, pixels };
}
