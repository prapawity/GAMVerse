import { artNoise, type Rgb } from "../voxelArt/artColour.js";
import { ART_VOXELS_PER_M } from "../voxelArt/artGrid.js";
import type { ArtModelDef } from "../artLibrary/artModelTypes.js";

/** Light on the floor as a small picture with see-through pixels, the same in both views. */
export type LightPool = {
  width: number; height: number;
  /** Where the model's ground centre lies in the picture. */
  originX: number; originY: number;
  colour: Rgb;
  /** Strength 0..1 per pixel. */
  alpha: Float32Array;
};

const LAMP_ALPHA = 0.32, LAMP_STEPS = 5;
/** Floor light looks a little flat from above. */
const LAMP_DEPTH = 0.82;
const SUN_ALPHA = 0.3, SUN_REACH_PX = 74, SUN_SLANT = 0.35, SUN_FADE_PX = 92, SUN_COLOUR: Rgb = 0xfff0b8;
const PANE_PX = 24, BAR_PX = 3, ROW_PX = 26;

/** A round pool under a lamp, in a few clear steps like the rest of the art. */
function lampPool(radiusM: number, colour: Rgb): LightPool {
  const rx = Math.max(4, Math.round(radiusM * ART_VOXELS_PER_M)), ry = Math.round(rx * LAMP_DEPTH), width = rx * 2, height = ry * 2, alpha = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const away = Math.hypot((x + 0.5 - rx) / rx, (y + 0.5 - ry) / ry);
    // Every second pixel changes step a little later, which softens the rings without blurring them.
    if (away < 1) alpha[y * width + x] = (Math.ceil((1 - away) * LAMP_STEPS + ((x + y) % 2) * 0.35 - 0.35) / LAMP_STEPS) * LAMP_ALPHA;
  }
  return { width, height, originX: rx, originY: ry, colour, alpha };
}

/** Sunlight that falls through a window: slanted panes on the floor in front of the wall. */
function sunPatch(widthPx: number, depthPx: number): LightPool {
  const panes = Math.max(1, Math.round(widthPx / PANE_PX)), pane = widthPx / panes, width = widthPx + Math.ceil(SUN_REACH_PX * SUN_SLANT), alpha = new Float32Array(width * SUN_REACH_PX);
  for (let y = 0; y < SUN_REACH_PX; y += 1) for (let i = 0; i < widthPx; i += 1) {
    if (i % pane < BAR_PX || i > widthPx - BAR_PX || y % ROW_PX < BAR_PX) continue;
    alpha[y * width + i + Math.round(y * SUN_SLANT)] = SUN_ALPHA * (1 - y / SUN_FADE_PX) * (artNoise(i >> 1, y >> 1, 3) > 0.94 ? 0.8 : 1);
  }
  return { width, height: SUN_REACH_PX, originX: widthPx / 2, originY: -Math.ceil(depthPx / 2) - 2, colour: SUN_COLOUR, alpha };
}

/** The light a model throws on the ground, or null. Windows need none in their data: daylight comes with them. */
export function lightPoolOf(def: Pick<ArtModelDef, "category" | "light" | "size" | "wall" | "search">): LightPool | null {
  if (def.category === "windows" && def.wall !== undefined && !def.search?.includes("no-sun")) return sunPatch(def.size[0], def.size[2]);
  return def.light ? lampPool(def.light.radiusM, def.light.colour) : null;
}
