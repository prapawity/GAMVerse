import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, HONEY, INK, LAMP_LIGHT, NAVY, PAPER, TEAL, WALNUT, rgb, tone, wood } from "../materials.js";

// Landmarks of the harbour: a wooden sailing boat on its stand, a rowing boat for the water, and a lighthouse that is higher than the walls.

const RED = rgb("#d23a2c"), SAIL = rgb("#fff4dc"), BRASS = rgb("#f0b945"), STONE = rgb("#8f97a8"), BLUE = rgb("#2f6db0");
type Boat = { from: number; to: number; y: number; high: number; beam: number; cz: number; colour: Rgb };
/** A hull seen from the side: a straight stern on the left, a bow that rises on the right, red below the water line. */
function hull(grid: ArtGrid, { from, to, y, high, beam, cz, colour }: Boat): void {
  const long = to - from, widest = 0.42;
  const half = (q: number) => (q < widest ? beam * (0.74 + 0.26 * (q / widest)) : beam * Math.sqrt(Math.max(0, 1 - ((q - widest) / (1 - widest)) ** 2.2)));
  const rises = (q: number) => Math.round(Math.max(0, q - 0.45) ** 2 * high * 1.5), keel = (q: number) => Math.round(Math.max(0, q - 0.8) ** 2 * high * 9);
  for (let i = 0; i < long; i += 1) {
    const q = i / (long - 1), top = high + rises(q), low = keel(q);
    for (let v = low; v < top; v += 1) {
      const up = (v - low) / Math.max(1, top - low), wide = Math.max(1, Math.round(half(q) * (0.5 + 0.5 * Math.min(1, Math.ceil(up * 5) / 3)))), rail = v >= top - 2;
      const paint = rail ? tone(HONEY.colour, 1.08) : v < high * 0.3 ? RED : v < high * 0.3 + 2 ? PAPER : colour;
      grid.box(from + i, y + v, cz - wide, 1, 1, wide * 2, paint);
      // The inside is hollow and shows its boards.
      if (v > high * 0.45 && wide > 4 && i > 2 && i < long - 4) grid.box(from + i, y + v, cz - wide + 2, 1, 1, wide * 2 - 4, null);
    }
    if (half(q) > 4 && i > 2 && i < long - 4) grid.box(from + i, y + Math.floor(high * 0.45), cz - Math.round(half(q)) + 3, 1, 1, Math.round(half(q)) * 2 - 6, i % 6 === 5 ? tone(WALNUT.colour, 0.8) : WALNUT.colour);
  }
}

const YAWL = { w: 84, h: 100, d: 28 } as const;
/** A sailing boat with both sails up, on two wooden stands. */
function sailingBoat(colour: Rgb): ArtGrid {
  const { w, h, d } = YAWL, grid = new ArtGrid(w, h, d), cz = d / 2, mast = 50, boom = 37;
  for (const x of [16, 58]) grid.box(x, 0, 1, 6, 3, d - 2, tone(WALNUT.colour, 0.8)).box(x, 3, 3, 6, 9, 5, HONEY.colour).box(x, 3, d - 8, 6, 9, 5, HONEY.colour);
  hull(grid, { from: 0, to: w, y: 7, high: 20, beam: 14, cz, colour });
  for (const x of [15, 34]) grid.box(x, 22, cz - 11, 6, 2, 22, tone(HONEY.colour, 1.15));
  grid.box(mast, 16, cz - 2, 3, h - 24, 3, WALNUT.colour).box(8, boom - 4, cz - 1, mast - 8, 3, 3, WALNUT.colour);
  // The main sail with a broad stripe and an anchor, the small one in the colour of the boat.
  const steps = (v: number) => Math.floor(v / 2) * 2;
  grid.shape(10, boom, cz - 1, mast - 11, 53, 2, (u, v) => mast - 11 - u <= (1 - steps(v) / 55) * (mast - 11) + 1, (_x, _y, _z, _u, v) => (v < 9 ? colour : v < 12 ? tone(SAIL, 0.86) : SAIL));
  grid.shape(mast + 4, boom - 3, cz - 1, 30, 48, 2, (u, v) => u <= (1 - steps(v) / 50) * 29, (_x, _y, _z, u, v) => (v < 3 || u < 2 ? PAPER : RED));
  for (const z of [cz - 2, cz + 1]) grid.box(36, boom + 15, z, 3, 20, 1, BLUE).box(31, boom + 29, z, 13, 3, 1, BLUE).box(29, boom + 15, z, 17, 3, 1, BLUE).box(28, boom + 18, z, 3, 4, 1, BLUE).box(44, boom + 18, z, 3, 4, 1, BLUE);
  return grid.box(mast + 3, h - 10, cz - 1, 15, 4, 2, RED).box(mast + 3, h - 6, cz - 1, 10, 4, 2, RED).box(mast, h - 8, cz - 2, 3, 8, 3, BRASS).box(4, 27, cz - 1, 10, 3, 3, HONEY.colour);
}

