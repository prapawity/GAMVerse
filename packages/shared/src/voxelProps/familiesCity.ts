/** Compact chairs, city buildings and street lights: the pieces the campus templates place in bulk. */
import { VOXEL_ANIM as A, voxelNoise as n } from "./voxelGrid.js";
import { DARK, FABRICS, METALS, WARM_LIGHT, WOODS, fabric, grain, variants } from "./kit.js";
import type { VoxelPropDef } from "./voxelPropTypes.js";

/** Half-metre chairs, so twenty fit round a meeting table and audiences fill rows. */
const compactChairs = variants("chair-compact", "Chair", "Seating", [{ id: "fabric", name: "upholstered" }, { id: "wood", name: "wooden" }], [...FABRICS.slice(0, 4), WOODS[0]!, WOODS[1]!],
  (shape, p) => ({ size: [8, 14, 8], collision: true, seat: 7, build: (g) => {
    const seat = shape.id === "wood" ? grain(p) : fabric(p);
    for (const [x, z] of [[0, 1], [7, 1], [0, 7], [7, 7]] as const) g.box(x, 0, z, x + 1, 6, z + 1, shape.id === "wood" ? p.dark : DARK);
    g.box(0, 6, 1, 8, 7, 8, seat).box(0, 7, 0, 8, 14, 1, seat).box(1, 13, 0, 7, 14, 1, p.dark);
  } }));

const WALLS = [
  { id: "brick", name: "brick", main: "#b65a3c", dark: "#8f432c", light: "#d0785a", accent: "#f2c14e" },
  { id: "stone", name: "stone", main: "#bfb8aa", dark: "#958e80", light: "#d9d3c7", accent: "#4fc3e8" },
  { id: "teal", name: "teal", main: "#3f8f88", dark: "#2c6a64", light: "#5fb0a8", accent: "#f2c14e" },
  { id: "cream", name: "cream", main: "#e7dcc2", dark: "#c4b796", light: "#f4ecd8", accent: "#d94f4f" },
] as const;
const BUILDINGS = [
  { id: "shop", name: "corner shop", w: 6, d: 5, floors: 1 },
  { id: "office", name: "office block", w: 8, d: 6, floors: 3 },
  { id: "tower", name: "tower", w: 6, d: 6, floors: 4 },
  { id: "warehouse", name: "warehouse", w: 10, d: 7, floors: 1 },
  { id: "terrace", name: "terrace", w: 9, d: 5, floors: 2 },
] as const;
const FLOOR_VOXELS = 48; // 3 m storeys

/** Hollow shells with window bands: few boxes for their size, so a city plaza stays cheap to draw. */
const buildings = variants("building", "Building", "Buildings", BUILDINGS, WALLS, (shape, p) => {
  const nx = shape.w * 16, nz = shape.d * 16, top = shape.floors * FLOOR_VOXELS;
  return { size: [nx, top + 8, nz], collision: true, editorRole: "building-prefab", build: (g) => {
    g.box(0, 0, 0, nx, top, nz, p.main).clear(2, 0, 2, nx - 2, top - 2, nz - 2);
    for (let f = 0; f < shape.floors; f += 1) {
      const y0 = f * FLOOR_VOXELS;
      g.box(0, y0 + FLOOR_VOXELS - 3, 0, nx, y0 + FLOOR_VOXELS - 1, nz, p.dark);
      for (let x = 8; x + 14 <= nx - 6; x += 24) {
        const lit = n(x, f, shape.w) > 0.55;
        const pane = lit ? WARM_LIGHT : "#6fa8c8";
        g.box(x, y0 + 16, nz - 1, x + 14, y0 + 36, nz, pane, lit ? A.glow : A.none).box(x, y0 + 16, 0, x + 14, y0 + 36, 1, pane);
      }
      for (let z = 8; z + 14 <= nz - 6; z += 24) g.box(0, y0 + 16, z, 1, y0 + 36, z + 14, "#6fa8c8").box(nx - 1, y0 + 16, z, nx, y0 + 36, z + 14, "#6fa8c8");
    }
    const door = Math.floor(nx / 2) - 8;
    g.box(door, 0, nz - 1, door + 16, 32, nz, DARK).box(door - 2, 32, nz - 1, door + 18, 34, nz, p.accent);
    g.box(0, top, 0, nx, top + 2, nz, p.dark).clear(2, top, 2, nx - 2, top + 2, nz - 2).box(2, top - 2, 2, nx - 2, top - 1, nz - 2, "#6b737c");
    if (shape.floors > 1) g.box(8, top, 8, 24, top + 8, 24, "#9aa3ad").box(nx - 20, top, nz - 16, nx - 8, top + 4, nz - 6, "#c3cad1");
    if (shape.id === "shop") g.box(4, 36, nz - 1, nx - 4, 44, nz, p.accent).box(4, 40, nz, nx - 4, 42, nz, p.accent);
  } };
});

