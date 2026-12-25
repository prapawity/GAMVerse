import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, HONEY, INK, LAMP_LIGHT, MUSTARD, NAVY, PAPER, PLUM, TEAL, WALNUT, rgb, tone, wood } from "../materials.js";

// Gates over the way to a front door. Each shows one big sign of its house, so that the door is found from far and never taken for the next one.

/** All gates have the width of the way, with an opening of two metres. */
const GATE = { w: 80, post: 8 } as const;
const RED = rgb("#d23a2c"), WHITE = rgb("#fff6e4"), BRASS = rgb("#f0b945"), ROPE = rgb("#d9a85e"), SNOW = rgb("#f6fbff"), SNOW_SHADE = rgb("#cfe0f0"), WHEAT = rgb("#f2bd3f"), WHEAT_DARK = rgb("#bf7f1f");
const c = GATE.w / 2;
/** A round plate that looks round from above: upright things are shortened, so it is higher than wide. */
const plate = (grid: ArtGrid, cy: number, z: number, r: number, d: number, paint: ArtPaint, inner = 0) => grid.shape(c - r, Math.round(cy - r * 1.18), z, r * 2, Math.round(r * 2.36), d, (u, v) => { const q = Math.hypot((u + 0.5 - r) / r, (v + 0.5 - r * 1.18) / (r * 1.18)); return q <= 1 && q >= inner; }, paint);

/** Two striped posts, a beam with ropes and a big life buoy. */
function harbourGate(colour: Rgb): ArtGrid {
  const h = 91, d = 16, grid = new ArtGrid(GATE.w, h, d), z = d / 2;
  for (const x of [4, GATE.w - 4]) {
    grid.cylinder(x, 0, z, 4, 5, INK).cylinder(x, 5, z, 3.6, 65, (_x, y) => (Math.floor((y - 5) / 11) % 2 ? WHITE : colour)).cylinder(x, 70, z, 4, 5, BRASS).cylinder(x, 75, z, 2.6, 4, LAMP_LIGHT, ART_EFFECT.glow).cylinder(x, 79, z, 4, 2, INK);
  }
  grid.box(8, 60, z - 3, GATE.w - 16, 6, 6, wood(HONEY.colour, 9)).box(8, 65, z - 3, GATE.w - 16, 1, 6, tone(HONEY.colour, 1.2));
  for (let x = 12; x < GATE.w - 12; x += 1) if (Math.abs(x - c) > 15) grid.box(x, 55 - Math.round(4 * Math.sin(((x - 12) % 14) / 14 * Math.PI)), z + 2, 1, 3, 2, ROPE);
  // The ring has four white parts between four red ones, on both sides.
  const ring: ArtPaint = (x, y) => { const turn = ((Math.atan2(y + 0.5 - 70, x + 0.5 - c) / Math.PI) * 4 + 8.5) % 2; return turn < 1 ? RED : WHITE; };
  plate(grid, 70, z - 5, 18, 10, ring, 0.52);
  // An anchor on a round plate fills the ring.
  plate(grid, 70, z - 6, 11, 12, colour);
  for (const at of [z - 7, z + 6]) grid.box(c - 1, 62, at, 3, 17, 1, WHITE).box(c - 4, 73, at, 9, 3, 1, WHITE).box(c - 7, 61, at, 15, 3, 1, WHITE).box(c - 8, 64, at, 3, 4, 1, WHITE).box(c + 6, 64, at, 3, 4, 1, WHITE);
  return grid;
}

/** Brick pillars, a gable of beams and a golden ear of wheat on a dark plate. */
function wheatGate(brick: Rgb): ArtGrid {
  const h = 90, d = 18, grid = new ArtGrid(GATE.w, h, d), joint = tone(brick, 0.68), wall: ArtPaint = (x, y, z) => (y % 6 === 5 || (x + z + (Math.floor(y / 6) % 2) * 5) % 10 === 9 ? joint : (Math.floor(y / 6) + Math.floor((x + z) / 10)) % 3 ? brick : tone(brick, 1.14));
  for (const x of [0, GATE.w - 12]) grid.box(x, 0, 2, 12, 5, d - 4, tone(brick, 0.6)).box(x + 1, 5, 3, 10, 48, d - 6, wall).box(x, 53, 2, 12, 4, d - 4, WHITE);
  const beam = tone(WALNUT.colour, 1.02);
  grid.box(0, 57, 5, GATE.w, 6, 8, wood(beam, 9)).box(0, 62, 5, GATE.w, 1, 8, tone(beam, 1.3));
  for (let i = 0; i < 20; i += 1) for (const side of [-1, 1]) grid.box(side < 0 ? i * 2 : GATE.w - 2 - i * 2, 63 + i, 5, 2, 5, 8, tone(beam, 1.1));
  plate(grid, 69, 11, 19, 3, rgb("#4a2a1c"));
  grid.shape(c - 11, 50, 14, 22, 40, 1, (u, v) => {
    const side = Math.abs(u + 0.5 - 11);
    if (side < 1) return v < 39;
    // Grains in pairs that point upward, with dark gaps between them; three hairs at the tip.
    return v > 9 && v < 34 ? side < 8.5 - Math.max(0, v - 26) * 0.5 && (v - side * 0.9 + 20) % 8 < 4.8 : v >= 34 && Math.abs(side - (v - 30) * 0.6) < 0.8;
  }, (_x, _y, _z, u, v) => (Math.abs(u + 0.5 - 11) < 1 ? WHEAT_DARK : v < 10 ? null : u < 11 ? tone(WHEAT, 1.2) : WHEAT));
  for (const x of [4, GATE.w - 8]) grid.box(x, 44, d - 3, 4, 2, 3, INK).box(x - 1, 34, d - 4, 6, 10, 4, INK).box(x, 35, d - 1, 4, 8, 1, LAMP_LIGHT, ART_EFFECT.glow);
  return grid.box(c - 1, h - 6, 5, 2, 6, 2, BRASS);
}

