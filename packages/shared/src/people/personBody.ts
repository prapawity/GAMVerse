import { mixRgb, toneRgb as tone, hexRgb as rgb, type Rgb } from "../voxelArt/artColour.js";
import { ArtGrid, PERSON_FRONT_LIGHT, type ArtPaint } from "../voxelArt/artGrid.js";
import { CAST_BACKS, CAST_TOPS, OWN_HEM, paintCastBack, paintCastTop, type CastBack, type CastTop } from "./parts/castClothes.js";
import type { PersonLook } from "./personLook.js";

// Trunk, arms and legs in cubes of 1/32 m. Heights count from the floor of the standing person, x and z from the middle.

/** Joints of the standing person: the point around which each part turns. */
export const JOINTS = {
  neck: [0, 21, 0], shoulder: [8.5, 20, 0], elbow: [8.5, 14.5, 0], palm: [8.5, 11, 0], hip: [3, 8.5, -0.5], knee: [3, 4.5, -0.5],
} as const;
/** The trunk's grid: x and z of its middle. Heights are the same as the person's. */
export const TRUNK = { x: 18, z: 16, nx: 36, ny: 34, nz: 32 } as const;
const PAPER = rgb("#fbf7ee"), DARK = rgb("#3a3346"), GOLD = rgb("#f2c14e");

/** Cloth with a few lighter stitches, two cubes wide. */
const cloth = (c: Rgb): ArtPaint => (x, y, z) => (((x >> 1) * 7 + (y >> 1) * 13 + (z >> 1) * 5) % 11 === 0 ? tone(c, 1.06) : c);
/** These show what is worn below them, so without a second colour that is white. */
const OPEN_TOPS: ReadonlySet<string> = new Set(["suit", "cardigan", "jacket", "apron"]);
const trimOf = (look: PersonLook) => look.trim ?? (OPEN_TOPS.has(look.topStyle ?? "") ? PAPER : tone(look.top, 1.25));
/** Cloth beside the arm lies in shade, so that arms stand out from the trunk of the same colour. */
const SIDE_SHADE = 0.8;

