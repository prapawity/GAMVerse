import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import { mixRgb, type Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, FABRICS, HONEY, INK, LAMP_LIGHT, METAL, MOSS, MUSTARD, NAVY, OAK, PAPER, ROSE, TEAL, WALNUT, rgb,
  tone, wood,
} from "../materials.js";
import { openBook, teddyBear } from "./loungeKeepsakes.js";
import {
  accentsFor, bands, checks, drape, fabric, heart, modulo, pillow, sleepingCat, star, stripes, tartan, trimmed,
  type Print,
} from "./loungeParts.js";

// Beds and places for a nap. People sit on the cover, so its upper side is the seat.

const BED_TOP = 15;
const MATTRESS_BOTTOM = 7;
const SHEET = PAPER;
/** Where the cover starts, counted from the head of the bed. */
const COVER_START = 24;

/** Lying pillow, a little sunk in the middle where a head was. */
function lyingPillow(art: ArtGrid, x: number, z: number, w: number, d: number, print: Print, rim: Rgb): void {
  art.softBox(
    x, BED_TOP - 2, z, w, 5, d, 2,
    (_x, _y, _z, u, v, t) => (v === 2 && (u === 0 || t === 0 || u === w - 1 || t === d - 1) ? rim : print(u, d - 1 - t)),
  );
  art.box(x + 4, BED_TOP + 2, z + 3, w - 8, 1, d - 6, null);
}

/** Mattress, sheet and a thick cover that hangs over both sides; one corner is turned back. */
function bedding(art: ArtGrid, x: number, z: number, w: number, d: number, print: Print, lining: Rgb): void {
  art.softBox(
    x + 1, MATTRESS_BOTTOM, z, w - 2, BED_TOP - MATTRESS_BOTTOM - 1, d, 2,
    (_x, y) => (y === MATTRESS_BOTTOM + 2 ? tone(SHEET, 0.86) : SHEET),
  );
  const length = d - COVER_START, turned = (u: number, t: number) => u > w - 15 && t < 15 - (w - 1 - u);
  art.softBox(x - 1, MATTRESS_BOTTOM, z + COVER_START, w + 2, BED_TOP - MATTRESS_BOTTOM, length, 2, (_x, y, _z, u, _v, t) => {
    if (turned(u, t)) return SHEET;
    // The upper hem shows the lining, like a cover somebody folded back.
    return t < 5 ? (t === 4 ? tone(lining, 0.84) : lining)
      : print(u + (BED_TOP - y), 200 - t - (t > length - 3 ? BED_TOP - y : 0));
  });
  art.shape(
    x + w - 14, BED_TOP, z + COVER_START, 15, 1, 15,
    (u, _v, t) => Math.abs(u - t) < 3 && u + t > 3,
    (_x, _y, _z, u, _v, t) => (u - t === 2 ? tone(lining, 0.84) : lining),
  );
}

/** Head or foot of a bed: posts with knobs and a board with a curved top. */
function bedEnd(art: ArtGrid, z: number, w: number, h: number, colour: Rgb): void {
  const board = wood(colour, 7, "y");
  for (const x of [0, w - 5]) {
    art.box(x, 0, z, 5, h - 3, 4, tone(colour, 0.92)).softBox(x, h - 4, z - (z ? 1 : 0), 5, 5, 5, 2, tone(colour, 1.16));
  }
  art.shape(5, 5, z + 1, w - 10, h - 5, 2, (u, v) => v < h - 12 + Math.sin((u / (w - 11)) * Math.PI) * 5, board)
    .shape(5, 5, z, w - 10, h - 5, 4, (u, v) => {
      const edge = h - 12 + Math.sin((u / (w - 11)) * Math.PI) * 5;
      return v < edge && v > edge - 3;
    }, tone(colour, 1.1));
}

