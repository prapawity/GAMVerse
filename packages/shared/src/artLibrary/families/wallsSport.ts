import type { Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { inFinishes, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import {
  CORAL, CREAM, HONEY, INK, METAL, MUSTARD, NAVY, PLUM, ROSE, RUBBER, TEAL, WALNUT, foliage, rgb, tone,
} from "../materials.js";
import { BLACK, BRASS, WHITE, colourFinish, wallGrid } from "./wallsCommon.js";
import { Painting, type Point } from "./wallsPainting.js";

// Hobbies on the wall: music, sport, masks.

const GUITAR_W = 28,
  GUITAR_H = 72;
function guitar(colour: Rgb): ArtGrid {
  const grid = wallGrid(GUITAR_W, GUITAR_H, 8),
    c = GUITAR_W / 2,
    neck = rgb("#7a4a35");
  const inside = (u: number, v: number) =>
    Math.hypot((u + 0.5 - c) / 13.4, (v + 0.5 - 12) / 11.8) < 1 ||
    Math.hypot((u + 0.5 - c) / 10.4, (v + 0.5 - 27) / 8.6) < 1 ||
    (Math.abs(u + 0.5 - c) < 8.6 && v > 14 && v < 26);
  const edge = (u: number, v: number) => !inside(u - 1, v) || !inside(u + 1, v) || !inside(u, v - 1) || !inside(u, v + 1);
  grid.shape(0, 0, 1, GUITAR_W, 38, 5, inside, (_x, _y, z, u, v) =>
    z < 5
      ? tone(colour, 0.7)
      : edge(u, v)
        ? CREAM.colour
        : edge(u - 2, v) || edge(u + 2, v) || edge(u, v + 2) || edge(u, v - 2)
          ? tone(colour, 0.84)
          : (u + (v >> 3)) % 7 === 0
            ? tone(colour, 0.94)
            : colour,
  );
  // Sound hole, bridge, neck, head with pegs, six strings drawn as three.
  grid
    .shape(
      c - 5,
      19,
      6,
      10,
      10,
      1,
      (u, v) => Math.hypot(u - 4.5, v - 4.5) < 5,
      (_x, _y, _z, u, v) => (Math.hypot(u - 4.5, v - 4.5) < 3.4 ? RUBBER : MUSTARD.colour),
    )
    .box(c - 5, 7, 6, 10, 3, 1, neck);
  grid
    .box(c - 2, 27, 5, 4, 33, 2, (_x, y) => (y % 5 === 0 ? METAL : y % 10 === 7 ? CREAM.colour : neck))
    .softBox(c - 4, 59, 4, 8, 11, 3, 1, tone(neck, 0.86));
  for (const y of [61, 64, 67]) grid.box(c - 6, y, 5, 2, 2, 1, CREAM.colour).box(c + 4, y, 5, 2, 2, 1, CREAM.colour);
  for (const x of [c - 2, c, c + 1]) grid.box(x, 8, 7, 1, 54, 1, rgb("#f4ead6"));
  return grid
    .box(c - 3, 60, 0, 6, 9, 3, WALNUT.colour)
    .box(c - 5, 57, 2, 2, 3, 4, INK)
    .box(c + 3, 57, 2, 2, 3, 4, INK)
    .box(c - 1, GUITAR_H - 2, 4, 2, 2, 2, tone(neck, 0.86))
    .bar(c + 11, 14, 6, c + 13, 8, 4, 1, INK);
}

const DARTS = 48;
function dartBoard(rim: Rgb): ArtGrid {
  const grid = wallGrid(DARTS, DARTS, 9),
    c = DARTS / 2,
    red = rgb("#e2463f"),
    green = rgb("#3f9f63");
  grid.shape(
    0,
    0,
    0,
    DARTS,
    DARTS,
    3,
    (u, v) => Math.hypot(u + 0.5 - c, v + 0.5 - c) < c,
    (_x, _y, _z, u, v) => {
      const dx = u + 0.5 - c,
        dy = v + 0.5 - c,
        d = Math.hypot(dx, dy),
        slice = Math.floor(((Math.atan2(dy, dx) / (Math.PI * 2) + 1) * 20 + 0.5) % 20),
        dark = slice % 2 === 0;
      if (d > 21) return d > 23 ? tone(rim, 1.12) : rim;
      if (d > 18.4) return INK;
      if (d < 1.8) return red;
      if (d < 3.6) return green;
      return d > 16.4 || (d > 9.4 && d < 11.4) ? (dark ? red : green) : dark ? rgb("#3a3346") : rgb("#f6e6c4");
    },
  );
  // Three darts; one of them hit the middle.
  const dart = (x: number, y: number, colour: Rgb) =>
    grid
      .box(x, y, 3, 1, 1, 2, METAL)
      .box(x, y, 5, 2, 2, 2, BRASS)
      .box(x - 1, y - 1, 7, 4, 4, 1, (_x, _y, _z, u, v) => (u === v || u + v === 3 ? colour : tone(colour, 0.8)))
      .box(x, y, 8, 2, 2, 1, colour);
  dart(c - 1, c - 1, MUSTARD.colour);
  dart(c + 7, c + 8, CORAL.colour);
  dart(c - 13, c - 4, TEAL.colour);
  return grid;
}

const HOOP_W = 50,
  HOOP_H = 46,
  HOOP_D = 24;
function basketHoop(colour: Rgb): ArtGrid {
  const grid = wallGrid(HOOP_W, HOOP_H, HOOP_D),
    board = new Painting(HOOP_W, 32, 14),
    c = HOOP_W / 2;
  board
    .fill(rgb("#fdfbf7"))
    .path(
      [[1, 1], [HOOP_W - 2, 1], [HOOP_W - 2, 30], [1, 30], [1, 1]],
      colour,
      1,
    )
    .rect(0, 0, HOOP_W, 2, colour)
    .rect(0, 30, HOOP_W, 2, colour)
    .rect(0, 0, 2, 32, colour)
    .rect(HOOP_W - 2, 0, 2, 32, colour);
  board
    .rect(c - 9, 6, 18, 2, colour)
    .rect(c - 9, 18, 18, 2, colour)
    .rect(c - 9, 6, 2, 14, colour)
    .rect(c + 7, 6, 2, 14, colour);
  grid
    .box(6, 18, 0, 4, 22, 2, INK)
    .box(HOOP_W - 10, 18, 0, 4, 22, 2, INK)
    .box(0, 14, 2, HOOP_W, 32, 2, board.paint());
  const ring = rgb("#ff7a3d"),
    cz = 13.5,
    r = 9.4;
  grid.box(c - 4, 16, 4, 8, 4, 1, ring).shape(
    c - 10,
    18,
    4,
    20,
    2,
    19,
    (u, _v, t) => {
      const d = Math.hypot(u + 0.5 - 10, t + 0.5 - 9.5);
      return d < r && d > r - 2;
    },
    ring,
  );
  // The net: crossing cords that draw in toward the bottom.
  for (let v = 0; v < 17; v += 1) {
    const reach = 8.6 - v * 0.24;
    for (let i = 0; i < 12; i += 1)
      for (const way of [-1, 1]) {
        const a = ((i + way * v * 0.13) * Math.PI) / 6;
        grid.box(
          Math.round(c + Math.cos(a) * reach - 0.5),
          17 - v,
          Math.round(cz + Math.sin(a) * reach - 0.5),
          1,
          1,
          1,
          v % 4 === 3 ? tone(WHITE, 0.86) : WHITE,
        );
      }
  }
  return grid;
}

type Graphic = { id: string; name: LocalText; paint: (canvas: Painting, colour: Rgb) => void };
/** Half the width of an upright board at height `y`, as a share of its full half. */
type Outline = (y: number, h: number) => number;
/** Upright board, painted over its whole length; `outline` gives its shape. */
function boardShape(w: number, h: number, depth: number, outline: Outline, canvas: Painting, side: Rgb): ArtGrid {
  const grid = wallGrid(w, h, depth),
    c = w / 2;
  return grid.shape(
    0,
    0,
    2,
    w,
    h,
    depth - 2,
    (u, v) => Math.abs(u + 0.5 - c) <= c * outline(v + 0.5, h),
    (x, y, z) => (z < depth - 1 ? side : canvas.at(x, y)),
  );
}
const NOSE = 34,
  TAIL = 16;
/** A long pointed nose, and a tail that is narrower than the middle. */
const surfOutline: Outline = (y, h) =>
  y > h - NOSE ? Math.max(0.1, 1 - ((y - h + NOSE) / NOSE) ** 2.2) : y < TAIL ? 1 - 0.55 * ((TAIL - y) / TAIL) ** 2 : 1;
const DECK_END = 10;
/** Round at both ends. */
const deckOutline: Outline = (y, h) => {
  const past = Math.max(DECK_END - y, y - h + DECK_END, 0) / DECK_END;
  return Math.sqrt(Math.max(0, 1 - past * past));
};

const SURF_W = 24,
  SURF_H = 76,
  SURF_D = 7;
const SURF_GRAPHICS: readonly Graphic[] = [
  {
    id: "stripes",
    name: { en: "Surfboard with stripes", th: "กระดานโต้คลื่นลายแถบ" },
    paint: (canvas, colour) => {
      // Two broad stripes from the nose to the tail, with a narrow one beside each.
      canvas
        .fill(CREAM.colour)
        .rect(5, 0, 5, SURF_H, colour)
        .rect(SURF_W - 10, 0, 5, SURF_H, colour)
        .rect(2, 0, 2, SURF_H, MUSTARD.colour)
        .rect(SURF_W - 4, 0, 2, SURF_H, MUSTARD.colour);
    },
  },
  {
    id: "flowers",
    name: { en: "Surfboard with flowers", th: "กระดานโต้คลื่นลายดอกไม้" },
    paint: (canvas, colour) => {
      canvas.fill(colour).rect(SURF_W / 2 - 1, 0, 2, SURF_H, CREAM.colour);
      for (const [x, y] of [[16, 27], [8, 41], [15, 56]] as const) {
        for (let petal = 0; petal < 5; petal += 1) {
          const a = (petal * Math.PI * 2) / 5 + 0.3;
          canvas.disc(x + Math.cos(a) * 4, y + Math.sin(a) * 5.2, 2.9, CREAM.colour, 3.6);
        }
        canvas.disc(x, y, 2, MUSTARD.colour, 2.6);
      }
    },
  },
];
const FIN = ["     ## ", "    ### ", "   #### ", "  ##### ", " ###### ", " #######", "########", "########"];
function surfboard(colour: Rgb, { paint }: Graphic): ArtGrid {
  const canvas = new Painting(SURF_W, SURF_H);
  paint(canvas, colour);
  const grid = wallGrid(SURF_W, SURF_H, SURF_D).add(
    boardShape(SURF_W, SURF_H, SURF_D - 2, surfOutline, canvas, tone(CREAM.colour, 0.9)),
    0,
    0,
    0,
  );
  // It hangs with its underside to the room, so its fin shows: broad at the foot, bent back at the tip.
  const fin = new Painting(SURF_W, 14, 5).stamp(8, 0, FIN, { "#": INK });
  grid.box(0, 5, SURF_D - 2, SURF_W, 14, 2, (x, y) => fin.at(x, y - 5));
  return grid.box(SURF_W / 2 - 3, 40, 0, 7, 5, 2, WALNUT.colour);
}

const DECK_W = 20,
  DECK_H = 60;
const DECK_GRAPHICS: readonly Graphic[] = [
  {
    id: "cat",
    name: { en: "Skateboard deck with a cat", th: "แผ่นสเก็ตบอร์ดลายแมว" },
    paint: (canvas, colour) => {
      canvas
        .fill(tone(colour, 1.1))
        .polygon(
          [[2, 30], [2, 44], [8, 38], [12, 38], [18, 44], [18, 30]],
          INK,
        )
        .disc(10, 31, 8.2, INK, 8.6)
        .rect(4, 31, 4, 5, rgb("#ffe27a"))
        .rect(12, 31, 4, 5, rgb("#ffe27a"))
        .rect(6, 31, 2, 4, INK)
        .rect(12, 31, 2, 4, INK)
        .rect(9, 28, 2, 1, ROSE.colour)
        .path(
          [[7, 26], [10, 25], [13, 26]],
          WHITE,
        );
      canvas.centredText(0, DECK_W, 15, "MEW", WHITE);
    },
  },
  {
    id: "wave",
    name: { en: "Skateboard deck with waves", th: "แผ่นสเก็ตบอร์ดลายคลื่น" },
    paint: (canvas, colour) => {
      // A golden sun over broad waves, white and coloured in turn.
      canvas.fill(CREAM.colour).disc(10, 43, 5.4, rgb("#ffb53d"), 7);
      [36, 28, 20, 12].forEach((top, i) => canvas.ridge((x) => top + Math.sin(x / 2.6 + i * 1.7) * 2.4, i % 2 ? WHITE : colour));
    },
  },
];
const WHEEL_W = 4,
  SKATE_W = DECK_W + WHEEL_W * 2 - 2;
/** It hangs with its painted underside to the room, so its two axles and four wheels show. */
function skateDeck(colour: Rgb, { paint }: Graphic): ArtGrid {
  const canvas = new Painting(DECK_W, DECK_H),
    grid = wallGrid(SKATE_W, DECK_H, 9),
    wheel = CREAM.colour;
  paint(canvas, colour);
  grid.add(boardShape(DECK_W, DECK_H, 5, deckOutline, canvas, rgb("#c98748")), WHEEL_W - 1, 0, 0);
  for (const y of [7, 48]) {
    grid.box(WHEEL_W, y + 1, 5, SKATE_W - WHEEL_W * 2, 3, 2, METAL).box(SKATE_W / 2 - 3, y - 1, 5, 6, 7, 1, tone(METAL, 0.8));
    for (const x of [0, SKATE_W - WHEEL_W])
      grid.softBox(x, y - 1, 3, WHEEL_W, 7, 6, 1, (_x, _y, _z, _u, v) => (v < 2 ? tone(wheel, 0.8) : wheel));
  }
  return grid.box(SKATE_W / 2 - 4, 26, 0, 8, 6, 2, INK);
}

const BIKE_W = 72,
  BIKE_H = 46;
/** A town bicycle that hangs by its frame on two padded hooks. */
function wallBike(colour: Rgb): ArtGrid {
  const grid = wallGrid(BIKE_W, BIKE_H, 11),
    z = 4,
    hubs: readonly number[] = [15, BIKE_W - 16],
    hubY = 15;
  for (const x of hubs) {
    grid.shape(
      x - 15,
      0,
      z,
      30,
      30,
      2,
      (u, v) => {
        const d = Math.hypot(u + 0.5 - 15, v + 0.5 - 15);
        return d < 15 && d > 12;
      },
      (_x, _y, _z, u, v) => (Math.hypot(u + 0.5 - 15, v + 0.5 - 15) < 13 ? METAL : RUBBER),
    );
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 4 + 0.2;
      grid.bar(
        x - Math.cos(a) * 12,
        hubY - Math.sin(a) * 12,
        z,
        x + Math.cos(a) * 12,
        hubY + Math.sin(a) * 12,
        z,
        1,
        rgb("#cdd3e2"),
      );
    }
    grid.box(x - 1, hubY - 1, z - 1, 3, 3, 4, METAL);
  }
  const [rear, front] = [[hubs[0]!, hubY], [hubs[1]!, hubY]] as const,
    crank: Point = [34, 12],
    seat: Point = [28, 32],
    head: Point = [50, 33];
  const tube = (a: Point, b: Point, thick = 3, paint: Rgb = colour) => grid.bar(...a, z + 1, ...b, z + 1, thick, paint);
  tube(rear, crank);
  tube(rear, seat, 2);
  tube(seat, crank);
  tube(crank, head);
  tube(seat, head);
  tube(head, front);
  tube(seat, [27, 38], 2, METAL);
  tube(head, [49, 40], 2, METAL);
  grid
    .softBox(20, 38, 2, 14, 4, 7, 1, WALNUT.colour)
    .box(45, 40, 1, 4, 2, 9, INK)
    .box(43, 40, 0, 4, 2, 2, WALNUT.colour)
    .box(43, 40, 9, 4, 2, 2, WALNUT.colour)
    .cylinder(crank[0] + 0.5, crank[1] - 1, z + 1, 1, 1, METAL);
  grid
    .shape(
      crank[0] - 4,
      crank[1] - 4,
      z + 3,
      9,
      9,
      1,
      (u, v) => {
        const d = Math.hypot(u - 4, v - 4);
        return d < 4.6 && d > 2;
      },
      METAL,
    )
    .bar(crank[0], crank[1], z + 4, crank[0] + 5, crank[1] - 5, z + 4, 2, INK)
    .box(crank[0] + 3, crank[1] - 8, z + 3, 5, 2, 3, INK);
  // Basket with flowers, and the hooks in the wall.
  grid
    .softBox(54, 26, 1, 14, 11, 9, 1, (x, y) => ((x + (y >> 1)) % 3 === 0 ? tone(HONEY.colour, 0.8) : HONEY.colour))
    .box(53, 36, 0, 16, 2, 11, tone(HONEY.colour, 1.12))
    .ball(58, 39, 5, 4, 3, 4, foliage())
    .ball(64, 39, 5, 4, 3, 4, foliage());
  for (const [x, petal] of [[56, ROSE.colour], [61, WHITE], [65, MUSTARD.colour]] as const)
    grid.box(x, 40, 7, 3, 3, 2, petal);
  for (const x of [34, 45]) grid.box(x, 28, 0, 3, 8, 2, INK).box(x, 28, 0, 3, 2, 8, INK).box(x, 28, 7, 3, 4, 1, CORAL.colour);
  return grid.box(24, BIKE_H - 4, 2, 6, 1, 5, tone(WALNUT.colour, 1.1)).box(46, BIKE_H - 4, 4, 2, 4, 2, BRASS);
}

// ---- masks, our own animals

const mirrored = (halves: readonly string[]) => halves.map((half) => half + [...half].reverse().join(""));
type Mask = {
  id: string;
  name: LocalText;
  search: readonly string[];
  rows: readonly string[];
  palette: (colour: Rgb) => Record<string, Rgb>;
};
const MASKS: readonly Mask[] = [
  {
    id: "fox",
    name: { en: "Fox mask", th: "หน้ากากจิ้งจอก" },
    search: ["fox", "จิ้งจอก"],
    palette: (colour) => ({ o: colour, d: tone(colour, 0.78), w: WHITE, r: rgb("#e2463f"), k: INK, g: MUSTARD.colour }),
    rows: mirrored(
      [
        " oo           ",
        "odoo          ",
        "oddoo         ",
        "oddrooo    ooo",
        "oddrroooooooor",
        "odrroooooooorr",
        "oooooooooooorg",
        "ooooorooooooor",
        "ooorroooooooor",
        "ooroooooooooow",
        "ookkkoooooooww",
        "oorkkkkoooooww",
        "wwoorkkkoooww ",
        "wwwwoooooowwww",
        " wwwwwoooowwww",
        " wrwwwwwowwwww",
        "  wrwwwwwwwwkk",
        "   wwrwwwwwwkk",
        "     wwwwwwww ",
        "       wwwwwkk",
        "         wwwww",
      ].map((row) => row.replace(/ $/, "w")),
    ),
  },
  {
    id: "lion",
    name: { en: "Lion mask", th: "หน้ากากสิงโต" },
    search: ["lion", "สิงโต"],
    palette: (colour) => ({
      m: colour,
      n: tone(colour, 0.76),
      y: rgb("#f7c35c"),
      l: rgb("#ffe9b8"),
      k: INK,
      w: WHITE,
      r: rgb("#e2463f"),
    }),
    rows: mirrored([
      "     mmmm  mmm",
      "   mmmmmmmmmmm",
      "  mmmmmmnmmmnm",
      " mmyyynmnmmnmm",
      " myyrryyyyyyyy",
      " myyrryyyyyyyy",
      "mmmyyyyyyyyyyy",
      "mmnyyyyyyyyyyy",
      "mmmyykkkkyyyyy",
      " nmyykwkkyyyyy",
      "mmmyykkkkyyyyy",
      "mmnyykkkkyylll",
      "mmmyyyyyylkkkk",
      " nmyyyyyllkkkk",
      "mmmmyyyllllkkk",
      "mmmnyylkllllkk",
      " mmmyllkkllkkk",
      " mmmmllllkkkll",
      "  mmnmllllllll",
      "    mmmmllllll",
      "      mmnmmmmm",
    ]),
  },
];
function mask(colour: Rgb, { rows, palette }: Mask): ArtGrid {
  const h = Math.floor((rows.length * 4) / 3),
    w = rows[0]!.length,
    face = new Painting(w, h);
  face.stamp(0, 0, rows, palette(colour));
  const grid = wallGrid(w, h, 6),
    c = w / 2,
    mid = h * 0.45;
  // It bulges toward the middle, so that the snout stands out.
  return grid.shape(
    0,
    0,
    0,
    w,
    h,
    6,
    (u, v, t) => face.at(u, v) !== null && t <= 2 + Math.round(3.4 - Math.hypot((u + 0.5 - c) / 4.4, (v - mid) / 6.4)),
    face.paint(),
  );
}

const GUITARS = [HONEY, CORAL, TEAL, BLACK, colourFinish("cherry", "cherry", "แดงเชอร์รี", "#a83a4a")] as const;
const BOARDS = [CORAL, TEAL, NAVY, PLUM, MUSTARD] as const;

export const SPORT_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(GUITARS, (finish) => ({
    model: "wall-guitar",
    category: "fun",
    name: { en: "Guitar on the wall", th: "กีตาร์แขวนผนัง" },
    search: ["guitar", "music", "ดนตรี"],
    size: [GUITAR_W, GUITAR_H, 8],
    wall: 6,
    build: () => guitar(finish.colour),
  })),
  ...inFinishes([BLACK, HONEY, CORAL, TEAL], (finish) => ({
    model: "dartboard",
    category: "fun",
    name: { en: "Dartboard", th: "กระดานปาเป้า" },
    search: ["darts", "game", "ลูกดอก", "ปาลูกดอก"],
    size: [DARTS, DARTS, 9],
    wall: 28,
    build: () => dartBoard(finish.colour),
  })),
  ...inFinishes([CORAL, NAVY, TEAL], (finish) => ({
    model: "basket-hoop",
    category: "fun",
    name: { en: "Basketball hoop", th: "แป้นบาสติดผนัง" },
    search: ["basketball", "sport", "บาสเกตบอล", "ห่วงบาส"],
    size: [HOOP_W, HOOP_H, HOOP_D],
    wall: 32,
    build: () => basketHoop(finish.colour),
  })),
  ...SURF_GRAPHICS.flatMap((graphic) =>
    inFinishes(BOARDS, (finish) => ({
      model: `surfboard-${graphic.id}`,
      category: "fun",
      name: graphic.name,
      search: ["surf", "beach", "เซิร์ฟ", "ทะเล"],
      size: [SURF_W, SURF_H, SURF_D],
      wall: 2,
      build: () => surfboard(finish.colour, graphic),
    })),
  ),
  ...DECK_GRAPHICS.flatMap((graphic) =>
    inFinishes(BOARDS, (finish) => ({
      model: `skate-deck-${graphic.id}`,
      category: "fun",
      name: graphic.name,
      search: ["skateboard", "deck", "สเก็ตบอร์ด"],
      size: [SKATE_W, DECK_H, 9],
      wall: 14,
      build: () => skateDeck(finish.colour, graphic),
    })),
  ),
  ...inFinishes([TEAL, CORAL, MUSTARD, NAVY, ROSE], (finish) => ({
    model: "wall-bicycle",
    category: "fun",
    name: { en: "Bicycle on wall hooks", th: "จักรยานแขวนผนัง" },
    search: ["bike", "bicycle", "cycling", "จักรยาน"],
    size: [BIKE_W, BIKE_H, 11],
    wall: 24,
    build: () => wallBike(finish.colour),
  })),
  ...MASKS.flatMap((face) =>
    inFinishes([CORAL, MUSTARD, TEAL, PLUM], (finish) => ({
      model: `mask-${face.id}`,
      category: "walls",
      name: face.name,
      search: ["mask", "หน้ากาก", ...face.search],
      size: [face.rows[0]!.length, Math.floor((face.rows.length * 4) / 3), 6],
      wall: 38,
      build: () => mask(finish.colour, face),
    })),
  ),
];
