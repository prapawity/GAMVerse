import { toneRgb as tone } from "../../voxelArt/artColour.js";
import { PAINT_CAST_TOP } from "../parts/castTops.js";
import type { Top } from "../personLook.js";
import { cloth, GOLD, PAPER, TRUNK, type Tailor } from "./measures.js";

type Painter = (t: Tailor) => void;
const plainCloth: Painter = ({ body, top }) => body(cloth(top));
const both = (paint: (side: -1 | 1) => void) => { paint(-1); paint(1); };

/** The seam of a collar on the back of the neck, and a line across the shoulders. */
const yoke = ({ spine }: Tailor, colour: number) => { spine(-6, 17, 12, 1, colour); };

/** A long skirt in the colour of the top, with folds and a hem. */
const gown = ({ flare, band, top, trim, dark }: Tailor, lowest: number) => {
  flare(lowest, 0.35, (x, y) => (y === lowest ? trim : (x + (y >> 2)) % 5 === 0 ? dark : top));
  band(9, 2, trim);
};

export const PAINT_TOP: Record<Top, Painter> = {
  plain: (t) => { plainCloth(t); t.on(-3, 20, 2, 6, 1, 2, t.dark); yoke(t, t.dark); },
  stripes: ({ body, top, trim }) => body((_x, y) => (y % 4 < 2 ? top : trim)),
  sweater: ({ body, band, top, trim, dark }) => { body((x, y) => (y === 12 || y === 14 ? trim : (x + y) % 6 === 0 ? tone(top, 0.93) : top)); band(8, 2, dark); },
  overalls: ({ body, band, chest, spine, on, top, trim, dark }) => {
    body(cloth(trim)); band(8, 5, top); chest(-4, 12, 8, 5, top);
    both((s) => { on(s < 0 ? -5 : 3, 13, -4, 2, 8, 8, top); chest(s < 0 ? -5 : 3, 16, 2, 1, GOLD); spine(s < 0 ? -5 : 3, 13, 2, 1, GOLD); });
    chest(-2, 13, 4, 3, dark);
  },
  vest: ({ body, on, spine, top, trim, dark }) => {
    body(cloth(trim)); on(-7, 9, -4, 4, 11, 8, top); on(3, 9, -4, 4, 11, 8, top); on(-7, 9, -4, 14, 11, 3, top);
    spine(-5, 12, 10, 1, dark); spine(-1, 11, 2, 3, trim);
  },
  hoodie: (t) => {
    const { chest, on, g, dark } = t;
    plainCloth(t); chest(-4, 9, 8, 4, dark);
    g.softBox(TRUNK.x - 7, 18, TRUNK.z - 6, 14, 4, 5, 2, dark);
    both((s) => { chest(s < 0 ? -3 : 2, 15, 1, 4, PAPER); });
    on(-4, 19, 2, 8, 1, 2, dark);
  },
  shirt: (t) => {
    const { chest, spine, proud, top, dark } = t, light = tone(top, 1.12);
    plainCloth(t); chest(-1, 9, 1, 11, dark);
    for (const y of [11, 14, 17]) chest(0, y, 1, 1, PAPER);
    proud(-5, 19, 4, 2, light, 0); proud(1, 19, 4, 2, light, 0); chest(3, 14, 3, 3, dark);
    yoke(t, dark); spine(-1, 9, 2, 8, light);
  },
  suit: (t) => {
    const { chest, spine, dark, accent } = t;
    plainCloth(t);
    for (let i = 0; i < 6; i += 1) { const wide = i >> 1; chest(-1 - wide, 14 + i, 2 + wide * 2, 1, PAPER); chest(-3 - wide, 14 + i, 2, 1, dark); chest(1 + wide, 14 + i, 2, 1, dark); }
    chest(-1, 9, 1, 5, dark); chest(1, 11, 1, 1, GOLD); chest(4, 16, 2, 1, accent);
    spine(-1, 8, 1, 7, dark); yoke(t, dark);
  },
  dress: (t) => { plainCloth(t); gown(t, 4); t.proud(-5, 19, 10, 1, t.trim, 0); t.spine(-2, 7, 4, 5, t.trim); },
  robe: (t) => { plainCloth(t); gown(t, 1); t.chest(-1, 10, 2, 11, t.trim); t.chest(-4, 18, 8, 2, t.trim); },
  armour: (t) => {
    const { band, chest, spine, g, top, trim, dark } = t, { x: cx, z: cz } = TRUNK, light = tone(top, 1.12);
    plainCloth(t); band(13, 1, dark); chest(-1, 14, 2, 6, tone(top, 1.18)); spine(-1, 9, 2, 10, dark);
    both((s) => { g.softBox(cx + (s < 0 ? -8 : 3), 17, cz - 4, 5, 4, 8, 1, light); });
    band(8, 2, trim);
  },
  apron: (t) => {
    const { proud, band, spine, trim } = t;
    plainCloth(t); proud(-5, 5, 10, 11, trim); proud(-3, 8, 6, 3, tone(trim, 0.9)); proud(-4, 16, 1, 4, trim); proud(3, 16, 1, 4, trim); band(10, 1, trim);
    // Tied behind the back: crossed straps and a bow.
    for (let i = 0; i < 7; i += 1) { spine(-5 + i, 11 + i, 2, 1, trim); spine(3 - i, 11 + i, 2, 1, trim); }
    spine(-4, 9, 3, 3, trim); spine(1, 9, 3, 3, trim); spine(-1, 10, 2, 1, tone(trim, 0.8));
  },
  sport: (t) => {
    const { on, chest, spine, trim } = t;
    plainCloth(t); on(-7, 8, -4, 2, 13, 8, trim); on(5, 8, -4, 2, 13, 8, trim);
    chest(-2, 12, 4, 1, trim); chest(1, 13, 1, 4, trim); chest(-2, 16, 3, 1, trim);
    spine(-2, 11, 4, 1, trim); spine(-2, 12, 1, 4, trim); spine(-1, 15, 3, 1, trim); spine(1, 13, 1, 2, trim); spine(-1, 13, 3, 1, trim);
  },
  cardigan: (t) => {
    const { band, chest, spine, trim, dark } = t;
    plainCloth(t); band(8, 2, dark); chest(-2, 8, 4, 14, trim); chest(-3, 8, 1, 13, dark); chest(2, 8, 1, 13, dark);
    for (const y of [11, 15]) chest(2, y, 1, 2, GOLD);
    chest(-6, 11, 3, 1, dark); chest(4, 11, 2, 1, dark); yoke(t, dark); spine(-1, 11, 2, 6, dark);
  },
  jacket: (t) => {
    const { band, chest, proud, spine, top, trim, dark } = t, light = tone(top, 1.16);
    plainCloth(t); band(8, 2, dark);
    for (let y = 8; y < 21; y += 1) { const open = y < 11 ? 1 : y < 16 ? 2 : 3; chest(-open, y, open * 2, 1, trim); chest(-open - 1, y, 1, 1, dark); chest(open, y, 1, 1, dark); }
    proud(-6, 19, 3, 3, light, 0); proud(3, 19, 3, 3, light, 0); chest(-6, 13, 2, 1, dark); chest(4, 13, 2, 1, dark);
    yoke(t, trim);
    spine(-4, 11, 8, 1, dark);
  },
  tunic: (t) => {
    const { band, chest, spine, g, top, trim, dark } = t, { x: cx, z: cz } = TRUNK;
    plainCloth(t);
    for (let y = 5; y < 10; y += 1) { const out = y < 7 ? 1 : 0; g.softBox(cx - 7 - out, y, cz - 4, 14 + out * 2, 1, 8, 2, (x) => (y === 5 || (x + 40) % 5 === 0 ? dark : top)); }
    band(9, 2, trim); chest(-1, 9, 2, 2, GOLD);
    for (let y = 16; y < 21; y += 1) { const half = y > 18 ? 2 : 1; chest(-half, y, half * 2, 1, y % 2 ? trim : dark); }
    spine(-1, 11, 2, 7, dark);
  },
  ...PAINT_CAST_TOP,
};
