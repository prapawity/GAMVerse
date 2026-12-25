import { hexRgb as rgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { band, bothSides, fluff, seams, towardViewer, type HeadPainter, type HeadPlace } from "./headPlace.js";
import { ears, feelers, GOLD, hood, hoodEyes, INK, opening, snout, WHITE } from "./hood.js";

// Costumes: a soft hood with the head of an animal on top.
export const ANIMAL_HOODS = ["sheep", "black-cat", "penguin", "bear", "fox", "rabbit", "squirrel", "hedgehog", "ladybird", "crab", "dino", "moth"] as const;
export type AnimalHood = (typeof ANIMAL_HOODS)[number];

const PINK = rgb("#ff9db0"), CHEEK = rgb("#f2b632");
const ROUND_EAR = [".####.", "######", "#oooo#", "#oooo#", "##oo##", "######"];
const CAT_EAR = ["#.......", "###.....", "#o##....", "#oo###..", "#ooo###.", "#oooo###", "########", "########"];
const FOX_EAR = ["x.......", "xx......", "xxx.....", "#oxx....", "#oo##...", "#ooo##..", "#oooo##.", "########", "########"];
const TUFTED_EAR = ["#.....", "#.....", "##....", "##....", "#o#...", "#oo#..", "#ooo#.", "######"];
/** Golden angle: places spread evenly over a round top. */
const SPREAD = 2.39996;

/** Thick fur around the neck, open below the chin. */
const ruff = (g: ArtGrid, at: HeadPlace, colour: Rgb) => band(g, at, 0, 5, (x, y, z) => (z > opening(at) ? null : fluff(colour)(x, y, z)), 2.8);

function wool(g: ArtGrid, at: HeadPlace, c: Rgb): void {
  for (let i = 0; i < 12; i += 1) {
    const a = i * SPREAD;
    g.ball(at.middle + Math.cos(a) * at.width * 0.36, at.bottom + 25 + (i % 3) * 1.4, at.centre + Math.sin(a) * at.depth * 0.34, 4, 3.4, 4, fluff(i % 2 ? c : tone(c, 0.95)));
  }
}
/** Rows of spines all around, from the crown to the neck. */
function spines(g: ArtGrid, at: HeadPlace, c: Rgb, tip: Rgb): void {
  const top = 34, rows = 5, dark = tone(c, 0.8);
  for (let i = 0; i < top; i += 1) {
    const a = i * SPREAD, ring = Math.sqrt(i / top), x = at.middle + Math.cos(a) * (at.width / 2 + 1) * ring,
      z = at.centre - 1 + Math.sin(a) * (at.depth / 2 + 1) * ring, y = at.bottom + 28 - ring * ring * 8;
    if (z > at.front - 1 && y < at.bottom + 23) continue;
    g.box(Math.round(x) - 1, y - 1, Math.round(z) - 1, 3, 3, 3, dark).box(Math.round(x + Math.cos(a) * 1.5), y + 2, Math.round(z), 1, 3, 1, tip);
  }
  for (let row = 0; row < rows; row += 1) for (let i = 0; i < 8; i += 1) {
    const across = (i + (row % 2) / 2) / 7.5 - 0.5, y = at.bottom + 4 + row * 3.4;
    if (at.side) bothSides((s) => {
      const z = at.back - 1 + (across + 0.5) * (at.depth - 7);
      g.box(s < 0 ? at.left - 4 : at.right + 2, y, z, 2, 1, 1, tip).box(s < 0 ? at.left - 3 : at.right + 1, y - 1, z - 1, 2, 2, 2, dark);
    });
    else { const x = at.middle + across * at.width * 1.02; g.box(x, y, at.back - 5, 1, 1, 3, tip).box(x - 1, y - 1, at.back - 4, 2, 2, 2, dark); }
  }
}
function claws(g: ArtGrid, at: HeadPlace, c: Rgb): void {
  const { ball, box } = towardViewer(g, at), dark = tone(c, 0.8);
  for (const s of at.side ? [-1] : [-1, 1]) {
    const u = at.side ? -5 : s * (at.width / 2 + 3.2), y = at.side ? 27 : 21;
    ball(u, y, 4.2, c); box(u - 1, y + 2, 2, 5, 10, null); ball(u - 2.6, y + 4, 2.2, c, 0, 3.2); ball(u + 2.6, y + 3.5, 2, dark, 0, 2.8);
  }
}
function ridge(g: ArtGrid, at: HeadPlace, colour: Rgb): void {
  const plate = (y: number, z: number, tall: number) => { for (let k = 0; k < tall; k += 1) g.box(at.middle - 1, at.bottom + y + k, z + (k >> 1), 2, 1, Math.max(1, 4 - (k >> 1)), colour); };
  for (let i = 0; i < 4; i += 1) plate(26, at.back - 1 + Math.round((i * at.depth) / 4), 6 - Math.abs(i - 1.5));
  // Down the back of the hood.
  for (const y of [5, 11, 17]) g.box(at.middle - 2, at.bottom + y, at.back - 4, 4, 2, 2, colour).box(at.middle - 1, at.bottom + y + 2, at.back - 4, 2, 2, 2, colour);
}
/** Two broad plumes that lean outward, with a dark quill and a light edge. */
function plumes(g: ArtGrid, at: HeadPlace, colour: Rgb): void {
  const { box } = towardViewer(g, at), long = 13, lean = 0.45, bend = 0.035, light = tone(colour, 1.4), dark = tone(colour, 0.7);
  bothSides((s) => { for (let i = 0; i < long; i += 1) {
    const quill = 3 + i * lean + i * i * bend, half = i < 2 ? 0 : Math.round(3.4 * Math.sin(((i - 1) / (long - 1)) * 2.9));
    for (let k = -half; k <= half; k += 1) box(Math.round(s * (quill + k)) - (s < 0 ? 1 : 0), 25 + i, 1, 1, 3, k === 0 ? dark : Math.abs(k) === half || (i + Math.abs(k)) % 3 === 0 ? light : colour);
  } });
}

export const PAINT_ANIMAL_HOOD: HeadPainter<AnimalHood> = {
  sheep: (g, at, c, trim) => {
    hood(g, at, { paint: fluff(c), rim: tone(c, 0.86) }); wool(g, at, c);
    // Ears hang to both sides.
    const { box } = towardViewer(g, at);
    if (at.side) box(-4, 12, 5, 7, at.width + 6, trim);
    else bothSides((s) => { g.softBox(s < 0 ? at.left - 7 : at.right + 1, at.bottom + 16, Math.round(at.centre) - 2, 6, 4, 4, 1, trim); });
  },
  "black-cat": (g, at, c, trim) => {
    hood(g, at, { paint: seams(c), rim: tone(c, 1.35), neck: trim }); ears(g, at, CAT_EAR, 25, 7, c, trim); hoodEyes(g, at, 18, 4, GOLD);
    if (!at.side) g.box(at.middle - 1, at.bottom + 17, at.front + 2, 2, 1, 1, trim);
  },
  penguin: (g, at, c, trim) => {
    // Golden patches behind the cheeks that are seen from behind too, and a white face.
    const patch = (x: number, y: number, z: number) => {
      const v = y - at.bottom, across = Math.abs(x - at.middle + 0.5), narrow = Math.abs(v - 11) * 0.4;
      return v > 5 && v < 17 && (at.side ? across > at.width / 2 && Math.abs(z - at.centre) < 4 - narrow : z < at.centre && across > at.width / 2 - 3 + narrow);
    };
    hood(g, at, { paint: (x, y, z) => (z >= at.front - 1 && y < at.bottom + 21 ? WHITE : patch(x, y, z) ? CHEEK : c), rim: WHITE, neck: CHEEK });
    hoodEyes(g, at, 18, 4); snout(g, at, trim, tone(trim, 0.8), 4, 6, 16, 3);
    const { box } = towardViewer(g, at); box(-1, 26, 2, 5, 3, c); box(1, 28, 2, 3, 3, c); box(-3, 27, 2, 3, 3, c);
  },
  bear: (g, at, c, trim) => { hood(g, at, { paint: fluff(c), rim: trim }); ears(g, at, ROUND_EAR, 25, 8, c, trim); hoodEyes(g, at, 19, 5); snout(g, at, trim, INK, 3); },
  fox: (g, at, c, trim) => {
    hood(g, at, { paint: seams(c), rim: trim, neck: trim }); ruff(g, at, trim); ears(g, at, FOX_EAR, 24, 7, c, trim); hoodEyes(g, at, 19, 5); snout(g, at, trim, INK, 3);
  },
  /** Two long ears, one with a bent tip. */
  rabbit: (g, at, c, trim) => {
    hood(g, at, { paint: seams(c), rim: tone(c, 1.2) });
    const { box, inlay } = towardViewer(g, at), [plain, bent] = at.side ? [2, -6] as const : [-9, 4] as const, out = at.side ? -3 : 4;
    for (const [u, tall] of [[plain, 17], [bent, 13]] as const) { box(u, 25, 5, tall - 1, 4, c); box(u + 1, 24 + tall, 3, 1, 4, c); inlay(u + 1, 27, 3, tall - 5, at.side ? 4 : 3, trim); }
    box(bent + out, 31, 4, 6, 4, tone(c, 0.9)); box(bent + out + 1, 30, 2, 1, 4, tone(c, 0.9));
    hoodEyes(g, at, 18, 4);
    if (!at.side) g.box(at.middle - 1, at.bottom + 17, at.front + 2, 2, 2, 1, PINK);
  },
  squirrel: (g, at, c, trim) => {
    const stripe = tone(c, 0.72), across = (x: number) => Math.abs(x - at.middle + 0.5);
    hood(g, at, { paint: (x, y, z) => (!at.side && across(x) < 2 && z < at.front ? stripe : seams(c)(x, y, z)), rim: trim }); ears(g, at, TUFTED_EAR, 25, 7, c, trim);
    hoodEyes(g, at, 18, 5); snout(g, at, trim, INK, 2);
  },
  hedgehog: (g, at, c, trim) => { hood(g, at, { paint: seams(c), rim: trim }); spines(g, at, c, trim); hoodEyes(g, at, 18, 4); snout(g, at, trim, INK, 3); },
  ladybird: (g, at, c, trim) => {
    const spot = (x: number, y: number, z: number) => Math.abs(x - at.middle + 0.5) < 1 || ((x + 3) % 8 < 4 && (y + (at.side ? 0 : z)) % 9 < 4 && (!at.side || (z + 2) % 8 < 4));
    hood(g, at, { paint: (x, y, z) => (z >= at.front - 1 || spot(x, y, z) ? trim : c), rim: tone(trim, 1.4) }); hoodEyes(g, at, 18, 5, WHITE); feelers(g, at, trim, trim);
  },
  crab: (g, at, c, trim) => {
    hood(g, at, { paint: (x, y, z) => ((x * 3 + y * 5 + z) % 13 === 0 ? tone(c, 1.3) : c), rim: trim }); claws(g, at, c);
    // Eyes on stalks.
    const { box, ball } = towardViewer(g, at);
    for (const u of at.side ? [5] : [-5, 5]) {
      box(u - 1, 25, 2, 5, 2, c); ball(u, 31.5, 2.7, WHITE); if (at.side) box(u, 30, 2, 3, 7, INK);
      else g.box(at.middle + u - 1, at.bottom + 30, Math.round(at.centre) + 2, 2, 3, 1, INK);
    }
  },
  dino: (g, at, c, trim) => {
    hood(g, at, { paint: (x, y, z) => ((x * 5 + y * 3 + z * 2) % 17 < 2 ? tone(c, 0.82) : c), rim: tone(c, 1.3) }); ridge(g, at, trim); hoodEyes(g, at, 20, 5);
    snout(g, at, tone(c, 1.12), tone(c, 0.7), 3, 12, 17, 4);
  },
  moth: (g, at, c, trim) => { hood(g, at, { paint: fluff(c), rim: tone(c, 1.25) }); ruff(g, at, tone(c, 1.2)); plumes(g, at, trim); },
};
