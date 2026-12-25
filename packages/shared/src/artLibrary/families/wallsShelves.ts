import type { Rgb } from "../../voxelArt/artColour.js";
import { ArtGrid } from "../../voxelArt/artGrid.js";
import { inFinishes, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import {
  CORAL, CREAM, INK, METAL, MUSTARD, NAVY, PAPER, PLUM, ROSE, TEAL, WOODS, cloth, foliage, rgb, tone, wood,
} from "../materials.js";
import { bookPile, mug, pottedSprout } from "../smallThings.js";
import { BRASS, GOLD, LEAF_DARK, LEAF_LIGHT, LEAF_MID, LEAF_PALE, SOIL, STEEL, WHITE, leafy, wallGrid } from "./wallsCommon.js";

// Shelves, planters, hooks and what stands or hangs on them.

// ---- things for the shelves

/** Upright books; the last one leans against its neighbours. */
function bookRow(count: number, seed: number): ArtGrid {
  const covers = [CORAL, NAVY, MUSTARD, TEAL, PLUM, ROSE].map((f) => f.colour),
    row = new ArtGrid(count * 3 + 7, 14, 7);
  for (let i = 0; i < count; i += 1) {
    const colour = covers[(i * 5 + seed) % covers.length]!,
      tall = 10 + ((i * 7 + seed) % 4);
    row.box(i * 3, 0, i % 2, 3, tall, 6, (_x, y, _z, u) =>
      y === tall - 3 || y === 2 ? tone(colour, 1.3) : u === 2 ? tone(colour, 0.86) : colour,
    );
  }
  const last = covers[(count * 5 + seed) % covers.length]!;
  for (let y = 0; y < 11; y += 1) row.box(count * 3 + 4 - Math.floor(y / 3), y, 1, 3, 1, 5, y === 8 ? tone(last, 1.3) : last);
  return row;
}

/** A round pot with a spout on the left and a handle on the right. */
const teapot = (colour: Rgb) =>
  new ArtGrid(22, 14, 8)
    .shape(
      14,
      2,
      3,
      8,
      9,
      2,
      (u, v) => {
        const d = Math.hypot(u - 2, v - 4);
        return d < 4.8 && d > 2.6;
      },
      colour,
    )
    .bar(5, 4, 4, 1, 9, 4, 2, colour)
    .ball(10, 5.5, 4, 6.4, 5.5, 4, (x, y) => (y > 7 && x < 10 ? tone(colour, 1.35) : y < 3 ? tone(colour, 0.8) : colour))
    .box(6, 10, 2, 8, 1, 4, tone(colour, 1.25))
    .box(9, 11, 3, 2, 3, 2, BRASS);

/** Storage jar with a pale label. */
const jar = (content: Rgb) =>
  new ArtGrid(9, 13, 5)
    .softBox(0, 0, 0, 9, 10, 5, 1, (_x, _y, _z, u) => (u === 1 ? tone(content, 1.35) : u > 6 ? tone(content, 0.84) : content))
    .box(2, 2, 4, 5, 5, 1, PAPER)
    .roundTop(1, 10, 1, 7, 3, 3, 1, rgb("#c98748"));

const bigMug = (colour: Rgb) =>
  new ArtGrid(10, 8, 6)
    .box(6, 2, 2, 4, 5, 2, colour)
    .box(7, 4, 2, 1, 1, 2, null)
    .softBox(0, 0, 0, 8, 8, 6, 1, (_x, _y, _z, u) => (u < 2 ? tone(colour, 1.3) : colour))
    .box(1, 7, 1, 6, 1, 4, rgb("#5b3524"));

const robot = () =>
  new ArtGrid(11, 15, 7)
    .box(2, 0, 2, 2, 3, 3, INK)
    .box(7, 0, 2, 2, 3, 3, INK)
    .softBox(1, 3, 1, 9, 6, 5, 1, TEAL.colour)
    .box(3, 5, 6, 5, 2, 1, PAPER)
    .box(4, 5, 6, 1, 1, 1, CORAL.colour)
    .box(6, 5, 6, 1, 1, 1, MUSTARD.colour)
    .box(0, 4, 2, 1, 4, 3, METAL)
    .box(10, 4, 2, 1, 4, 3, METAL)
    .softBox(2, 9, 1, 7, 5, 5, 1, tone(TEAL.colour, 1.2))
    .box(3, 10, 6, 2, 2, 1, INK)
    .box(6, 10, 6, 2, 2, 1, INK)
    .box(5, 14, 3, 1, 1, 1, CORAL.colour);

const toyCube = () =>
  new ArtGrid(8, 8, 8).box(0, 0, 0, 8, 8, 8, (x, y, z) =>
    [x, y, z].filter((n) => n % 3 === 2).length >= 2
      ? INK
      : [CORAL, MUSTARD, TEAL, NAVY][(Math.floor(x / 3) * 2 + Math.floor(y / 3) + Math.floor(z / 3) * 3) % 4]!.colour,
  );

const camera = () =>
  new ArtGrid(13, 10, 8)
    .softBox(0, 0, 1, 13, 8, 4, 1, (_x, y) => (y > 5 ? METAL : rgb("#4a3f5c")))
    .shape(
      3,
      0,
      5,
      7,
      7,
      3,
      (u, v) => Math.hypot(u - 3, v - 3) < 3.4,
      (_x, _y, z, u, v) => (z === 7 && Math.hypot(u - 3, v - 3) < 2 ? (u < 3 && v > 3 ? WHITE : rgb("#5f8fd8")) : INK),
    )
    .box(4, 8, 2, 5, 2, 3, METAL)
    .box(1, 8, 2, 2, 1, 2, CORAL.colour)
    .box(10, 5, 5, 2, 2, 1, MUSTARD.colour);

/** Winner's cup: a wide bowl with two big handles on a dark foot. It is shallow, or its opening would hide the bowl. */
function cup(metal: Rgb, tall: number): ArtGrid {
  const w = 15,
    c = w / 2,
    low = 5,
    grid = new ArtGrid(w, low + tall, 5);
  const handles = (u: number, v: number) => {
    const d = Math.hypot((Math.abs(u + 0.5 - c) - 4.6) * 1.15, v - tall * 0.62);
    return d < 3.2 && d > 1.4;
  };
  const bowl = (v: number) => (v < 2 ? 2 + v : 4.5);
  grid
    .box(4, 0, 0, 7, 3, 5, rgb("#5a3f48"))
    .box(6, 3, 1, 3, 2, 3, tone(metal, 0.8))
    .shape(0, low, 1, w, tall - 1, 2, handles, tone(metal, 0.86))
    .shape(
      0,
      low,
      0,
      w,
      tall,
      5,
      (u, v) => Math.abs(u + 0.5 - c) <= bowl(v),
      (_x, _y, _z, u, v) => (v === tall - 1 ? tone(metal, 1.3) : u < 5 ? tone(metal, 1.4) : u > 9 ? tone(metal, 0.78) : metal),
    );
  return grid.box(4, low + tall - 1, 1, 7, 1, 3, tone(metal, 0.6));
}

const photoStand = () =>
  new ArtGrid(10, 11, 3)
    .box(0, 0, 0, 10, 11, 2, rgb("#c98748"))
    .box(1, 1, 1, 8, 9, 1, (_x, _y, _z, u, v) =>
      v < 3 ? rgb("#8fd87c") : Math.hypot(u - 3.5, v - 4.5) < 2.6 ? (v > 5 ? rgb("#8a4a35") : rgb("#ffd1a8")) : rgb("#bfe3f5"),
    );

/** A trailing plant in a small pot; its vines hang below the shelf it stands on. */
function trailingPlant(pot: Rgb, vines: readonly number[], drop: number): ArtGrid {
  const plant = new ArtGrid(18, drop + 14, 12);
  plant.cylinder(9, drop, 5, 3.4, 6, pot, 0, 4.4).ball(9, drop + 8, 5, 6, 4, 4.6, foliage());
  vines.forEach((length, i) => {
    const x = 2 + i * 3;
    plant.box(x, drop + 6 - length, 9 + (i % 2), 2, length + 2, 1, (_x, y) => ((y + i) % 4 < 2 ? LEAF_LIGHT : LEAF_MID));
    for (let y = drop + 5 - length; y < drop + 5; y += 4)
      plant.box(x - 1 + ((y >> 2) % 2) * 2, y, 10, 2, 2, 1, (y >> 2) % 2 ? LEAF_PALE : LEAF_DARK);
  });
  return plant;
}

// ---- shelves

const SHELF_W = 56,
  SHELF_D = 11,
  BOARD = 6;
type Dressing = { id: string; name: LocalText; search: readonly string[]; h: number; put: (grid: ArtGrid, top: number) => void };
function shelfBoard(grid: ArtGrid, y: number, w: number, colour: Rgb): void {
  grid.box(0, y, 0, w, 3, SHELF_D, (x, _y, z, _u, v) =>
    tone(colour, v === 2 ? (z % 6 === 5 || (x + z * 5) % 19 === 0 ? 0.92 : 1.04) : v === 0 ? 0.82 : 0.96),
  );
  for (const x of [6, w - 9])
    grid
      .box(x, y - 5, 0, 3, 5, 3, tone(colour, 0.76))
      .box(x, y - 3, 3, 3, 3, 3, tone(colour, 0.76))
      .box(x, y - 2, 6, 3, 2, 2, tone(colour, 0.76));
}
function dressedShelf(colour: Rgb, { h, put }: Dressing): ArtGrid {
  const grid = wallGrid(SHELF_W, h, SHELF_D);
  shelfBoard(grid, BOARD - 1, SHELF_W, colour);
  put(grid, BOARD + 2);
  return grid;
}
const DRESSINGS: readonly Dressing[] = [
  {
    id: "plants",
    name: { en: "Wall shelf with plants", th: "ชั้นติดผนังวางต้นไม้" },
    search: ["plants", "ต้นไม้"],
    h: 25,
    put: (grid, top) => {
      grid
        .add(pottedSprout(CREAM.colour), 2, top, 1)
        .add(bookPile(1), 13, top, 2)
        .add(pottedSprout(TEAL.colour, 1), 14, top + 6, 1)
        .add(pottedSprout(CORAL.colour, 1), 27, top, 2)
        .add(trailingPlant(MUSTARD.colour, [6, 8, 4, 7, 5], 8), 38, 0, 0);
    },
  },
  {
    id: "tea",
    name: { en: "Wall shelf with tea things", th: "ชั้นติดผนังวางชุดน้ำชา" },
    search: ["tea", "mug", "kitchen", "ถ้วย", "กาน้ำชา", "ครัว"],
    h: 22,
    put: (grid, top) => {
      grid
        .add(teapot(CORAL.colour), 1, top, 1)
        .add(bigMug(TEAL.colour), 24, top, 3)
        .add(jar(rgb("#8fae55")), 35, top, 1)
        .add(jar(rgb("#a5673f")), 45, top, 1);
    },
  },
  {
    id: "books",
    name: { en: "Wall shelf with leaning books", th: "ชั้นติดผนังวางหนังสือ" },
    search: ["books", "หนังสือ"],
    h: 24,
    put: (grid, top) => {
      grid
        .add(bookRow(6, 0), 2, top, 1)
        .add(photoStand(), 28, top, 3)
        .add(bookPile(3), 40, top, 1)
        .add(mug(CORAL.colour), 42, top + 6, 2);
      grid
        .softBox(50, top, 3, 5, 8, 5, 1, MUSTARD.colour)
        .box(51, top + 8, 4, 1, 5, 1, LEAF_MID)
        .box(53, top + 8, 5, 1, 7, 1, LEAF_LIGHT)
        .box(52, top + 13, 4, 3, 3, 2, ROSE.colour);
    },
  },
  {
    id: "toys",
    name: { en: "Wall shelf with toys and a camera", th: "ชั้นติดผนังวางของเล่น" },
    search: ["toys", "robot", "camera", "ของเล่น", "หุ่นยนต์", "กล้อง"],
    h: 25,
    put: (grid, top) => {
      grid
        .add(robot(), 2, top, 2)
        .add(toyCube(), 16, top, 2)
        .add(camera(), 27, top, 2)
        .add(bookPile(2), 43, top, 1)
        .add(pottedSprout(TEAL.colour, 1), 44, top + 6, 1);
    },
  },
  {
    id: "trophies",
    name: { en: "Trophy shelf", th: "ชั้นวางถ้วยรางวัล" },
    search: ["award", "winner", "cup", "ถ้วยรางวัล", "รางวัล"],
    h: 27,
    put: (grid, top) => {
      grid
        .add(cup(STEEL, 9), 3, top, 3)
        .add(cup(GOLD.colour, 14), 20, top, 3)
        .add(cup(rgb("#d98a5a"), 7), 37, top, 3);
    },
  },
];

const LADDER_W = 58,
  LADDER_H = 56;
/** Two boards on ropes, the lower one longer. */
function ropeShelf(colour: Rgb): ArtGrid {
  const grid = wallGrid(LADDER_W, LADDER_H, SHELF_D),
    rope = rgb("#e6cfa4");
  for (const x of [5, LADDER_W - 7])
    for (const z of [1, SHELF_D - 3]) grid.box(x, 3, z, 2, LADDER_H - 10, 2, (_x, y) => (y % 4 < 2 ? rope : tone(rope, 0.84)));
  for (const x of [5, LADDER_W - 7])
    grid
      .bar(x + 1, LADDER_H - 8, 2, x + 1, LADDER_H - 2, 2, 2, rope)
      .bar(x + 1, LADDER_H - 8, SHELF_D - 2, x + 1, LADDER_H - 2, 2, 2, rope)
      .box(x - 1, LADDER_H - 3, 0, 4, 3, 4, BRASS);
  for (const y of [2, 28]) {
    grid.box(2, y, 0, LADDER_W - 4, 3, SHELF_D, (x, _y, z, _u, v) =>
      v === 2 ? tone(colour, z % 5 === 4 ? 0.88 : 1.04) : tone(colour, x % 13 === 0 ? 0.8 : 0.9),
    );
    for (const x of [5, LADDER_W - 7]) grid.box(x, y - 2, 1, 2, 2, SHELF_D - 2, tone(rope, 0.9));
  }
  grid.add(bookRow(5, 2), 10, 5, 1).add(pottedSprout(CORAL.colour, 1), 34, 5, 1).add(mug(TEAL.colour), 45, 5, 3);
  return grid
    .add(trailingPlant(CREAM.colour, [9, 14, 6, 11, 8], 16), 8, 15, 0)
    .add(camera(), 27, 31, 2)
    .add(bookPile(4), 41, 31, 1);
}

// ---- plants on the wall

const PLANTER_W = 64,
  PLANTER_H = 31,
  PLANTER_D = 11;
/** A bloom that faces the viewer: petals around a yellow heart, five cubes wide. */
const bloom = (grid: ArtGrid, x: number, y: number, z: number, petals: Rgb): ArtGrid =>
  grid
    .box(x, y + 1, z, 5, 4, 1, petals)
    .box(x + 1, y, z, 3, 6, 1, petals)
    .box(x + 1, y + 4, z, 3, 2, 1, tone(petals, 1.2))
    .box(x + 2, y + 2, z + 1, 1, 2, 1, MUSTARD.colour);

/** Wooden box with a round bush, lavender, red flowers and herbs, one after the other. */
function wallPlanter(colour: Rgb): ArtGrid {
  const grid = wallGrid(PLANTER_W, PLANTER_H, PLANTER_D),
    rim = 14;
  grid
    .box(0, 4, 0, PLANTER_W, rim - 4, PLANTER_D - 1, (_x, y) => (y === 8 ? tone(colour, 0.78) : colour))
    .box(0, rim - 1, 0, PLANTER_W, 2, PLANTER_D, tone(colour, 1.12))
    .box(2, rim, 1, PLANTER_W - 4, 1, PLANTER_D - 3, SOIL);
  for (const x of [9, 55]) grid.ball(x, rim + 5, 5, 8, 6.5, 5, leafy(rim, rim + 11));
  for (const [x, tall] of [[19, 12], [23, 16], [27, 13]] as const)
    grid
      .box(x, rim + 1, 5, 2, tall - 4, 2, LEAF_MID)
      .box(x - 1, rim + tall - 7, 4, 4, 7, 3, PLUM.colour)
      .box(x, rim + tall, 5, 2, 1, 2, tone(PLUM.colour, 1.3));
  grid.ball(39, rim + 4, 5, 8, 5, 5, leafy(rim, rim + 9));
  bloom(grid, 32, rim + 3, 9, CORAL.colour);
  bloom(grid, 40, rim + 5, 9, CORAL.colour);
  // Two vines hang over the front.
  for (const [x, long] of [[4, 9], [58, 11]] as const)
    grid
      .box(x, rim - long, PLANTER_D - 1, 2, long + 3, 1, LEAF_MID)
      .box(x - 1, rim - long, PLANTER_D - 1, 4, 3, 1, LEAF_LIGHT)
      .box(x - 1, rim - long + 5, PLANTER_D - 1, 4, 3, 1, LEAF_LIGHT);
  return grid.box(8, 0, 0, 3, 4, 6, INK).box(PLANTER_W - 11, 0, 0, 3, 4, 6, INK);
}

const POTS_W = 60,
  POTS_H = 35;
/** Three pots on a board, each in a metal ring: striped blades, a white flower bush and a cactus. */
function potRail(colour: Rgb): ArtGrid {
  const grid = wallGrid(POTS_W, POTS_H, 13);
  grid.box(0, 8, 0, POTS_W, 12, 2, wood(colour, 6, "x"));
  [CREAM, CORAL, TEAL].forEach(({ colour: pot }, i) => {
    const x = 10 + i * 20;
    grid
      .box(x - 7, 13, 2, 14, 2, 10, INK)
      .cylinder(x, 4, 7, 4, 12, (_x, y, _z, u) => (y > 13 ? tone(pot, 1.2) : u < 3 ? tone(pot, 1.12) : pot), 0, 5.4)
      .cylinder(x, 15, 7, 4.4, 1, SOIL);
    if (i === 0) stripedBlades(grid, x, 16, 7);
    else if (i === 1) {
      grid.ball(x, 21, 7, 8, 5.6, 5, leafy(16, 26));
      bloom(grid, x - 7, 18, 11, WHITE);
      bloom(grid, x + 1, 21, 11, WHITE);
    } else
      grid
        .softBox(x - 4, 15, 4, 7, 16, 6, 2, (_x, _y, _z, u) => (u % 3 === 1 ? LEAF_PALE : LEAF_MID))
        .softBox(x + 2, 20, 5, 6, 4, 4, 1, LEAF_MID)
        .softBox(x + 5, 20, 5, 4, 9, 4, 1, LEAF_LIGHT)
        .box(x - 3, 30, 5, 5, 3, 4, ROSE.colour);
  });
  return grid;
}
/** Upright leaves with pale edges. */
function stripedBlades(grid: ArtGrid, x: number, y: number, z: number): void {
  for (const [dx, tall, dz] of [[-5, 13, -1], [2, 15, -1], [-1, 19, 1]] as const)
    grid.shape(
      x + dx,
      y,
      z + dz,
      4,
      tall,
      2,
      (u, v) => v < tall - 3 || (u > 0 && u < 3 && v < tall - 1) || (u === 1 && v === tall - 1),
      (_x, _y, _z, u) => (u === 0 || u === 3 ? LEAF_PALE : LEAF_DARK),
    );
}

const HANG_W = 36,
  HANG_D = 13;
type HangingPlant = {
  id: string;
  name: LocalText;
  search: readonly string[];
  h: number;
  grow: (grid: ArtGrid, cx: number, rim: number, cz: number) => void;
};
/**
 * A pot on two cords at the end of an iron bracket. The bracket lies along the wall and is seen from its side: an arm
 * that points at the viewer would look like the handle of a broom. The front of the pot stays free of leaves.
 */
function hangingPlant(pot: Rgb, { h, grow }: HangingPlant): ArtGrid {
  const grid = wallGrid(HANG_W, h, HANG_D),
    cx = HANG_W / 2,
    cz = 7,
    arm = h - 2,
    rim = h - 22,
    potH = 13,
    rope = rgb("#f0dcb4");
  grid
    .box(0, arm - 14, 0, 3, 16, 2, INK)
    .box(0, arm, 0, cx + 2, 2, 3, tone(INK, 1.15))
    .bar(2, arm - 11, 1, cx - 7, arm - 1, 1, 2, INK);
  grow(grid, cx, rim, cz);
  const inside = (u: number, v: number, t: number) => {
    const reach = v > potH - 4 ? 8 : 5 + (v / potH) * 2.6;
    return ((u + 0.5 - 8) / reach) ** 2 + ((t + 0.5 - 5) / (reach * 0.62)) ** 2 <= 1;
  };
  grid.shape(cx - 8, rim - potH, cz - 5, 16, potH, 10, inside, (_x, _y, _z, u, v) =>
    v > potH - 4 ? tone(pot, v === potH - 4 ? 0.8 : 1.2) : u < 5 ? tone(pot, 1.15) : u > 11 ? tone(pot, 0.82) : pot,
  );
  for (const side of [-1, 1]) grid.bar(cx + side * 7, rim, cz, cx, arm, 2, 1, rope);
  return grid.box(cx - 1, arm - 1, 1, 2, 2, 3, BRASS);
}
const HANGING_PLANTS: readonly HangingPlant[] = [
  {
    id: "ivy",
    name: { en: "Hanging ivy", th: "ไอวี่กระถางแขวน" },
    search: ["ivy", "ไม้เลื้อย"],
    h: 58,
    grow: (grid, cx, rim, cz) => {
      grid.ball(cx, rim + 1, cz, 11, 4.5, 5, leafy(rim - 3, rim + 5));
      // Two long and two short vines beside the pot, with leaves on alternate sides.
      for (const [dx, long] of [[-11, 20], [-15, 30], [10, 28], [14, 16]] as const) {
        grid.box(cx + dx, rim - long, cz, 2, long, 2, LEAF_DARK);
        for (let i = 0; i * 5 < long; i += 1)
          grid.box(cx + dx - (i % 2 ? 0 : 2), rim - long + i * 5, cz + 1, 4, 4, 2, (_x, _y, _z, u, v) =>
            (u === 0 || u === 3) && v === 0 ? null : v > 1 ? LEAF_PALE : LEAF_LIGHT,
          );
      }
    },
  },
  {
    id: "fern",
    name: { en: "Hanging fern", th: "เฟิร์นกระถางแขวน" },
    search: ["fern", "เฟิน"],
    h: 46,
    grow: (grid, cx, rim, cz) => {
      // Long fronds that arch to both sides with air between them.
      const frond = (side: number, reach: number, rise: number, drop: number, z: number, colour: Rgb) => {
        for (let q = 0; q <= 1; q += 0.04) {
          const x = cx + side * reach * q,
            y = rim + Math.sin(q * Math.PI * 0.9) * rise - q * q * drop,
            thick = q < 0.15 ? 2 : q > 0.85 ? 2 : 4;
          grid.box(x - 1, y - thick / 2, z, 2, thick, 2, (_x, _y, _z, _u, v) => (v === 0 ? tone(colour, 0.78) : colour));
        }
      };
      for (const side of [-1, 1]) {
        frond(side, 8, 16, 2, cz - 3, LEAF_DARK);
        frond(side, 14, 13, 6, cz - 2, LEAF_MID);
        frond(side, 17, 8, 13, cz, LEAF_LIGHT);
        frond(side, 13, 4, 17, cz + 2, LEAF_MID);
      }
      grid.ball(cx, rim + 1, cz, 7, 3, 4, LEAF_DARK);
    },
  },
  {
    id: "pearls",
    name: { en: "Hanging string of pearls", th: "ต้นสร้อยไข่มุกแขวน" },
    search: ["succulent", "ไม้อวบน้ำ"],
    h: 60,
    grow: (grid, cx, rim, cz) => {
      const pale = rgb("#c9eeb0"),
        deep = rgb("#7fbf6d");
      const bead = (x: number, y: number) =>
        grid.box(x, y, cz + 1, 3, 4, 3, (_x, _y, _z, u, v) =>
          u !== 1 && (v === 0 || v === 3) ? null : u === 0 && v === 2 ? pale : v > 1 ? tone(deep, 1.2) : deep,
        );
      grid.ball(cx, rim + 1, cz, 11, 3.6, 5, (x, y) => (y > rim + 2 && (x >> 1) % 2 ? pale : deep));
      for (const [dx, count] of [[-17, 4], [-13, 8], [-9, 6], [6, 7], [10, 9], [14, 5]] as const) {
        grid.box(cx + dx + 1, rim + 1 - count * 4, cz + 1, 1, count * 4, 1, tone(deep, 0.7));
        for (let i = 0; i < count; i += 1) bead(cx + dx, rim - 2 - i * 4);
      }
    },
  },
  {
    id: "flowers",
    name: { en: "Hanging flower pot", th: "กระถางแขวนดอกไม้" },
    search: ["flowers", "petunia", "basket", "ดอกไม้"],
    h: 48,
    grow: (grid, cx, rim, cz) => {
      grid
        .ball(cx, rim + 4, cz, 13, 6.5, 5, leafy(rim - 2, rim + 10))
        .ball(cx - 12, rim - 4, cz, 5, 7, 4, leafy(rim - 11, rim + 3))
        .ball(cx + 12, rim - 6, cz, 5, 8, 4, leafy(rim - 14, rim + 2));
      const petals = [ROSE.colour, WHITE, CORAL.colour];
      [[-12, 0], [-4, 4], [5, 1], [-17, -9], [10, -7], [12, 3]].forEach(([dx, dy], i) => {
        bloom(grid, cx + dx!, rim + dy!, cz + 4, petals[i % 3]!);
      });
    },
  },
];

// ---- hooks

const HOOKS_W = 76,
  HOOKS_H = 44;
/** A coat as it hangs: sloping shoulders, collar, buttons, and two sleeves that hang free beside the body. */
function hungCoat(grid: ArtGrid, cx: number, top: number, tall: number, colour: Rgb): void {
  const w = 24,
    c = w / 2,
    cuff = Math.round(tall * 0.66),
    dark = tone(colour, 0.62);
  const bodyHalf = (down: number) => 6 + (down / tall) * 2.5;
  grid.shape(
    cx - c,
    top - tall,
    1,
    w,
    tall,
    5,
    (u, v, t) => {
      const down = tall - 1 - v,
        out = Math.abs(u + 0.5 - c);
      if (out > 3 + down * 1.6) return false;
      if (out < bodyHalf(down)) return true;
      return down < cuff && out < bodyHalf(down) + 4 && t < 4;
    },
    (_x, _y, _z, u, v) => {
      const down = tall - 1 - v,
        out = Math.abs(u + 0.5 - c),
        half = bodyHalf(down),
        lapel = (7 - down) * 0.6;
      if (down < 7 && out < lapel) return dark;
      if (down < 9 && out < lapel + 3) return tone(colour, 1.3);
      if (down > 6 && out > half - 1 && out < half) return dark;
      if (out >= half) return down > cuff - 4 ? tone(colour, 1.25) : tone(colour, 0.88);
      if (u === c) return tone(colour, 0.78);
      return down > tall - 3 ? tone(colour, 0.8) : colour;
    },
  );
  for (let down = 11; down < tall - 4; down += 6) grid.box(cx + 1, top - 1 - down, 6, 2, 2, 1, WHITE);
}

/** Pegs with a long raincoat, a short jacket, a striped scarf and a bag. */
function coatHooks(colour: Rgb): ArtGrid {
  const grid = wallGrid(HOOKS_W, HOOKS_H, 7),
    rail = HOOKS_H - 9;
  grid.box(0, rail, 0, HOOKS_W, 7, 2, wood(colour, 7, "x")).box(0, rail + 7, 0, HOOKS_W, 2, 3, tone(colour, 1.12));
  hungCoat(grid, 12, rail + 2, 36, MUSTARD.colour);
  hungCoat(grid, 36, rail + 2, 25, rgb("#5b7fc4"));
  const scarf = (x: number, low: number, z: number, light: number) =>
    grid.box(x, low, z, 4, rail + 2 - low, 2, (_x, y) => ((y - low) % 10 < 5 ? tone(CORAL.colour, light) : CREAM.colour));
  scarf(53, 14, 2, 0.88);
  scarf(50, 6, 4, 1);
  grid
    .softBox(60, 5, 1, 14, 15, 5, 1, cloth(CREAM.colour))
    .bar(63, 19, 3, 65, rail + 2, 3, 2, tone(CREAM.colour, 0.84))
    .bar(71, 19, 3, 68, rail + 2, 3, 2, tone(CREAM.colour, 0.84))
    .box(65, 9, 6, 4, 6, 1, LEAF_MID)
    .box(66, 8, 6, 2, 8, 1, LEAF_MID);
  for (const x of [12, 36, 53, 67]) grid.box(x - 1, rail + 1, 2, 3, 3, 5, BRASS);
  return grid;
}

const KEYS_W = 40,
  KEYS_H = 55;
/** A big old door key, one cube thin: a ring with a hole, a shaft and two teeth. */
function doorKey(grid: ArtGrid, x: number, top: number, metal: Rgb): void {
  const light = tone(metal, 1.25);
  grid
    .shape(
      x,
      top - 11,
      4,
      11,
      11,
      1,
      (u, v) => {
        const d = Math.hypot(u - 5, v - 5);
        return d < 5.6 && d > 2.8;
      },
      (_x, _y, _z, u, v) => (v - u > 2 ? light : metal),
    )
    .box(x + 4, top - 23, 4, 3, 13, 1, (_x, _y, _z, u) => (u === 0 ? light : metal))
    .box(x + 7, top - 23, 4, 4, 3, 1, metal)
    .box(x + 7, top - 17, 4, 4, 3, 1, metal)
    .box(x + 4, top - 2, 1, 3, 3, 5, BRASS);
}
/** House-shaped board: a letter behind the bar, two big keys on the hooks. */
function keyHolder(colour: Rgb): ArtGrid {
  const grid = wallGrid(KEYS_W, KEYS_H, 7),
    c = KEYS_W / 2,
    low = 23;
  grid.shape(
    2,
    low,
    0,
    KEYS_W - 4,
    KEYS_H - low,
    2,
    (u, v) => v < 19 || Math.abs(u + 0.5 - (c - 2)) < (KEYS_H - low - v) * 1.45,
    wood(colour, 6, "y"),
  );
  for (let step = 0; step < 13; step += 1)
    for (const side of [-1, 1])
      grid.box(
        side < 0 ? Math.round(c - (step + 1) * 1.55) - 1 : Math.round(c + step * 1.55),
        KEYS_H - 2 - step,
        0,
        3,
        2,
        4,
        CORAL.colour,
      );
  // The letter: a white envelope with its flap and a red seal.
  grid
    .box(8, 30, 2, 24, 14, 1, (_x, _y, _z, u, v) =>
      v > 13 - Math.min(u, 23 - u) * 0.75 && v < 15 - Math.min(u, 23 - u) * 0.75 ? tone(PAPER, 0.72) : PAPER,
    )
    .box(c - 2, 34, 3, 4, 4, 1, CORAL.colour);
  grid.box(5, 27, 2, KEYS_W - 10, 6, 4, (_x, _y, _z, _u, v) => tone(colour, v === 5 ? 1.15 : 0.84));
  doorKey(grid, 7, low, GOLD.colour);
  doorKey(grid, 23, low, STEEL);
  return grid;
}

const SHELF_WORDS = ["shelf", "ชั้นวางของ", "ชั้นติดผนัง"],
  PLANT_WORDS = ["plant", "hanging", "ต้นไม้", "กระถางแขวน"];
const POT_COLOURS = [CREAM, CORAL, TEAL, MUSTARD, NAVY] as const;

export const SHELF_MODELS: readonly ArtModelDef[] = [
  ...DRESSINGS.flatMap((dressing) =>
    inFinishes(WOODS, (finish) => ({
      model: `wall-shelf-${dressing.id}`,
      category: "walls",
      name: dressing.name,
      search: [...SHELF_WORDS, ...dressing.search],
      size: [SHELF_W, dressing.h, SHELF_D],
      wall: 38,
      build: () => dressedShelf(finish.colour, dressing),
    })),
  ),
  ...inFinishes(WOODS, (finish) => ({
    model: "wall-shelf-ropes",
    category: "walls",
    name: { en: "Double shelf on ropes", th: "ชั้นสองชั้นแขวนเชือก" },
    search: [...SHELF_WORDS, "rope", "เชือก"],
    size: [LADDER_W, LADDER_H, SHELF_D],
    wall: 20,
    build: () => ropeShelf(finish.colour),
  })),
  ...inFinishes(WOODS, (finish) => ({
    model: "wall-planter",
    category: "plants",
    name: { en: "Wall planter box", th: "กระบะต้นไม้ติดผนัง" },
    search: [...PLANT_WORDS, "herbs", "สมุนไพร"],
    size: [PLANTER_W, PLANTER_H, PLANTER_D],
    wall: 34,
    build: () => wallPlanter(finish.colour),
  })),
  ...inFinishes(WOODS, (finish) => ({
    model: "wall-pots",
    category: "plants",
    name: { en: "Three pots on the wall", th: "กระถางสามใบติดผนัง" },
    search: [...PLANT_WORDS, "cactus", "กระบองเพชร"],
    size: [POTS_W, POTS_H, 13],
    wall: 32,
    build: () => potRail(finish.colour),
  })),
  ...HANGING_PLANTS.flatMap((plant) =>
    inFinishes(POT_COLOURS, (finish) => ({
      model: `hanging-${plant.id}`,
      category: "plants",
      name: plant.name,
      search: [...PLANT_WORDS, ...plant.search],
      size: [HANG_W, plant.h, HANG_D],
      wall: 78 - plant.h,
      build: () => hangingPlant(finish.colour, plant),
    })),
  ),
  ...inFinishes(WOODS, (finish) => ({
    model: "coat-hooks",
    category: "walls",
    name: { en: "Coat hooks with coats", th: "ราวแขวนเสื้อโค้ตติดผนัง" },
    search: ["coat rack", "jacket", "hooks", "ที่แขวนเสื้อ", "เสื้อกันหนาว"],
    size: [HOOKS_W, HOOKS_H, 7],
    wall: 22,
    build: () => coatHooks(finish.colour),
  })),
  ...inFinishes(WOODS, (finish) => ({
    model: "key-holder",
    category: "walls",
    name: { en: "Key and letter holder", th: "ที่แขวนกุญแจและใส่จดหมาย" },
    search: ["keys", "mail", "letters", "กุญแจ", "จดหมาย"],
    size: [KEYS_W, KEYS_H, 7],
    wall: 20,
    build: () => keyHolder(finish.colour),
  })),
];