function singleBed(colour: Rgb): ArtGrid {
  const w = 46, d = 80, art = new ArtGrid(w, 48, d), frame = HONEY.colour, [first, second] = accentsFor(colour);
  bedEnd(art, 0, w, 36, frame);
  bedEnd(art, d - 5, w, 21, frame);
  for (const x of [1, w - 4]) art.box(x, 5, 4, 3, 5, d - 9, wood(frame, 9, "z"));
  bedding(art, 3, 4, w - 6, d - 9, tartan(colour, tone(colour, 1.24), first, 9), CREAM.colour);
  lyingPillow(art, 7, 7, w - 14, 15, star(CREAM.colour, second), edged(second));
  return art.add(teddyBear(rgb("#c98f58"), second), 5, BED_TOP + 1, 19);
}
const edged = (colour: Rgb) => tone(colour, 0.82);

/** Quilted diamonds with a small blossom in every second one. */
const quilted = (colour: Rgb, blossom: Rgb): Print => (u, v) => {
  const a = modulo(u + v, 14), b = modulo(u - v, 14);
  if (a === 0 || b === 0) return tone(colour, 0.84);
  const cu = Math.abs(a - 7) + Math.abs(b - 7), field = modulo(Math.floor((u + v) / 14) + Math.floor((u - v) / 14), 2);
  return field && cu < 2 ? MUSTARD.colour
    : field && cu < 5 ? blossom
    : a === 1 || b === 1 ? tone(colour, 1.14)
    : tone(colour, 1.05);
};
function doubleBed(colour: Rgb): ArtGrid {
  const w = 72, d = 80, art = new ArtGrid(w, 40, d), [first, second] = accentsFor(colour);
  // Padded head with buttons.
  art.softBox(0, 3, 0, w, 35, 7, 3, (x, y, z, u, v, t) => {
    const a = modulo(u - 4 + (Math.floor((v - 14) / 7) % 2) * 4, 9), b = modulo(v - 14, 7);
    if (t < 4) return v % 12 === 0 ? tone(colour, 0.8) : fabric(tone(colour, 0.92))(x, y, z, u, v, t);
    return v > 13 && v < 32 && a < 2 && b < 2 ? tone(colour, 0.58) : fabric(tone(colour, 0.96))(x, y, z, u, v, t);
  });
  art.box(2, 4, 5, w - 4, 5, d - 7, wood(WALNUT.colour, 9, "z")).box(1, 3, d - 4, w - 2, 9, 3, wood(WALNUT.colour, 9));
  for (const x of [3, w - 7]) for (const z of [6, d - 7]) art.box(x, 0, z, 4, 4, 4, tone(WALNUT.colour, 0.8));
  bedding(art, 4, 6, w - 8, d - 9, quilted(colour, tone(first, 1.1)), CREAM.colour);
  for (const x of [7, 38]) lyingPillow(art, x, 9, 27, 14, stripes(SHEET, tone(colour, 1.4), 3), edged(CREAM.colour));
  art.add(pillow(heart(CREAM.colour, second), edged(second)), 30, BED_TOP, 17);
  drape(art, 2, d - 25, w - 4, 15, bands(first, CREAM.colour, 3), 6);
  return art.add(openBook(TEAL.colour), 12, BED_TOP, 34)
    .add(sleepingCat(rgb("#6b5a72"), rgb("#4d4058")), 42, BED_TOP + 1, d - 27);
}

