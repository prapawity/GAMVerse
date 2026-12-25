import { ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, FABRICS, HONEY, INK, METAL, MOSS, MUSTARD, OAK, PAPER, TEAL, WALNUT, WOODS, rgb, tone, wood,
} from "../materials.js";
import { mug } from "../smallThings.js";
import {
  SEAT_HEIGHT, accentsFor, cornerFeet, drape, fabric, flower, heart, layered, pillow, plain, rollZ,
  seatCushion, sewn, stripes, tartan, trimmed, type Surface,
} from "./loungeParts.js";
import { oval } from "./workParts.js";

// Seats for one: armchairs, hanging and rocking chairs, and everything soft that lies on the floor.

const edged = (colour: Rgb) => tone(colour, 0.8);

/** The deep armchair that belongs to the soft sofas. */
function armchair(colour: Rgb): ArtGrid {
  const width = 36, art = new ArtGrid(width, 29, 31), weave = fabric(colour), [first] = accentsFor(colour);
  cornerFeet(art, 2, 2, width - 4, 27, 4, WALNUT.colour);
  art.softBox(1, 4, 1, width - 2, 7, 29, 2, tone(colour, 0.88)).softBox(3, 5, 0, width - 6, 24, 9, 4, sewn(colour, 15, 24));
  seatCushion(art, 8, 8, 7, width - 16, 6, 24, tone(colour, 1.08));
  for (const x of [0, width - 8]) {
    art.softBox(x, 4, 2, 8, 12, 28, 2, weave);
    rollZ(
      art, x + 4, 16.5, 2, 4.3, 28,
      (px, py, pz, u, v, t) =>
        (pz === 29 && (px + 0.5 - x - 4) ** 2 + (py + 0.5 - 16.5) ** 2 < 5 ? tone(colour, 0.82) : weave(px, py, pz, u, v, t)),
    );
  }
  return art.add(pillow(heart(CREAM.colour, first), edged(first)), 11, SEAT_HEIGHT, 9);
}

/** Tub chair: one round shell, high at the back and low at the sides, sewn in a few upright pipes. */
function tubChair(colour: Rgb): ArtGrid {
  const width = 38, depth = 31, cx = width / 2, cz = depth / 2, art = new ArtGrid(width, 28, depth), [first] = accentsFor(colour);
  /** Distance from the middle: 1 on the outside of the shell. */
  const reach = (x: number, z: number) => Math.hypot((x + 0.5 - cx) / cx, (z + 0.5 - cz) / cz);
  const angle = (x: number, z: number) => Math.atan2((x + 0.5 - cx) / cx, (cz - z - 0.5) / cz);
  /** Upper edge of the shell: level behind the back, then two broad steps down toward the open front. */
  const rim = (x: number, z: number) => { const a = Math.abs(angle(x, z)); return a < 1.15 ? 28 : a < 1.65 ? 24 : 20; };
  const pipes: ArtPaint = (x, y, z) =>
    (y >= rim(x, z) - 2 ? tone(colour, 1.16) : Math.abs(Math.sin(angle(x, z) * 5)) < 0.16 ? tone(colour, 0.84)
      : tone(colour, 1.02));
  for (const x of [8, 27]) for (const z of [5, 23]) art.box(x, 0, z, 3, 4, 3, WALNUT.colour);
  art.shape(0, 3, 0, width, 6, depth, (u, _v, t) => reach(u, t) <= 0.97, (_x, y) => tone(colour, y === 3 ? 0.76 : 0.92));
  art.shape(0, 6, 0, width, 22, depth, (u, v, t) => {
    const r = reach(u, t), soft = v + 6 === rim(u, t) - 1 ? 0.06 : 0;
    return Math.abs(angle(u, t)) < 2.3 && v + 6 < rim(u, t) && r <= 1 - soft && r >= 0.7 + soft;
  }, pipes);
  art.shape(0, 8, 0, width, 6, depth, (u, _v, t) => reach(u, t) <= 0.72, (x, y, z) =>
    (y < 13 ? tone(colour, 0.95) : reach(x, z) > 0.64 ? tone(colour, 1.28) : tone(colour, 1.14)));
  return art.add(pillow(stripes(CREAM.colour, first, 3), edged(first)), 12, SEAT_HEIGHT, 5);
}