/** A frame with a tube of light and a sign that everybody knows from a film: play. */
function playGate(colour: Rgb): ArtGrid {
  const h = 87, d = 14, grid = new ArtGrid(GATE.w, h, d), body = tone(INK, 1.12), top = 66, light = tone(colour, 1.22);
  const frame = (more: number) => (u: number, v: number) => { const x = Math.min(u, GATE.w - 1 - u), r = 16; return x < 9 - more ? x >= more && (v < top - r || Math.hypot(r - x, v - top + r) <= r - more) : v <= top - more && v > top - 9 + more && (x >= r || Math.hypot(r - x, v - top + r) <= r - more); };
  grid.shape(0, 0, 2, GATE.w, top + 1, d - 4, frame(0), body).shape(0, 0, d - 2, GATE.w, top + 1, 1, frame(3), light, ART_EFFECT.glow).shape(0, 0, 1, GATE.w, top + 1, 1, frame(3), light, ART_EFFECT.glow);
  for (const x of [0, GATE.w - 10]) grid.box(x, 0, 0, 10, 4, d, tone(INK, 0.8));
  plate(grid, 67, 1, 17, d - 2, body); plate(grid, 67, 0, 15, d, colour);
  // The arrow is white on both sides.
  return grid.shape(c - 6, 56, 0, 15, 22, d, (u, v) => u <= 14 - Math.abs(v - 10.5) * 1.3, WHITE);
}

/** A porch of round logs; a thick layer of snow lies on its roof and a lantern hangs in its middle. */
function snowPorch(colour: Rgb): ArtGrid {
  const h = 90, d = 26, grid = new ArtGrid(GATE.w, h, d), log = tone(WALNUT.colour, 1.05);
  for (const x of [5, GATE.w - 5]) for (const z of [4.5, d - 4.5]) grid.cylinder(x, 0, z, 4, 56, (_x, y) => (y % 14 === 13 ? tone(log, 0.7) : log)).cylinder(x, 0, z, 4.4, 5, SNOW);
  grid.box(0, 54, 0, GATE.w, 6, d, wood(log, 8)).box(0, 54, d - 1, GATE.w, 6, 1, (_x, _y, _z, _u, v) => (v === 5 ? tone(log, 1.3) : log));
  // The gable is painted in the colour of the house; every step of the roof carries snow.
  for (let i = 0; i < 20; i += 1) { const inset = i * 2; grid.box(inset, 60 + i, 1, GATE.w - 2 * inset, 1, d - 3, i % 5 === 4 ? tone(colour, 0.8) : colour); for (const x of [inset, GATE.w - inset - 2]) grid.box(x, 60 + i, 0, 2, 7, d, (_x, _y, z, _u, v) => (v < 2 ? tone(log, 0.8) : z > d - 3 && v < 4 ? SNOW_SHADE : SNOW)); }
  grid.box(c - 3, 79, 0, 6, 8, d, SNOW);
  for (const [x, long] of [[6, 5], [16, 8], [26, 5], [52, 6], [62, 9], [72, 5]] as const) grid.box(x, 54 - long, d - 2, 2, long, 2, SNOW_SHADE);
  // A star of snow on the gable, and the lantern.
  for (const [dx, dy] of [[1, 0], [0, 1], [0.7, 0.8], [0.7, -0.8]] as const) grid.bar(c - dx * 9, 68 - dy * 8, d - 2, c + dx * 9, 68 + dy * 8, d - 2, 2, SNOW);
  return grid.box(c - 1, 50, d / 2, 2, 5, 2, INK).box(c - 5, 38, d / 2 - 4, 10, 12, 10, INK).box(c - 4, 39, d / 2 + 5, 8, 9, 2, LAMP_LIGHT, ART_EFFECT.glow).box(c - 6, 49, d / 2 - 5, 12, 2, 12, tone(INK, 1.3)).box(c - 1, h - 6, d / 2, 2, 6, 2, BRASS);
}

