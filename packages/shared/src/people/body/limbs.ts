import { toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import { ArtGrid, PERSON_FRONT_LIGHT, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { PersonLook } from "../personLook.js";
import { DARK, PAPER } from "./measures.js";

/** One limb: its grid, and where the grid's corner lies in the standing person. `side` is -1 for left (-x), 1 for right. */
export type Limb = { grid: ArtGrid; corner: readonly [number, number, number] };
const limb = (side: number, near: number, y: number, z: number, w: number, h: number, d: number): Limb =>
  ({ grid: new ArtGrid(w, h, d, PERSON_FRONT_LIGHT), corner: [side < 0 ? -near - w : near, y, z] });

/** Tops of which the arms show the shirt below. */
const SHIRT_ARMS: ReadonlySet<string> = new Set(["overalls", "vest"]);
const TRIMMED_CUFFS: ReadonlySet<string> = new Set(["robe", "armour", "sport"]);

export function armGrids(look: PersonLook, side: number, trim: Rgb): { upper: Limb; fore: Limb } {
  const style = look.topStyle ?? "plain", short = style === "sport" || style === "apron", under = SHIRT_ARMS.has(style) ? trim : look.top;
  const sleeve = tone(under, 0.95), cuff = style === "suit" ? PAPER : TRIMMED_CUFFS.has(style) ? trim : tone(under, 0.82), wide = style === "robe" ? 1 : 0;
  const upper = limb(side, 7, 13, -2, 3, 9, 4), fore = limb(side, 7 - wide, 9, -2 - wide, 3 + wide * 2, 7, 4 + wide * 2), f = fore.grid;
  /** `up` is the height of the grid's first cube, so that stripes go on from one part to the next. */
  const paint = (up: number): ArtPaint => (_x, y) => (style === "stripes" && (y + up) % 4 > 1 ? trim : sleeve);
  upper.grid.softBox(0, 0, 0, 3, 9, 4, 1, paint(12));
  if (short) { upper.grid.box(0, 0, 0, 3, 4, 4, look.skin).box(0, 4, 0, 3, 1, 4, cuff); f.softBox(0, 0, 0, 3, 7, 4, 1, look.skin); }
  else f.softBox(wide, 0, wide, 3, 4, 4, 1, look.skin).box(0, 3, 0, 3 + wide * 2, 4, 4 + wide * 2, paint(8)).box(0, 3, 0, 3 + wide * 2, 1, 4 + wide * 2, cuff);
  return { upper, fore };
}

/** Seen from the side, shoes point this much farther ahead and trousers are this much deeper. */
const LONG_SHOE = 2, DEEP_LEG = 1;
export function legGrids(look: PersonLook, side: number, trim: Rgb, profile = false): { thigh: Limb; shin: Limb } {
  const bare = look.bottom === "skirt" || look.topStyle === "dress", shorts = look.bottom === "shorts", c = look.legs, seam = tone(c, 0.88);
  const deep = 5 + (profile ? DEEP_LEG : 0), long = 6 + (profile ? LONG_SHOE : 0), outer = side < 0 ? 0 : 3;
  const thigh = limb(side, 1, 3, -3, 4, 6, deep), shin = limb(side, 1, 0, -3, 4, 6, long), g = shin.grid;
  thigh.grid.box(0, 0, 0, 4, 6, deep, (x, y) => (bare || (shorts && y < 1) ? look.skin : x === outer ? seam : c));
  g.box(0, 2, 0, 4, 4, deep, (x) => (bare || shorts ? look.skin : x === outer ? seam : c));
  if (bare || shorts) g.box(0, 2, 0, 4, 1, deep, PAPER);
  g.softBox(0, 0, 0, 4, 3, long, 1, look.shoes).box(0, 0, 0, 4, 1, long, look.shoes === DARK ? tone(DARK, 1.5) : tone(look.shoes, 0.72));
  if (look.topStyle === "armour") g.box(0, 3, 0, 4, 3, deep, (_x, y) => (y === 5 ? trim : tone(look.top, 0.94)));
  return { thigh, shin };
}