/** High-backed reading chair with ears, a buttoned back and curved front legs. */
function wingChair(colour: Rgb): ArtGrid {
  const width = 36, art = new ArtGrid(width, 45, 33), weave = fabric(colour), [first, second] = accentsFor(colour);
  for (const x of [3, width - 6]) {
    art.bar(x + 1, 6, 28, x + (x < 9 ? 0 : 2), 0, 30, 3, WALNUT.colour).box(x, 0, 2, 3, 5, 3, WALNUT.colour);
  }
  art.softBox(1, 4, 1, width - 2, 7, 30, 2, tone(colour, 0.88));
  const buttons: ArtPaint = (x, y, z, u, v, t) => {
    if (t < 7) return sewn(colour, 14, 39)(x, y, z, u, v, t);
    const row = Math.floor((v - 10) / 7), a = (u + (row % 2 ? 4 : 0)) % 8, b = (v - 10) % 7;
    return v > 10 && v < 35 && a < 2 && b < 2 ? tone(colour, 0.55)
      : v > 10 && (a + b === 5 || a - b === 3) ? tone(colour, 0.9)
      : weave(x, y, z, u, v, t);
  };
  art.softBox(4, 6, 0, width - 8, 39, 9, 3, buttons);
  // The ears: broad at head height, narrowing down into the arms.
  for (const x of [1, width - 7]) {
    art.shape(
      x, 14, 1, 6, 29, 17,
      (u, v, t) =>
        t <= 5 + Math.sin(Math.min(1, v / 24) * Math.PI * 0.72) * 11
          && !(v > 26 && (t < 2 || t > 10))
          && !(v === 28 && (u === 0 || u === 5)),
      weave,
    );
    art.softBox(x - 1, 4, 3, 8, 11, 28, 2, weave);
    rollZ(
      art, x + 3, 16, 5, 4, 26,
      (px, py, pz, u, v, t) =>
        (pz === 30 && (px + 0.5 - x - 3) ** 2 + (py + 0.5 - 16) ** 2 < 5 ? tone(colour, 0.8) : weave(px, py, pz, u, v, t)),
    );
  }
  seatCushion(art, 7, 8, 8, width - 14, 6, 24, tone(colour, 1.1));
  art.add(pillow(flower(CREAM.colour, second), edged(second)), 11, SEAT_HEIGHT, 9);
  return drape(art, 6, 0, 14, 11, tartan(first, tone(first, 1.2), PAPER, 7), 9);
}

/** Egg-shaped shell on a light metal foot. One looks through its slanted opening into a dark hollow with a flat seat cushion. */
function eggChair(colour: Rgb): ArtGrid {
  const width = 38, height = 52, depth = 30, art = new ArtGrid(width, height, depth), cx = 19, cy = 26,
    [first] = accentsFor(colour), lining = tone(colour, 0.58);
  oval(oval(art, cx, 0, 20, 13, 9.8, 2, tone(METAL, 1.25)), cx, 2, 19, 3, 3, 7, METAL);
  /** 1 on the outline of the egg, seen from the front. Layers of two cubes keep its curve calm. */
  const reach = (x: number, y: number, thinner: number) =>
    Math.hypot((x + 0.5 - cx) / (19 - thinner), (layered(y) + 1 - cy) / ((y > cy ? 26 : 19) - thinner));
  /** The opening leans back, so that one sees into the chair from above. */
  const opening = (y: number) => Math.min(25, Math.round(34 - layered(y) * 0.52));
  /** Behind, the shell bulges in two steps; inside, the lining is one flat wall. */
  const wall = 8, backOf = (r: number) => (r < 0.62 ? 0 : r < 0.88 ? 3 : 7);
  art.shape(0, 7, 0, width, height - 7, depth, (u, v, t) => {
    const y = v + 7, r = reach(u, y, 0), start = backOf(r);
    if (r > 1 || t < start || t >= opening(y)) return false;
    return y < SEAT_HEIGHT - 4 || t <= wall || reach(u, y, 3.4) > 1;
  }, (x, y, z) => (reach(x, y, 3.4) <= 1 && y > 9 && z === wall ? lining : z >= opening(y) - 3 ? tone(colour, 1.25) : colour));
  art.shape(0, SEAT_HEIGHT - 5, 0, width, 5, 26, (u, _v, t) => reach(u, SEAT_HEIGHT, 4) <= 1 && t > wall,
    (_x, y) => tone(first, y < SEAT_HEIGHT - 2 ? 0.8 : 1.06));
  return art.add(pillow(plain(CREAM.colour), edged(CREAM.colour)), 13, SEAT_HEIGHT, 9);
}

