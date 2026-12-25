import { hexRgb as rgb, mixRgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { PAINT_CAST_BACK } from "../parts/castBacks.js";
import type { BackThing, NeckThing, PersonLook } from "../personLook.js";
import { drape, straps } from "./drape.js";
import { CHEST, GOLD, PAPER, TRUNK } from "./measures.js";

const { x: cx, z: cz } = TRUNK, ahead = cz + CHEST.front + 1, back = cz + CHEST.back, NECK_COLOUR = rgb("#e8735f"), BACK_COLOUR = rgb("#e9b44c");

const PAINT_NECK: Record<NeckThing, (g: ArtGrid, c: Rgb, look: PersonLook) => void> = {
  /** Around the neck, with one end in front and one behind. */
  scarf: (g, c) => {
    const dark = tone(c, 0.84), end = (_x: number, _y: number, _z: number, _u: number, v: number) => (v === 0 || v === 2 ? dark : c);
    g.softBox(cx - 8, 18, cz - 5, 16, 4, 11, 2, (x, y) => ((x + y) % 5 === 0 ? dark : c)).box(cx + 2, 12, ahead, 4, 7, 2, end).box(cx - 5, 12, back - 2, 4, 7, 2, end);
  },
  tie: (g, c) => {
    const dark = tone(c, 0.84);
    g.box(cx - 1, 18, ahead, 3, 2, 1, dark).box(cx - 1, 11, ahead, 3, 7, 1, (_x, _y, _z, u, v) => (v === 0 && u !== 1 ? null : (u + v) % 3 === 0 ? dark : c));
  },
  lanyard: (g, c, look) => {
    for (let i = 0; i < 6; i += 1) g.box(cx - 4 + (i >> 1), 20 - i, ahead, 1, 1, 1, c).box(cx + 3 - (i >> 1), 20 - i, ahead, 1, 1, 1, c);
    g.box(cx - 2, 10, ahead, 4, 5, 1, PAPER).box(cx - 1, 12, ahead, 2, 2, 1, mixRgb(look.skin, look.hair, 0.3)).box(cx - 1, 11, ahead, 2, 1, 1, c);
    g.box(cx - 4, 20, back - 1, 8, 1, 1, c);
  },
  /** Hangs from a lantern: a knot and threads. */
  tassel: (g, c) => {
    g.box(cx - 1, 17, ahead, 2, 3, 1, GOLD).ball(cx, 16, ahead + 1, 2, 1.8, 1.6, c).box(cx - 2, 8, ahead + 1, 4, 7, 1, (_x, _y, _z, u, v) => (v === 6 ? GOLD : u % 2 ? tone(c, 0.8) : c));
  },
  necklace: (g, c) => {
    for (let i = -4; i < 4; i += 1) { const low = Math.abs(i + 0.5); g.box(cx + i, 19 - (low < 2 ? 1 : 0) - (low < 1 ? 1 : 0), ahead, 1, 1, 1, i === 0 || i === -1 ? c : GOLD); }
  },
};

const PAINT_BACK: Record<BackThing, (g: ArtGrid, c: Rgb, second: Rgb, profile: boolean) => void> = {
  backpack: (g, c) => {
    const dark = tone(c, 0.82);
    g.softBox(cx - 6, 10, back - 5, 12, 12, 5, 2, (x, y) => (y === 17 ? dark : (x + y) % 9 === 0 ? tone(c, 1.08) : c));
    g.softBox(cx - 4, 10, back - 7, 8, 6, 3, 1, dark).box(cx - 1, 13, back - 7, 2, 1, 1, GOLD).box(cx - 2, 21, back - 4, 4, 2, 2, dark);
    straps(g, dark);
  },
  cape: (g, c, _second, profile) => {
    const dark = tone(c, 0.8), light = tone(c, 1.12);
    drape(g, 2, profile, (x, y) => (y < 4 ? dark : (x - cx + 40) % 6 === 0 ? dark : (x - cx + 40) % 6 === 5 ? light : c));
    g.box(cx - 8, 19, back - 1, 16, 2, 2, c).box(cx - 4, 19, ahead, 8, 1, 1, GOLD);
  },
  wings: (g, c) => {
    for (const s of [-1, 1]) for (let i = 0; i < 12; i += 1) {
      const rise = i < 5 ? i : 9 - i;
      g.box(cx + (s < 0 ? -4 - i : 3 + i), 14 - (i >> 2) + rise, back - 2 - (i >> 2), 1, 8 - (i >> 1) + (i < 5 ? 2 : 0), 2, (_x, _y, _z, _u, v) => (v < 2 ? tone(c, 0.88) : c));
    }
  },
  ...PAINT_CAST_BACK,
};

export function paintWorn(g: ArtGrid, look: PersonLook, trim: Rgb, profile: boolean): void {
  if (look.neck) PAINT_NECK[look.neck](g, look.neckColour ?? look.extra ?? NECK_COLOUR, look);
  if (look.back) PAINT_BACK[look.back](g, look.extra ?? BACK_COLOUR, look.hatTrim ?? trim, profile);
}
