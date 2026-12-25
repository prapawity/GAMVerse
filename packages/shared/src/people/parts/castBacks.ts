import { hexRgb as rgb, mixRgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import { ART_EFFECT, type ArtGrid } from "../../voxelArt/artGrid.js";
import { drape, straps } from "../body/drape.js";
import { CHEST, GOLD, TRUNK } from "../body/measures.js";

/** What the cast wears on the back, beside the plain things of body/worn.ts. */
export const CAST_BACKS = [
  "satchel", "tea-basket", "herb-basket", "mushroom-basket", "leaf-cloak", "bushy-tail", "fox-tail", "cat-tail", "round-tail", "dino-tail",
  "flippers", "spotted-shell", "quills", "moth-wings", "air-tank", "embers", "map-tube", "rope-coil",
] as const;
export type CastBack = (typeof CAST_BACKS)[number];
/** These are lifted while their owner sits: they would hang below the shoes. */
export const TAILS: readonly CastBack[] = ["bushy-tail", "fox-tail", "cat-tail", "round-tail", "dino-tail", "moth-wings"];

const { x: cx, z: cz } = TRUNK, back = cz + CHEST.back;
const STEEL = rgb("#8a93b0"), DARK = rgb("#3a3346"), LEAF = rgb("#4f9a34"), PAPER_ROLL = rgb("#fbf0d2"), MOON = rgb("#fff9df");
const both = (paint: (side: -1 | 1) => void) => { paint(-1); paint(1); };
type Point = readonly [x: number, y: number, z: number];

/** Balls along a line, the last ones in the colour of the tip. */
function tail(g: ArtGrid, points: readonly Point[], radius: number, colour: Rgb, tip: Rgb, tips = 2): void {
  points.forEach(([x, y, z], i) => {
    const last = i >= points.length - tips, r = radius - (last ? 0.6 : 0);
    g.ball(cx + x, y, back + z, r, r, radius, last ? tip : i % 2 ? colour : tone(colour, 0.94));
  });
}

/** Woven, with straight sides and a dark rim, high between the shoulders. Pictures from behind show what lies in it. */
function basket(g: ArtGrid, c: Rgb, fill: (top: number, z: number) => void): void {
  const dark = tone(c, 0.66), deep = 6, wide = 14, low = 12, high = 10, z = back - deep;
  g.roundTop(cx - wide / 2, low, z, wide, high, deep, 2, (_x, _y, _z, u, v, t) => (v === 0 ? dark : ((u + t) >> 1) % 2 === (v >> 1) % 2 ? c : tone(c, 0.82)));
  g.roundTop(cx - wide / 2 - 1, low + high, z - 1, wide + 2, 2, deep + 1, 2, dark);
  fill(low + high + 2, z);
  straps(g, dark);
}

export const PAINT_CAST_BACK: Record<CastBack, (g: ArtGrid, colour: Rgb, second: Rgb, profile: boolean) => void> = {
  satchel: (g, c) => {
    const dark = tone(c, 0.7);
    for (let i = 0; i < 13; i += 1) g.box(cx - 6 + i, 20 - i, cz + 4, 2, 2, 1, dark).box(cx - 6 + i, 20 - i, back - 1, 2, 2, 1, dark);
    g.softBox(cx + 6, 5, cz - 3, 4, 8, 8, 1, c).box(cx + 9, 8, cz - 2, 1, 5, 6, dark).box(cx + 9, 7, cz, 1, 2, 2, GOLD);
  },
  /** Bright green leaves. */
  "tea-basket": (g, c) => basket(g, c, (y, z) => {
    for (let i = 0; i < 9; i += 1) g.ball(cx - 6 + i * 1.5, y + (i % 2), z + 1 + (i * 3) % 5, 2.1, 1.7, 1.8, tone(rgb("#6fc02f"), 0.82 + (i % 3) * 0.18));
  }),
  /** Stems with violet flowers. */
  "herb-basket": (g, c) => basket(g, c, (y, z) => {
    for (const [x, tall, dz] of [[-6, 3, 1], [-3, 5, 3], [0, 4, 1], [3, 6, 3], [5, 3, 1]] as const)
      g.box(cx + x, y - 1, z + dz, 1, tall, 1, LEAF).ball(cx + x + 0.5, y + tall, z + dz + 0.5, 1.7, 2.2, 1.7, tone(rgb("#a05ae0"), x % 2 ? 1 : 1.2));
  }),
  "mushroom-basket": (g, c) => basket(g, c, (y, z) => {
    for (const [x, dz, r] of [[-4.5, 2, 3], [0.5, 3.5, 3.4], [5, 2, 2.8]] as const) {
      g.box(Math.round(cx + x) - 1, y - 1, Math.round(z + dz) - 1, 2, 2, 2, PAPER_ROLL)
        .ball(cx + x, y + 1.6, z + dz, r, 1.9, r, (px, py, pz) => (py > y && px % 3 === 0 && pz % 3 === 0 ? PAPER_ROLL : rgb("#d8392f")));
    }
  }),
  "leaf-cloak": (g, c, second, profile) => {
    drape(g, 3, profile, (x, y) => (y < 6 && (x + y) % 4 === 0 ? null : (x + (y >> 1) * 2) % 5 === 0 ? tone(c, 0.76) : (x + (y >> 1) * 2) % 5 === 1 ? tone(c, 1.2) : c));
    g.softBox(cx - 9, 18, back - 2, 18, 4, 11, 2, (x, y, z) => ((x + y + z) % 4 === 0 ? tone(c, 1.2) : c)).box(cx - 1, 18, cz + 5, 2, 2, 1, second);
  },
  "bushy-tail": (g, c, second) => tail(g, [[0, 9, -2], [0, 11, -5], [0, 14, -7], [0, 18, -8], [0, 22, -8], [0, 25, -8], [1, 28, -10], [2, 26, -12]], 4.4, c, second, 3),
  /** Lies in a curve over the back, so that the light tip is seen from every side. */
  "fox-tail": (g, c, second) => tail(g, [[-1, 9, -1], [-3, 9, -4], [-4, 11, -6], [-3, 14, -7], [-1, 17, -7], [2, 19, -7], [4, 20, -7]], 4, c, second, 2),
  /** Carried high, with a hook at its end. */
  "cat-tail": (g, c, second) => tail(g, [[0, 9, -1], [1, 8, -3], [3, 8, -5], [4, 10, -6], [4, 13, -6], [4, 16, -6], [3, 19, -6], [1, 20, -6], [0, 18, -6]], 2, c, second, 2),
  "round-tail": (g, c) => { g.ball(cx, 10.5, back - 2, 3.4, 3.4, 3, (x, y, z) => ((x * 5 + y * 3 + z) % 6 === 0 ? tone(c, 0.9) : c)); },
  "dino-tail": (g, c, second) => {
    tail(g, [[0, 10, 0], [0, 9, -3], [0, 9.5, -6], [1, 11, -8], [2, 13.5, -9]], 3.8, c, c);
    for (const [y, z] of [[19, -1], [15, -2], [13, -6], [16, -9]] as const) for (let k = 0; k < 4; k += 1) g.box(cx - 2 + (k >> 1), y + k, back + z - 1, 4 - (k >> 1) * 2, 1, 2, second);
  },
  /** Folded wings: a light edge from the shoulders to pointed tips. */
  flippers: (g, c, second) => {
    const edge = tone(c, 1.45);
    both((s) => {
      for (let y = 7; y < 21; y += 1) {
        const w = y < 10 ? y - 6 : 5, x = s < 0 ? -8 : 8 - w;
        g.box(cx + x, y, back - 1, w, 1, 1, (px) => ((s < 0 ? px === cx + x + w - 1 : px === cx + x) || y === 7 ? edge : c));
      }
    });
    g.softBox(cx - 2, 7, back - 3, 4, 2, 3, 1, second);
  },
  "spotted-shell": (g, c, second) => { g.ball(cx, 14, back - 1, 9, 9, 5, (x, y, z) => (z >= back ? null : Math.abs(x - cx + 0.5) < 1 || ((x + 3) % 7 < 3 && y % 7 < 3) ? second : c)); },
  quills: (g, c, second) => {
    g.ball(cx, 14, back - 1, 8, 8, 4, (_x, _y, z) => (z >= back ? null : c));
    for (let row = 0; row < 4; row += 1) for (let i = 0; i < 6; i += 1) {
      const x = -7 + i * 2.6 + (row % 2) * 1.3, y = 8 + row * 3.4; g.box(cx + x, y, back - 6, 1, 1, 3, second).box(cx + x, y - 1, back - 5, 2, 2, 2, tone(c, 0.82));
    }
  },
  /** Spread to both sides of the body, so that they are seen from the front, with one big moon on each. In profile they are folded back. */
  "moth-wings": (g, c, second, profile) => {
    const span = 13, moonAt = 8, moonUp = 13, round = 10;
    for (let i = 0; i < span; i += 1) {
      const top = 21 + Math.round(Math.sin((i / (span - 1)) * 2.6) * 4), low = i < round ? 4 - (i >> 2) : 2 + (i - round) * 3;
      const paint = (_x: number, y: number) => {
        const moon = Math.hypot(i - moonAt, y - moonUp), shade = Math.hypot(i - moonAt - 1.6, y - moonUp - 1.4);
        return y === low || y >= top - 2 || i === span - 1 ? second : moon > 4.4 ? c : moon < 3.6 && shade > 2.2 ? MOON : second;
      };
      both((s) => {
        if (profile) g.box(cx + (s < 0 ? -3 : 2), low, back + 1 - i, 1, top - low, 1, paint);
        else g.box(cx + (s < 0 ? -5 - i : 4 + i), low, back - 2, 1, top - low, 2, paint);
      });
    }
  },
  "air-tank": (g, _c, second) => {
    both((s) => {
      const x = cx + s * 3.3;
      g.cylinder(x, 10, back - 3, 3, 11, (px, y) => (y === 18 ? second : px < x - 1 ? tone(STEEL, 1.25) : STEEL)).ball(x, 21.5, back - 3, 2.4, 1.6, 2.4, DARK);
    });
    g.box(cx - 1, 19, back - 4, 2, 2, 2, DARK);
    straps(g, DARK);
  },
  embers: (g, c, second) => {
    for (const [x, y] of [[-4, 11], [2, 14], [-1, 17], [4, 10], [-5, 18]] as const) g.softBox(cx + x, y, back - 3, 4, 4, 3, 1, tone(second, 0.7))
      .box(cx + x + 1, y + 1, back - 4, 2, 2, 1, mixRgb(c, second, 0.1), ART_EFFECT.glow);
  },
  /** Rolled maps in a case across the back. */
  "map-tube": (g, c) => {
    const dark = tone(c, 0.7);
    g.bar(cx - 7, 10, back - 2, cx + 6, 21, back - 2, 5, (x) => (x < cx - 5 || x > cx + 3 ? dark : c)).bar(cx + 7, 21, back - 2, cx + 9, 23, back - 2, 4, PAPER_ROLL);
    for (let i = 0; i < 13; i += 1) g.box(cx - 6 + i, 9 + i, cz + 4, 2, 2, 1, dark);
  },
  "rope-coil": (g, c) => {
    const dark = tone(c, 0.76), ring = (x: number, y: number) => { const r = Math.hypot(x - cx + 0.5, (y - 14.5) * 1.05); return r > 6.4 || r < 3 ? null : (x + y) % 3 === 0 ? dark : c; };
    g.box(cx - 7, 8, back - 3, 14, 14, 3, ring);
    for (let i = 0; i < 12; i += 1) g.box(cx + 5 - i, 20 - i, cz + 4, 2, 2, 1, i % 3 ? c : dark);
  },
};
