import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, HONEY, INK, LAMP_LIGHT, LEAVES, METAL, MOSS, MUSTARD, NAVY, OAK, PAPER, PLUM, ROSE, SLATE, TEAL,
  WALNUT, WHITEWOOD, WOODS, noise, rgb, tone, wood,
} from "../materials.js";
import { bookPile, pottedSprout } from "../smallThings.js";
import { bigTeapot, fruitBowl, wicker } from "./loungeKeepsakes.js";
import { cornerFeet, modulo, stripes, tartan, trimmed, type Surface } from "./loungeParts.js";
import { frontPicture, type Palette } from "./workParts.js";

// Shelves, cabinets and chests. What stands in them is chosen by a seed, so that two shelves side by side differ.

const BRASS = rgb("#f0c25a");
const BOOK_COLOURS = [CORAL, NAVY, MUSTARD, TEAL, PLUM, CREAM, MOSS, ROSE, SLATE].map((finish) => finish.colour);
const pick = <T>(list: readonly T[], chance: number): T => list[Math.floor(chance * list.length) % list.length]!;

/** The back of a standing book: bright, because it lies in the shade of the shelf, with at most one broad band. */
function spine(colour: Rgb, height: number, style: number): Surface {
  const bright = tone(colour, 1.16), band = style === 0 ? rgb("#ffe08a") : style === 1 ? PAPER : null;
  return (_x, _y, _z, u, v) => (u === 0 ? tone(colour, 0.72) : band && v > height - 6 && v < height - 3 ? band : bright);
}
function standingBook(art: ArtGrid, x: number, y: number, front: number, w: number, h: number, colour: Rgb, style: number): void {
  art.box(x, y, front - 7, w, h, 8, spine(colour, h, style));
}
/** A book that leans on its neighbour: every four cubes of height it moves one cube to the left. */
function leaningBook(art: ArtGrid, x: number, y: number, front: number, h: number, colour: Rgb): void {
  const slices = Math.ceil(h / 4), look = spine(colour, h, 0);
  for (let i = 0; i < slices; i += 1) {
    art.box(
      x + slices - 1 - i, y + i * 4, front - 7, 3, Math.min(4, h - i * 4), 8,
      (px, py, pz, u, v, t) => look(px, py, pz, u, v + i * 4, t),
    );
  }
}

type ShelfThing = { w: number; h: number; make: (art: ArtGrid, x: number, y: number, front: number) => void };
/** What stands between the books. `front` is the depth of the shelf's front edge. */
const THINGS: readonly ShelfThing[] = [
  { w: 9, h: 12, make: (art, x, y, front) => art.add(pottedSprout(CORAL.colour, 1), x, y, front - 9) },
  { w: 9, h: 11, make: (art, x, y, front) => art.add(pottedSprout(CREAM.colour, 0), x, y, front - 9) },
  { w: 10, h: 7, make: (art, x, y, front) => art.add(bookPile(2), x, y, front - 8) },
  {
    w: 11,
    h: 8,
    make: (art, x, y, front) =>
      art.box(x, y, front - 8, 11, 7, 9, wicker()).box(x, y + 7, front - 8, 11, 1, 9, tone(HONEY.colour, 1.16)),
  },
  {
    w: 9,
    h: 9,
    make: (art, x, y, front) =>
      art.box(x + 3, y, front - 5, 3, 2, 3, WALNUT.colour)
        .ball(x + 4.5, y + 5.5, front - 4, 4, 4, 4, (px, py, pz) =>
          (noise(px >> 1, py >> 1, pz >> 1, 4) > 0.52 ? LEAVES[1]! : rgb("#5aa9dd"))),
  },
  {
    w: 8,
    h: 10,
    make: (art, x, y, front) =>
      art.box(
        x, y, front - 3, 8, 10, 2,
        (_x, _y, _z, u, v, t) =>
          (t === 1 && u > 0 && u < 7 && v > 0 && v < 9
            ? (v < 4 ? LEAVES[1]! : (u - 5) ** 2 + (v - 7) ** 2 < 3 ? MUSTARD.colour : rgb("#ffcfae"))
            : HONEY.colour),
      ),
  },
  {
    w: 7,
    h: 10,
    make: (art, x, y, front) =>
      art.cylinder(x + 3.5, y, front - 4, 2.4, 3, TEAL.colour, 0, 3.4)
        .cylinder(x + 3.5, y + 3, front - 4, 3.4, 4, (_x, py) => (py % 2 ? PAPER : TEAL.colour), 0, 1.8)
        .cylinder(x + 3.5, y + 7, front - 4, 1.6, 3, TEAL.colour, 0, 2.4),
  },
];

/**
 * Fills one board from `x` on with books and things. Books stand in sets of one colour, each with a dark joint, so the
 * row stays calm.
 */
function fillBoard(art: ArtGrid, x: number, y: number, front: number, width: number, height: number, seed: number): void {
  const end = x + width;
  let at = x, sinceThing = 0, last = -1;
  for (let i = 0; at < end - 2; i += 1) {
    const chance = noise(at, seed, i), thing = pick(THINGS, noise(seed, i, at, 2));
    if (chance > 0.55 && sinceThing > 10 && at + thing.w < end && thing.h < height) {
      thing.make(art, at + 1, y, front);
      at += thing.w + 2;
      sinceThing = 0;
      continue;
    }
    let choice = Math.floor(noise(at, seed, i, 5) * BOOK_COLOURS.length) % BOOK_COLOURS.length;
    if (choice === last) choice = (choice + 1) % BOOK_COLOURS.length;
    last = choice;
    const h = height - 2 - Math.floor(noise(at, seed, 1) * 3) * 2, w = Math.min(end - at, 3 + Math.floor(noise(at, seed, 3) * 2));
    const style = Math.floor(noise(at, seed, 4) * 4), copies = 1 + Math.floor(noise(at, seed, 6) * 2.4);
    if (chance < 0.12 && sinceThing > 5 && at + 7 < end) {
      leaningBook(art, at, y, front, h - 1, BOOK_COLOURS[choice]!);
      at += 7; sinceThing += 7;
      continue;
    }
    for (let copy = 0; copy < copies && at + w <= end; copy += 1) {
      standingBook(art, at, y, front, w, h - (copy === 1 ? 1 : 0), BOOK_COLOURS[choice]!, style);
      at += w; sinceThing += w;
    }
  }
}