/** Trunk with clothes, and what is worn around the neck and on the back. */
export function trunkGrid(look: PersonLook): ArtGrid {
  const g = new ArtGrid(TRUNK.nx, TRUNK.ny, TRUNK.nz, PERSON_FRONT_LIGHT), { x: cx, z: cz } = TRUNK, style = look.topStyle ?? "plain", top = look.top, trim = trimOf(look), dark = tone(top, 0.84);
  const front = cz + 3, left = cx - 7, belt = look.bottom === "skirt" || style === "dress" || style === "robe" || style === "tunic" || OWN_HEM.has(style) ? null : tone(look.legs, 0.9);
  const body = (paint: ArtPaint) => g.softBox(left, 8, cz - 4, 14, 14, 8, 2, paint);
  /** Paints only what is already there: buttons, stripes, pockets. */
  const on = (x: number, y: number, z: number, w: number, h: number, d: number, c: Rgb) => g.box(x, y, z, w, h, d, (px, py, pz) => (g.at(px, py, pz) ? c : null));
  switch (style) {
    case "stripes": body((_x, y) => (y % 4 < 2 ? top : trim)); break;
    case "sweater": body((x, y) => (y === 12 || y === 14 ? trim : (x + y) % 6 === 0 ? tone(top, 0.93) : top)); on(left, 8, cz - 4, 14, 2, 8, dark); break;
    case "overalls": body(cloth(trim)); on(left, 8, cz - 4, 14, 5, 8, top); on(cx - 4, 12, front, 8, 5, 1, top); for (const x of [cx - 5, cx + 3]) on(x, 13, cz - 4, 2, 8, 8, top); on(cx - 2, 13, front, 4, 3, 1, dark); on(cx - 5, 16, front, 2, 1, 1, GOLD); on(cx + 3, 16, front, 2, 1, 1, GOLD); break;
    case "vest": body(cloth(trim)); on(left, 9, cz - 4, 4, 11, 8, top); on(cx + 3, 9, cz - 4, 4, 11, 8, top); on(left, 9, cz - 4, 14, 11, 3, top); break;
    default: body(cloth(top));
  }
  switch (style) {
    case "hoodie": on(cx - 4, 9, front, 8, 4, 1, dark); g.softBox(cx - 7, 18, cz - 6, 14, 4, 5, 2, dark); for (const x of [cx - 3, cx + 2]) on(x, 15, front, 1, 4, 1, PAPER); on(cx - 4, 19, front - 1, 8, 1, 2, dark); break;
    case "shirt": on(cx - 1, 9, front, 1, 11, 1, dark); for (const y of [11, 14, 17]) on(cx, y, front, 1, 1, 1, PAPER); g.box(cx - 5, 19, front, 4, 2, 1, tone(top, 1.12)).box(cx + 1, 19, front, 4, 2, 1, tone(top, 1.12)); on(cx + 3, 14, front, 3, 3, 1, dark); break;
    case "suit": for (let i = 0; i < 6; i += 1) on(cx - 1 - (i >> 1), 14 + i, front, 2 + (i >> 1) * 2, 1, 1, PAPER); on(cx - 1, 9, front, 1, 5, 1, dark); on(cx + 1, 11, front, 1, 1, 1, GOLD); for (let i = 0; i < 6; i += 1) { on(cx - 3 - (i >> 1), 14 + i, front, 2, 1, 1, dark); on(cx + 1 + (i >> 1), 14 + i, front, 2, 1, 1, dark); } on(cx + 4, 16, front, 2, 1, 1, look.extra ?? PAPER); break;
    case "dress": case "robe": {
      const long = style === "robe" ? 1 : 4;
      for (let y = long; y < 10; y += 1) { const out = Math.round((10 - y) * 0.35); g.softBox(left - out, y, cz - 4 - (out >> 1), 14 + out * 2, 1, 8 + (out >> 1) * 2, 2, (x) => (y === long ? trim : (x + (y >> 2)) % 5 === 0 ? dark : top)); }
      on(left, 9, cz - 4, 14, 2, 8, trim);
      if (style === "robe") { on(cx - 1, 10, front, 2, 11, 1, trim); on(cx - 4, 18, front, 8, 2, 1, trim); } else g.box(cx - 5, 19, front, 10, 1, 1, trim);
      break;
    }
    case "armour": on(left, 13, cz - 4, 14, 1, 8, dark); on(cx - 1, 14, front, 2, 6, 1, tone(top, 1.18)); g.softBox(left - 1, 17, cz - 4, 5, 4, 8, 1, tone(top, 1.12)).softBox(cx + 3, 17, cz - 4, 5, 4, 8, 1, tone(top, 1.12)); on(left, 8, cz - 4, 14, 2, 8, trim); break;
    case "apron": g.box(cx - 5, 5, front + 1, 10, 11, 1, trim).box(cx - 3, 8, front + 1, 6, 3, 1, tone(trim, 0.9)).box(cx - 4, 16, front + 1, 1, 4, 1, trim).box(cx + 3, 16, front + 1, 1, 4, 1, trim); on(left, 10, cz - 4, 14, 1, 8, trim); break;
    case "sport": on(left, 8, cz - 4, 2, 13, 8, trim); on(cx + 5, 8, cz - 4, 2, 13, 8, trim); on(cx - 2, 12, front, 4, 1, 1, trim); on(cx + 1, 13, front, 1, 4, 1, trim); on(cx - 2, 16, front, 3, 1, 1, trim); break;
    case "cardigan": on(left, 8, cz - 4, 14, 2, 8, dark); on(cx - 2, 8, front, 4, 14, 1, trim); on(cx - 3, 8, front, 1, 13, 1, dark); on(cx + 2, 8, front, 1, 13, 1, dark); for (const y of [11, 15]) on(cx + 2, y, front, 1, 2, 1, GOLD); on(cx - 6, 11, front, 3, 1, 1, dark); on(cx + 4, 11, front, 2, 1, 1, dark); break;
    case "jacket": on(left, 8, cz - 4, 14, 2, 8, dark); for (let y = 8; y < 21; y += 1) { const open = y < 11 ? 1 : y < 16 ? 2 : 3; on(cx - open, y, front, open * 2, 1, 1, trim); on(cx - open - 1, y, front, 1, 1, 1, dark); on(cx + open, y, front, 1, 1, 1, dark); } g.box(cx - 6, 19, front, 3, 3, 1, tone(top, 1.16)).box(cx + 3, 19, front, 3, 3, 1, tone(top, 1.16)); on(cx - 6, 13, front, 2, 1, 1, dark); on(cx + 4, 13, front, 2, 1, 1, dark); break;
    case "tunic": for (let y = 5; y < 10; y += 1) g.softBox(left - (y < 7 ? 1 : 0), y, cz - 4, 14 + (y < 7 ? 2 : 0), 1, 8, 2, (x) => (y === 5 || (x + 40) % 5 === 0 ? dark : top)); on(left, 9, cz - 4, 14, 2, 8, trim); on(cx - 1, 9, front, 2, 2, 1, GOLD); for (let y = 16; y < 21; y += 1) on(cx - (y > 18 ? 2 : 1), y, front, y > 18 ? 4 : 2, 1, 1, y % 2 ? trim : dark); break;
    case "plain": on(cx - 3, 20, front - 1, 6, 1, 2, dark); break;
    default: if (isCastTop(style)) paintCastTop(style, g, TRUNK, top, trim);
  }
  if (look.bottom === "skirt") for (let y = 4; y < 10; y += 1) { const out = Math.round((10 - y) * 0.4); g.softBox(left - out, y, cz - 4 - (out >> 1), 14 + out * 2, 1, 8 + (out >> 1) * 2, 2, (x) => ((x + (y >> 3)) % 4 === 0 ? tone(look.legs, 0.86) : look.legs)); }
  else if (belt !== null && style !== "overalls") on(left, 8, cz - 4, 14, 1, 8, belt);
  for (const x of [left, left + 13]) g.box(x, 8, cz - 4, 1, 14, 8, (px, py, pz) => { const cell = g.at(px, py, pz); return cell ? tone(cell & 0xffffff, SIDE_SHADE) : null; });
  neckThing(g, look);
  backThing(g, look);
  return g;
}