/** Grandmother's rocking chair: its red curved rockers reach far out in front, a striped blanket hangs over the back. */
function rockingChair(colour: Rgb): ArtGrid {
  const width = 34, depth = 46, art = new ArtGrid(width, 45, depth), rocker = rgb("#a83c30"), light = tone(colour, 1.12);
  /** The rockers rise more behind the chair than in front of it, where they lie like two skis before the legs. */
  const rise = (z: number) => Math.round(z < 20 ? ((20 - z) / 20) ** 2 * 7 : ((z - 20) / 25) ** 2 * 4);
  for (const x of [1, width - 6]) {
    for (let z = 0; z < depth; z += 1) art.box(x, rise(z), z, 5, 2, 1, rocker);
    art.box(x + 1, 2, 10, 3, 10, 3, colour).box(x + 1, 2, 26, 3, 18, 3, colour);
    art.bar(x + 2.5, 11, 9, x + 2.5, 40, 4, 3, colour).roundTop(x, 20, 7, 5, 2, 23, 2, light);
  }
  art.roundTop(4, 9, 8, width - 8, 3, 22, 3, wood(colour, 6, "z"));
  // Wide upright boards, light and dark in turn: a solid back, so that no dark gaps make it hard to read.
  for (let y = 12; y < 36; y += 1) {
    const z = Math.round(8 - ((y - 12) / 24) * 3);
    art.box(6, y, z, 22, 1, 2, (_x, _y, _z, u) => (Math.floor((u + 1) / 4) % 2 ? tone(colour, 0.7) : light));
  }
  art.shape(3, 35, 2, width - 6, 9, 4, (u, v) => v < 5 + Math.sin((u / (width - 7)) * Math.PI) * 3.4, tone(colour, 1.05));
  art.softBox(6, 11, 10, 22, 3, 19, 2, (_x, _y, _z, u, _v, t) =>
    (Math.min(u, t, 21 - u, 18 - t) < 2 ? tone(CORAL.colour, 0.8) : CORAL.colour));
  return drape(art, 10, 0, 14, 7, (u) => (u === 3 || u === 4 || u === 9 || u === 10 ? CREAM.colour : TEAL.colour), 9);
}

const STITCH_WIDTH = 6, STITCH_HEIGHT = 4;
/** Chunky knitting: columns of V-shaped stitches that run around a ball. */
function knitted(colour: Rgb, cx: number, cz: number, radius: number): Surface {
  const columns = Math.round((2 * Math.PI * radius) / STITCH_WIDTH);
  return (x, y, z) => {
    const around = ((Math.atan2(z + 0.5 - cz, x + 0.5 - cx) / (2 * Math.PI) + 0.5) * columns) % 1;
    const a = Math.floor(around * STITCH_WIDTH);
    if (a === 0) return tone(colour, 0.78);
    const slant = (y + Math.abs(a - 3)) % STITCH_HEIGHT;
    return slant === 0 ? tone(colour, 0.84) : slant === 1 ? tone(colour, 1.16) : tone(colour, 1.04);
  };
}
function knittedPouf(colour: Rgb): ArtGrid {
  const size = 30, middle = size / 2, art = new ArtGrid(size, SEAT_HEIGHT, size), side = knitted(colour, middle, middle, 15);
  const width = (v: number) => [2.6, 1.2, 0.4, 0, 0, 0, 0, 0, 0, 0.4, 1.2, 2, 3, 4.6][v]!;
  return art.shape(0, 0, 0, size, SEAT_HEIGHT, size, (u, v, t) =>
    Math.hypot(u + 0.5 - middle, t + 0.5 - middle) <= middle - width(v), (x, y, z, u, v, t) => {
      const r = Math.hypot(x + 0.5 - middle, z + 0.5 - middle);
      if (r > 14 - width(y)) return side(x, y, z, u, v, t);
      // On top the stitches run in rings toward the knot in the middle.
      if (r < 1.8) return tone(colour, 0.68);
      const ring = Math.floor(r / 3), a = Math.floor((Math.atan2(z - middle, x - middle) + 4) * (ring * 1.3 + 1.6));
      return r % 3 < 1 ? tone(colour, 0.84) : a % 2 ? tone(colour, 1.16) : tone(colour, 1.05);
    });
}