/** An open case: sides, back wall, a foot and boards at equal distances. Returns the height of each board. */
function shelfCase(art: ArtGrid, x: number, y: number, w: number, h: number, depth: number, rows: number, colour: Rgb): number[] {
  const inner = (h - 3) / rows, back = tone(colour, 0.6);
  art.box(x, y, 0, w, h, depth, wood(tone(colour, 0.94), 40, "y"))
    .box(x + 2, y + 3, 1, w - 4, h - 5, depth, null)
    .box(x + 2, y + 3, 0, w - 4, h - 5, 1, (px) => (modulo(px, 6) === 0 ? tone(back, 0.86) : back));
  const boards = Array.from({ length: rows }, (_, i) => y + 3 + Math.round(i * inner));
  boards.slice(1).forEach((board) => art.box(x + 1, board - 2, 1, w - 2, 2, depth - 1, wood(colour, 20)));
  return boards;
}

const SHELF_DEPTH = 14;
function bookshelf(colour: Rgb, w: number, h: number, rows: number, seed: number): ArtGrid {
  const art = new ArtGrid(w, h + 14, SHELF_DEPTH + 1);
  const boards = shelfCase(art, 0, 0, w, h, SHELF_DEPTH, rows, colour), room = Math.round((h - 3) / rows) - 2;
  boards.forEach((y, row) => fillBoard(art, 3, y, SHELF_DEPTH - 2, w - 6, room, seed * 10 + row));
  art.box(0, h - 2, 0, w, 2, SHELF_DEPTH + 1, wood(tone(colour, 1.04), 20)).box(0, 0, SHELF_DEPTH, w, 2, 1, tone(colour, 0.84));
  const tops = [
    () => art.add(pottedSprout(CREAM.colour, 1), 4, h, 3).add(bookPile(seed), w - 16, h, 3),
    () => art.add(pottedSprout(CORAL.colour, 0), w - 13, h, 3).box(4, h, 3, 13, 7, 9, wicker()),
    () => art.add(bookPile(seed + 1), 4, h, 3).add(pottedSprout(TEAL.colour, 1), w - 13, h, 3),
  ];
  tops[seed % tops.length]!();
  return art;
}

function lowBookshelf(colour: Rgb): ArtGrid {
  const w = 64, h = 31, art = new ArtGrid(w, h, SHELF_DEPTH + 2), boards = shelfCase(art, 0, 0, w, h, SHELF_DEPTH, 2, colour);
  boards.forEach((y, row) => {
    fillBoard(art, 3, y, SHELF_DEPTH - 2, 27, 12, 41 + row);
    fillBoard(art, 34, y, SHELF_DEPTH - 2, 27, 12, 57 + row);
  });
  return art.box(31, 2, 1, 2, h - 4, SHELF_DEPTH - 1, tone(colour, 0.94))
    .box(0, h - 2, 0, w, 2, SHELF_DEPTH + 2, wood(tone(colour, 1.04), 8));
}

/** Nine cubes with woven and felt boxes in some of them. */
function cubeShelf(colour: Rgb): ArtGrid {
  const cell = 16, w = cell * 3 + 2, h = w, art = new ArtGrid(w, h, SHELF_DEPTH + 1), dark = tone(colour, 0.62);
  art.box(0, 0, 0, w, h, SHELF_DEPTH, colour);
  const felt = (x: number, y: number, box: Rgb) =>
    art.box(
      x, y, 3, 14, 11, 12,
      (_x, _y, _z, u, v, t) =>
        (v === 10 ? tone(box, 1.2)
          : t === 11 && v > 5 && v < 8 && u > 4 && u < 9 ? INK
          : (u + v) % 5 === 0 ? tone(box, 0.9)
          : box),
    );
  const books = (x: number, y: number, seed: number) => fillBoard(art, x, y, 12, 14, 13, seed);
  const basket = (x: number, y: number) => {
    art.box(x, y, 3, 14, 10, 12, wicker()).box(x, y + 9, 3, 14, 1, 12, tone(HONEY.colour, 1.2));
  };
  // From the lower left to the upper right.
  const contents: readonly ((x: number, y: number) => void)[] = [
    (x, y) => felt(x, y, TEAL.colour),
    (x, y) => books(x, y, 71),
    basket,
    (x, y) => books(x, y, 83),
    basket,
    (x, y) => art.add(pottedSprout(CORAL.colour, 1), x + 2, y, 3),
    (x, y) => [11, 12].forEach((z) => frontPicture(art, TREASURES[0]!, TREASURE_COLOURS, x + 1, y, z)),
    (x, y) => felt(x, y, CORAL.colour),
    (x, y) => books(x, y, 92),
  ];
  contents.forEach((fill, i) => {
    const x = 2 + (i % 3) * cell, y = 2 + Math.floor(i / 3) * cell;
    art.box(x, y, 1, cell - 2, cell - 2, SHELF_DEPTH, null).box(x, y, 0, cell - 2, cell - 2, 1, dark);
    fill(x, y);
  });
  return art.box(0, h - 2, 0, w, 2, SHELF_DEPTH + 1, wood(tone(colour, 1.06), 8));
}