const DINGHY = { w: 74, h: 22, d: 30 } as const;
/** A rowing boat with its oars laid in. It is low, so that one sees what lies behind it. */
function rowingBoat(colour: Rgb): ArtGrid {
  const { w, h, d } = DINGHY, grid = new ArtGrid(w, h, d), cz = d / 2;
  hull(grid, { from: 0, to: w, y: 0, high: 15, beam: 15, cz, colour });
  for (const x of [9, 26, 43]) grid.box(x, 11, cz - (x > 40 ? 11 : 13), 7, 2, x > 40 ? 22 : 26, tone(HONEY.colour, 1.15));
  for (const z of [cz - 6, cz + 5]) grid.box(10, 14, z, 42, 2, 2, tone(HONEY.colour, 1.3)).box(4, 14, z - 2, 9, 2, 5, PAPER);
  return grid.softBox(27, 13, cz - 3, 6, 3, 6, 1, RED);
}

const TOWER = { w: 50, h: 114, d: 48, ring: 14 } as const;
/** Red and white rings on grey rocks, a balcony, and a lamp that shines over the roofs. */
function lighthouse(colour: Rgb): ArtGrid {
  const { w, h, d, ring } = TOWER, grid = new ArtGrid(w, h, d), c = w / 2, rocks: ArtPaint = (x, y, z) => tone(STONE, [0.8, 1, 1.16][(Math.floor(x / 9) + Math.floor(y / 6) + Math.floor(z / 9)) % 3]!);
  grid.softBox(1, 0, 0, w - 2, 9, d - 2, 6, rocks).softBox(0, 0, 22, 20, 7, 26, 4, rocks).softBox(31, 0, 25, 19, 6, 23, 4, rocks);
  for (let i = 0; i < 5; i += 1) grid.cylinder(c, 8 + i * ring, c - 1, 18 - i * 1.4, ring, i % 2 ? PAPER : colour);
  const door = c - 6;
  grid.shape(door - 2, 8, c + 14, 16, 22, 5, (u, v) => v < 15 || Math.hypot(u - 7.5, v - 14) < 8, tone(STONE, 1.3)).shape(door, 8, c + 15, 12, 18, 5, (u, v) => v < 13 || Math.hypot(u - 5.5, v - 12) < 6, wood(WALNUT.colour, 4, "y"));
  for (const [y, z] of [[42, c + 12], [66, c + 10]] as const) grid.box(c - 4, y, z, 8, 10, 4, INK).box(c - 3, y + 1, z + 3, 6, 8, 1, LAMP_LIGHT, ART_EFFECT.glow);
  const deck = 8 + 5 * ring;
  grid.cylinder(c, deck, c - 1, 16, 3, INK).cylinder(c, deck + 3, c - 1, 10, 16, LAMP_LIGHT, ART_EFFECT.glow);
  for (let i = 0; i < 8; i += 1) { const a = (i / 8) * 2 * Math.PI + 0.39; grid.box(Math.round(c + Math.cos(a) * 14.5) - 1, deck + 3, Math.round(c - 1 + Math.sin(a) * 14.5) - 1, 2, 7, 2, PAPER).box(Math.round(c + Math.cos(a) * 10) - 1, deck + 3, Math.round(c - 1 + Math.sin(a) * 10) - 1, 2, 16, 2, INK); }
  grid.shape(0, deck + 9, 0, w, 2, d, (u, _v, t) => { const r = Math.hypot(u + 0.5 - c, t + 1.5 - c); return r < 15.6 && r > 13.6; }, PAPER);
  return grid.cylinder(c, deck + 19, c - 1, 13, 10, colour, 0, 3).cylinder(c, deck + 29, c - 1, 2, h - deck - 29, BRASS);
}

const RED_WHITE: ArtFinish & { colour: Rgb } = { ...CORAL, id: "red", name: { en: "red", th: "แดง" }, swatch: RED, colour: RED };
const BLUE_WHITE: ArtFinish & { colour: Rgb } = { ...NAVY, id: "blue", name: { en: "blue", th: "น้ำเงิน" }, swatch: BLUE, colour: BLUE };
export const VILLAGE_SHIP_MODELS: readonly ArtModelDef[] = [
  ...inFinishes([BLUE_WHITE, TEAL], (finish) => ({ model: "sailing-boat", name: { en: "Sailing boat on a stand", th: "เรือใบบนแท่น" }, category: "outdoor", search: ["boat", "ship", "sea", "เรือ", "ทะเล"], size: [YAWL.w, YAWL.h, YAWL.d], solid: true, build: () => sailingBoat(finish.colour) })),
  ...inFinishes([BLUE_WHITE, RED_WHITE], (finish) => ({ model: "rowing-boat", name: { en: "Rowing boat", th: "เรือพาย" }, category: "outdoor", search: ["boat", "oar", "sea", "เรือ", "พาย"], size: [DINGHY.w, DINGHY.h, DINGHY.d], solid: true, build: () => rowingBoat(finish === RED_WHITE ? PAPER : finish.colour) })),
  ...inFinishes([RED_WHITE, BLUE_WHITE], (finish) => ({ model: "lighthouse", name: { en: "Lighthouse", th: "ประภาคาร" }, category: "outdoor", search: ["light", "tower", "sea", "ทะเล", "หอ"], size: [TOWER.w, TOWER.h, TOWER.d], solid: true, light: { radiusM: 3, colour: LAMP_LIGHT }, build: () => lighthouse(finish.colour) })),
];