const BEANBAG_SEAT = 12;
/** Bag full of beans: a wide soft belly with a dent to sit in, and a back that ends in a tip with a loop. */
function beanbag(colour: Rgb): ArtGrid {
  const width = 38, height = 29, middle = width / 2, art = new ArtGrid(width, height + 3, 30);
  const seam = (x: number, places: readonly number[]) => places.some((p) => Math.abs(Math.abs(x + 0.5 - middle) - p) < 0.6);
  const belly: Surface = (x, y, z) => {
    const dent = Math.hypot((x + 0.5 - middle) / 12.5, (z + 0.5 - 19) / 7.5);
    if (y === BEANBAG_SEAT - 1 && dent < 1) return tone(colour, dent > 0.86 ? 0.9 : 1.22);
    return seam(x, [6.5, 14.5]) ? tone(colour, 0.84) : tone(colour, 1.06);
  };
  for (let y = 0; y < BEANBAG_SEAT; y += 1) {
    const cut = [1.8, 0.7, 0, 0, 0, 0, 0, 0, 0, 0.5, 1.2, 2.4][y]!;
    oval(art, middle, y, 15.5, 18.6 - cut, 13.6 - cut, 1, belly);
  }
  // The back is an upright drop: one clear plane whose seams run together at the tip.
  const half = (v: number) => 2.5 + 14 * (1 - (v / 17) ** 1.9);
  for (const [z, depth, less] of [[5, 7, 0], [2, 3, 2]] as const) {
    art.shape(0, BEANBAG_SEAT, z, width, 17 - less, depth, (u, v) => Math.abs(u + 0.5 - middle) < half(v) - less,
      (x, _y, _z, _u, v) =>
      (seam(x, [half(v) * 0.42]) ? tone(colour, 0.92) : tone(colour, 1.2)));
  }
  art.box(middle - 2, height - 1, 7, 4, 4, 2, MUSTARD.colour).box(middle - 1, height, 7, 2, 2, 2, null);
  return art.box(26, 3, 28, 5, 5, 1, (_x, _y, _z, u, v) => (u === 0 || v === 0 ? PAPER : MUSTARD.colour));
}

const CUSHION_SEAT = 8;
/** Two big square cushions with pointed corners, a button in the middle and creases around it, thrown on top of each other. */
function floorCushions(colour: Rgb): ArtGrid {
  const art = new ArtGrid(38, CUSHION_SEAT, 36), [first] = accentsFor(colour);
  cushionOnFloor(art, 11, 0, 11, 27, 25, first);
  return cushionOnFloor(art, 0, 3, 0, 28, 26, colour);
}
/** The sides draw in between the corners, as they do on every stuffed cushion. */
function cushionOnFloor(art: ArtGrid, x: number, y: number, z: number, w: number, d: number, colour: Rgb): ArtGrid {
  const height = CUSHION_SEAT - 3, seam = tone(colour, 0.7), puff = tone(colour, 1.22);
  const across = (u: number) => (u + 0.5 - w / 2) / (w / 2), along = (t: number) => (t + 0.5 - d / 2) / (d / 2);
  return art.shape(x, y, z, w, height, d, (u, v, t) => {
    const a = Math.abs(across(u)), b = Math.abs(along(t)), round = v === 0 || v === height - 1 ? 0.08 : 0;
    return a <= 1 - round - 0.16 * (1 - b * b) && b <= 1 - round - 0.16 * (1 - a * a);
  }, (_x, _y, _z, u, v, t) => {
    const a = Math.abs(across(u)), b = Math.abs(along(t)), far = Math.max(a, b);
    if (v < height - 1) return v === 2 ? seam : colour;
    if (far < 0.13) return CREAM.colour;
    if (Math.abs(a - b) < 0.09 && far < 0.6) return seam;
    return far > 0.24 && far < 0.66 ? puff : colour;
  });
}