/** Two slanted posts and four steps that get narrower toward the top. */
function ladderShelf(colour: Rgb): ArtGrid {
  const w = 38;
  const h = 70;
  const depth = 24;
  const art = new ArtGrid(w, h, depth);
  const dark = tone(colour, 0.84);
  const steps = [[8, 21], [24, 16], [40, 12], [54, 9]] as const;
  for (const x of [0, w - 3]) art.bar(x + 1, 0, 21, x + 1, h - 3, 3, 3, dark).box(x, 0, 0, 3, h - 4, 2, tone(dark, 0.9));
  for (const [y, d] of steps) {
    art.box(1, y - 2, 1, w - 2, 2, d, wood(colour, 6)).box(1, y - 1, d, w - 2, 1, 1, tone(colour, 1.12));
  }
  const [one, two, three, four] = steps;
  art.box(5, one[0], 6, 15, 8, 13, wicker())
    .box(6, one[0] + 7, 7, 13, 2, 11, tartan(CORAL.colour, tone(CORAL.colour, 1.22), PAPER, 5)(1, 1))
    .add(pottedSprout(TEAL.colour, 1), 24, one[0], 9);
  for (let i = 0; i < 5; i += 1) {
    standingBook(art, 5 + i * 3, two[0], 12, 3, 9 + ((i * 3) % 4), BOOK_COLOURS[(i * 2) % 9]!, i % 4);
  }
  art.add(photoFrameSmall(), 23, two[0], 7);
  art.add(bookPile(4), 5, three[0], 3).add(pottedSprout(CREAM.colour, 0), 22, three[0], 3);
  // A plant on the top step whose long shoots hang down.
  art.cylinder(12, four[0], 5.5, 3.4, 5, MUSTARD.colour, 0, 4)
    .softBox(7, four[0] + 4, 1, 11, 5, 9, 2, (x, y, z) => LEAVES[modulo((x >> 1) + (y >> 1) + (z >> 1), 3)]!);
  for (const [x, length] of [[6, 13], [9, 8], [16, 17]] as const) {
    for (let v = 0; v < length; v += 3) art.box(x + (v % 2), four[0] + 5 - v, 10, 2, 3, 1, LEAVES[v % 3]!);
  }
  return art.box(24, four[0], 3, 8, 6, 6, (_x, _y, _z, u, v) => (v === 3 || u === 4 ? PAPER : ROSE.colour));
}
const photoFrameSmall = () =>
  new ArtGrid(10, 11, 4)
    .box(0, 0, 1, 10, 11, 2, (_x, _y, _z, u, v, t) =>
      (t === 1 && u > 0 && u < 9 && v > 0 && v < 10
        ? (Math.abs(u - 4.5) < 2 && v > 3 && v < 8 ? rgb("#ffd9ba") : v < 4 ? CORAL.colour : rgb("#bfe3f2"))
        : WALNUT.colour))
    .box(4, 0, 0, 2, 6, 1, WALNUT.colour);

/** Three tall bays under a cornice, with a ladder on a rail. */
function libraryShelf(colour: Rgb): ArtGrid {
  const w = 104;
  const h = 80;
  const depth = 26;
  const art = new ArtGrid(w, h + 1, depth);
  const bay = 34;
  const dark = tone(colour, 0.8);
  const light = tone(colour, 1.12);
  for (let i = 0; i < 3; i += 1) {
    const x = 1 + i * bay, boards = shelfCase(art, x, 14, bay, h - 18, SHELF_DEPTH, 4, colour);
    boards.forEach((y, row) => fillBoard(art, x + 3, y, SHELF_DEPTH - 2, bay - 6, 13, 120 + i * 17 + row));
    // Closed cupboards below, a rounded corner board above.
    art.box(x, 2, 0, bay, 12, SHELF_DEPTH + 1, colour)
      .box(x + 3, 4, SHELF_DEPTH + 1, bay / 2 - 4, 8, 1, light)
      .box(x + bay / 2 + 1, 4, SHELF_DEPTH + 1, bay / 2 - 4, 8, 1, light);
    art.box(x + bay / 2 - 3, 7, SHELF_DEPTH + 2, 2, 2, 1, BRASS).box(x + bay / 2 + 1, 7, SHELF_DEPTH + 2, 2, 2, 1, BRASS);
    for (const side of [2, bay - 6]) {
      art.box(x + side, h - 9, SHELF_DEPTH - 1, 4, 3, 1, colour)
        .box(x + side + (side === 2 ? 0 : 2), h - 11, SHELF_DEPTH - 1, 2, 2, 1, colour);
    }
  }
  art.box(0, 0, 0, w, 2, SHELF_DEPTH + 2, dark).box(0, 13, 0, w, 2, SHELF_DEPTH + 3, wood(light, 20));
  art.box(0, h - 5, 0, w, 3, SHELF_DEPTH + 1, colour).box(0, h - 2, 0, w, 3, SHELF_DEPTH + 3, wood(light, 20));
  for (let x = 2; x < w - 2; x += 6) art.box(x, h - 4, SHELF_DEPTH + 1, 3, 2, 1, light);
  // The rail and the ladder that rolls along it.
  art.box(1, h - 12, SHELF_DEPTH + 1, w - 2, 1, 1, BRASS);
  for (const x of [72, 87]) {
    art.bar(x, 0, depth - 2, x, h - 11, SHELF_DEPTH + 3, 3, OAK.colour).box(x - 1, 0, depth - 4, 3, 2, 4, INK);
  }
  for (let y = 7; y < h - 14; y += 9) {
    art.box(73, y, Math.round(depth - 3 - (y / (h - 11)) * 8), 13, 2, 3, tone(OAK.colour, 1.12));
  }
  return art;
}

