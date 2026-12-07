/** Shared palettes and drawing helpers for the voxel prop families. */
import { VoxelGrid, voxelNoise as n } from "./voxelGrid.js";
import type { VoxelPropDef } from "./voxelPropTypes.js";

export type Palette = { id: string; name: string; main: string; dark: string; light: string; accent: string };

export const FABRICS: readonly Palette[] = [
  { id: "teal", name: "teal", main: "#2fa596", dark: "#1d7a6e", light: "#45c9b8", accent: "#f2c14e" },
  { id: "plum", name: "plum", main: "#7d5ab5", dark: "#5e4290", light: "#9a76d1", accent: "#ef7b6b" },
  { id: "rust", name: "rust", main: "#c8643b", dark: "#9a4a2a", light: "#e0855a", accent: "#f4d06f" },
  { id: "navy", name: "navy", main: "#34508f", dark: "#24386a", light: "#4d6db3", accent: "#f2c14e" },
  { id: "moss", name: "moss", main: "#6f8f3e", dark: "#4f6a2a", light: "#8fb055", accent: "#f0d9a8" },
  { id: "rose", name: "rose", main: "#d9798b", dark: "#b0576a", light: "#f0a0b0", accent: "#fff2c4" },
  { id: "sand", name: "sand", main: "#d8c49a", dark: "#b8a274", light: "#ece0bf", accent: "#7a4c30" },
  { id: "slate", name: "slate", main: "#5f6b7a", dark: "#454f5b", light: "#7d8a9a", accent: "#4fc3e8" },
];
export const WOODS: readonly Palette[] = [
  { id: "oak", name: "oak", main: "#c48a55", dark: "#9b6a40", light: "#d9a874", accent: "#e8c35a" },
  { id: "walnut", name: "walnut", main: "#7a4c30", dark: "#5b3a26", light: "#94623f", accent: "#e8c35a" },
  { id: "birch", name: "birch", main: "#e2c99a", dark: "#c4a979", light: "#f1e0bd", accent: "#5f6b7a" },
  { id: "cherry", name: "cherry", main: "#9c4a35", dark: "#7a3627", light: "#b86448", accent: "#f0d9a8" },
  { id: "white", name: "white", main: "#eceae4", dark: "#c9c6bd", light: "#f8f7f3", accent: "#4fc3e8" },
  { id: "black", name: "black", main: "#33363d", dark: "#22252a", light: "#4a4e57", accent: "#e0703a" },
];
export const METALS: readonly Palette[] = [
  { id: "steel", name: "steel", main: "#9aa3ad", dark: "#6b737c", light: "#c3cad1", accent: "#4fc3e8" },
  { id: "graphite", name: "graphite", main: "#454a52", dark: "#2b2f36", light: "#646a74", accent: "#5fe3ff" },
  { id: "white", name: "white", main: "#e8ecef", dark: "#b9c2ca", light: "#f6f8f9", accent: "#ff6b6b" },
  { id: "mint", name: "mint", main: "#8fd3c1", dark: "#5fae9a", light: "#b6e6d8", accent: "#f2c14e" },
  { id: "red", name: "red", main: "#d94f4f", dark: "#a83838", light: "#ee7373", accent: "#fff2c4" },
  { id: "yellow", name: "yellow", main: "#f2c14e", dark: "#c99a2e", light: "#f8d77f", accent: "#2b2f36" },
];
export const SCREEN = "#4fc3e8", SCREEN_LIGHT = "#bdf4ff", DARK = "#2b2f36", WARM_LIGHT = "#fff2c4", LEAF = ["#3e8e41", "#4aa84d", "#5fc25a", "#357a38"];

/** Wood grain: occasional darker streaks along the rows. */
export const grain = (p: Palette) => (x: number, y: number, z: number) => (y % 3 === 0 && n(x, 0, z) > 0.45 ? p.dark : p.main);
/** Soft fabric: a light speckle. */
export const fabric = (p: Palette) => (x: number, y: number, z: number) => (n(x, y, z) > 0.82 ? p.light : p.main);
export const pick = <T,>(list: readonly T[], x: number, y: number, z: number, seed = 0) => list[Math.floor(n(x, y, z, seed) * list.length)]!;

export function legs(g: VoxelGrid, x0: number, z0: number, x1: number, z1: number, h: number, colour: string, size = 2) {
  for (const [x, z] of [[x0, z0], [x1 - size, z0], [x0, z1 - size], [x1 - size, z1 - size]] as const) g.box(x, 0, z, x + size, h, z + size, colour);
}

/** Product of a family's variants: one prop per (shape, palette) pair. */
export function variants<S extends { id: string; name: string }, P extends Palette>(
  family: string, label: string, group: string, shapes: readonly S[], palettes: readonly P[],
  make: (shape: S, palette: P) => Omit<VoxelPropDef, "asset" | "label" | "group">,
): VoxelPropDef[] {
  return shapes.flatMap((shape) => palettes.map((palette) => ({
    asset: `vx-${family}-${shape.id}-${palette.id}`,
    label: `${label}, ${shape.name}, ${palette.name}`,
    group,
    ...make(shape, palette),
  })));
}