const COCOON_SEAT = 18;
/** Woven basket seat on a chain. Its stand bends over from the left, so one sees at once that the basket hangs. */
function cocoonChair(colour: Rgb): ArtGrid {
  const width = 46, height = 77, depth = 30, art = new ArtGrid(width, height, depth), straw = HONEY.colour,
    [first] = accentsFor(colour);
  const cx = 26, cy = 36, rimZ = 14, dark = tone(straw, 0.5), pole = tone(INK, 1.25);
  // A ring on the floor: one sees the floor through it, below the basket.
  art.shape(0, 0, 8, width, 2, 22, (u, _v, t) => {
    const r = Math.hypot((u + 0.5 - 23) / 22.5, (t + 0.5 - 11) / 10.8);
    return r <= 1 && r > 0.82;
  }, pole);
  const bow = [[4, 2], [4, 52], [7, 63], [14, 71], [cx, 74]] as const;
  bow.slice(1).forEach(([x, y], i) => art.bar(bow[i]![0], bow[i]![1], 13, x, y, 13, 3, pole));
  for (let y = 58; y < 73; y += 1) art.box(cx - 1, y, 13, 2, 1, 2, y % 3 === 0 ? tone(METAL, 0.8) : tone(METAL, 1.25));
  /** 1 on the edge of the basket, seen from the front. */
  const out = (x: number, y: number) => Math.hypot((x + 0.5 - cx) / 18, (y + 0.5 - cy) / 23);
  const weave = (light: number): Surface => (x, y) => tone(straw, ((x >> 2) + (y >> 2)) % 2 ? 0.86 * light : 1.06 * light);
  for (let z = 2; z < rimZ; z += 1) {
    const k = Math.sqrt(1 - ((rimZ - z) / 13) ** 2);
    art.shape(0, 12, z, width, 48, 1, (u, v) => out(u, v + 12) <= k, weave(1));
  }
  art.shape(0, 12, 7, width, 48, rimZ - 7, (u, v) => out(u, v + 12) <= 0.84, null);
  art.shape(0, 12, 6, width, 48, 1, (u, v) => out(u, v + 12) <= 0.84, (x, y) => ((x >> 2) + (y >> 2)) % 2 ? dark
    : tone(straw, 0.6));
  art.shape(0, 12, rimZ, width, 48, 4, (u, v) => { const r = out(u, v + 12); return r <= 1 && r > 0.84; }, (x) =>
    ((x >> 2) % 2 ? tone(straw, 1.1) : tone(straw, 1.3)));
  art.softBox(cx - 13, COCOON_SEAT - 5, 7, 26, 5, 14, 2, (_x, _y, _z, _u, v) => tone(colour, v < 2 ? 0.9 : 1.1));
  return art.add(pillow(flower(CREAM.colour, first), edged(first), 14, 13), cx - 7, COCOON_SEAT, 8);
}