const COVERS = [
  { ground: "#e5574f", ink: "#fff3d6", mark: "#3b2a3f",
    rows: [
      "...kkkkk...", "..kkkkkkk..", "..kwwwwwk..", "..wkwwwkw..", "..wwwwwww..", "...wwwww...", ".wwwwwwwww.",
    ] },
  { ground: "#2f9a8f", ink: "#ffd75e", mark: "#fff3d6",
    rows: [
      "...www.....", ".wwwwwww...", "wwwwwwwww.w", "wwwwwwwwwww", "wwwwwwwww.w", ".wwwwwww...", "...........",
    ] },
  { ground: "#f2b134", ink: "#d83a2e", mark: "#d83a2e",
    rows: [
      ".www...www.", "wwwww.wwwww", "wwwwwwwwwww", ".wwwwwwwww.", "..wwwwwww..", "....www....", "...........",
    ] },
  { ground: "#3f5fa8", ink: "#fff3d6", mark: "#7fd06a",
    rows: [
      "......ww...", ".....wwww..", "..k.wwwwww.", ".kkkwwwwwww", "kkkkkkwwwww", "kkkkkkkkkkk", "kkkkkkkkkkk",
    ] },
  { ground: "#7a4fa3", ink: "#ffd75e", mark: "#ffd75e",
    rows: [
      "....www....", "....www....", "wwwwwwwwwww", "..wwwwwww..", "..wwwwwww..", ".www...www.", "...........",
    ] },
  { ground: "#f3e3c4", ink: "#8a4a2f", mark: "#d98a4a",
    rows: [
      ".k..k..k...", "..k..k..k..", "wwwwwwwww..", "wwwwwwwwwww", "wwwwwwwww.w", "wwwwwwwwwww", ".wwwwwww...",
    ] },
] as const;
/** Magazine rack like a stair: three steps, two big magazines on each, every cover with one large picture. */
function magazineRack(colour: Rgb): ArtGrid {
  const w = 42, depth = 24, step = 15, art = new ArtGrid(w, 52, depth), dark = tone(colour, 0.7);
  for (const x of [0, w - 3]) art.shape(x, 0, 0, 3, 50, depth, (_u, v, t) => t < 24 - Math.max(0, v - 14) * 0.52,
    tone(colour, 1.05));
  for (let tier = 0; tier < 3; tier += 1) {
    const y = 3 + tier * step, z = 19 - tier * 7;
    art.box(3, tier === 0 ? 0 : y - step + 2, 0, w - 6, tier === 0 ? y : step, z + 1, dark);
    art.box(3, y, z - 1, w - 6, 2, 5, wood(tone(colour, 1.1), 9)).box(3, y + 2, z + 3, w - 6, 1, 1, tone(colour, 1.25));
    art.box(3, y + 2, z - 5, w - 6, 15, 2, dark);
    for (const side of [0, 1]) magazine(art, COVERS[tier * 2 + side]!, side ? 22 : 5, y + 2, z);
  }
  return art;
}
/** One upright magazine: a name in a broad line on top, one picture below. */
function magazine(art: ArtGrid, { ground, ink, mark, rows }: (typeof COVERS)[number], x: number, y: number, z: number): void {
  art.box(x, y, z - 1, 15, 16, 2, rgb(ground)).box(x + 2, y + 13, z, 11, 2, 1, rgb(ink));
  frontPicture(art, rows, { w: rgb(ink), k: rgb(mark) }, x + 2, y + 2, z);
}

/** Records below, the player turning above, an armchair away from perfect. */
const RECORD_TOP = 29;
function recordCabinet(colour: Rgb): ArtGrid {
  const w = 66, depth = 23, art = new ArtGrid(w, RECORD_TOP + 14, depth), dark = tone(colour, 0.6);
  cornerFeet(art, 3, 3, w - 6, depth - 6, 6, tone(colour, 0.76));
  art.box(0, 6, 0, w, RECORD_TOP - 6, depth - 1, wood(tone(colour, 0.94), 40, "x"));
  for (const [x, width] of [[3, 27], [32, 13]] as const) {
    art.box(x, 9, 2, width, RECORD_TOP - 12, depth, null).box(x, 9, 1, width, RECORD_TOP - 12, 1, dark);
  }
  // Sleeves stand close together; three of them lean out to be read.
  for (let i = 0; i < 13; i += 1) {
    art.box(
      3 + i * 2, 9, 5 + (i % 4 === 1 ? 2 : 0), 2, 15, 14,
      (_x, _y, _z, _u, v) => (v === 11 ? PAPER : tone(BOOK_COLOURS[(i * 4 + 1) % 9]!, i % 2 ? 1 : 0.9)),
    );
  }
  art.box(
    33, 9, 14, 11, 12, 2,
    (_x, _y, _z, u, v) => {
      const r = Math.hypot(u - 5, (v - 5.5) * 0.9);
      return r < 1.6 ? CORAL.colour : r < 4.6 ? INK : MUSTARD.colour;
    },
  )
    .box(35, 9, 9, 10, 13, 2, TEAL.colour);
  // Loudspeaker behind cloth on the right.
  art.box(
    48, 9, depth - 2, 15, 17, 1,
    (_x, _y, _z, u, v) => {
      const r = Math.hypot(u - 7, (v - 8) * 0.8);
      return r < 1.8 ? BRASS
        : r < 5.4 ? (r > 3.4 && r < 4.4 ? tone(INK, 1.3) : INK)
        : u === 0 || u === 14 || v === 0 || v === 16 ? tone(HONEY.colour, 0.8)
        : (u + v) % 2 ? tone(HONEY.colour, 0.9)
        : tone(HONEY.colour, 1.1);
    },
  );
  art.box(0, RECORD_TOP - 2, 0, w, 2, depth, wood(tone(colour, 1.06), 8));
  // The player with its lid open.
  art.box(4, RECORD_TOP, 2, 28, 4, 18, CORAL.colour)
    .box(4, RECORD_TOP + 3, 2, 28, 1, 18, tone(CREAM.colour, 0.98))
    .box(5, RECORD_TOP + 4, 1, 26, 10, 1, (_x, _y, _z, u, v) =>
      (u === 0 || u === 25 || v === 9 ? METAL : modulo(u + v, 11) < 2 ? PAPER : rgb("#bfe6ea")));
  art.cylinder(
    14, RECORD_TOP + 4, 11, 8, 1,
    (x, _y, z) => {
      const r = Math.hypot(x + 0.5 - 14, z + 0.5 - 11);
      return r < 1 ? PAPER : r < 3 ? MUSTARD.colour : Math.floor(r) % 2 ? INK : tone(INK, 1.14);
    },
  );
  art.cylinder(27, RECORD_TOP + 4, 6, 2, 1, METAL)
    .bar(27, RECORD_TOP + 5, 6, 26, RECORD_TOP + 5, 13, 1, METAL)
    .bar(26, RECORD_TOP + 5, 13, 20, RECORD_TOP + 5, 15, 1, METAL);
  return art.box(25, RECORD_TOP + 4, 17, 2, 1, 2, CORAL.colour, ART_EFFECT.blink).box(28, RECORD_TOP + 4, 17, 2, 1, 2, INK);
}

