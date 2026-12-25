import { hexRgb as rgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import { ART_EFFECT, type ArtGrid } from "../../voxelArt/artGrid.js";
import { band, bothSides, crown, towardViewer, type HeadPainter, type HeadPlace } from "./headPlace.js";

/** Head-dresses that leave most of the hair to be seen. */
export const CROWNS = ["leaf-crown", "ice-crown", "sun-crown", "moon-crown", "star-clip", "shell-crown", "candle-hat", "mushroom", "jester", "knotted-band"] as const;
export type Crown = (typeof CROWNS)[number];

const GOLD = rgb("#f2c14e"), WHITE = rgb("#fff8ec"), FLAME = rgb("#ffb43c"), HOT = rgb("#fff3b0"), BERRY = rgb("#d9443a"), WICK = rgb("#3a3346");
/** Half of what is seen of the head: its width from the front, its depth from the side. */
const halfSeen = (at: HeadPlace) => (at.side ? at.depth : at.width) / 2;
const STAR = ["...#...", "..###..", "#######", ".#####.", ".##.##."];
/** Crystals of ice: place, height and width. */
const ICICLES = [[-11, 6, 4], [-7, 9, 4], [0, 15, 6], [7, 9, 4], [11, 6, 4]] as const;
/** Shells on the forehead: place and radius. */
const SHELLS = [[0, 6], [-9, 3], [9, 3]] as const;
/** Spots of a toadstool: x, height, z and radius for a head of 22 x 16. */
const SPOTS = [[-9, 22, 6, 2.6], [1, 25, 7, 3], [10, 23, 4, 2.4], [6, 21, 7, 1.8], [-3, 31, -1, 2.6], [6, 30, -4, 2.4], [-9, 26, -7, 2.8], [4, 25, -9, 2.8]] as const;

function leaves(g: ArtGrid, at: HeadPlace, c: Rgb, flower: Rgb): void {
  const count = 18, low = at.bottom + 19;
  band(g, at, 19, 21, tone(c, 0.7), 2);
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2, x = at.middle + Math.cos(a) * (at.width / 2 + 2), z = at.centre + Math.sin(a) * (at.depth / 2 + 2);
    g.softBox(x - 2, low + (i % 2), z - 1.5, 4, 5, 3, 1, i % 3 ? c : tone(c, 1.2));
    if (i % 3 === 1) g.box(Math.round(x) - 1, low, Math.round(z) + 1, 2, 2, 1, i % 2 ? flower : BERRY);
  }
}
function icicle(g: ArtGrid, at: HeadPlace, c: Rgb, middle: number, tall: number, wide: number): void {
  const { box } = towardViewer(g, at);
  for (let k = 0; k < tall; k += 1) {
    const w = Math.max(1, Math.round(wide * (1 - Math.max(0, k - tall / 2) / (tall / 2 + 1)))), from = Math.round(middle - w / 2);
    for (let i = 0; i < w; i += 1) box(from + i, 21 + k, 1, 1, 3, i === 0 ? tone(c, 1.35) : i === w - 1 && w > 2 ? tone(c, 0.76) : c);
  }
}
function toadstool(g: ArtGrid, at: HeadPlace, c: Rgb, spots: Rgb): void {
  const tall = 13;
  band(g, at, 18, 20, tone(spots, 0.88), 2);
  for (let y = 0; y < tall; y += 1) {
    const q = Math.sqrt(1 - (y / (tall + 0.5)) ** 2), rx = (at.width / 2 + 7) * q, rz = (at.depth / 2 + 6) * q, x0 = Math.floor(at.middle - rx), z0 = Math.floor(at.centre - rz);
    const inside = (u: number, _v: number, t: number) => ((x0 + u + 0.5 - at.middle) / rx) ** 2 + ((z0 + t + 0.5 - at.centre) / rz) ** 2 <= 1 && z0 + t < at.front + 4 + y;
    g.shape(x0, at.bottom + 19 + y, z0, Math.ceil(rx * 2) + 1, 1, Math.ceil(rz * 2) + 1, inside, y === 0 ? tone(c, 0.8) : c);
  }
  for (const [x, y, z, r] of SPOTS) g.ball(at.middle + x * (at.width / 22), at.bottom + y, at.centre + z * (at.depth / 16), r, r, r + 1, (px, py, pz) => (g.at(px, py, pz) ? spots : null));
}
/** Two horns of cloth that fall to both sides, with a bell at each end. */
function bells(g: ArtGrid, at: HeadPlace, c: Rgb, trim: Rgb): void {
  const { ball } = towardViewer(g, at), reach = halfSeen(at) + 2, steps = 10;
  bothSides((s) => {
    for (let i = 0; i < steps; i += 1) ball(s * (4 + (i * reach) / (steps - 0.4)), 27 + Math.sin(i / 3.2) * 6 - i * 0.55, 4.2 - i * 0.28, s < 0 ? c : trim);
    ball(s * (reach + 3.4), 19.5, 2.2, GOLD);
  });
}

