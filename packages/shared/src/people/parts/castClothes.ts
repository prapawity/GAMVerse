import { hexRgb as rgb, mixRgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import { ART_EFFECT, type ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";

/** Middle of the trunk's grid (TRUNK in personBody.ts). Heights count from the floor. */
export type TrunkPlace = { x: number; z: number };
export const CAST_TOPS = ["coat", "uniform", "hi-vis", "plaid", "jumpsuit", "happi", "spots", "star-robe", "shawl", "costume", "stone", "scales"] as const;
export type CastTop = (typeof CAST_TOPS)[number];
/** Tops that end in a hem of their own instead of a belt. */
export const OWN_HEM: ReadonlySet<string> = new Set<CastTop>(["coat", "happi", "star-robe", "shawl", "costume", "stone", "scales", "jumpsuit"]);

const PAPER = rgb("#fbf7ee"), DARK = rgb("#3a3346"), GOLD = rgb("#f2c14e");
const LEFT = -7, WIDE = 14, HALF_DEEP = 4, WAIST = 8, SHOULDER = 22;

/** Paints a cast top over the plain trunk that is already there. */
export function paintCastTop(kind: CastTop, g: ArtGrid, { x: cx, z: cz }: TrunkPlace, top: Rgb, trim: Rgb): void {
  const front = cz + 3, left = cx + LEFT, back = cz - HALF_DEEP, dark = tone(top, 0.82);
  /** Only where cloth is already. */
  const on = (x: number, y: number, z: number, w: number, h: number, d: number, paint: ArtPaint) => g.box(x, y, z, w, h, d, (px, py, pz, u, v, t) => (g.at(px, py, pz) ? (typeof paint === "function" ? paint(px, py, pz, u, v, t) : paint) : null));
  /** A skirt of cloth from the waist down to `low`, open in front or not. */
  const flare = (low: number, spread: number, paint: ArtPaint, open = 0) => { for (let y = low; y < WAIST + 2; y += 1) { const out = Math.round((WAIST + 2 - y) * spread); g.softBox(left - out, y, back - (out >> 1), WIDE + out * 2, 1, HALF_DEEP * 2 + (out >> 1) * 2, 2, (x, py, z, u, v, t) => (open && z >= front - 1 && Math.abs(x - cx + 0.5) < open ? null : typeof paint === "function" ? paint(x, py, z, u, v, t) : paint)); } };
  switch (kind) {
    case "coat":
      flare(4, 0.3, (_x, y) => (y === 4 ? dark : top), 2);
      on(cx - 1, WAIST, front, 2, 13, 1, dark); for (const y of [10, 13, 16]) on(cx + 1, y, front, 2, 1, 1, trim);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i += 1) g.box(cx + (s < 0 ? -5 + i : 4 - i), 17 + (i < 2 ? 1 : 0), front + 1, 1, 4 - (i >> 1), 1, trim);
      on(left + 1, 11, front, 3, 1, 1, dark); on(cx + 3, 11, front, 3, 1, 1, dark); break;
    case "uniform":
      for (const x of [cx - 4, cx + 2]) for (const y of [12, 15, 18]) on(x, y, front, 2, 1, 1, trim);
      on(left, 20, back, WIDE, 2, HALF_DEEP * 2, dark); on(left, 9, back, WIDE, 2, HALF_DEEP * 2, dark); on(cx - 1, 9, front, 3, 2, 1, trim);
      for (const x of [left - 1, cx + 5]) g.softBox(x, 20, back + 1, 3, 2, 6, 1, trim); break;
    case "hi-vis": on(left, 11, back, WIDE, 2, HALF_DEEP * 2, trim); on(left, 16, back, WIDE, 1, HALF_DEEP * 2, trim); for (const x of [cx - 5, cx + 3]) on(x, 13, back, 2, 9, HALF_DEEP * 2, trim); on(cx - 1, WAIST, front, 1, 13, 1, dark); break;
    case "plaid": on(left, WAIST, back, WIDE, SHOULDER - WAIST, HALF_DEEP * 2, (x, y, z) => { const across = y % 5 === 1, down = (x + z) % 5 === 1; return across && down ? tone(trim, 0.8) : across || down ? trim : null; }); g.box(cx - 5, 19, front, 4, 2, 1, dark).box(cx + 1, 19, front, 4, 2, 1, dark); break;
    case "jumpsuit": on(cx - 1, WAIST, front, 1, 13, 1, PAPER); on(left, 10, back, WIDE, 1, HALF_DEEP * 2, dark); on(cx - 1, 10, front, 2, 1, 1, GOLD); on(cx + 2, 15, front, 4, 3, 1, trim); on(cx - 6, 15, front, 3, 3, 1, dark); on(left, 20, back, WIDE, 2, HALF_DEEP * 2, trim); break;
    case "happi": flare(6, 0.25, (_x, y) => (y === 6 || y === 7 ? trim : top), 1); for (let i = 0; i < 12; i += 1) for (const s of [-1, 1]) on(cx + (s < 0 ? -2 - (i >> 2) : (i >> 2)), 10 + i, front, 2, 1, 1, trim); on(left, 10, back, WIDE, 2, HALF_DEEP * 2, tone(trim, 0.78)); on(cx - 3, 13, back, 6, 6, 1, trim); break;
    case "spots": on(left, WAIST, back, WIDE, SHOULDER - WAIST, HALF_DEEP * 2, (x, y, z) => ((x + (y >> 2) * 2 + z) % 5 < 2 && y % 4 < 2 ? trim : null)); on(cx - 3, 20, front - 1, 6, 1, 2, dark); break;
    case "star-robe": flare(1, 0.35, (x, y) => (y === 1 ? trim : (x * 3 + y * 5) % 17 === 0 ? trim : top)); on(left, WAIST, back, WIDE, SHOULDER - WAIST, HALF_DEEP * 2, (x, y, z) => ((x * 3 + y * 5 + z) % 17 === 0 ? trim : null)); on(left, 10, back, WIDE, 1, HALF_DEEP * 2, trim); g.box(cx - 5, 19, front, 10, 1, 1, trim); break;
    case "shawl": flare(3, 0.4, (x, y) => (y === 4 ? trim : (x + (y >> 1)) % 6 === 0 ? dark : top)); for (let i = 0; i < 8; i += 1) { const half = 9 - Math.max(0, 4 - i); g.softBox(cx - half, 14 + i, back - 1, half * 2, 1, HALF_DEEP * 2 + 2, 2, (x, y) => (i === 0 || (x + y) % 4 === 0 ? tone(trim, 0.8) : trim)); } g.box(cx - 1, 17, front + 2, 2, 2, 1, GOLD); break;
    case "costume": for (let y = WAIST; y < 20; y += 1) { const half = Math.round(4.6 * Math.sqrt(Math.max(0, 1 - ((y - 13.5) / 6.5) ** 2))); on(cx - half, y, front, half * 2, 1, 1, trim); } on(left, 20, back, WIDE, 2, HALF_DEEP * 2, dark); break;
    case "stone":
      on(left, WAIST, back, WIDE, SHOULDER - WAIST, HALF_DEEP * 2, (x, y, z) => (y % 5 === 0 || (x + z + (y > 14 ? 3 : 0)) % 6 === 0 ? tone(top, 0.76) : null));
      for (const x of [left - 2, cx + 4]) g.softBox(x, 17, back - 1, 5, 6, HALF_DEEP * 2 + 2, 1, (px, y) => ((px + y) % 6 === 0 ? tone(top, 0.8) : tone(top, 1.08)));
      for (const [x, y] of [[-2, 12], [-1, 13], [0, 14], [1, 15], [1, 16], [-3, 11], [2, 17]] as const) on(cx + x, y, front, 1, 1, 1, trim); on(left, WAIST, back, WIDE, 1, HALF_DEEP * 2, trim); break;
    case "scales": on(left, WAIST, back, WIDE, 9, HALF_DEEP * 2, (x, y, z) => ((x + z + (y >> 1) * 2) % 4 === 0 || y % 2 === 0 ? trim : null)); flare(2, 0.2, (x, y, z) => ((x + z + (y >> 1) * 2) % 4 === 0 ? trim : tone(top, y % 2 ? 1 : 0.9))); break;
  }
}

export const CAST_BACKS = ["satchel", "basket", "leaf-cloak", "bushy-tail", "fox-tail", "cat-tail", "dino-tail", "spotted-shell", "quills", "moth-wings", "air-tank", "embers"] as const;
export type CastBack = (typeof CAST_BACKS)[number];

export function paintCastBack(kind: CastBack, g: ArtGrid, { x: cx, z: cz }: TrunkPlace, c: Rgb, second: Rgb): void {
  const back = cz - HALF_DEEP, dark = tone(c, 0.82);
  const tail = (points: readonly (readonly [number, number, number])[], r: number, tip: Rgb) => points.forEach(([x, y, z], i) => { const last = i > points.length - 3; g.ball(cx + x, y, back + z, r - (last ? 0.8 : 0), r - (last ? 0.8 : 0), r, last ? tip : i % 2 ? c : tone(c, 0.94)); });
  switch (kind) {
    case "satchel": for (let i = 0; i < 13; i += 1) g.box(cx - 6 + i, 20 - i, cz + 4, 2, 2, 1, dark).box(cx - 6 + i, 20 - i, back - 1, 2, 2, 1, dark); g.softBox(cx + 6, 5, cz - 3, 4, 8, 8, 1, c).box(cx + 9, 8, cz - 2, 1, 5, 6, dark).box(cx + 9, 7, cz, 1, 2, 2, GOLD); break;
    case "basket": g.cylinder(cx, 8, back - 4, 5.6, 11, (x, y, z) => ((x + z + (y >> 1) * 2) % 4 < 2 ? c : dark), 0, 6.6).cylinder(cx, 18, back - 4, 5.6, 2, second); for (const [x, z] of [[-3, -5], [2, -3], [0, -6], [3, -6]] as const) g.ball(cx + x, 20.5, back + z, 2, 2, 2, x > 1 ? tone(second, 1.25) : second); for (const x of [cx - 6, cx + 4]) g.box(x, 11, cz + 4, 2, 9, 1, dark).box(x, 20, back, 2, 1, 9, dark); break;
    case "leaf-cloak": for (let y = 3; y < 21; y += 1) { const out = Math.round((21 - y) * 0.16); g.box(cx - 8 - out, y, back - 1 - Math.round((21 - y) * 0.13), 16 + out * 2, 1, 1, (x) => (y < 6 && (x + y) % 4 === 0 ? null : (x + (y >> 1) * 2) % 5 === 0 ? dark : (x + (y >> 1) * 2) % 5 === 1 ? tone(c, 1.2) : c)); } g.softBox(cx - 9, 18, back - 2, 18, 4, 11, 2, (x, y, z) => ((x + y + z) % 4 === 0 ? tone(c, 1.2) : c)).box(cx - 1, 18, cz + 5, 2, 2, 1, second); break;
    case "bushy-tail": tail([[0, 9, -2], [0, 11, -5], [0, 14, -7], [0, 18, -8], [0, 22, -8], [0, 26, -7], [0, 28, -9]], 4.2, second); break;
    case "fox-tail": tail([[1, 9, -1], [3, 8, -4], [5, 8, -6], [7, 9, -7], [9, 11, -8], [10, 13, -8]], 3.6, second); break;
    case "cat-tail": tail([[0, 9, -1], [2, 8, -3], [4, 8, -5], [6, 9, -6], [8, 11, -7], [9, 14, -7], [8, 17, -7], [7, 19, -7]], 1.9, second); break;
    case "dino-tail": tail([[0, 9, 0], [0, 7, -3], [0, 5, -6], [0, 4, -9]], 4, c); for (const [y, z] of [[19, -1], [15, -1], [11, -4], [7, -8]] as const) g.box(cx - 1, y, back + z - 1, 2, 4, 2, second); break;
    case "spotted-shell": g.ball(cx, 14, back - 1, 9, 10, 5, (x, y, z) => (z >= back ? null : Math.abs(x - cx + 0.5) < 1 || ((x + 3) % 7 < 3 && y % 7 < 3) ? second : c)); break;
    case "quills": g.ball(cx, 14, back - 1, 8, 9, 4, (_x, _y, z) => (z >= back ? null : c)); for (let i = 0; i < 30; i += 1) { const x = -7 + ((i * 5) % 15), y = 7 + ((i * 7) % 15); g.box(cx + x, y, back - 7, 1, 1, 4, second).box(cx + x, y - 1, back - 5, 2, 2, 2, dark); } break;
    case "moth-wings": for (const s of [-1, 1]) for (let i = 0; i < 13; i += 1) { const h = i < 9 ? 9 + (i >> 1) : 17 - i, x = cx + (s < 0 ? -3 - i : 2 + i); g.box(x, 20 - h + (i >> 2), back - 2 - (i >> 2), 1, h, 2, (_x, _y, _z, _u, v) => (v < 2 || v === h - 1 ? dark : Math.abs(v - h / 2) < 2 && i > 5 && i < 10 ? second : (v + i) % 6 === 0 ? tone(c, 1.2) : c)); } break;
    case "air-tank": for (const x of [cx - 3.2, cx + 3.2]) g.cylinder(x, 8, back - 3, 3, 12, (_x, y) => (y === 16 ? second : c)).ball(x, 20.5, back - 3, 2.6, 1.6, 2.6, DARK); g.box(cx - 6, 20, back, 2, 1, 9, DARK).box(cx + 4, 20, back, 2, 1, 9, DARK).box(cx - 6, 11, cz + 4, 2, 9, 1, DARK).box(cx + 4, 11, cz + 4, 2, 9, 1, DARK); break;
    case "embers": for (const [x, y] of [[-4, 11], [2, 14], [-1, 17], [4, 10], [-5, 18]] as const) g.softBox(cx + x, y, back - 3, 4, 4, 3, 1, tone(second, 0.7)).box(cx + x + 1, y + 1, back - 4, 2, 2, 1, mixRgb(c, second, 0.1), ART_EFFECT.glow); break;
  }
}