const SIDEBOARD_TOP = 28;
/** Long low cupboard: two doors, three drawers between them, a bowl of big apples and a white teapot on top. */
function sideboard(colour: Rgb): ArtGrid {
  const w = 76, depth = 21, art = new ArtGrid(w, SIDEBOARD_TOP + 16, depth), front = depth - 2, dark = tone(colour, 0.7);
  for (const x of [4, w - 8]) for (const z of [2, depth - 6]) art.box(x, 0, z, 4, 7, 4, dark);
  art.box(0, 6, 0, w, SIDEBOARD_TOP - 6, depth - 1, wood(tone(colour, 0.96), 40, "x"));
  for (const x of [2, 52]) {
    art.box(x, 8, front, 22, 17, 1, (_x, _y, _z, u, v) =>
      (u === 0 || u === 21 || v === 0 || v === 16 ? dark : tone(colour, 1.16)));
    art.box(x === 2 ? 18 : 55, 14, front + 1, 3, 5, 1, BRASS);
  }
  for (let i = 0; i < 2; i += 1) {
    art.box(26, 8 + i * 9, front, 24, 8, 1, (_x, _y, _z, u, v) => (u === 0 || u === 23 || v === 0 ? dark : tone(colour, 1.1)))
      .box(34, 12 + i * 9, front + 1, 8, 2, 1, BRASS);
  }
  art.box(0, SIDEBOARD_TOP - 2, 0, w, 2, depth, wood(tone(colour, 1.06), 8));
  return art.add(bigTeapot(TEAL.colour, SIDEBOARD_TOP), 4, SIDEBOARD_TOP, 9)
    .add(fruitBowl(CREAM.colour, rgb("#e0443c")), 24, SIDEBOARD_TOP, 4);
}

