import { hexRgb as rgb, mixRgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import { cloth, GOLD, PAPER, TRUNK, type Tailor } from "../body/measures.js";

/** Tops of the cast, beside the plain ones of body/tops.ts. */
export const CAST_TOPS = [
  "coat", "uniform", "hi-vis", "plaid", "jumpsuit", "happi", "spots", "star-robe", "shawl", "costume", "stone", "scales",
  "smock", "life-vest", "leather-apron", "space-suit",
] as const;
export type CastTop = (typeof CAST_TOPS)[number];
/** Tops that end in a hem of their own instead of a belt. */
export const OWN_HEM: ReadonlySet<string> = new Set<CastTop>(["coat", "happi", "star-robe", "shawl", "costume", "stone", "scales", "jumpsuit", "smock", "space-suit"]);

const SPLASHES = ["#e0406a", "#f0a81f", "#2f86c8", "#4f9a3a"].map(rgb), DUST = rgb("#f1e6d2"), LEATHER = rgb("#a8642f");
const both = (paint: (side: -1 | 1) => void) => { paint(-1); paint(1); };
const plainCloth = ({ body, top }: Tailor) => body(cloth(top));
/** Stars or splashes that never touch. */
const scattered = (x: number, y: number, z = 0) => (x * 3 + y * 5 + z) % 17 === 0;

export const PAINT_CAST_TOP: Record<CastTop, (t: Tailor) => void> = {
  coat: (t) => {
    const { flare, chest, proud, spine, top, trim, dark } = t;
    plainCloth(t); flare(4, 0.3, (_x, y) => (y === 4 ? dark : top), 2); chest(-1, 8, 2, 13, dark);
    for (const y of [10, 13, 16]) chest(1, y, 2, 1, trim);
    // Broad lapels.
    both((s) => { for (let i = 0; i < 4; i += 1) proud(s < 0 ? -5 + i : 4 - i, 17 + (i < 2 ? 1 : 0), 1, 4 - (i >> 1), trim); });
    chest(-6, 11, 3, 1, dark); chest(3, 11, 3, 1, dark);
    spine(-6, 18, 12, 2, trim); spine(-4, 11, 8, 1, dark); spine(-4, 11, 1, 1, GOLD); spine(3, 11, 1, 1, GOLD);
  },
  uniform: (t) => {
    const { chest, band, spine, g, trim, dark } = t;
    plainCloth(t); for (const x of [-4, 2]) for (const y of [12, 15, 18]) chest(x, y, 2, 1, trim);
    band(20, 2, dark); band(9, 2, dark); chest(-1, 9, 3, 2, trim); spine(-1, 11, 1, 9, dark);
    both((s) => { g.softBox(TRUNK.x + (s < 0 ? -8 : 5), 20, TRUNK.z - 3, 3, 2, 6, 1, trim); });
  },
  "hi-vis": (t) => {
    const { band, on, chest, trim, dark } = t; plainCloth(t); band(11, 2, trim); band(16, 1, trim); both((s) => { on(s < 0 ? -5 : 3, 13, -4, 2, 9, 8, trim); });
    chest(-1, 8, 1, 13, dark);
  },
  plaid: (t) => {
    const { band, proud, trim, dark } = t;
    plainCloth(t); band(8, 14, (x, y, z) => { const across = y % 5 === 1, down = (x + z) % 5 === 1; return across && down ? tone(trim, 0.8) : across || down ? trim : null; });
    proud(-5, 19, 4, 2, dark, 0); proud(1, 19, 4, 2, dark, 0);
  },
  jumpsuit: (t) => {
    const { chest, band, spine, trim, dark } = t;
    plainCloth(t); chest(-1, 8, 1, 13, PAPER); band(10, 1, dark); chest(-1, 10, 2, 1, GOLD); chest(2, 15, 4, 3, trim); chest(-6, 15, 3, 3, dark);
    band(20, 2, trim); spine(-4, 13, 8, 4, trim); spine(-3, 14, 6, 2, dark);
  },
  happi: (t) => {
    const { flare, chest, band, spine, top, trim } = t;
    plainCloth(t); flare(6, 0.25, (_x, y) => (y < 8 ? trim : top), 1);
    for (let i = 0; i < 12; i += 1) both((s) => { chest(s < 0 ? -2 - (i >> 2) : i >> 2, 10 + i, 2, 1, trim); });
    band(10, 2, tone(trim, 0.78)); spine(-3, 13, 6, 6, trim);
  },
  spots: (t) => { const { band, on, trim, dark } = t; plainCloth(t); band(8, 14, (x, y, z) => ((x + (y >> 2) * 2 + z) % 5 < 2 && y % 4 < 2 ? trim : null)); on(-3, 20, 2, 6, 1, 2, dark); },
  "star-robe": (t) => {
    const { flare, band, proud, top, trim } = t;
    plainCloth(t); flare(1, 0.35, (x, y) => (y === 1 || scattered(x, y) ? trim : top)); band(8, 14, (x, y, z) => (scattered(x, y, z) ? trim : null));
    band(10, 1, trim); proud(-5, 19, 10, 1, trim, 0);
  },
  shawl: (t) => {
    const { flare, g, top, trim, dark } = t, { x: cx, z: cz } = TRUNK;
    plainCloth(t); flare(3, 0.4, (x, y) => (y === 4 ? trim : (x + (y >> 1)) % 6 === 0 ? dark : top));
    for (let i = 0; i < 8; i += 1) {
      const half = 9 - Math.max(0, 4 - i); g.softBox(cx - half, 14 + i, cz - 5, half * 2, 1, 10, 2, (x, y) => (i === 0 || (x + y) % 4 === 0 ? tone(trim, 0.8) : trim));
    }
    g.box(cx - 1, 17, cz + 5, 2, 2, 1, GOLD);
  },
  /** One colour with a round belly in the second one, and a seam down the back. */
  costume: (t) => {
    const { chest, band, spine, trim, dark } = t;
    plainCloth(t);
    for (let y = 8; y < 20; y += 1) { const half = Math.round(4.6 * Math.sqrt(Math.max(0, 1 - ((y - 13.5) / 6.5) ** 2))); chest(-half, y, half * 2, 1, trim); }
    band(20, 2, dark); spine(-1, 8, 1, 12, dark);
  },
  stone: (t) => {
    const { band, g, chest, top, trim } = t, { x: cx, z: cz } = TRUNK;
    plainCloth(t); band(8, 14, (x, y, z) => (y % 5 === 0 || (x + z + (y > 14 ? 3 : 0)) % 6 === 0 ? tone(top, 0.76) : null));
    both((s) => { g.softBox(cx + (s < 0 ? -9 : 4), 17, cz - 5, 5, 6, 10, 1, (x, y) => ((x + y) % 6 === 0 ? tone(top, 0.8) : tone(top, 1.08))); });
    for (const [x, y] of [[-2, 12], [-1, 13], [0, 14], [1, 15], [1, 16], [-3, 11], [2, 17]] as const) chest(x, y, 1, 1, trim);
    band(8, 1, trim);
  },
  scales: (t) => {
    const { band, flare, top, trim } = t;
    plainCloth(t); band(8, 9, (x, y, z) => ((x + z + (y >> 1) * 2) % 4 === 0 || y % 2 === 0 ? trim : null));
    flare(2, 0.2, (x, y, z) => ((x + z + (y >> 1) * 2) % 4 === 0 ? trim : tone(top, y % 2 ? 1 : 0.9)));
  },
  /** A wide shirt with splashes of paint. */
  smock: (t) => {
    const { flare, band, chest, spine, on, top, dark } = t,
      splash = (x: number, y: number, z: number): Rgb | null => ((x + (y >> 1) * 3 + (z >> 2)) % 7 < 2 && y % 4 < 2 ? SPLASHES[(x + y * 3) % SPLASHES.length]! : null);
    plainCloth(t); flare(5, 0.35, (x, y, z) => splash(x, y, z) ?? (y === 5 ? dark : top)); band(8, 11, splash);
    chest(-3, 9, 6, 3, dark); chest(-3, 10, 6, 2, top); on(-4, 19, 2, 8, 2, 2, t.trim); spine(-2, 17, 4, 1, t.trim);
  },
  /** Three thick bands with a buckle: it stands out from the shirt below. */
  "life-vest": (t) => {
    const { body, g, top, trim, proud, behind } = t, { x: cx, z: cz } = TRUNK, dark = tone(top, 0.8);
    body(cloth(trim));
    for (const y of [9, 13, 17]) g.softBox(cx - 7, y, cz - 5, 14, 4, 10, 1, (_x, py) => (py === y ? dark : top));
    g.box(cx - 1, 9, cz + 3, 2, 12, 2, trim);
    for (const y of [11, 15]) proud(-2, y, 4, 1, rgb("#2d2140"), 2);
    behind(-4, 14, 8, 2, PAPER, 2);
  },
  "leather-apron": (t) => {
    const { proud, band, spine } = t, dusty = (x: number, y: number) => ((x * 5 + y * 3) % 11 < 2 ? DUST : LEATHER);
    plainCloth(t); proud(-6, 4, 12, 13, dusty); proud(-4, 17, 8, 2, LEATHER); proud(-3, 8, 6, 1, tone(LEATHER, 0.75)); proud(-5, 19, 2, 3, LEATHER); proud(3, 19, 2, 3, LEATHER);
    band(10, 1, LEATHER); for (let i = 0; i < 9; i += 1) { spine(-6 + i, 11 + i, 2, 1, LEATHER); spine(4 - i, 11 + i, 2, 1, LEATHER); }
  },
  "space-suit": (t) => {
    const { chest, band, proud, spine, top, trim } = t, grey = mixRgb(top, rgb("#5f6a8a"), 0.55);
    plainCloth(t); band(20, 2, grey); band(9, 1, trim); band(13, 1, tone(top, 0.86));
    proud(-4, 14, 8, 4, grey); proud(-3, 15, 2, 2, trim, 1); proud(0, 16, 1, 1, rgb("#e0402f"), 1); proud(2, 16, 1, 1, GOLD, 1);
    chest(-5, 10, 2, 2, trim); spine(-7, 11, 14, 1, grey);
  },
};