const TATAMI_SEAT = 6;
/** A straw mat, on it a legless chair that leans back with a round cushion, and a cup of tea beside it. */
function tatamiSeat(colour: Rgb): ArtGrid {
  const art = new ArtGrid(46, 26, 40), straw = rgb("#d6d684"), border = tone(MOSS.colour, 0.66), frame = OAK.colour;
  art.box(0, 0, 0, 46, 1, 40, (x, _y, z) => (x < 3 || x > 42 ? border : Math.floor(z / 5) % 2 ? straw : tone(straw, 0.9)));
  art.roundTop(5, 1, 12, 27, 2, 24, 6, tone(frame, 0.8));
  // The back leans far back and is padded with the same cloth as the seat.
  for (let v = 0; v < 24; v += 1) {
    const z = 13 - Math.round(v * 0.45), drawnIn = v > 21 ? 4 : v > 19 ? 2 : 0;
    art.box(5 + drawnIn, 1 + v, z, 27 - drawnIn * 2, 1, 3, frame);
    if (v > 4 && v < 20) art.box(9, 1 + v, z + 3, 19, 1, 1, (_x, _y, _z, u) =>
      (u < 2 || u > 16 ? tone(colour, 0.8) : tone(colour, 1.1)));
  }
  oval(oval(art, 18.5, 3, 24.5, 12.4, 10.4, 2, tone(colour, 0.76)), 18.5, 5, 24.5, 11.4, 9.4, 1, (x, _y, z) => {
    const out = Math.hypot((x + 0.5 - 18.5) / 11.4, (z + 0.5 - 24.5) / 9.4);
    return out < 0.18 ? CREAM.colour : out < 0.7 ? tone(colour, 1.2) : colour;
  });
  return art.roundTop(34, 1, 22, 9, 2, 12, 1, WALNUT.colour).add(mug(PAPER), 35, 3, 25);
}

/** A round rattan bowl on crossed canes, filled by one enormous cushion with seams like a flower. */
function papasanChair(colour: Rgb): ArtGrid {
  const width = 46, depth = 37, cx = width / 2, cz = 18, art = new ArtGrid(width, 24, depth), cane = HONEY.colour,
    [first] = accentsFor(colour);
  art.shape(0, 0, 10, width, 2, 27, (u, _v, t) => {
    const r = Math.hypot((u + 0.5 - cx) / 16, (t + 0.5 - 13.5) / 13);
    return r <= 1 && r > 0.8;
  }, cane);
  for (const [from, to] of [[-13, 1], [13, -1], [-4, -13], [4, 13]] as const) {
    art.bar(cx + from, 1, 34, cx + to, 9, 30, 2, tone(cane, 0.84)).bar(cx + from, 1, 13, cx + to, 9, 13, 2, tone(cane, 0.84));
  }
  const out = (x: number, z: number) => Math.hypot((x + 0.5 - cx) / 22.6, (z + 0.5 - cz) / 17.8);
  art.shape(0, 7, 0, width, 5, depth, (u, v, t) => out(u, t) <= 0.86 + v * 0.03, (x, y, z) =>
    (((x + z) >> 1) % 2 === (y > 9 ? 0 : 1) ? tone(cane, 1.12) : tone(cane, 0.86)));
  /** Flat to sit on; the rim is puffed up behind and at the sides, in one clear step each. */
  const cushionTop = (x: number, z: number) => (out(x, z) < 0.74 ? SEAT_HEIGHT : z < 9 ? 22 : z < 21 ? 18 : SEAT_HEIGHT);
  art.shape(0, 10, 0, width, 14, depth, (u, v, t) => {
    const soft = v + 10 >= cushionTop(u, t) - 1 && out(u, t) > 0.74 ? 0.05 : 0;
    return v + 10 < cushionTop(u, t) && out(u, t) <= 1 - soft;
  }, (x, y, z) => {
    const dx = x + 0.5 - cx, dz = (z + 0.5 - cz) * 1.27, far = Math.hypot(dx, dz);
    if (y >= SEAT_HEIGHT) return Math.abs(Math.sin(Math.atan2(dz, dx) * 4 + 0.4)) < 0.1 ? tone(colour, 0.84) : tone(colour, 1.14);
    if (far < 2.4) return first;
    return Math.abs(Math.sin(Math.atan2(dz, dx) * 4 + 0.4)) * far < 1.7 ? tone(colour, 0.8) : tone(colour, 1.1);
  });
  return art;
}

/** Checked footstool with a sewn rim. */
function footstool(colour: Rgb): ArtGrid {
  const art = new ArtGrid(30, SEAT_HEIGHT, 22), [first] = accentsFor(colour);
  cornerFeet(art, 2, 2, 26, 18, 5, WALNUT.colour);
  return art.softBox(0, 4, 0, 30, SEAT_HEIGHT - 4, 22, 3, (_x, _y, _z, u, v, t) => {
    if (v === 1 || v === 6) return first;
    if (v < 6) return u % 4 === 1 ? tone(colour, 0.84) : tone(colour, 0.96);
    const a = u % 6 < 3, b = t % 6 < 3;
    return a && b ? tone(colour, 0.86) : a || b ? tone(colour, 1.02) : tone(colour, 1.22);
  });
}