/** Cabinet behind glass with six treasures in two columns; each one stands at the front edge before a dark wall. */
function displayCabinet(colour: Rgb): ArtGrid {
  const w = 46, h = 68, depth = 18, front = depth - 2, step = 17, art = new ArtGrid(w, h + 14, depth), back = tone(colour, 0.42);
  art.box(0, 0, 0, w, h, front, wood(tone(colour, 0.94), 40, "y")).box(3, 14, front - 5, w - 6, h - 18, 6, null)
    .box(3, 14, front - 6, w - 6, h - 18, 1, back);
  art.box(0, h - 2, 0, w, 2, depth, wood(tone(colour, 1.08), 8)).box(0, h - 2, depth - 1, w, 2, 1, tone(colour, 1.25));
  for (const x of [2, 24]) art.box(x, 3, front, 20, 9, 1, tone(colour, 1.12))
    .box(x === 2 ? 18 : 26, 6, front + 1, 2, 3, 1, BRASS);
  TREASURES.forEach((rows, i) => {
    const x = i % 2 ? 25 : 5, y = 14 + Math.floor(i / 2) * step, wide = Math.max(...rows.map((row) => row.length));
    for (const z of [front - 3, front - 2]) frontPicture(art, rows, TREASURE_COLOURS, x + Math.floor((16 - wide) / 2), y, z);
  });
  // Boards with a bright front edge, and a strip of light below each of them.
  for (let shelf = 0; shelf < 3; shelf += 1) {
    if (shelf > 0) art.box(3, 12 + shelf * step, front - 5, w - 6, 2, 6, tone(colour, 1.4));
    art.box(4, 11 + (shelf + 1) * step, front - 5, w - 8, 1, 1, LAMP_LIGHT, ART_EFFECT.glow);
  }
  // The door frame; the panes themselves are so clean that nobody sees them.
  art.box(3, 14, front, w - 6, h - 18, 1, (_x, _y, _z, u, v) => (u < 2 || u > w - 9 || v < 1 || v > h - 21 || u === 19
    || u === 20 ? tone(colour, 1.08) : null));
  art.box(19, 38, depth - 1, 2, 5, 1, BRASS).box(25, 38, depth - 1, 2, 5, 1, BRASS);
  return art.add(pottedSprout(CORAL.colour, 1), 5, h, 4).box(26, h, 5, 14, 7, 9, tone(TEAL.colour, 1.1))
    .box(25, h + 6, 4, 16, 3, 11, tone(TEAL.colour, 1.3));
}
const TREASURE_COLOURS: Palette = {
  s: rgb("#dfe6f7"), r: rgb("#ff6f61"), k: rgb("#3a2c52"), b: rgb("#4f8df0"), y: rgb("#ffd23f"), l: rgb("#fff2b0"),
    t: rgb("#39cdb6"), g: rgb("#8ee06a"),
  w: rgb("#ffffff"), o: rgb("#ff9a3c"), p: rgb("#b07cf5"), c: rgb("#ff9fc6"), h: rgb("#c98a55"),
};
/** From the lower left to the upper right: robot, dinosaur, rocket, crystals, cup and duck. */
const TREASURES: readonly (readonly string[])[] = [
  [
    "     y     ", "  sssssss  ", "  srrsrrs  ", "  sssssss  ", "    kkk    ", "ttbbbbbbbtt", "t bbyyrbb t",
    "t bbbbbbb t", "  bb   bb  ", "  kk   kk  ",
  ],
  [
    "        ggggg  ", "        gkggggg", "        ggggggg", "       oggg    ", "g    oggggg    ", "gg  oggggggg   ",
    " ggggglllgg    ", "  ggglllggg    ", "   gg   gg     ", "   gg   gg     ",
  ],
  [
    "    r    ", "   rrr   ", "   www   ", "  wwwww  ", "  wbbbw  ", "  wbbbw  ", "  wwwww  ", " rwwwwwr ",
    "rrwwwwwrr", "r  ooo  r",
  ],
  [
    "     p     ", "    ppl    ", "    ppl    ", " c  ppl    ", " cc ppl  t ", " cc ppl tt ", " cc ppl tt ",
    " cc ppl tt ", "hhhhhhhhhhh", "hhhhhhhhhhh",
  ],
  [
    "  yyyyyyy  ", "yyylyyyyyyy", "y ylyyyyy y", "yyylyyyyyyy", "   yyyyy   ", "    yyy    ", "     y     ",
    "    yyy    ", "  hhhhhhh  ", "  hhhhhhh  ",
  ],
  [
    "      yyyy  ", "      ykyy  ", "      yyyooo", "      yyyoo ", "y    yyyy   ", "yyyyyyyyyy  ", "yylllyyyyy  ",
    "yyyllyyyyy  ", " yyyyyyyy   ",
  ],
];

/** Every drawer has its own colour, one sock could not be tidied away. */
const DRAWERS_TOP = 36;
function chestOfDrawers(colour: Rgb): ArtGrid {
  const w = 52;
  const depth = 26;
  const art = new ArtGrid(w, DRAWERS_TOP + 1, depth);
  const front = depth - 5;
  const tints = [TEAL, CORAL, PLUM, MUSTARD, ROSE, NAVY].map((f) => f.colour);
  cornerFeet(art, 2, 3, w - 4, depth - 9, 5, tone(colour, 0.76));
  art.box(0, 4, 1, w, DRAWERS_TOP - 4, depth - 5, wood(tone(colour, 0.92), 40, "y"));
  for (let i = 0; i < 6; i += 1) {
    const x = 2 + (i % 2) * 24.5, y = 6 + Math.floor(i / 2) * 10, tint = tints[i]!, out = i === 3 ? 2 : 0;
    art.box(
      Math.round(x), y, front - 1, 23, 9, 2 + out,
      (_x, _y, _z, u, v) => (v === 0 || u === 0 || u === 22 ? tone(tint, 0.84) : v === 8 ? tone(tint, 1.18) : tint),
    );
    art.box(Math.round(x) + 9, y + 3, front + 1 + out, 5, 2, 1, i % 2 ? WHITEWOOD.colour : BRASS);
  }
  art.box(31, 18, front + 3, 5, 7, 1, (_x, _y, _z, _u, v) => (v % 3 === 0 ? CORAL.colour : PAPER))
    .box(35, 18, front + 3, 3, 3, 1, CORAL.colour);
  return art.box(0, DRAWERS_TOP - 2, 0, w, 2, depth - 3, wood(tone(colour, 1.06), 8))
    .box(8, DRAWERS_TOP, 4, 36, 1, 14, (_x, _y, _z, u, _v, t) =>
      (u === 0 || u === 35 ? (t % 2 ? PAPER : null)
        : t === 2 || t === 11 ? CORAL.colour
        : (u + t) % 6 === 0 ? tone(CREAM.colour, 0.86)
        : CREAM.colour));
}