function neckThing(g: ArtGrid, look: PersonLook): void {
  const { x: cx, z: cz } = TRUNK, front = cz + 4, c = look.extra ?? rgb("#e8735f"), dark = tone(c, 0.84);
  if (look.neck === "scarf") g.softBox(cx - 8, 18, cz - 5, 16, 4, 11, 2, (x, y) => ((x + y) % 5 === 0 ? dark : c)).box(cx + 2, 12, front, 4, 7, 2, (_x, _y, _z, _u, v) => (v === 0 || v === 2 ? dark : c));
  if (look.neck === "tie") g.box(cx - 1, 18, front, 3, 2, 1, dark).box(cx - 1, 11, front, 3, 7, 1, (_x, _y, _z, u, v) => (v === 0 && u !== 1 ? null : (u + v) % 3 === 0 ? dark : c));
  if (look.neck === "lanyard") { for (let i = 0; i < 6; i += 1) g.box(cx - 4 + (i >> 1), 20 - i, front, 1, 1, 1, c).box(cx + 3 - (i >> 1), 20 - i, front, 1, 1, 1, c); g.box(cx - 2, 10, front, 4, 5, 1, PAPER).box(cx - 1, 12, front, 2, 2, 1, mixRgb(look.skin, look.hair, 0.3)).box(cx - 1, 11, front, 2, 1, 1, c); }
  if (look.neck === "necklace") for (let i = -4; i < 4; i += 1) g.box(cx + i, 19 - (Math.abs(i + 0.5) < 2 ? 1 : 0) - (Math.abs(i + 0.5) < 1 ? 1 : 0), front, 1, 1, 1, i === 0 || i === -1 ? c : GOLD);
}

const isCastTop = (style: string): style is CastTop => (CAST_TOPS as readonly string[]).includes(style);
const isCastBack = (thing: string): thing is CastBack => (CAST_BACKS as readonly string[]).includes(thing);
function backThing(g: ArtGrid, look: PersonLook): void {
  if (look.back && isCastBack(look.back)) return paintCastBack(look.back, g, TRUNK, look.extra ?? rgb("#e9b44c"), look.hatTrim ?? trimOf(look));
  const { x: cx, z: cz } = TRUNK, back = cz - 4, c = look.extra ?? rgb("#e9b44c"), dark = tone(c, 0.82);
  if (look.back === "backpack") { g.softBox(cx - 6, 8, back - 6, 12, 13, 6, 2, (x, y) => (y === 15 ? dark : (x + y) % 9 === 0 ? tone(c, 1.08) : c)).softBox(cx - 4, 8, back - 8, 8, 6, 3, 1, dark).box(cx - 1, 11, back - 8, 2, 1, 1, GOLD); for (const x of [cx - 6, cx + 4]) g.box(x, 11, cz + 4, 2, 9, 1, dark).box(x, 20, back, 2, 1, 9, dark); }
  if (look.back === "cape") { for (let y = 2; y < 21; y += 1) { const out = Math.round((21 - y) * 0.16); g.box(cx - 8 - out, y, back - 2, 16 + out * 2, 1, 2, (x) => (y < 4 ? dark : Math.abs(x - cx + 0.5) % 5 < 1 ? tone(c, 0.86) : c)); } g.box(cx - 8, 19, back - 1, 16, 2, 2, c).box(cx - 4, 19, cz + 4, 8, 1, 1, GOLD); }
  if (look.back === "wings") for (const s of [-1, 1]) for (let i = 0; i < 12; i += 1) g.box(cx + (s < 0 ? -4 - i : 3 + i), 14 - (i >> 2) + (i < 5 ? i : 9 - i), back - 2 - (i >> 2), 1, 8 - (i >> 1) + (i < 5 ? 2 : 0), 2, (_x, _y, _z, _u, v) => (v < 2 ? tone(c, 0.88) : c));
}