/** Four posts, a light cloth over the head of the bed, thick curtains and a garland of small lamps. */
function canopyBed(colour: Rgb): ArtGrid {
  const w = 68, d = 80, h = 72, art = new ArtGrid(w, h, d), frame = OAK.colour, [first, second] = accentsFor(colour),
    roofDepth = 28;
  const veil = mixRgb(second, CREAM.colour, 0.45), cloth = (x: number): Rgb => tone(veil, modulo(x, 8) < 4 ? 1.12 : 1.24);
  bedEnd(art, 0, w, 34, frame);
  for (const x of [0, w - 4]) {
    for (const z of [0, d - 4]) art.box(x, 0, z, 4, h - 2, 4, (_x, y) => (y % 24 === 20 ? tone(frame, 0.76) : frame));
    art.box(x === 0 ? 0 : w - 3, h - 4, 0, 3, 2, d, wood(frame, 9, "z")).box(x, 5, 4, 3, 5, d - 8, wood(frame, 9, "z"));
    for (let z = roofDepth + 8; z < d - 6; z += 10) art.box(x === 0 ? 0 : w - 3, h - 2, z, 3, 1, 3, LAMP_LIGHT, ART_EFFECT.glow);
  }
  for (const z of [0, d - 2]) art.box(0, h - 4, z, w, 2, 2, wood(frame, 9));
  art.box(3, 3, d - 4, w - 6, 9, 3, wood(frame, 9));
  bedding(art, 4, 4, w - 8, d - 8, flowerField(tone(colour, 1.16), CREAM.colour, first), CREAM.colour);
  for (const x of [7, 36]) lyingPillow(art, x, 7, 25, 14, () => SHEET, tone(colour, 0.9));
  art.add(pillow(star(CREAM.colour, second), edged(second)), 28, BED_TOP, 15);
  // The cloth lies on the frame and hangs down in front with a wavy hem.
  art.box(1, h - 2, 0, w - 2, 1, roofDepth, cloth);
  for (let x = 1; x < w - 1; x += 1) {
    const drop = 7 + Math.round(Math.sin((x / (w - 2)) * Math.PI * 7) * 2);
    art.box(x, h - 2 - drop, roofDepth, 1, drop + 1, 1, (_x, _y, _z, _u, v) => (v < 2 ? MUSTARD.colour : tone(cloth(x), 1.1)));
  }
  // Curtains gathered at the four posts by a yellow tie, wider at the hem.
  for (const [x, z, side] of [[3, 1, 1], [w - 11, 1, 0], [3, d - 8, 1], [w - 11, d - 8, 0]] as const) {
    art.shape(
      x, 8, z, 8, h - 13, 6,
      (u, v) => { const wide = v > 21 && v < 26 ? 4 : v < 22 ? 8 - Math.floor(v / 8) : 5 + Math.floor((v - 26) / 9);
        return side ? u < wide : u >= 8 - wide; },
      (_x, _y, _z, u, v) => (v > 21 && v < 26 ? MUSTARD.colour : modulo(u, 4) < 2 ? tone(veil, 1.3) : tone(veil, 1.05)),
    );
  }
  const garland = (x: number) => h - 6 - Math.round(Math.abs(Math.sin((x / (w - 1)) * Math.PI * 3)) * 5);
  for (let x = 4; x < w - 4; x += 1) art.set(x, garland(x), d - 1, WALNUT.colour);
  for (let x = 12; x < w - 12; x += 8) art.box(x, garland(x) - 3, d - 2, 3, 3, 2, x % 16 ? LAMP_LIGHT : rgb("#ffc2a0"),
    ART_EFFECT.glow);
  return art;
}
/** Scattered blossoms with two leaves each. */
const flowerField = (ground: Rgb, petal: Rgb, heartColour: Rgb): Print => (u, v) => {
  const row = Math.floor(v / 9), a = modulo(u + (row % 2) * 6, 12) - 5, b = modulo(v, 9) - 4, r = Math.abs(a) + Math.abs(b);
  if (r === 0) return heartColour;
  if (r === 1 || (Math.abs(a) === 1 && Math.abs(b) === 1)) return petal;
  return (a === 3 && b === -1) || (a === -3 && b === -2) || (a === 2 && b === -2) ? tone(MOSS.colour, 1.1) : ground;
};

