import { hexRgb as rgb, mixRgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import { ART_EFFECT, type ArtGrid } from "../../voxelArt/artGrid.js";
import { band, besideHead, bothSides, brim, crown, fluff, peak, seams, type CubePaint, type HeadPainter, type HeadPlace } from "./headPlace.js";
import { opening } from "./hood.js";

/** What a job puts on a head: helmets, lamps, goggles, uniforms. */
export const WORK_HATS = ["rain-hat", "captain", "goggles", "aviator", "fire-helmet", "miner", "headlamp", "explorer", "flight-helmet", "nurse", "bee-veil", "visor", "icing-cap"] as const;
export type WorkHat = (typeof WORK_HATS)[number];

const DARK = rgb("#3a3346"), GOLD = rgb("#f2c14e"), GLASS = rgb("#8fe0ea"), LAMP = rgb("#fff0a0"), STRAW = rgb("#efc96e"), CREAM = rgb("#fbf0d8"), CHERRY = rgb("#d8392f");
const straw: CubePaint = (x, y, z) => ((x + y + z) % 3 === 0 ? tone(STRAW, 0.88) : STRAW);

function goggles(g: ArtGrid, at: HeadPlace, c: Rgb, trim: Rgb): void {
  const b = at.bottom + 17, front = at.front;
  band(g, at, 18, 21, c);
  if (at.side) { g.box(at.left - 2, b, front - 4, at.width + 4, 5, 6, trim).box(at.left - 2, b + 1, front - 3, at.width + 4, 3, 4, GLASS); return; }
  for (const x of [at.middle - 9, at.middle + 2]) g.softBox(x, b, front + 2, 7, 6, 2, 1, trim)
    .box(x + 1, b + 1, front + 3, 5, 4, 1, (_x, _y, _z, u, v) => (u + v === 3 || u + v === 4 ? tone(GLASS, 1.4) : GLASS));
  g.box(at.middle - 2, b + 2, front + 2, 4, 2, 1, trim);
}
/** Flaps of a cap that hang over the ears. */
export function earFlaps(g: ArtGrid, at: HeadPlace, low: number, paint: CubePaint | Rgb): void {
  bothSides((s) => { g.softBox(besideHead(at, s, 2), at.bottom + low, Math.round(at.centre) - 4, 2, 18 - low, 7, 1, paint); });
}
/** A lamp on the forehead that shines. */
function lamp(g: ArtGrid, at: HeadPlace, height: number): void {
  const y = at.bottom + height, z = at.front + 1, wide = at.side ? 6 : 8;
  g.softBox(at.middle - wide / 2, y, z, wide, 7, 3, 2, DARK).softBox(at.middle - wide / 2 + 1, y + 1, z + 3, wide - 2, 5, at.side ? 2 : 1, 1, LAMP, ART_EFFECT.glow);
}

export const PAINT_WORK_HAT: HeadPainter<WorkHat> = {
  "rain-hat": (g, at, c) => {
    brim(g, at, 18, 4, tone(c, 0.9));
    g.roundTop(at.left - 3, at.bottom + 16, at.back - 7, at.width + 6, 2, Math.round(at.depth * 0.5) + 6, 4, tone(c, 0.82));
    crown(g, at, 18, 29, seams(c), 1); band(g, at, 20, 21, tone(c, 0.8), 1);
  },
  captain: (g, at, c, trim) => {
    band(g, at, 17, 21, c, 1.6); band(g, at, 21, 25, fluff(trim), 3); crown(g, at, 24, 27, trim); band(g, at, 20, 21, GOLD); peak(g, at, 17, 4, DARK);
    g.softBox(at.middle - 2, at.bottom + 20, at.front + 3, 4, 4, 2, 1, GOLD);
  },
  goggles,
  aviator: (g, at, c, trim) => {
    crown(g, at, 16, 28, seams(c)); band(g, at, 16, 18, fluff(CREAM)); earFlaps(g, at, 3, c);
    bothSides((s) => { g.box(besideHead(at, s, 2), at.bottom + 3, Math.round(at.centre) - 4, 2, 2, 7, CREAM); });
    goggles(g, at, tone(c, 0.7), trim);
  },
  "fire-helmet": (g, at, c, trim) => {
    const { bottom: b, back, left, width } = at;
    brim(g, at, 18, 4, tone(c, 0.84)); g.roundTop(left - 1, b + 16, back - 7, width + 2, 2, 9, 4, tone(c, 0.78)); crown(g, at, 18, 29, c, 1);
    g.box(at.middle - 1, b + 20, back - 1, 2, 11, at.depth + 2, tone(c, 1.14)).box(left - 1, b + 21, Math.round(at.centre) - 1, width + 2, 2, 2, trim)
      .softBox(at.middle - 3, b + 20, at.front + 2, 6, 8, 2, 1, trim);
  },
  miner: (g, at, c, trim) => {
    brim(g, at, 17, 2, tone(c, 0.9)); crown(g, at, 18, 28, c, 1); band(g, at, 18, 20, trim, 1); lamp(g, at, 19);
    // The cable of the lamp runs over the helmet to the back.
    g.box(at.middle - 1, at.bottom + 20, at.back - 2, 2, 5, 2, DARK);
  },
  /** Straps around and over the head with a lamp in front and its battery behind. */
  headlamp: (g, at, c, trim) => {
    band(g, at, 17, 20, (x, y, z) => (y === at.bottom + 18 && (x + z) % 3 === 0 ? trim : c)); lamp(g, at, 16);
    g.softBox(at.middle - 4, at.bottom + 16, at.back - 5, 8, 6, 3, 1, DARK).box(at.middle + 1, at.bottom + 19, at.back - 6, 2, 1, 1, CHERRY, ART_EFFECT.blink);
  },
  explorer: (g, at, c, trim) => {
    brim(g, at, 17, 3, tone(c, 0.86)); brim(g, at, 18, 2, tone(c, 0.92)); crown(g, at, 19, 31, seams(c), 1); band(g, at, 19, 22, trim, 1);
    g.ball(at.middle, at.bottom + 31, at.centre, 1.8, 1.6, 1.8, tone(c, 0.82));
  },
  "flight-helmet": (g, at, c, trim) => {
    const { side, bottom: b } = at, open = opening(at), stripe = at.middle - 3;
    crown(g, at, 3, 27, (x, y, z) => (z > open && y < b + 16 ? null : (side ? y > b + 23 : x >= stripe && x < stripe + 6) ? trim : c), 2.2);
    // Goggles pushed up to the forehead.
    band(g, at, 17, 22, (_x, y, z) => (z <= open + (side ? 1 : 0) ? null : y > b + 20 ? tone(GLASS, 0.95) : y === b + 17 ? DARK : mixRgb(GLASS, DARK, 0.6)), 3);
  },
  nurse: (g, at, c, trim) => {
    const z = Math.round(at.centre), { left, width, bottom: b } = at;
    g.softBox(left + 2, b + 20, z - 1, width - 4, 9, 6, 2, c).box(left + 3, b + 22, z + 5, width - 6, 2, 1, trim);
  },
  "bee-veil": (g, at, c, trim) => {
    const open = at.front - (at.side ? 7 : 1), net = [mixRgb(CREAM, trim, 0.65), mixRgb(CREAM, trim, 0.2)] as const;
    band(g, at, -2, 19, (x, y, z) => (z > open ? null : net[(x + y + z) & 1]!), 3); brim(g, at, 19, 7, straw); crown(g, at, 20, 28, straw, 0.5); band(g, at, 20, 23, c, 1.5);
  },
  /** A sun shield without a crown, worn with a radio over both ears. */
  visor: (g, at, c, trim) => {
    const z = Math.round(at.centre), b = at.bottom;
    band(g, at, 17, 21, (_x, y) => (y === b + 19 ? trim : c)); peak(g, at, 17, 5, mixRgb(c, trim, 0.35));
    bothSides((s) => {
      g.softBox(besideHead(at, s, 3, 1), b + 5, z - 3, 3, 8, 7, 1, DARK).box(s < 0 ? at.left - 4 : at.right + 3, b + 7, z - 1, 1, 4, 3, trim)
        .box(besideHead(at, s, 1, 2), b + 13, z, 1, 6, 1, DARK);
    });
    g.box(at.left - 3, b + 4, z + 2, 1, 2, Math.max(2, at.front - z - 1), DARK).box(at.left - 3, b + 3, at.front - 1, 2, 3, 2, trim);
  },
  /** A low baker's cap, with lines of icing and a cherry. */
  "icing-cap": (g, at, c, trim) => {
    const wave = (x: number, z: number) => Math.abs((((at.side ? z : x) + 40) % 6) - 3);
    band(g, at, 17, 21, tone(c, 0.9), 1.8); crown(g, at, 20, 29, (x, y, z) => (y - at.bottom === 21 + Math.round(wave(x, z)) ? trim : c), 3.4);
    g.ball(at.middle, at.bottom + 30, at.centre, 2.4, 2.2, 2.4, CHERRY);
  },
};