/** One door with a mirror, the other half open to the clothes. */
function wardrobe(colour: Rgb): ArtGrid {
  const w = 62, h = 74, depth = 27, art = new ArtGrid(w, h + 11, depth), body = depth - 5;
  art.box(0, 3, 0, w, h - 5, body, wood(tone(colour, 0.94), 9, "y")).box(1, 0, 1, w - 2, 3, body - 1, tone(colour, 0.7));
  art.box(31, 19, 2, 28, h - 24, body, null)
    .box(31, 19, 1, 28, h - 24, 1, tone(colour, 0.6))
    .box(31, h - 10, 11, 28, 2, 2, METAL);
  const clothes = [CORAL, NAVY, CREAM, MUSTARD, TEAL, ROSE, PLUM].map((f) => f.colour);
  clothes.forEach((tint, i) => {
    const length = 26 + ((i * 7) % 11), x = 31 + i * 4;
    art.box(
      x, h - 10 - length, 5, 4, length - 2, 14,
      (_x, _y, _z, u, v) =>
        (v > length - 6 && u === 0 ? null : i % 3 === 1 && v % 4 < 2 ? tone(tint, 1.24) : u === 3 ? tone(tint, 0.82) : tint),
    )
      .box(x + 1, h - 12, 11, 1, 2, 1, METAL);
  });
  art.box(32, 19, 6, 11, 4, 12, WALNUT.colour).box(45, 19, 8, 5, 4, 10, CORAL.colour).box(52, 19, 8, 5, 4, 10, CORAL.colour);
  // The door with the mirror.
  art.box(
    2, 6, body, 28, h - 12, 1,
    (_x, _y, _z, u, v) =>
      (u > 5 && u < 22 && v > 14 && v < 55 ? (modulo(u - v, 23) < 3 ? PAPER : modulo(u - v, 23) === 5 ? PAPER : rgb("#bfe6f0"))
        : (u === 5 || u === 22) && v > 13 && v < 56 ? tone(colour, 0.76)
        : u === 0 || u === 27 ? tone(colour, 0.84)
        : tone(colour, 1.06)),
  );
  art.box(27, 34, body + 1, 2, 5, 1, BRASS).box(31, 5, body, 28, 12, 1, tone(colour, 1.08)).box(41, 10, body + 1, 8, 2, 1, BRASS);
  // The open door seen from its edge.
  art.box(w - 3, 18, body, 2, h - 23, 5, tone(colour, 1.06)).box(0, h - 3, 0, w, 3, body + 1, wood(tone(colour, 1.06), 9));
  art.cylinder(
    15, h, 10, 9, 8,
    (x, y, z) =>
      (y === h + 6 ? tone(ROSE.colour, 0.8) : y > h + 6 ? tone(ROSE.colour, 1.1) : stripes(ROSE.colour, PAPER, 3)(x + z, y)),
  );
  return art.box(
    36, h, 4, 20, 9, 14,
    (_x, _y, _z, u, v) => (u === 5 || u === 14 ? WALNUT.colour : v === 6 ? tone(MOSS.colour, 0.76) : MOSS.colour),
  )
    .box(43, h + 4, 18, 6, 2, 1, BRASS);
}

/** What is on: a balloon over the hills in the evening. */
export const eveningShow = (w: number, h: number): ArtPaint => (_x, _y, _z, u, v) => {
  const q = v / h, sky = q > 0.72 ? rgb("#6f7fe0") : q > 0.5 ? rgb("#b48ae6") : q > 0.34 ? rgb("#ff9fb0") : rgb("#ffcf8a");
  const bx = u - w * 0.68, by = v - h * 0.68;
  if (bx * bx + by * by < h * h * 0.034) return Math.floor((bx + 20) / 2) % 2 ? rgb("#ff6f61") : rgb("#fff3d6");
  if (Math.abs(bx) < 1.6 && by < -h * 0.22 && by > -h * 0.34) return rgb("#8a5a3c");
  if ((u - w * 0.24) ** 2 + (v - h * 0.4) ** 2 < h * h * 0.022) return rgb("#fff0a8");
  if (v < h * 0.2 + Math.sin(u / 5) * 1.8) return rgb("#3b7f78");
  if (v < h * 0.33 + Math.sin(u / 7 + 2) * 2.4) return rgb("#5fb48c");
  return v > h * 0.8 && (u * 7 + v * 3) % 23 === 0 ? rgb("#ffffff") : sky;
};

function tvStand(colour: Rgb): ArtGrid {
  const w = 84, depth = 23, top = 17, art = new ArtGrid(w, top + 43, depth), front = depth - 2;
  cornerFeet(art, 4, 3, w - 8, depth - 6, 4, tone(colour, 0.76));
  art.box(0, 4, 0, w, top - 4, depth - 1, wood(tone(colour, 0.94), 40))
    .box(28, 6, 3, 28, top - 9, depth, null)
    .box(28, 6, 2, 28, top - 9, 1, tone(colour, 0.6));
  for (const x of [2, 58]) {
    art.box(x, 6, front, 24, 9, 1, (_x, _y, _z, u) => (u % 3 === 0 ? tone(colour, 0.76) : tone(colour, 1.1)))
      .box(x === 2 ? 23 : 59, 9, front + 1, 2, 3, 1, BRASS);
  }
  // Game console with two pads.
  art.box(30, 6, 8, 12, 4, 10, PAPER).box(31, 8, 18, 2, 1, 1, rgb("#7ff0b8"), ART_EFFECT.blink).box(36, 8, 18, 5, 1, 1, INK);
  art.box(
    45, 6, 12, 8, 3, 6,
    (_x, _y, _z, u, v) => (v === 2 && u === 1 ? INK : v === 2 && u === 6 ? MUSTARD.colour : CORAL.colour),
  );
  art.box(0, top - 2, 0, w, 2, depth, wood(tone(colour, 1.06), 8));
  art.roundTop(28, top, 5, 28, 1, 13, 3, INK).box(39, top + 1, 9, 6, 3, 3, INK);
  const tvWidth = 66, tvHeight = 39, x = 9;
  art.softBox(x, top + 4, 8, tvWidth, tvHeight, 5, 1, INK)
    .box(x + 12, top + 10, 6, tvWidth - 24, 22, 2, (_x, _y, _z, u, v) =>
      (v % 3 === 0 && u % 4 > 0 ? rgb("#1d1828") : tone(INK, 1.1)));
  art.box(x + 2, top + 6, 13, tvWidth - 4, tvHeight - 4, 1, eveningShow(tvWidth - 4, tvHeight - 4), ART_EFFECT.glow)
    .box(x + 60, top + 5, 13, 2, 1, 1, CORAL.colour, ART_EFFECT.blink);
  // Remote control and a small plant beside the screen.
  art.box(17, top, 17, 3, 1, 5, (_x, _y, _z, u, _v, t) => (t === 0 ? CORAL.colour : u === 1 ? METAL : INK));
  return art.add(pottedSprout(CORAL.colour, 1), 75, top, 12);
}