const CHAIR_WORDS = ["armchair", "chair", "seat", "เก้าอี้", "ที่นั่ง"] as const;
type ChairModel = Pick<ArtModelDef, "model" | "name" | "size"> & { words?: readonly string[]; seat?: number };
const chair = ({ words = [], seat = SEAT_HEIGHT, ...rest }: ChairModel, build: () => ArtGrid): Omit<ArtModelDef,
  "asset" | "finish"> =>
  ({ ...rest, category: "seating", search: [...CHAIR_WORDS, ...words], solid: true, seat, build: () => trimmed(build()) });

export const CHAIR_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      chair({ model: "armchair", name: { en: "Armchair", th: "เก้าอี้นวม" }, size: [36, 29, 31] }, () => armchair(colour)),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      chair(
        {
          model: "armchair-round",
          name: { en: "Round armchair", th: "เก้าอี้นวมทรงกลม" },
          size: [38, 28, 31],
          words: ["tub", "กลม"],
        },
        () => tubChair(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      chair(
        {
          model: "wing-chair",
          name: { en: "Wing chair", th: "เก้าอี้นวมพนักสูง" },
          size: [36, 45, 32],
          words: ["reading", "อ่านหนังสือ"],
        },
        () => wingChair(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      chair(
        { model: "egg-chair", name: { en: "Egg chair", th: "เก้าอี้ทรงไข่" }, size: [38, 52, 30], words: ["egg", "ไข่"] },
        () => eggChair(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      chair(
        {
          model: "rocking-chair",
          name: { en: "Rocking chair", th: "เก้าอี้โยก" },
          size: [32, 45, 46],
          words: ["rocking", "โยก"],
        },
        () => rockingChair(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      chair(
        {
          model: "pouf-knitted",
          name: { en: "Knitted pouf", th: "สตูลถักไหมพรม" },
          size: [30, SEAT_HEIGHT, 30],
          words: ["pouf", "knit", "ไหมพรม"],
        },
        () => knittedPouf(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      chair(
        {
          model: "beanbag",
          name: { en: "Beanbag", th: "เบาะเม็ดโฟม" },
          size: [38, 32, 27],
          words: ["bean", "บีนแบ็ก"],
          seat: BEANBAG_SEAT,
        },
        () => beanbag(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      chair(
        {
          model: "floor-cushion",
          name: { en: "Floor cushions", th: "เบาะรองนั่งพื้น" },
          size: [38, 8, 36],
          words: ["cushion", "เบาะ"],
          seat: CUSHION_SEAT,
        },
        () => floorCushions(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      chair(
        {
          model: "cocoon-chair",
          name: { en: "Hanging cocoon chair", th: "เก้าอี้รังนกแขวน" },
          size: [44, 77, 28],
          words: ["hanging", "swing", "ชิงช้า", "แขวน"],
          seat: COCOON_SEAT,
        },
        () => cocoonChair(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      chair(
        {
          model: "tatami-seat",
          name: { en: "Tatami seat with tea", th: "ที่นั่งเสื่อทาทามิกับชา" },
          size: [46, 25, 40],
          words: ["japanese", "zen", "ญี่ปุ่น", "เสื่อ"],
          seat: TATAMI_SEAT,
        },
        () => tatamiSeat(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      chair(
        {
          model: "papasan-chair",
          name: { en: "Rattan bowl chair", th: "เก้าอี้หวายทรงชาม" },
          size: [46, 22, 36],
          words: ["rattan", "papasan", "หวาย"],
        },
        () => papasanChair(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      chair(
        {
          model: "footstool",
          name: { en: "Footstool", th: "สตูลวางเท้า" },
          size: [30, SEAT_HEIGHT, 22],
          words: ["ottoman", "stool", "สตูล"],
        },
        () => footstool(colour),
      ),
  ),
];