export const PAINT_CROWN: HeadPainter<Crown> = {
  "leaf-crown": leaves,
  "ice-crown": (g, at, c, trim) => { band(g, at, 18, 21, trim, 1.8); for (const [u, tall, wide] of ICICLES) icicle(g, at, c, u, tall, wide); },
  "sun-crown": (g, at, c, trim) => {
    const { bar } = towardViewer(g, at), r = halfSeen(at), rays = 9;
    band(g, at, 18, 21, trim, 1.4);
    for (let i = 0; i < rays; i += 1) {
      const a = (i / (rays - 1)) * Math.PI, long = i % 2 ? 6 : 9;
      bar(Math.cos(a) * r, 20 + Math.sin(a) * 5, Math.cos(a) * (r + long * 0.62), 20 + Math.sin(a) * (6 + long), i % 2 ? 2 : 3, i % 2 ? trim : c);
    }
    if (!at.side) g.softBox(at.middle - 3, at.bottom + 18, at.front + 2, 6, 6, 1, 2, c);
  },
  "moon-crown": (g, at, c, trim) => {
    const { box } = towardViewer(g, at), light = tone(c, 1.2);
    band(g, at, 18, 20, trim, 1);
    // A crescent that opens upward.
    for (let y = -7; y <= 6; y += 1) for (let u = -8; u <= 7; u += 1) if ((u + 0.5) ** 2 + y * y < 56 && (u + 0.5) ** 2 / 26 + (y - 4) ** 2 / 36 > 1) box(u, 31 + y, 1, 1, 3, u < -4 ? light : c);
    if (!at.side) g.box(at.middle - 1, at.bottom + 17, at.front + 2, 2, 4, 1, c);
  },
  "star-clip": (g, at, c, trim) => {
    band(g, at, 18, 19, trim, 1);
    STAR.forEach((row, v) => [...row].forEach((dot, u) => {
      if (dot !== "#") return;
      if (at.side) for (const x of [at.right + 1, at.left - 3]) g.box(x, at.bottom + 23 - v, at.front - 9 + u, 2, 1, 1, c);
      else g.box(at.middle + 3 + u, at.bottom + 24 - v, at.front + 2, 1, 1, 2, c);
    }));
  },
  "shell-crown": (g, at, c, trim) => {
    band(g, at, 19, 21, trim, 2);
    for (const [place, r] of SHELLS) for (let v = 0; v <= r; v += 1) {
      const half = Math.round(Math.sqrt((r + 0.5) ** 2 - v * v));
      for (let u = -half; u < half; u += 1) {
        const colour = u % 3 === 0 ? tone(c, 0.8) : c;
        if (at.side) for (const x of [at.left - 2, at.right]) g.box(x, at.bottom + 20 + v, Math.round(at.centre) + place * 0.8 + 2 + u, 2, 1, 1, colour);
        else g.box(at.middle + place + u, at.bottom + 20 + v, at.front + 1, 1, 1, 2, colour);
      }
    }
  },
  "candle-hat": (g, at, c, trim) => {
    const { bottom: b, middle: m, centre } = at;
    band(g, at, 18, 22, trim, 2); band(g, at, 21, 25, c, 0);
    g.cylinder(m, b + 24, centre, 4.5, 9, (x, y) => ((x * 5) % 7 < 2 && y < b + 30 ? tone(c, 1.2) : c)).box(m - 1, b + 33, Math.round(centre) - 1, 1, 2, 1, WICK);
    g.ball(m, b + 37, centre, 2.2, 3.4, 2.2, FLAME, ART_EFFECT.glow).ball(m, b + 36, centre + 1, 1.2, 1.8, 1.6, HOT, ART_EFFECT.glow);
  },
  mushroom: toadstool,
  jester: (g, at, c, trim) => { crown(g, at, 17, 27, (x, _y, z) => ((at.side ? z < at.centre : x < at.middle) ? c : trim)); band(g, at, 17, 19, GOLD); bells(g, at, c, trim); },
  "knotted-band": (g, at, c, trim) => {
    const x = at.right - 1, z = Math.round(at.centre), b = at.bottom;
    band(g, at, 17, 20, (px, y, pz) => ((px + y + pz) % 4 < 2 ? c : trim));
    g.softBox(x, b + 17, z - 1, 5, 4, 4, 1, c).box(x + 4, b + 20, z, 2, 3, 2, trim).box(x + 4, b + 15, z, 2, 3, 2, c);
    if (!at.side) g.box(at.middle - 1, b + 18, at.front + 3, 2, 1, 1, WHITE);
  },
};
