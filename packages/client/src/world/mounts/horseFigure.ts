import { ArtGrid, ART_VOXELS_PER_M, hexRgb, type FigurePart, type Skeleton, type Vec3 } from "@gammyverse/shared";

/** Original chestnut pony in the same voxel language as the village. No external model or texture. */
export const HORSE_GRID_UNITS_PER_M = 16;
export const HORSE_ART_SCALE = ART_VOXELS_PER_M / HORSE_GRID_UNITS_PER_M;
export const HORSE_RIDER_ROOT_M = 1.4;
export const HORSE_UPPER_LEG_M = .44, HORSE_LOWER_LEG_M = .46, HORSE_HIP_M = .9;
export const HORSE_STRIDE_M = 4.2, HORSE_MAX_CYCLES_PER_S = 3;
export const HORSE_LEGS = ["frontL", "frontR", "rearL", "rearR"] as const;
export type HorseLeg = typeof HORSE_LEGS[number];
export type HorseJoint = "body" | "neck" | "head" | "tail" | HorseLeg | `${HorseLeg}Lower`;
const n = HORSE_GRID_UNITS_PER_M;
const point = (x: number, y: number, z: number): Vec3 => [x * n, y * n, z * n];
export const HORSE_SKELETON: Skeleton<HorseJoint> = {
  body: { at: [0, 0, 0], on: null }, neck: { at: point(0, 1.32, .52), on: "body" }, head: { at: point(0, 1.94, .96), on: "neck" }, tail: { at: point(0, 1.34, -.76), on: "body" },
  frontL: { at: point(-.24, HORSE_HIP_M, .48), on: "body" }, frontLLower: { at: point(-.24, HORSE_HIP_M - HORSE_UPPER_LEG_M, .48), on: "frontL" },
  frontR: { at: point(.24, HORSE_HIP_M, .48), on: "body" }, frontRLower: { at: point(.24, HORSE_HIP_M - HORSE_UPPER_LEG_M, .48), on: "frontR" },
  rearL: { at: point(-.24, HORSE_HIP_M, -.55), on: "body" }, rearLLower: { at: point(-.24, HORSE_HIP_M - HORSE_UPPER_LEG_M, -.55), on: "rearL" },
  rearR: { at: point(.24, HORSE_HIP_M, -.55), on: "body" }, rearRLower: { at: point(.24, HORSE_HIP_M - HORSE_UPPER_LEG_M, -.55), on: "rearR" },
};
type Brush = { joint: HorseJoint; x: number; y: number; z: number; w: number; h: number; d: number; colour: string; round?: number };
const COAT = "#93522e", LIGHT = "#b56f40", DEEP = "#713b24", MANE = "#35251e", HOOF = "#302b2b", LEATHER = "#573424", CLOTH = "#28767a", BRASS = "#d7ad5a", WHITE = "#f5dec0";
let parts: readonly FigurePart<HorseJoint>[] | undefined;
export function horseParts(): readonly FigurePart<HorseJoint>[] {
  if (parts) return parts;
  const brushes: Brush[] = [];
  const box = (joint: HorseJoint, x: number, y: number, z: number, w: number, h: number, d: number, colour: string, round = .05) => brushes.push({ joint, x, y, z, w, h, d, colour, round });
  box("body", 0, .88, -.02, .65, .53, 1.35, COAT, .13);
  box("body", 0, .99, -.55, .66, .43, .5, LIGHT, .12);
  box("body", 0, 1.02, .49, .52, .42, .52, LIGHT, .1);
  box("body", 0, .87, .02, .43, .16, .95, DEEP);
  for (let i = 0; i < 5; i++) {
    const y = 1.25 + i * .13, z = .5 + i * .09;
    box("neck", 0, y, z, .38 - i * .025, .25, .34, i % 2 ? COAT : LIGHT, .07);
    box("neck", 0, y + .1, z - .15, .15, .19, .13, MANE, .03);
  }
  box("head", 0, 1.79, 1.06, .31, .39, .49, COAT, .08);
  box("head", 0, 1.77, 1.35, .3, .22, .27, "#c59b79", .06);
  box("head", 0, 1.78, 1.46, .29, .075, .12, DEEP, .02);
  box("head", 0, 1.99, 1.27, .075, .19, .06, WHITE, .01);
  box("head", 0, 1.88, 1.38, .1, .12, .14, WHITE, .01);
  for (const side of [-1, 1]) {
    box("head", side * .105, 2.13, .91, .1, .24, .13, DEEP, .03);
    box("head", side * .105, 2.18, .968, .045, .14, .035, "#c79c83", .01);
    box("head", side * .163, 2.005, 1.105, .04, .075, .09, "#221a18", .01);
    box("head", side * .184, 2.035, 1.12, .02, .025, .035, "#fff1dc", .005);
    box("head", side * .157, 1.83, 1.41, .035, .04, .06, "#43302a", .005);
    box("head", side * .17, 1.90, 1.15, .035, .23, .055, LEATHER, .01);
    box("head", side * .166, 1.82, 1.35, .035, .07, .12, BRASS, .01);
    box("body", side * .335, 1.15, -.01, .045, .31, .14, LEATHER, .01);
    box("body", side * .36, 1.1, -.01, .07, .055, .2, BRASS, .01);
    box("body", side * .32, 1.4, -.02, .05, .08, .62, BRASS, .01);
    for (let i = 0; i < 9; i++) box("body", side * .15, 1.72 + i * .018, .20 + i * .12, .035, .035, .15, LEATHER, .01);
  }
  box("body", 0, 1.39, -.02, .69, .08, .63, CLOTH, .03);
  box("body", 0, 1.47, -.05, .48, .075, .48, LEATHER, .03);
  box("body", 0, 1.48, -.3, .48, .13, .1, LEATHER, .03);
  box("body", 0, 1.49, .22, .36, .12, .08, LEATHER, .02);
  box("body", 0, 1.57, .22, .1, .09, .09, BRASS, .02);
  for (const leg of HORSE_LEGS) {
    const [x, hip, z] = HORSE_SKELETON[leg].at.map(value => value / n) as [number, number, number], lower = (leg + "Lower") as HorseJoint;
    box(leg, x, hip - HORSE_UPPER_LEG_M, z, .19, HORSE_UPPER_LEG_M + .1, .22, leg.startsWith("rear") ? DEEP : COAT, .05);
    box(lower, x, .11, z, .13, .43, .14, LIGHT, .025);
    box(lower, x, .08, z, .16, .15, .17, WHITE, .025);
    box(lower, x, .025, z + .025, .19, .11, .24, HOOF, .025);
  }
  box("tail", 0, .97, -.83, .17, .43, .19, MANE, .04);
  box("tail", 0, .57, -.98, .22, .5, .22, MANE, .06);
  box("tail", 0, .41, -1.04, .25, .22, .23, "#4b3023", .05);
  parts = (Object.keys(HORSE_SKELETON) as HorseJoint[]).map(joint => {
    const own = brushes.filter(b => b.joint === joint);
    const low = [Math.min(...own.map(b => (b.x - b.w / 2) * n)), Math.min(...own.map(b => b.y * n)), Math.min(...own.map(b => (b.z - b.d / 2) * n))].map(Math.floor);
    const high = [Math.max(...own.map(b => (b.x + b.w / 2) * n)), Math.max(...own.map(b => (b.y + b.h) * n)), Math.max(...own.map(b => (b.z + b.d / 2) * n))].map(Math.ceil);
    const grid = new ArtGrid(high[0]! - low[0]!, high[1]! - low[1]!, high[2]! - low[2]!);
    for (const b of own) grid.softBox(Math.floor((b.x - b.w / 2) * n) - low[0]!, Math.floor(b.y * n) - low[1]!, Math.floor((b.z - b.d / 2) * n) - low[2]!, Math.max(1, Math.ceil(b.w * n)), Math.max(1, Math.ceil(b.h * n)), Math.max(1, Math.ceil(b.d * n)), Math.max(0, Math.round((b.round ?? 0) * n)), hexRgb(b.colour));
    return { joint, grid, corner: low as unknown as Vec3 };
  });
  return parts;
}
