import { ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import { BIRCH, CORAL, CREAM, FABRICS, HONEY, MUSTARD, PAPER, TEAL, WALNUT, WOODS, rgb, tone, wood } from "../materials.js";
import {
  SEAT_HEIGHT, accentsFor, bands, checks, cornerFeet, drape, fabric, flower, heart, mirrored, modulo, pillow, rollZ,
  seatCushion, sewn, sleepingCat, star, stripes, sun, tartan, trimmed, zigzag, type Surface,
} from "./loungeParts.js";

// Sofas and other seats for two or more people.

const FOOT_HEIGHT = 4;
const ARM_WIDTH = 9;
/** Middle of the rolled top of an arm. */
const ARM_ROLL_HEIGHT = 17;
const SOFA_DEPTH = 33;
const SOFA_HEIGHT = 30;
const CUSHION_THICKNESS = 6;
const CUSHION_BOTTOM = SEAT_HEIGHT - CUSHION_THICKNESS;

/** Padded arm with a rolled top; its front shows the sewn panel. */
function rolledArm(art: ArtGrid, x: number, z: number, depth: number, colour: Rgb): void {
  const weave = fabric(colour), front = z + depth - 1, middle = x + ARM_WIDTH / 2;
  art.softBox(x, FOOT_HEIGHT, z, ARM_WIDTH, 12, depth, 2, weave);
  rollZ(art, middle, ARM_ROLL_HEIGHT, z, ARM_WIDTH / 2 + 0.2, depth, (px, py, pz, u, v, t) => {
    if (pz !== front) return weave(px, py, pz, u, v, t);
    const ring = (px + 0.5 - middle) ** 2 + (py + 0.5 - ARM_ROLL_HEIGHT) ** 2;
    return ring < 3 ? tone(colour, 1.16) : ring < 8 ? tone(colour, 0.84) : tone(colour, 1.06);
  });
}

/** Back cushion with a sewn edge and one button in a dimple. */
function backCushion(art: ArtGrid, x: number, y: number, z: number, w: number, h: number, colour: Rgb): void {
  const weave = fabric(tone(colour, 1.05)), middle = Math.floor(w / 2);
  art.softBox(x, y, z, w, h, 7, 3, (px, py, pz, u, v, t) => {
    if (t === 3) return tone(colour, 1.18);
    const du = Math.abs(u - middle), dv = Math.abs(v - Math.floor(h / 2));
    if (du <= 1 && dv === 0) return tone(colour, 0.62);
    return du + dv <= 2 ? tone(colour, 0.88) : weave(px, py, pz, u, v, t);
  });
}

/** Seat and back cushions side by side from `x` on. */
function cushionRow(art: ArtGrid, x: number, z: number, width: number, places: number, depth: number, colour: Rgb): void {
  for (let i = 0; i < places; i += 1) {
    const left = Math.round(x + (i * width) / places), w = Math.round(x + ((i + 1) * width) / places) - left;
    seatCushion(art, left, CUSHION_BOTTOM, z + 8, w, CUSHION_THICKNESS, depth, tone(colour, 1.07));
    backCushion(art, left, SEAT_HEIGHT - 1, z + 5, w, 15, colour);
  }
}

/** The classic soft sofa. `spare` adds empty cubes at the right and the front, where a blanket can hang. */
function softSofa(width: number, places: number, colour: Rgb, spare = 0): ArtGrid {
  const art = new ArtGrid(width + spare, SOFA_HEIGHT, SOFA_DEPTH + spare);
  cornerFeet(art, 2, 2, width - 4, 30, FOOT_HEIGHT, WALNUT.colour);
  art.softBox(1, FOOT_HEIGHT, 1, width - 2, 6, 31, 2, tone(colour, 0.88));
  art.softBox(3, 5, 0, width - 6, SOFA_HEIGHT - 5, 9, 3, sewn(colour, Math.round((width - 6) / places / 2), SOFA_HEIGHT - 5));
  cushionRow(art, ARM_WIDTH, 0, width - ARM_WIDTH * 2, places, 25, colour);
  rolledArm(art, 0, 2, 30, colour);
  rolledArm(art, width - ARM_WIDTH, 2, 30, colour);
  return art;
}

const edged = (colour: Rgb) => tone(colour, 0.8);

function loveseat(colour: Rgb): ArtGrid {
  const [first, second] = accentsFor(colour), art = softSofa(52, 1, colour, 1);
  art.add(pillow(stripes(first, PAPER, 3), edged(first)), 10, SEAT_HEIGHT, 11);
  return drape(art, 39, 9, 14, 17, tartan(second, tone(second, 1.22), PAPER), 11);
}

function sofaForTwo(colour: Rgb): ArtGrid {
  const [first, second] = accentsFor(colour), art = softSofa(72, 2, colour);
  art.add(pillow(checks(first, PAPER, 3), edged(first)), 9, SEAT_HEIGHT, 11);
  return art.add(pillow(heart(CREAM.colour, second), edged(second)), 50, SEAT_HEIGHT, 11);
}

/** Claw marks: a cat lives here. */
const scratches: ArtPaint = (_x, y, z, _u, v) => (z % 3 === 0 && v > (z % 2) && y % 7 !== 0 ? CREAM.colour : null);

function sofaForThree(colour: Rgb): ArtGrid {
  const [first, second] = accentsFor(colour), width = 100, art = softSofa(width, 3, colour);
  art.add(pillow(zigzag(first, PAPER), edged(first)), 9, SEAT_HEIGHT, 11);
  art.add(pillow(stripes(second, tone(second, 1.25), 2), edged(second), 12, 11), 19, SEAT_HEIGHT, 14);
  art.add(sleepingCat(rgb("#f0a35a"), rgb("#c9743a")), 66, SEAT_HEIGHT, 15);
  return art.box(width - 2, 8, 20, 2, 8, 8, scratches);
}

const LEATHERS = [
  { id: "cognac", name: { en: "cognac leather", th: "หนังสีคอนยัก" }, swatch: rgb("#b96a35") },
  { id: "oxblood", name: { en: "oxblood leather", th: "หนังสีแดงเข้ม" }, swatch: rgb("#a5433f") },
  { id: "forest", name: { en: "forest leather", th: "หนังสีเขียวป่า" }, swatch: rgb("#3f7a5c") },
  { id: "midnight", name: { en: "midnight leather", th: "หนังสีน้ำเงินเข้ม" }, swatch: rgb("#454f8c") },
  { id: "ivory", name: { en: "ivory leather", th: "หนังสีงาช้าง" }, swatch: rgb("#efdfc2") },
] as const satisfies readonly ArtFinish[];

const TUFT = 8;
/** Leather pulled in by buttons: a regular net of creases with a button at every crossing and a light corner above it. */
const tufted = (colour: Rgb): ArtPaint => (_x, _y, _z, u, v) => {
  const rising = modulo(u - v, TUFT), falling = modulo(u + v, TUFT);
  if (rising === 0 && falling === 0) return tone(colour, 0.66);
  if (rising === 0 || falling === 0) return tone(colour, 0.92);
  return modulo(u + 1 + v, TUFT) === 0 && modulo(u + 1 - v, TUFT) === 2 ? tone(colour, 1.34) : tone(colour, 1.14);
};

const BRASS = rgb("#f0c25a");
/** Leather sofa: a high buttoned back, rolled arms with a brass button and three thick cushions. */
function chesterfield(colour: Rgb): ArtGrid {
  const width = 86, height = 32, back = 7, roll = 17, art = new ArtGrid(width, height, SOFA_DEPTH), dark = tone(colour, 0.7);
  cornerFeet(art, 2, 2, width - 4, 29, FOOT_HEIGHT, WALNUT.colour);
  const nailed: ArtPaint = (x, y, z) => (y === 5 && (x + z) % 4 < 2 ? BRASS : tone(colour, 0.92));
  art.softBox(1, FOOT_HEIGHT, 1, width - 2, 7, 31, 2, nailed).box(4, 9, 0, width - 8, height - 12, back, tufted(colour));
  art.softBox(2, height - 5, 0, width - 4, 5, back + 2, 2, tone(colour, 1.08));
  const seats = 3, cushion = (width - ARM_WIDTH * 2 - 2) / seats;
  for (let i = 0; i < seats; i += 1) {
    const x = ARM_WIDTH + Math.round(i * (cushion + 1));
    art.softBox(x, CUSHION_BOTTOM, back, Math.floor(cushion), CUSHION_THICKNESS, 25, 1, (_x, _y, _z, _u, v, t) =>
      (v === CUSHION_THICKNESS - 1 && t === 24 ? tone(colour, 1.4) : tone(colour, 1.16)));
    if (i > 0) art.box(x - 1, CUSHION_BOTTOM, back, 1, CUSHION_THICKNESS - 1, 24, dark);
  }
  for (const x of [0, width - ARM_WIDTH]) {
    const middle = x + ARM_WIDTH / 2;
    art.softBox(x + 1, FOOT_HEIGHT, 2, ARM_WIDTH - 2, 12, 30, 1, nailed);
    rollZ(art, middle, roll, 1, 4.9, 31, (px, py, pz) => {
      const ring = (px + 0.5 - middle) ** 2 + (py + 0.5 - roll) ** 2;
      return pz < 31 ? tone(colour, 1.04) : ring < 2 ? BRASS : ring > 7 && ring < 15 ? tone(colour, 0.8) : tone(colour, 1.12);
    });
  }
  return art.add(pillow(stripes(CREAM.colour, tone(colour, 1.25), 3), BRASS), 11, SEAT_HEIGHT, 9);
}

/** Bow-shaped sofa around a middle point in front of it. */
function curvedSofa(colour: Rgb): ArtGrid {
  const width = 104, depth = 46, cx = width / 2, cz = 71, outer = 70, inner = 40, seatEnd = 60, halfAngle = 0.83;
  const art = new ArtGrid(width, 28, depth), weave = fabric(colour), light = fabric(tone(colour, 1.08));
  /** One ring of the bow; `soft` takes that many cubes off its edges. */
  const ring = (
    from: number,
    to: number,
    y: number,
    h: number,
    soft: (v: number) => number,
    paint: ArtPaint,
    spread = halfAngle,
  ) =>
    art.shape(0, y, 0, width, h, depth, (u, v, t) => {
      const dx = u + 0.5 - cx, dz = cz - t - 0.5, r = Math.hypot(dx, dz), cut = soft(v);
      return r >= from + cut && r <= to - cut && Math.abs(Math.atan2(dx, dz)) * r <= spread * r - cut;
    }, paint);
  const seam = (paint: Surface, shade: Rgb): ArtPaint => (x, y, z, u, v, t) => {
    const along = Math.atan2(x + 0.5 - cx, cz - z - 0.5) * 55;
    return Math.abs(along) > 2 && Math.abs(along) < 43 && Math.abs(along) % 15 < 1.1 ? shade : paint(x, y, z, u, v, t);
  };
  ring(inner + 3, outer - 3, 0, 4, () => 0, WALNUT.colour, halfAngle - 0.05);
  ring(inner + 1, outer, 3, 7, (v) => (v === 0 ? 2 : 0), fabric(tone(colour, 0.9)));
  ring(
    inner, seatEnd, CUSHION_BOTTOM, CUSHION_THICKNESS,
    (v) => (v === CUSHION_THICKNESS - 1 ? 1 : 0),
    seam(light, tone(colour, 0.84)),
  );
  ring(seatEnd - 1, outer, 9, 19, (v) => [2.5, 1][18 - v] ?? 0, seam(weave, tone(colour, 0.84)));
  const [first, second] = accentsFor(colour);
  art.add(pillow(flower(CREAM.colour, first), edged(first)), 44, SEAT_HEIGHT, 12)
    .add(pillow(bands(second, PAPER, 3), edged(second), 12, 11), 57, SEAT_HEIGHT, 14);
  return drape(art, 10, 20, 13, 24, tartan(first, tone(first, 1.2), PAPER), 9);
}

/** Corner sofa whose long seat reaches forward on the left. */
function cornerSofa(colour: Rgb): ArtGrid {
  const width = 100, depth = 60, chaise = 34, art = new ArtGrid(width, SOFA_HEIGHT, depth), [first, second] = accentsFor(colour);
  const under = tone(colour, 0.88), light = tone(colour, 1.07);
  cornerFeet(art, 2, 2, width - 4, 30, FOOT_HEIGHT, WALNUT.colour);
  cornerFeet(art, 2, 2, chaise - 3, depth - 5, FOOT_HEIGHT, WALNUT.colour);
  art.softBox(1, FOOT_HEIGHT, 1, width - 2, 6, 31, 2, under).softBox(1, FOOT_HEIGHT, 1, chaise, 6, depth - 3, 2, under);
  art.softBox(0, 5, 0, width - 4, SOFA_HEIGHT - 5, 9, 3, sewn(colour, 24, SOFA_HEIGHT - 5));
  art.softBox(0, 5, 0, 9, SOFA_HEIGHT - 5, 36, 3, sewn(colour, 18, SOFA_HEIGHT - 5));
  cushionRow(art, chaise + 1, 0, width - ARM_WIDTH - chaise - 1, 2, 24, colour);
  seatCushion(art, 7, CUSHION_BOTTOM, 7, chaise - 6, CUSHION_THICKNESS, depth - 8, light);
  backCushion(art, 9, SEAT_HEIGHT - 1, 5, chaise - 8, 15, colour);
  rolledArm(art, width - ARM_WIDTH, 2, 30, colour);
  art.add(pillow(star(first, PAPER), edged(first)), 12, SEAT_HEIGHT, 11)
    .add(pillow(stripes(second, PAPER, 3), edged(second)), 76, SEAT_HEIGHT, 11);
  return drape(art, 6, 40, chaise - 4, 13, tartan(second, tone(second, 1.2), CREAM.colour, 9), 7);
}

/** A bed for the afternoon: turned rails at both ends, a thick mattress and two bolsters. */
function daybed(colour: Rgb): ArtGrid {
  const width = 88;
  const depth = 38;
  const art = new ArtGrid(width, 28, depth);
  const frame = wood(HONEY.colour, 5);
  const [first, second] = accentsFor(colour);
  for (const x of [0, width - 4]) {
    for (const z of [1, depth - 5]) {
      art.box(x, 0, z, 4, 24, 4, HONEY.colour).ball(x + 2, 26, z + 2, 2.2, 2.2, 2.2, tone(HONEY.colour, 1.15));
    }
    art.box(x + 1, 20, 3, 2, 3, depth - 6, HONEY.colour);
    for (let z = 8; z < depth - 6; z += 5) art.box(x + 1, 6, z, 2, 14, 2, tone(HONEY.colour, 0.9));
  }
  art.box(3, 5, 2, width - 6, 4, depth - 4, frame);
  for (let x = 4; x < width - 4; x += 6) art.box(x, 9, 1, 2, 12, 2, tone(HONEY.colour, 0.9));
  art.box(3, 21, 1, width - 6, 3, 2, HONEY.colour);
  seatCushion(art, 4, 8, 3, width - 8, 6, depth - 5, tone(colour, 1.05));
  for (const x of [8.5, width - 8.5]) {
    rollZ(
      art, x, 17.5, 4, 4, depth - 8,
      (px, py, pz) => (pz < 7 || pz > depth - 8 ? PAPER : pz % 6 < 2 ? tone(first, 1.2) : fabric(first)(px, py, pz, 0, 0, 0)),
    );
  }
  art.add(pillow(sun(CREAM.colour, second), edged(second)), 16, SEAT_HEIGHT, 4)
    .add(pillow(stripes(CREAM.colour, colour, 2), edged(colour), 13, 11), 29, SEAT_HEIGHT, 4);
  return drape(art, 50, 0, 20, depth, zigzag(CREAM.colour, second, 6), 8);
}

function cushionedBench(colour: Rgb): ArtGrid {
  const width = 66, art = new ArtGrid(width, 29, 23), board = wood(colour, 5), dark = tone(colour, 0.84);
  for (const x of [1, width - 5]) {
    art.box(x, 0, 17, 4, 10, 4, dark).box(x, 0, 1, 4, 27, 3, dark).box(x, 5, 4, 4, 2, 13, dark);
    art.box(x, 10, 17, 3, 10, 3, colour).roundTop(x - 1, 19, 2, 5, 2, 20, 1, tone(colour, 1.05));
  }
  art.box(1, 9, 2, width - 2, 2, 20, board).roundTop(2, 24, 0, width - 4, 5, 3, 1, wood(colour, 9));
  for (let x = 8; x < width - 8; x += 7) art.box(x, 11, 1, 4, 13, 2, tone(colour, 0.95));
  const cushions = [TEAL.colour, MUSTARD.colour];
  cushions.forEach((c, i) =>
    art.softBox(6 + i * 27, 11, 4, 27, 4, 18, 2, (_x, _y, _z, u, v) => (v === 2 ? tone(c, 1.2) : u % 6 < 3 ? c : tone(c, 1.16))));
  return art.add(pillow(checks(CORAL.colour, PAPER, 3), edged(CORAL.colour)), 8, 15, 4)
    .add(pillow(star(CREAM.colour, TEAL.colour), TEAL.colour), 45, 15, 4);
}

const FUTON_SEAT = 11;
/** A folded mattress on a low frame of slats. */
function futon(colour: Rgb): ArtGrid {
  const width = 78, depth = 38, art = new ArtGrid(width, 24, depth), [first, second] = accentsFor(colour);
  cornerFeet(art, 2, 3, width - 4, depth - 5, 4, tone(BIRCH.colour, 0.8), 4);
  for (let x = 1; x < width - 3; x += 7) {
    art.box(x, 3, 1, 5, 2, depth - 2, (_x, _y, z) => tone(BIRCH.colour, z % 11 === 0 ? 0.9 : 1));
  }
  art.box(0, 2, depth - 3, width, 3, 3, wood(BIRCH.colour, 9)).box(0, 2, 2, width, 3, 2, tone(BIRCH.colour, 0.9));
  const quilt = (light: number): ArtPaint => (_x, _y, _z, u, v, t) => {
    const a = u % 13, b = (light > 1 ? t : v) % 10;
    if (a >= 5 && a <= 6 && b >= 4 && b <= 5) return CREAM.colour;
    return Math.abs(a - 5.5) + Math.abs(b - 4.5) < 3.2 ? tone(colour, 0.86 * light) : tone(colour, light);
  };
  art.softBox(2, 5, 4, width - 4, FUTON_SEAT - 5, depth - 7, 2, quilt(1.06)).softBox(2, 6, 0, width - 4, 18, 9, 3, quilt(1));
  art.add(pillow(bands(first, PAPER, 3), edged(first), 15, 11), 6, FUTON_SEAT, 8);
  return drape(art, 48, 13, 20, depth - 13, tartan(second, tone(second, 1.2), PAPER), 4);
}

/** Slim cushions in an open wooden frame on slanted legs. */
function woodenSofa(colour: Rgb): ArtGrid {
  const width = 76;
  const depth = 33;
  const art = new ArtGrid(width, 29, depth);
  const frame = WALNUT.colour;
  const light = tone(frame, 1.12);
  const [first, second] = accentsFor(colour);
  for (const x of [4, width - 5]) {
    for (const [z, spread] of [[5, -2], [depth - 6, 2]] as const) art.bar(x, 7, z, x + (x < 9 ? -2 : 2), 0, z + spread, 3, frame);
  }
  art.box(2, 7, 2, width - 4, 2, depth - 4, wood(frame, 5));
  for (const x of [0, width - 5]) {
    art.roundTop(x, 19, 3, 5, 2, depth - 4, 2, light).box(x + 1, 9, depth - 7, 3, 10, 3, frame).box(x + 1, 9, 4, 3, 10, 3, frame);
  }
  art.box(4, 25, 0, width - 8, 3, 3, light);
  for (let x = 6; x < width - 6; x += 7) art.box(x, 9, 0, 2, 16, 2, frame);
  cushionRow(art, 6, -2, width - 12, 2, 24, colour);
  art.add(pillow(bands(first, PAPER, 2), edged(first)), 9, SEAT_HEIGHT, 9)
    .add(pillow(sun(CREAM.colour, second), edged(second)), 54, SEAT_HEIGHT, 9);
  return art;
}

/** Fat round cushions without any frame, as if one sat on a cloud. */
function cloudSofa(colour: Rgb): ArtGrid {
  const width = 88;
  const depth = 38;
  const art = new ArtGrid(width, 28, depth);
  const soft = (light: number) => fabric(tone(colour, light));
  const [first] = accentsFor(colour);
  art.softBox(3, 0, 3, width - 6, 6, depth - 5, 3, tone(colour, 0.84));
  const puff = (x: number, y: number, z: number, w: number, h: number, d: number, light: number) =>
    art.softBox(
      x, y, z, w, h, d, 6,
      (px, py, pz, u, v, t) =>
        (Math.abs(u - (w - 1) / 2) < 1 && t < d - 5 && v > h / 2 ? tone(colour, 0.9) : soft(light)(px, py, pz, u, v, t)),
    );
  for (let i = 0; i < 3; i += 1) puff(5 + i * 26, 8, 0, 27, 20, 15, 1.02);
  for (let i = 0; i < 2; i += 1) art.softBox(11 + i * 33, 2, 10, 33, SEAT_HEIGHT - 2, 28, 4, soft(1.1));
  for (const x of [0, width - 14]) puff(x, 1, 6, 14, 19, 31, 1.04);
  return art.add(pillow(heart(CREAM.colour, first), edged(first)), 15, SEAT_HEIGHT, 13);
}

const SOFA_WORDS = ["sofa", "couch", "lounge", "โซฟา", "ที่นั่ง", "ห้องนั่งเล่น"] as const;
type SeatModel = Pick<ArtModelDef, "model" | "name" | "size"> & { words?: readonly string[]; seat?: number };

const seating = ({ words = SOFA_WORDS, seat = SEAT_HEIGHT, ...rest }: SeatModel, build: () => ArtGrid): Omit<ArtModelDef,
  "asset" | "finish"> =>
  ({ ...rest, category: "seating", search: words, solid: true, seat, build: () => trimmed(build()) });

export const SOFA_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      seating(
        { model: "sofa-loveseat", name: { en: "Loveseat with blanket", th: "โซฟาเล็กพร้อมผ้าห่ม" }, size: [53, 30, 33] },
        () => loveseat(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      seating(
        { model: "sofa-two", name: { en: "Two-seat sofa", th: "โซฟาสองที่นั่ง" }, size: [72, SOFA_HEIGHT, SOFA_DEPTH] },
        () => sofaForTwo(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      seating(
        {
          model: "sofa-three-cat",
          name: { en: "Three-seat sofa with a cat", th: "โซฟาสามที่นั่งกับแมวหลับ" },
          size: [100, SOFA_HEIGHT, SOFA_DEPTH],
          words: [...SOFA_WORDS, "cat", "แมว"],
        },
        () => sofaForThree(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      seating(
        {
          model: "sofa-wood",
          name: { en: "Sofa with wooden frame", th: "โซฟาโครงไม้" },
          size: [76, 28, 32],
          words: [...SOFA_WORDS, "wood", "ไม้"],
        },
        () => woodenSofa(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      seating(
        {
          model: "sofa-cloud",
          name: { en: "Cloud sofa", th: "โซฟาก้อนเมฆ" },
          size: [88, 28, 38],
          words: [...SOFA_WORDS, "soft", "cloud", "นุ่ม"],
        },
        () => cloudSofa(colour),
      ),
  ),
  ...inFinishes(
    LEATHERS,
    ({ swatch }) =>
      seating(
        {
          model: "sofa-chesterfield",
          name: { en: "Buttoned leather sofa", th: "โซฟาหนังดึงกระดุม" },
          size: [86, 32, 32],
          words: [...SOFA_WORDS, "chesterfield", "leather", "หนัง"],
        },
        () => chesterfield(swatch),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      seating(
        { model: "sofa-curved", name: { en: "Curved sofa", th: "โซฟาโค้ง" }, size: [102, 28, 43] },
        () => curvedSofa(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      seating(
        {
          model: "sofa-corner-left",
          name: { en: "Corner sofa, long seat left", th: "โซฟาเข้ามุม ที่นอนด้านซ้าย" },
          size: [100, 30, 59],
        },
        () => cornerSofa(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      seating(
        {
          model: "sofa-corner-right",
          name: { en: "Corner sofa, long seat right", th: "โซฟาเข้ามุม ที่นอนด้านขวา" },
          size: [100, 30, 59],
        },
        () => mirrored(cornerSofa(colour)),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      seating(
        {
          model: "daybed",
          name: { en: "Daybed", th: "เตียงนั่งเล่น" },
          size: [88, 28, 37],
          words: [...SOFA_WORDS, "bed", "nap", "เตียง", "งีบ"],
        },
        () => daybed(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      seating(
        {
          model: "bench-cushioned",
          name: { en: "Wooden bench with cushions", th: "ม้านั่งไม้พร้อมเบาะ" },
          size: [65, 29, 22],
          words: ["bench", "seat", "ม้านั่ง", "เบาะ"],
          seat: 15,
        },
        () => cushionedBench(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      seating(
        {
          model: "futon",
          name: { en: "Futon", th: "ฟูกโซฟาญี่ปุ่น" },
          size: [78, 24, 38],
          words: [...SOFA_WORDS, "japanese", "ฟูก", "ญี่ปุ่น"],
          seat: FUTON_SEAT,
        },
        () => futon(colour),
      ),
  ),
];