/** Two piles of books higher than a person carry a third one; on top lies an open book. */
function bookGate(first: Rgb): ArtGrid {
  const h = 84, d = 20, grid = new ArtGrid(GATE.w, h, d), covers = [first, MUSTARD.colour, NAVY.colour, CORAL.colour, TEAL.colour, PLUM.colour];
  // A lying book: pages between two covers, the back on the outer side.
  const lying = (x: number, y: number, w: number, high: number, cover: Rgb, z: number, deep: number) => grid.box(x, y, z, w, high, deep, (_x, _y, _z, u, v, t) => (v < 2 || v >= high - 2 || (t < 2 && z < 3) ? cover : u < 2 || u >= w - 2 ? tone(cover, 1.15) : (v + 1) % 3 === 0 ? rgb("#e2d2b0") : WHITE));
  for (const [side, order] of [[0, 0], [1, 3]] as const) [11, 9, 12, 9, 13].reduce((y, high, i) => { const wide = i % 2 ? 11 : 12, inset = i % 2 ? 1 : 0; lying(side ? GATE.w - wide - inset : inset, y, wide, high, covers[(i + order) % covers.length]!, i % 2 ? 3 : 2, d - (i % 2 ? 6 : 4)); return y + high; }, 0);
  lying(1, 54, GATE.w - 2, 11, first, 2, d - 4); grid.box(4, 58, d - 2, GATE.w - 8, 3, 1, BRASS);
  // The open book leans back a little, so that one sees its pages from the front and from above.
  for (const side of [-1, 1]) for (let i = 0; i < 22; i += 1) { const x = side < 0 ? c - 1 - i : c + i, rise = Math.round(4 * Math.sin((i / 21) * Math.PI * 0.8)); grid.box(x, 65, 5, 1, 2, d - 8, covers[3]!).box(x, 67, 6, 1, 12 + rise, d - 11, (_x, _y, _z, _u, v) => (i > 3 && i < 19 && v > 2 && v < 11 && v % 4 < 2 ? rgb("#8a7a66") : i === 21 ? tone(WHITE, 0.86) : WHITE)); }
  return grid.box(c + 8, 65, d - 5, 4, 8, 1, RED).box(c - 2, h - 5, 7, 4, 5, 4, BRASS);
}

const own = (id: string, en: string, th: string, hex: string): ArtFinish & { colour: Rgb } => ({ id, name: { en, th }, swatch: rgb(hex), colour: rgb(hex) });
const BLUE = own("blue", "blue", "น้ำเงิน", "#2f6db0"), RED_LOOK = own("red", "red", "แดง", "#b8382f"), GREEN = own("green", "green", "เขียว", "#2f7a5a"), BRICK = own("brick", "brick", "อิฐแดง", "#b3492f");
const gate = (model: string, en: string, th: string, search: readonly string[], [h, d]: readonly [number, number], finishes: readonly (ArtFinish & { colour: Rgb })[], build: (colour: Rgb) => ArtGrid) => inFinishes(finishes, (finish) => ({ model, name: { en, th }, category: "dividers", search: ["gate", "arch", "door", "ซุ้ม", "ประตู", ...search], size: [GATE.w, h, d], build: () => build(finish.colour) }));
export const VILLAGE_GATE_MODELS: readonly ArtModelDef[] = [
  ...gate("gate-harbour", "Harbour gate with a life buoy", "ซุ้มท่าเรือห่วงชูชีพ", ["sea", "boat", "ทะเล"], [91, 16], [BLUE, TEAL], harbourGate),
  ...gate("gate-wheat", "Brick gate with wheat", "ซุ้มอิฐรวงข้าว", ["bread", "mill", "ขนมปัง"], [90, 18], [BRICK, GREEN], wheatGate),
  ...gate("gate-play", "Studio gate with a play sign", "ซุ้มสตูดิโอปุ่มเล่น", ["film", "game", "สตูดิโอ"], [87, 14], [TEAL, PLUM], playGate),
  ...gate("gate-snow", "Log porch with snow", "ซุ้มไม้ซุงหิมะ", ["winter", "log", "หิมะ"], [90, 26], [RED_LOOK, BLUE], snowPorch),
  ...gate("gate-books", "Gate of giant books", "ซุ้มหนังสือยักษ์", ["library", "book", "หนังสือ"], [84, 20], [GREEN, RED_LOOK], bookGate),
];
