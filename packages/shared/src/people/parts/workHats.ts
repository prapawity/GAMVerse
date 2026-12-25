import { hexRgb as rgb, mixRgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import { ART_EFFECT } from "../../voxelArt/artGrid.js";
import { band, besideHead, bothSides, brim, crown, fluff, headSize, peak, seams, type CubePaint, type HeadPainter } from "./headPlace.js";

export const WORK_HATS = ["rain-hat", "captain", "goggles", "sunhat", "aviator", "alpine", "kerchief", "ushanka", "knit-flaps", "top-hat", "ear-muffs", "ranger", "fire-helmet", "miner", "newsboy", "explorer", "flight-helmet", "nurse", "bee-veil", "fur-hood"] as const;
export type WorkHat = (typeof WORK_HATS)[number];

const DARK = rgb("#3a3346"), GOLD = rgb("#f2c14e"), GLASS = rgb("#8fe0ea"), LAMP = rgb("#fff0a0"), STRAW = rgb("#efc96e"), CREAM = rgb("#fbf0d8");
/** Dots two cubes wide, also on top, where only x and z change. */
const dotted = (x: number, y: number, z: number) => { const row = (y * 3 + z * 4) >> 2; return row % 5 < 2 && (x + (Math.floor(row / 5) % 2) * 3) % 6 < 2; };
const straw: CubePaint = (x, y, z) => ((x + y + z) % 3 === 0 ? tone(STRAW, 0.88) : STRAW);

const goggles: HeadPainter<WorkHat>["goggles"] = (g, at, c, trim) => {
  const { side } = headSize(at), b = at.bottom + 17;
  band(g, at, 18, 21, c, 2);
  if (side) { g.box(at.left - 2, b, at.front - 4, headSize(at).width + 4, 5, 6, trim).box(at.left - 2, b + 1, at.front - 3, headSize(at).width + 4, 3, 4, GLASS); return; }
  for (const x of [at.middle - 9, at.middle + 2]) g.softBox(x, b, at.front + 2, 7, 6, 2, 1, trim).box(x + 1, b + 1, at.front + 3, 5, 4, 1, (_x, _y, _z, u, v) => (u + v === 3 || u + v === 4 ? tone(GLASS, 1.4) : GLASS));
  g.box(at.middle - 2, b + 2, at.front + 2, 4, 2, 1, trim);
};
const flaps = (g: Parameters<typeof goggles>[0], at: Parameters<typeof goggles>[1], low: number, paint: CubePaint | Rgb) => {
  const { mid } = headSize(at);
  bothSides((s) => { g.softBox(besideHead(at, s, 2), at.bottom + low, Math.round(mid) - 4, 2, 18 - low, 7, 1, paint); });
};

export const paintWorkHat: HeadPainter<WorkHat> = {
  "rain-hat": (g, at, c) => { const { width, depth } = headSize(at); brim(g, at, 18, 4, tone(c, 0.9)); g.roundTop(at.left - 3, at.bottom + 16, at.back - 7, width + 6, 2, Math.round(depth * 0.5) + 6, 4, tone(c, 0.82)); crown(g, at, 18, 29, seams(c), 1); band(g, at, 20, 21, tone(c, 0.8), 1); },
  captain: (g, at, c, trim) => { band(g, at, 17, 21, c, 1.6); band(g, at, 21, 25, fluff(trim), 3); crown(g, at, 24, 27, trim, 2); band(g, at, 20, 21, GOLD, 2); peak(g, at, 17, 4, DARK); g.softBox(at.middle - 2, at.bottom + 20, at.front + 3, 4, 4, 2, 1, GOLD); },
  goggles,
  sunhat: (g, at, c, trim) => { brim(g, at, 19, 8, (x, _y, z) => ((x + z) % 4 === 0 ? tone(c, 0.9) : c)); crown(g, at, 20, 29, c, 1); band(g, at, 20, 23, trim, 2); const { mid } = headSize(at); g.softBox(at.right - 2, at.bottom + 20, mid - 1, 6, 6, 5, 2, trim).box(at.right, at.bottom + 22, mid + 3, 2, 2, 2, tone(trim, 1.3)); },
  aviator: (g, at, c, trim) => { crown(g, at, 16, 28, seams(c), 2); band(g, at, 16, 18, fluff(CREAM), 2); flaps(g, at, 3, c); const { mid } = headSize(at); bothSides((s) => { g.box(besideHead(at, s, 2), at.bottom + 3, Math.round(mid) - 4, 2, 2, 7, CREAM); }); goggles(g, at, tone(c, 0.7), trim); },
  alpine: (g, at, c, trim) => { brim(g, at, 18, 3, tone(c, 0.85)); crown(g, at, 19, 30, seams(c), 0); band(g, at, 20, 22, trim, 1); const { mid, width } = headSize(at); g.box(at.left + 3, at.bottom + 29, Math.round(mid) - 1, width - 6, 2, 3, null); for (let i = 0; i < 11; i += 1) g.box(at.right + (i >> 2), at.bottom + 21 + i, Math.round(mid) - 1 - (i >> 2), 2, 1, 3, i > 7 ? CREAM : i % 3 ? rgb("#d9443a") : rgb("#a92f3a")); },
  kerchief: (g, at, c, trim) => {
    const { side } = headSize(at), open = at.front - (side ? 7 : 2), dark = tone(c, 0.8);
    crown(g, at, 0, 26, (x, y, z) => (z > open && y < at.bottom + 17 ? null : z > open - 2 && y < at.bottom + 19 ? dark : dotted(x, y, z) ? trim : c), 1.8);
    g.softBox(at.middle - 2, at.bottom - 2, at.front - 1, 4, 3, 3, 1, dark).box(at.middle - 5, at.bottom - 4, at.front, 3, 3, 1, c).box(at.middle + 2, at.bottom - 4, at.front, 3, 3, 1, c);
  },
  ushanka: (g, at, c, trim) => { crown(g, at, 16, 29, seams(c), 1); crown(g, at, 17, 23, fluff(trim), 3); flaps(g, at, 1, fluff(trim)); },
  "knit-flaps": (g, at, c, trim) => { crown(g, at, 16, 28, (x, y, z) => (y - at.bottom === 19 || y - at.bottom === 23 ? trim : y - at.bottom === 21 && (x + z) % 3 === 0 ? CREAM : c), 2); flaps(g, at, 5, c); const { mid } = headSize(at); g.ball(at.middle, at.bottom + 30, mid, 3.4, 3, 3.4, fluff(trim)); bothSides((s) => { g.box(besideHead(at, s, 1), at.bottom - 3, Math.round(mid) - 1, 1, 8, 1, trim).ball(besideHead(at, s, 1) + 0.5, at.bottom - 4, Math.round(mid), 1.6, 1.6, 1.6, trim); }); },
  "top-hat": (g, at, c, trim) => { brim(g, at, 19, 4, tone(c, 0.86)); const { width, depth, mid } = headSize(at); g.shape(at.left, at.bottom + 20, at.back - 1, width, 14, depth + 2, (u, _v, t) => ((u + 0.5) / (width / 2) - 1) ** 2 + ((t + at.back - 0.5 - mid) / (depth / 2 + 1)) ** 2 < 1.1, (x, y) => (y < at.bottom + 24 ? trim : x < at.middle - 5 ? tone(c, 1.16) : c)); },
  "ear-muffs": (g, at, c, trim) => { const { mid, width } = headSize(at); g.box(at.left - 2, at.bottom + 11, Math.round(mid) - 1, 2, 16, 3, trim).box(at.right, at.bottom + 11, Math.round(mid) - 1, 2, 16, 3, trim).box(at.left - 1, at.bottom + 26, Math.round(mid) - 1, width + 2, 2, 3, trim); bothSides((s) => { g.ball(s < 0 ? at.left - 1.5 : at.right + 1.5, at.bottom + 9, mid, 3, 4.6, 4.6, fluff(c)); }); },
  ranger: (g, at, c, trim) => { brim(g, at, 19, 6, tone(c, 0.92)); crown(g, at, 20, 30, seams(c), 0); band(g, at, 20, 22, trim, 1); const { mid } = headSize(at); bothSides((s) => { g.box(at.middle + s * 5 - 1, at.bottom + 27, Math.round(mid) + 2, 2, 3, 6, tone(c, 0.84)); }); },
  "fire-helmet": (g, at, c, trim) => { const { mid, width, depth } = headSize(at); brim(g, at, 18, 4, tone(c, 0.84)); g.roundTop(at.left - 1, at.bottom + 16, at.back - 7, width + 2, 2, 9, 4, tone(c, 0.78)); crown(g, at, 18, 29, c, 1); g.box(at.middle - 1, at.bottom + 20, at.back - 1, 2, 11, depth + 2, tone(c, 1.14)).box(Math.round(at.left) - 1, at.bottom + 21, Math.round(mid) - 1, width + 2, 2, 2, trim).softBox(at.middle - 3, at.bottom + 20, at.front + 2, 6, 8, 2, 1, trim); },
  miner: (g, at, c, trim) => { brim(g, at, 17, 2, tone(c, 0.9)); crown(g, at, 18, 28, c, 1); band(g, at, 18, 20, trim, 1); g.softBox(at.middle - 4, at.bottom + 19, at.front + 1, 8, 7, 3, 2, DARK).softBox(at.middle - 3, at.bottom + 20, at.front + 4, 6, 5, 1, 1, LAMP, ART_EFFECT.glow); },
  newsboy: (g, at, c, trim) => { band(g, at, 17, 21, tone(c, 0.86), 1); crown(g, at, 20, 27, (x, y, z) => ((x + z) % 6 === 0 || y % 5 === 0 ? tone(c, 0.88) : c), 4); peak(g, at, 17, 4, tone(c, 0.78)); g.ball(at.middle, at.bottom + 27.5, headSize(at).mid, 1.6, 1.4, 1.6, trim); },
  explorer: (g, at, c, trim) => { brim(g, at, 17, 3, tone(c, 0.86)); brim(g, at, 18, 2, tone(c, 0.92)); crown(g, at, 19, 31, seams(c), 1); band(g, at, 19, 22, trim, 1); g.ball(at.middle, at.bottom + 31, headSize(at).mid, 1.8, 1.6, 1.8, tone(c, 0.82)); },
  "flight-helmet": (g, at, c, trim) => {
    const { side } = headSize(at), open = at.front - (side ? 7 : 2), stripe = at.middle - 3;
    crown(g, at, 3, 27, (x, y, z) => (z > open && y < at.bottom + 16 ? null : !side && x >= stripe && x < stripe + 6 ? trim : side && y > at.bottom + 23 ? trim : c), 2.2);
    band(g, at, 17, 22, (_x, y, z) => (z > open + (side ? 1 : 0) ? (y > at.bottom + 20 ? tone(GLASS, 0.95) : y === at.bottom + 17 ? DARK : mixRgb(GLASS, DARK, 0.6)) : null), 3);
  },
  nurse: (g, at, c, trim) => { const { mid, width } = headSize(at); g.softBox(at.left + 2, at.bottom + 20, mid - 1, width - 4, 9, 6, 2, c).box(at.left + 3, at.bottom + 22, Math.round(mid) + 5, width - 6, 2, 1, trim); },
  "bee-veil": (g, at, c, trim) => {
    const open = at.front - (headSize(at).side ? 7 : 1);
    band(g, at, -2, 19, (x, y, z) => (z > open ? null : (x + y + z) % 2 ? mixRgb(CREAM, trim, 0.2) : mixRgb(CREAM, trim, 0.65)), 3); brim(g, at, 19, 7, straw); crown(g, at, 20, 28, straw, 0.5); band(g, at, 20, 23, c, 1.5);
  },
  "fur-hood": (g, at, c, trim) => {
    const { side } = headSize(at), open = at.front - (side ? 7 : 2), fur = fluff(trim), across = (x: number) => (side ? 0 : Math.abs(x - at.middle + 0.5));
    crown(g, at, -2, 27, (x, y, z) => (z > open && y < at.bottom + 16 && across(x) < 10 ? null : seams(c)(x, y, z)), 2.4);
    crown(g, at, -2, 23, (x, y, z) => (z < open - 1 || (z > open && y < at.bottom + 16 && y > at.bottom - 1 && across(x) < 9.6) || (side && z > open && y < at.bottom + 16) || (y < at.bottom + 1 && z > at.front + 1) ? null : fur(x, y, z)), 3.6);
  },
};