/** Two bunks along the wall; the lower one is a cave with a lamp. */
const UPPER_FLOOR = 44;
function bunkBed(colour: Rgb): ArtGrid {
  const w = 92, d = 42, h = 72, art = new ArtGrid(w, h, d + 4), frame = HONEY.colour, [first, second] = accentsFor(colour);
  for (const x of [0, w - 5]) {
    for (const z of [0, d - 5]) {
      art.box(x, 0, z, 5, h - 5, 5, wood(frame, 9, "y")).softBox(x, h - 6, z, 5, 5, 5, 1, tone(frame, 1.16));
    }
  }
  const bunk = (y: number, print: Print, sleeve: Print, rim: Rgb) => {
    art.box(2, y - 5, 1, w - 4, 5, d - 3, wood(frame, 9)).softBox(4, y, 3, w - 8, 6, d - 7, 1, SHEET);
    art.softBox(
      28, y, 2, w - 33, 8, d - 5, 2,
      (_x, py, _z, u, v, t) =>
        (u < 5 ? (u === 4 ? tone(CREAM.colour, 0.84) : CREAM.colour) : print(u, v < 6 && t > 20 ? py : 100 - t)),
    );
    art.softBox(6, y + 5, 7, 16, 5, d - 16, 2, (_x, _y, _z, u, v, t) => (v === 2 && (u === 0 || u === 15) ? rim : sleeve(t, u)));
  };
  bunk(7, bands(first, tone(first, 1.26), 4), stripes(SHEET, first, 3), edged(first));
  bunk(UPPER_FLOOR, starry(colour, colour === MUSTARD.colour ? CREAM.colour : tone(MUSTARD.colour, 1.1)),
    checks(CREAM.colour, tone(colour, 1.3), 4), edged(colour));
  // Walls at the ends, a back rail, and the rail that keeps the upper sleeper in.
  for (const x of [1, w - 4]) for (let z = 7; z < d - 7; z += 6) art.box(x, 7, z, 2, h - 16, 3, tone(frame, 0.92));
  for (const y of [22, h - 12]) art.box(1, y, 1, w - 2, 4, 2, tone(frame, 0.96));
  for (const x of [1, w - 4]) art.box(x, h - 12, 3, 3, 4, d - 6, tone(frame, 1.06));
  art.box(3, h - 13, d - 4, 62, 4, 2, tone(frame, 1.08));
  for (let x = 14; x < 62; x += 12) art.box(x, UPPER_FLOOR, d - 4, 3, 16, 2, frame);
  // Ladder on the right, a curtain on the left, the lamp inside.
  for (const x of [68, 82]) art.box(x, 0, d - 1, 3, h - 9, 3, tone(frame, 1.12));
  for (let y = 7; y < h - 14; y += 9) art.box(70, y, d - 1, 13, 3, 3, tone(frame, 0.96));
  art.box(5, 37, d - 4, 60, 1, 1, METAL)
    .box(6, 9, d - 5, 15, 28, 2, (_x, _y, _z, u, v) =>
      (v < 2 ? tone(second, 0.8) : modulo(u, 4) < 2 ? second : tone(second, 1.16)));
  art.box(30, 32, 4, 34, 1, 1, INK);
  for (let x = 32; x < 64; x += 6) art.box(x, 30, 4, 2, 2, 2, LAMP_LIGHT, ART_EFFECT.glow);
  return art;
}
const starry = (ground: Rgb, light: Rgb): Print => (u, v) => {
  const row = Math.floor(v / 8), a = Math.abs(modulo(u + (row % 2) * 7, 14) - 6), b = Math.abs(modulo(v, 8) - 4);
  return a + b < 2 || (a === 0 && b === 2) || (b === 0 && a === 2) ? light : a + b === 6 && a === 5 ? tone(light, 0.94) : ground;
};