/** One limb: its grid, and where the grid's corner lies in the standing person. `side` is -1 for left (-x), 1 for right. */
export type Limb = { grid: ArtGrid; corner: readonly [number, number, number] };
const limb = (side: number, near: number, y: number, z: number, w: number, h: number, d: number): Limb =>
  ({ grid: new ArtGrid(w, h, d, PERSON_FRONT_LIGHT), corner: [side < 0 ? -near - w : near, y, z] });

export function armGrids(look: PersonLook, side: number): { upper: Limb; fore: Limb } {
  const style = look.topStyle ?? "plain", short = style === "sport" || style === "apron", under = style === "overalls" || style === "vest" ? trimOf(look) : look.top;
  const sleeve = tone(under, 0.95), dark = tone(under, 0.82), cuff = style === "suit" ? PAPER : style === "robe" || style === "armour" || style === "sport" ? trimOf(look) : dark, wide = style === "robe" ? 1 : 0;
  const upper = limb(side, 7, 13, -2, 3, 9, 4), fore = limb(side, 7 - wide, 9, -2 - wide, 3 + wide * 2, 7, 4 + wide * 2);
  const paint: ArtPaint = (_x, y) => (style === "stripes" ? ((y + 12) % 4 < 2 ? under : trimOf(look)) : sleeve);
  upper.grid.softBox(0, 0, 0, 3, 9, 4, 1, paint);
  if (short) upper.grid.box(0, 0, 0, 3, 4, 4, look.skin).box(0, 4, 0, 3, 1, 4, cuff);
  const f = fore.grid;
  if (short) f.softBox(0, 0, 0, 3, 7, 4, 1, look.skin);
  else f.softBox(wide, 0, wide, 3, 4, 4, 1, look.skin).box(0, 3, 0, 3 + wide * 2, 4, 4 + wide * 2, (_x, y) => (style === "stripes" ? ((y + 8) % 4 < 2 ? under : trimOf(look)) : sleeve)).box(0, 3, 0, 3 + wide * 2, 1, 4 + wide * 2, cuff);
  return { upper, fore };
}

export function legGrids(look: PersonLook, side: number): { thigh: Limb; shin: Limb } {
  const bare = look.bottom === "skirt" || look.topStyle === "dress", shorts = look.bottom === "shorts", c = look.legs, seam = tone(c, 0.88);
  const thigh = limb(side, 1, 3, -3, 4, 6, 5), shin = limb(side, 1, 0, -3, 4, 6, 6);
  thigh.grid.box(0, 0, 0, 4, 6, 5, (x, y) => (bare || (shorts && y < 1) ? look.skin : (side < 0 ? x === 0 : x === 3) ? seam : c));
  shin.grid.box(0, 2, 0, 4, 4, 5, (x) => (bare || shorts ? look.skin : (side < 0 ? x === 0 : x === 3) ? seam : c));
  if (bare || shorts) shin.grid.box(0, 2, 0, 4, 1, 5, PAPER);
  shin.grid.softBox(0, 0, 0, 4, 3, 6, 1, look.shoes).box(0, 0, 0, 4, 1, 6, look.shoes === DARK ? tone(DARK, 1.5) : tone(look.shoes, 0.72));
  if (look.topStyle === "armour") shin.grid.box(0, 3, 0, 4, 3, 5, (_x, y) => (y === 5 ? trimOf(look) : tone(look.top, 0.94)));
  return { thigh, shin };
}