const streetLights = variants("street-light", "Street light", "Outdoor", [{ id: "curved", name: "curved" }, { id: "square", name: "square" }, { id: "traffic", name: "traffic light" }], METALS.slice(0, 2),
  (shape, p) => ({ size: [8, 58, 8], collision: true, build: (g) => {
    g.box(2, 0, 2, 6, 2, 6, p.dark).box(3, 2, 3, 5, 52, 5, p.main);
    if (shape.id === "traffic") { g.box(2, 40, 4, 6, 54, 8, DARK); for (const [y, c, anim] of [[50, "#d94f4f", A.blink], [46, "#f2c14e", A.none], [42, "#4aa36c", A.glow]] as const) g.box(3, y, 7, 5, y + 2, 8, c, anim); return; }
    if (shape.id === "curved") g.box(3, 52, 3, 5, 54, 8, p.main).box(2, 50, 5, 6, 52, 8, WARM_LIGHT, A.glow);
    else g.box(1, 52, 1, 7, 54, 7, p.dark).box(2, 50, 2, 6, 52, 6, WARM_LIGHT, A.glow);
  } }));

/** Half-metre kitchen and bathroom pieces for the tight starter rooms. */
const slim = variants("slim", "Slim", "Kitchen", [{ id: "fridge", name: "fridge" }, { id: "cabinet", name: "cabinet" }], METALS.slice(0, 4),
  (shape, p) => ({ size: [8, shape.id === "fridge" ? 26 : 16, 8], collision: true, build: (g) => {
    const h = shape.id === "fridge" ? 26 : 16;
    g.box(0, 0, 0, 8, h, 8, p.main).box(0, 1, 7, 8, h - 1, 8, p.light).box(6, 3, 8 - 1, 7, h - 3, 8, p.dark);
    if (shape.id === "fridge") g.box(0, 17, 7, 8, 18, 8, p.dark); else g.box(0, h - 1, 0, 8, h, 8, p.dark);
  } }));

const STONES = [
  { id: "grey", name: "grey", main: "#9a9890", dark: "#76746c", light: "#bdbab1", accent: "#6f8f3e" },
  { id: "sand", name: "sandstone", main: "#c9a878", dark: "#a1825a", light: "#e0c79c", accent: "#6f8f3e" },
  { id: "moss", name: "mossy", main: "#8c8f86", dark: "#686b62", light: "#adb0a6", accent: "#5f8f3e" },
] as const;
/** Lumpy boulders for parks and pond edges, with a little moss on top. */
const rocks = variants("rock", "Rock", "Outdoor", [{ id: "small", name: "small", s: 10, h: 6 }, { id: "medium", name: "medium", s: 18, h: 11 }, { id: "large", name: "large", s: 28, h: 16 }], STONES,
  (shape, p) => ({ size: [shape.s, shape.h, shape.s], collision: true, build: (g) => {
    const r = shape.s / 2;
    g.blob(r, 0, r, r, shape.h, r * 0.85, (x, y, z) => (y >= shape.h - 2 && n(x, y, z) > (p.id === "moss" ? 0.3 : 0.75) ? p.accent : n(x, y, z, 3) > 0.7 ? p.dark : n(x, y, z, 5) > 0.85 ? p.light : p.main));
  } }));

export const CITY_FAMILIES: readonly VoxelPropDef[] = [...compactChairs, ...buildings, ...streetLights, ...slim, ...rocks];