/** Height of the sleeping pod's floor, on which its mattress lies. */
const POD_FLOOR = 11;
/** A capsule to sleep in. Its rounded hood covers only the back, so that one sees the whole made bed in warm light. */
function sleepingPod(colour: Rgb): ArtGrid {
  const w = 94, d = 42, h = 48, wall = 7, hood = 11, art = new ArtGrid(w, h, d), glow = ART_EFFECT.glow;
  const shell = rgb("#fbf4e8"), [first] = accentsFor(colour), warm = rgb("#ffd28a"), rim = tone(colour, 1.1);
  /** The side walls swing down from the hood to the foot board. */
  const wallTop = (z: number) => 20 + (h - 20) * Math.sqrt(Math.max(0, 1 - (Math.max(0, z - hood) / (d - hood - 1)) ** 2));
  const isMiddle = (x: number) => x >= wall && x < w - wall;
  const isBody = capsule(w, h - 3, d);
  art.box(5, 0, 4, w - 10, 3, d - 8, tone(INK, 1.1));
  art.shape(0, 3, 0, w, h - 3, d, (u, v, t) => {
    const y = v + 3;
    if (!isBody(u, v, t) || y >= wallTop(t)) return false;
    if (!isMiddle(u) || t < 4) return true;
    return y < POD_FLOOR - 1 || (y >= h - 5 && t < hood);
  }, (x, y, z) => {
    if (y < 8) return colour;
    const isRim = isMiddle(x) ? z >= hood - 3 && y > h - 6 : z >= hood - 3 && y >= wallTop(z) - 4;
    return isRim ? rim : shell;
  });
  art.box(wall, POD_FLOOR - 1, 4, w - wall * 2, h - 4 - POD_FLOOR, 1, warm, glow);
  art.box(wall, 5, d - 1, w - wall * 2, 2, 1, rgb("#7ff0dc"), glow);
  podBed(art, colour, first, wall, w - wall * 2, d - 7);
  // A shelf with two books and a round lamp on the lit wall.
  art.box(54, 26, 5, 26, 2, 5, OAK.colour).box(57, 28, 5, 4, 8, 4, CORAL.colour).box(61, 28, 5, 4, 6, 4, NAVY.colour);
  return art.ball(74, 32, 7.5, 4.4, 4.6, 3, LAMP_LIGHT, glow);
}
/** Lies in the light of the capsule and keeps its colours in the dark. */
const SHINE = ART_EFFECT.glow;
/** Mattress with one puffy pillow and a thick blanket whose light edge is turned down in a wave. */
function podBed(art: ArtGrid, colour: Rgb, pillowColour: Rgb, x: number, w: number, d: number): void {
  const fold = (t: number) => 27 + Math.round(Math.sin(t / 5) * 1.6);
  art.box(x, POD_FLOOR - 1, 5, w, 3, d, (_x, _y, _z, _u, _v, t) => (t > d - 3 ? tone(SHEET, 0.86) : SHEET), SHINE);
  art.softBox(x + 3, POD_FLOOR + 1, 12, 19, 5, d - 15, 3, tone(pillowColour, 0.8), SHINE);
  art.softBox(x + 5, POD_FLOOR + 5, 14, 15, 2, d - 19, 3, tone(pillowColour, 1.12), SHINE);
  art.shape(x, POD_FLOOR + 2, 5, w, 3, d, (u, _v, t) => u >= fold(t), (_x, _y, _z, u, _v, t) =>
    (u < fold(t) + 7 ? tone(colour, 1.5) : t > d - 4 ? tone(colour, 0.76) : modulo(u + Math.round(Math.sin(t / 5) * 1.6), 16) < 2
      ? tone(colour, 0.8) : colour), SHINE);
}
/** A long body with round corners, as a train has. */
const capsule = (w: number, h: number, d: number) => {
  const r = 9, over = (i: number, n: number) => Math.max(0, r - 0.5 - i, i - (n - r - 0.5));
  return (u: number, v: number, t: number) =>
    over(u, w) ** 2 + Math.max(0, v - (h - r - 0.5)) ** 2 + over(t, d) ** 2 <= (r + 0.15) ** 2;
};