const STORAGE_WORDS = ["shelf", "storage", "ชั้นวาง", "ตู้"] as const;
type StorageModel = Pick<ArtModelDef, "model" | "name" | "size" | "top" | "light"> & { words?: readonly string[] };
const storage = ({ words = [], ...rest }: StorageModel, build: () => ArtGrid): Omit<ArtModelDef, "asset" | "finish"> =>
  ({ ...rest, category: "storage", search: [...STORAGE_WORDS, ...words], solid: true, build: () => trimmed(build()) });
const BOOK_WORDS = ["books", "bookcase", "หนังสือ", "ชั้นหนังสือ"] as const;
const CHEST_TONES = WOODS satisfies readonly ArtFinish[];

export const SHELF_MODELS: readonly ArtModelDef[] = [
  ...[1, 2].flatMap((seed) =>
    inFinishes(
      WOODS,
      ({ colour }) =>
        storage(
          {
            model: `bookshelf-wide-${seed}`,
            name: { en: `Wide bookshelf ${seed}`, th: `ชั้นหนังสือกว้าง ${seed}` },
            words: BOOK_WORDS,
            size: [62, 75, 15],
          },
          () => bookshelf(colour, 62, 64, 3, seed),
        ),
    )),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      storage(
        { model: "bookshelf-narrow-1", name: { en: "Narrow bookshelf", th: "ชั้นหนังสือแคบ" }, words: BOOK_WORDS,
          size: [34, 89, 15] },
        () => bookshelf(colour, 34, 78, 4, 4),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      storage(
        {
          model: "bookshelf-low",
          name: { en: "Low bookshelf", th: "ชั้นหนังสือเตี้ย" },
          words: BOOK_WORDS,
          size: [64, 31, SHELF_DEPTH + 2],
          top: 31,
        },
        () => lowBookshelf(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      storage(
        {
          model: "shelf-cubes",
          name: { en: "Cube shelf with baskets", th: "ชั้นช่องสี่เหลี่ยมพร้อมตะกร้า" },
          words: ["baskets", "ตะกร้า"],
          size: [50, 50, SHELF_DEPTH + 1],
          top: 50,
        },
        () => cubeShelf(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      storage(
        {
          model: "shelf-ladder",
          name: { en: "Ladder shelf", th: "ชั้นวางทรงบันได" },
          words: ["plants", "บันได"],
          size: [38, 70, 23],
        },
        () => ladderShelf(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      storage(
        {
          model: "shelf-library",
          name: { en: "Library wall with ladder", th: "ชั้นหนังสือห้องสมุดพร้อมบันได" },
          words: [...BOOK_WORDS, "library", "ห้องสมุด"],
          size: [104, 81, 26],
        },
        () => libraryShelf(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      storage(
        {
          model: "magazine-rack",
          name: { en: "Magazine rack", th: "ชั้นวางนิตยสาร" },
          words: ["magazines", "newspaper", "นิตยสาร"],
          size: [42, 51, 24],
        },
        () => magazineRack(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      storage(
        {
          model: "record-cabinet",
          name: { en: "Record cabinet with player", th: "ตู้แผ่นเสียงพร้อมเครื่องเล่น" },
          words: ["vinyl", "music", "แผ่นเสียง", "ดนตรี"],
          size: [66, RECORD_TOP + 14, 23],
          top: RECORD_TOP,
        },
        () => recordCabinet(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      storage(
        {
          model: "sideboard",
          name: { en: "Sideboard", th: "ตู้เตี้ยข้างผนัง" },
          words: ["cupboard", "buffet", "ตู้เก็บของ"],
          size: [76, 44, 21],
          top: SIDEBOARD_TOP,
        },
        () => sideboard(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      storage(
        {
          model: "display-cabinet",
          name: { en: "Display cabinet with figures", th: "ตู้โชว์ของสะสม" },
          words: ["toys", "trophy", "glass", "ของเล่น", "ถ้วยรางวัล"],
          size: [46, 79, 18],
          light: { radiusM: 1.2, colour: LAMP_LIGHT },
        },
        () => displayCabinet(colour),
      ),
  ),
  ...inFinishes(
    CHEST_TONES,
    ({ colour }) =>
      storage(
        {
          model: "chest-of-drawers",
          name: { en: "Chest of drawers", th: "ตู้ลิ้นชัก" },
          words: ["drawers", "clothes", "ลิ้นชัก", "เสื้อผ้า"],
          size: [52, 37, 25],
          top: DRAWERS_TOP,
        },
        () => chestOfDrawers(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      storage(
        {
          model: "wardrobe",
          name: { en: "Wardrobe", th: "ตู้เสื้อผ้า" },
          words: ["clothes", "mirror", "เสื้อผ้า", "กระจก"],
          size: [62, 83, 27],
        },
        () => wardrobe(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      storage(
        {
          model: "tv-stand",
          name: { en: "TV on a low cabinet", th: "ทีวีบนตู้วางทีวี" },
          words: ["television", "screen", "game", "โทรทัศน์", "เกม"],
          size: [84, 60, 23],
          light: { radiusM: 1.6, colour: rgb("#c8b8ff") },
        },
        () => tvStand(colour),
      ),
  ),
];