/** A padded mat that rolls up, with a pillow sewn on and a blanket kicked aside. */
const NAP_TOP = 5;
function napMat(colour: Rgb): ArtGrid {
  const w = 84, d = 36, art = new ArtGrid(w, 13, d), [first, second] = accentsFor(colour),
    tufts = starry(colour, colour === CREAM.colour ? first : CREAM.colour);
  const padding: ArtPaint = (_x, y, _z, u, _v, t) =>
    (y === 2 ? first : u % 17 === 16 ? tone(colour, 0.8) : u % 17 === 0 ? tone(colour, 1.14) : tufts(u, t));
  art.softBox(0, 0, 1, w - 8, NAP_TOP, d - 2, 2, padding);
  // The foot end is still half rolled up.
  art.shape(w - 14, 0, 1, 14, 13, d - 2, (u, v) => Math.hypot(u - 6.5, v - 6) < 6.8, (_x, _y, _z, u, v, t) => {
    if (t === 0 || t === d - 3) {
      return Math.floor(Math.hypot(u - 6.5, v - 6) + Math.atan2(v - 6, u - 6.5) * 0.5) % 3 === 0 ? tone(colour, 0.76)
        : CREAM.colour;
    }
    return t === 8 || t === 9 || t === 24 || t === 25 ? first : tufts(u + v, t);
  });
  art.softBox(
    3, NAP_TOP - 1, 5, 17, 6, d - 10, 2,
    (_x, _y, _z, u, v, t) =>
      (v === 2 ? edged(second) : modulo(t, 6) < 2 ? second : modulo(u, 6) < 2 ? tone(second, 1.24) : CREAM.colour),
  );
  // Sleeping mask on the pillow.
  art.box(
    10, NAP_TOP + 5, 10, 5, 1, 15,
    (_x, _y, _z, u, _v, t) =>
      (Math.hypot(u - 2, Math.abs(t - 7) - 4) < 3.4
        ? (Math.abs(t - 7) > 2 && u === 3 && Math.abs(t - 7) < 6 ? PAPER : NAVY.colour)
        : null),
  );
  return drape(art, 34, 10, 26, d - 10, tartan(second, tone(second, 1.2), PAPER, 7), 3);
}

const BED_WORDS = ["bed", "sleep", "nap", "เตียง", "นอน", "งีบ"] as const;
type BedModel = Pick<ArtModelDef, "model" | "name" | "size" | "light"> & { seat?: number; words?: readonly string[] };
const bed = ({ words = [], seat = BED_TOP, ...rest }: BedModel, build: () => ArtGrid): Omit<ArtModelDef, "asset" | "finish"> =>
  ({ ...rest, category: "home", search: [...BED_WORDS, ...words], solid: true, seat, build: () => trimmed(build()) });
const FAIRY_LIGHT = { radiusM: 1.6, colour: LAMP_LIGHT };

export const BED_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      bed(
        { model: "bed-single", name: { en: "Single bed with teddy", th: "เตียงเดี่ยวกับตุ๊กตาหมี" }, size: [46, 47, 79] },
        () => singleBed(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      bed(
        { model: "bed-double", name: { en: "Double bed", th: "เตียงคู่" }, words: ["cat", "แมว"], size: [72, 38, 79] },
        () => doubleBed(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      bed(
        {
          model: "bed-canopy",
          name: { en: "Canopy bed with lights", th: "เตียงสี่เสาประดับไฟ" },
          words: ["canopy", "fairy lights", "มุ้ง"],
          size: [68, 71, 80],
          light: FAIRY_LIGHT,
        },
        () => canopyBed(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      bed(
        {
          model: "bed-bunk",
          name: { en: "Bunk bed", th: "เตียงสองชั้น" },
          words: ["bunk", "ladder", "สองชั้น"],
          size: [92, 71, 44],
          light: FAIRY_LIGHT,
        },
        () => bunkBed(colour),
      ),
  ),
  ...inFinishes(
    [TEAL, CORAL, NAVY, MUSTARD, ROSE, MOSS],
    ({ colour }) =>
      bed(
        {
          model: "sleeping-pod",
          name: { en: "Sleeping pod", th: "แคปซูลนอน" },
          words: ["capsule", "pod", "แคปซูล"],
          size: [94, 48, 42],
          seat: POD_FLOOR + 5,
          light: FAIRY_LIGHT,
        },
        () => sleepingPod(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      bed(
        {
          model: "nap-mat",
          name: { en: "Nap mat with blanket", th: "เบาะนอนงีบพร้อมผ้าห่ม" },
          words: ["mat", "เบาะนอน"],
          size: [84, 13, 35],
          seat: NAP_TOP,
        },
        () => napMat(colour),
      ),
  ),
];
