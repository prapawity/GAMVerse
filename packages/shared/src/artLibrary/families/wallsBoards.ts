import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { mixRgb, type Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, CREAM, INK, METAL, MUSTARD, NAVY, PAPER, PLUM, ROSE, TEAL, WOODS, noise, rgb, tone } from "../materials.js";
import { FRAMES, FRAME_DEPTH, FRAME_EDGE, STEEL, WHITE, frameRing, wallGrid } from "./wallsCommon.js";
import * as motifs from "./wallsMotifs.js";
import { Painting, type Ink } from "./wallsPainting.js";

// Boards to write and pin on, calendars and photographs.

const NOTES = ["#ffd45e", "#ff9fb2", "#9ad8c8", "#a9b8ff", "#ffb37a"].map(rgb);
const PIN_RED = rgb("#e2354a"),
  SCRIBBLE = rgb("#b9b4cc");

/** A sheet that stands one cube out from the board, with rows of writing. */
function sheet(
  grid: ArtGrid,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  colour: Rgb,
  writing: "lines" | "tick" | "none" = "lines",
): ArtGrid {
  return grid.box(x, y, z, w, h, 1, (_x, _y, _z, u, v) => {
    if (writing === "tick" && u + 1 >= w / 2 - 2 && u <= w / 2 + 1 && Math.abs(u - w / 2 + 0.5) + 2 === v)
      return tone(colour, 0.6);
    if (writing === "lines" && v % 3 === 1 && u > 0 && u < w - 1 - ((v * 5) % 3) && v < h - 1) return tone(colour, 0.74);
    return v === 0 ? tone(colour, 0.9) : colour;
  });
}
const pin = (grid: ArtGrid, x: number, y: number, z: number, colour: Rgb) =>
  grid.box(x, y, z, 2, 2, 1, (_x, _y, _z, u, v) => (u === 0 && v === 1 ? tone(colour, 1.3) : colour));

/** A small photograph: any motif, painted for its own size. */
function photo(
  grid: ArtGrid,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  view: motifs.Motif,
  border: Rgb = WHITE,
  foot = 1,
): void {
  const picture = new Painting(w - 2, h - 1 - foot, y + foot);
  view(picture);
  grid.box(
    x,
    y,
    z,
    w,
    h,
    1,
    (_x, _y, _z, u, v) => (u > 0 && u < w - 1 && v >= foot && v < h - 1 ? picture.at(u - 1, v - foot) : border) ?? border,
  );
}

// ---- small views for photographs

const beachPhoto: motifs.Motif = (c) => {
  c.fill(rgb("#8fd8f0"))
    .rect(0, 0, c.w, c.h * 0.55, rgb("#4fb3cf"))
    .rect(0, 0, c.w, c.h * 0.3, rgb("#ffe0a0"))
    .disc(c.w * 0.75, c.h * 0.8, 2, rgb("#fff6cf"))
    .polygon(
      [[1, c.h * 0.3], [4, c.h * 0.8], [7, c.h * 0.3]],
      CORAL.colour,
    );
};
const forestPhoto: motifs.Motif = (c) => {
  c.fill(rgb("#ffd9a0")).ridge((x) => c.h * 0.5 + Math.sin(x) * 1.2, rgb("#7fbf8a"));
  motifs.pine(c, 3, 1, c.h * 0.8, rgb("#2f7546"));
  motifs.pine(c, c.w - 4, 0, c.h * 0.6, rgb("#3f9150"));
};
const catPhoto: motifs.Motif = (c) => {
  c.fill(rgb("#b7a4e8"))
    .disc(c.w / 2, c.h * 0.4, c.w * 0.32, rgb("#f4a14e"))
    .rect(c.w / 2 - 3, c.h * 0.6, 2, 3, rgb("#f4a14e"))
    .rect(c.w / 2 + 1, c.h * 0.6, 2, 3, rgb("#f4a14e"))
    .dot(c.w / 2 - 2, c.h * 0.45, INK)
    .dot(c.w / 2 + 1, c.h * 0.45, INK);
};
/** Faces side by side; colours are skin, hair and shirt of each. */
const people =
  (back: string, faces: readonly (readonly [skin: string, hair: string, shirt: string, height: number])[]): motifs.Motif =>
  (c) => {
    c.fill(rgb(back));
    faces.forEach(([skin, hair, shirt, height], i) => {
      const x = ((i + 0.5) * c.w) / faces.length,
        y = c.h * height;
      c.where((px, py) => py < y - 1 && Math.abs(px + 0.5 - x) < 3.4 - (py > y - 3 ? 1 : 0), rgb(shirt))
        .disc(x, y + 1.6, 3.1, rgb(hair))
        .disc(x, y + 0.6, 2.4, rgb(skin))
        .dot(x - 1.5, y, INK)
        .dot(x + 0.5, y, INK);
    });
  };
const couple = people("#ffdfa8", [["#ffd9b8", "#8a4a35", "#e8735f", 0.5], ["#d99a70", "#2d2140", "#3fa79a", 0.58]]);
const family = people("#bfe3f5", [
  ["#d99a70", "#2d2140", "#46569c", 0.6], ["#ffd9b8", "#e08a45", "#e9b44c", 0.34], ["#f2c39b", "#5a3f48", "#ec93a5", 0.55],
]);
const child = people("#ffc8dd", [["#ffd9b8", "#c9743c", "#7f9c4e", 0.42]]);
const grandma = people("#cdeac0", [["#f2c39b", "#e6e2f0", "#8d62b8", 0.45]]);

// ---- boards

const CORK_W = 62,
  CORK_H = 40;
function corkBoard(frame: Rgb): ArtGrid {
  const grid = wallGrid(CORK_W, CORK_H, 5);
  grid.box(2, 2, 0, CORK_W - 4, CORK_H - 4, 2, (x, y) => (noise(x >> 2, y >> 2, 2) > 0.8 ? rgb("#cf9d66") : rgb("#dbae78")));
  frameRing(grid, 0, 0, CORK_W, CORK_H, 3, frame);
  sheet(grid, 5, 19, 2, 13, 16, PAPER);
  pin(grid, 10, 33, 3, PIN_RED);
  photo(grid, 22, 18, 2, 18, 17, forestPhoto, WHITE, 3);
  pin(grid, 30, 33, 3, TEAL.colour);
  sheet(grid, 44, 21, 2, 13, 13, NOTES[2]!);
  pin(grid, 49, 32, 3, MUSTARD.colour);
  photo(grid, 6, 4, 2, 16, 14, couple, WHITE, 3);
  sheet(grid, 26, 4, 2, 12, 12, NOTES[0]!);
  pin(grid, 31, 14, 3, PLUM.colour);
  sheet(grid, 42, 4, 2, 14, 14, NOTES[1]!, "none");
  // A heart on the last note.
  for (const [x, y, w] of [[48, 7, 2], [46, 9, 6], [45, 11, 8], [45, 13, 3], [50, 13, 3]] as const)
    grid.box(x, y, 3, w, 2, 1, PIN_RED);
  return grid;
}

const CALENDAR_W = 24,
  CALENDAR_H = 34;
function calendar(colour: Rgb): ArtGrid {
  const grid = wallGrid(CALENDAR_W, CALENDAR_H, 3),
    view = new Painting(CALENDAR_W - 2, 13, 17);
  beachPhoto(view);
  grid
    .box(1, 0, 0, CALENDAR_W - 2, 3, 1, tone(PAPER, 0.86))
    .box(0, 1, 0, CALENDAR_W, CALENDAR_H - 3, 2, (_x, _y, _z, _u, v) => (v === 0 ? tone(PAPER, 0.88) : PAPER));
  grid
    .box(1, 17, 1, CALENDAR_W - 2, 13, 1, view.paint())
    .box(0, 14, 1, CALENDAR_W, 3, 1, colour)
    .box(3, 15, 1, 8, 1, 1, WHITE);
  for (let day = 0; day < 13; day += 1) {
    const x = 3 + (day % 5) * 4,
      y = 10 - Math.floor(day / 5) * 4;
    grid.box(x, y, 1, 3, 3, 1, day === 7 ? PIN_RED : day % 5 === 4 ? rgb("#f0a898") : SCRIBBLE);
  }
  for (let x = 2; x < CALENDAR_W - 1; x += 3) grid.box(x, CALENDAR_H - 3, 1, 1, 3, 2, METAL);
  return grid.box(0, CALENDAR_H - 4, 0, CALENDAR_W, 1, 2, tone(colour, 0.9));
}

const SMILE: readonly string[] = [
  "  kkkkk  ",
  " kyyyyyk ",
  "kyykykyyk",
  "kyykykyyk",
  "kyyyyyyyk",
  "kykyyykyk",
  "kyykkkyyk",
  " kyyyyyk ",
  "  kkkkk  ",
];
const WHITEBOARD_W = 76,
  WHITEBOARD_H = 48;
function whiteboard(frame: Rgb): ArtGrid {
  const grid = wallGrid(WHITEBOARD_W, WHITEBOARD_H, 6),
    base = 5,
    w = WHITEBOARD_W - 4,
    h = WHITEBOARD_H - base - 2;
  const drawing = new Painting(w, h, base);
  drawing.fill(rgb("#f8f9ff"));
  const box = (x: number, y: number, ink: Ink) =>
    drawing.path(
      [[x, y], [x + 11, y], [x + 11, y + 8], [x, y + 8], [x, y]],
      ink,
      2,
    );
  // On the left a plan of three boxes with arrows, on the right a chart that goes up.
  box(2, 29, NAVY.colour);
  box(22, 29, TEAL.colour);
  box(22, 13, CORAL.colour);
  drawing.rect(15, 33, 4, 2, INK).polygon(
    [[18, 31], [18, 37], [22, 34]],
    INK,
  );
  drawing.rect(27, 25, 2, 4, INK).polygon(
    [[25, 27], [31, 27], [28, 23]],
    INK,
  );
  drawing.rect(41, 6, 2, 31, INK).rect(41, 6, 29, 2, INK);
  [
    [6, TEAL], [10, MUSTARD], [8, NAVY], [16, CORAL],
  ].forEach(([tall, ink], i) => drawing.rect(45 + i * 6, 8, 4, tall as number, (ink as typeof TEAL).colour));
  drawing
    .path(
      [[44, 18], [51, 23], [57, 21], [65, 31]],
      PLUM.colour,
      2,
    )
    .polygon(
      [[60, 33], [69, 35], [68, 26]],
      PLUM.colour,
    );
  drawing.stamp(3, 13, SMILE, { k: INK, y: rgb("#ffe27a") });
  grid
    .box(0, base - 2, 0, WHITEBOARD_W, WHITEBOARD_H - base + 2, 3, (_x, _y, _z, u, v) =>
      u === 0 || v === WHITEBOARD_H - base + 1 ? tone(frame, 1.12) : u === WHITEBOARD_W - 1 ? tone(frame, 0.84) : frame,
    )
    .box(2, base, 2, w, h, 1, drawing.paint());
  [[5, 1], [17, 0], [29, 1]].forEach(([x, y], i) => sheet(grid, x!, y! + base, 3, 9, 9, NOTES[i]!));
  grid
    .box(8, 1, 0, WHITEBOARD_W - 16, 2, 6, STEEL)
    .box(12, 3, 3, 8, 2, 2, CORAL.colour)
    .box(24, 3, 3, 8, 2, 2, NAVY.colour)
    .box(36, 3, 3, 8, 2, 2, TEAL.colour)
    .box(52, 3, 2, 10, 3, 3, (_x, _y, _z, _u, v) => (v === 0 ? INK : MUSTARD.colour));
  return grid.box(4, 0, 0, 2, 3, 2, INK).box(WHITEBOARD_W - 6, 0, 0, 2, 3, 2, INK);
}

const CHALK = rgb("#f4f1e6"),
  CHALK_YELLOW = rgb("#ffe08a"),
  CHALK_PINK = rgb("#ffb0bd"),
  CHALK_BLUE = rgb("#a8dcf0");
const BLACKBOARD_W = 72,
  BLACKBOARD_H = 46;
/** A school board: a sum, a house, three flowers and the sun in chalk. */
function blackboard(frame: Rgb): ArtGrid {
  const grid = wallGrid(BLACKBOARD_W, BLACKBOARD_H, 6),
    base = 5,
    w = BLACKBOARD_W - FRAME_EDGE * 2,
    h = BLACKBOARD_H - base - FRAME_EDGE;
  const slate = rgb("#3f7a63"),
    board = new Painting(w, h, base).fill(slate);
  board.text(3, h - 16, "2+2=4", CHALK, 2);
  board.disc(w - 11, h - 10, 5.4, CHALK_YELLOW, 6);
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    board.line(
      w - 12 + Math.cos(a) * 7.4,
      h - 11 + Math.sin(a) * 8,
      w - 12 + Math.cos(a) * 9,
      h - 11 + Math.sin(a) * 10,
      CHALK_YELLOW,
      2,
    );
  }
  board
    .path(
      [[5, 2], [5, 11], [21, 11], [21, 2], [5, 2]],
      CHALK,
      2,
    )
    .path(
      [[2, 10], [13, 19], [24, 10]],
      CHALK_PINK,
      2,
    )
    .rect(11, 3, 5, 6, CHALK_BLUE);
  for (const [x, ink] of [[33, CHALK_PINK], [45, CHALK_BLUE], [57, CHALK_YELLOW]] as const)
    board
      .rect(x - 1, 1, 2, 8, rgb("#a6dca0"))
      .rect(x + 1, 3, 3, 2, rgb("#a6dca0"))
      .disc(x, 12, 4.4, ink, 5)
      .disc(x, 12, 1.6, CHALK, 2);
  grid.box(FRAME_EDGE, base, 0, w, h, 2, board.paint());
  frameRing(grid, 0, base - 3, BLACKBOARD_W, BLACKBOARD_H - base + 3, 3, frame);
  grid
    .box(4, 1, 0, BLACKBOARD_W - 8, 2, 6, (_x, _y, _z, _u, v) => tone(frame, v ? 1.08 : 0.84))
    .box(10, 3, 3, 6, 1, 1, CHALK)
    .box(18, 3, 4, 5, 1, 1, CHALK_PINK)
    .box(25, 3, 3, 4, 1, 1, CHALK_YELLOW);
  return grid
    .box(46, 3, 2, 12, 3, 3, (_x, _y, _z, _u, v) => (v === 0 ? CREAM.colour : TEAL.colour))
    .box(3, 0, 0, 2, 3, 2, INK)
    .box(BLACKBOARD_W - 5, 0, 0, 2, 3, 2, INK);
}

const MENU_W = 46,
  MENU_H = 54;
/** What the café has today. */
function menuBoard(frame: Rgb): ArtGrid {
  const grid = wallGrid(MENU_W, MENU_H, 4),
    w = MENU_W - FRAME_EDGE * 2,
    h = MENU_H - FRAME_EDGE * 2;
  const board = new Painting(w, h, FRAME_EDGE).fill(rgb("#3d3a52"));
  board.centredText(0, w, h - 16, "MENU", CHALK_YELLOW, 2);
  // Two dishes with their prices, and a big steaming cup in chalk.
  for (const [y, ink, length] of [[h - 22, CHALK_PINK, 18], [h - 27, CHALK_BLUE, 22]] as const)
    board.rect(4, y, length, 2, ink).rect(w - 10, y, 6, 2, CHALK_YELLOW);
  board
    .polygon(
      [[9, 12], [11, 2], [26, 2], [28, 12]],
      CHALK,
    )
    .rect(12, 9, 13, 3, rgb("#a5673f"))
    .ring(29, 8, 5, 2, CHALK)
    .path(
      [[14, 14], [13, 16], [15, 18]],
      CHALK_PINK,
      2,
    )
    .path(
      [[21, 14], [20, 16], [22, 18]],
      CHALK_PINK,
      2,
    );
  grid.box(FRAME_EDGE, FRAME_EDGE, 0, w, h, 2, board.paint());
  frameRing(grid, 0, 0, MENU_W, MENU_H, 3, frame);
  return grid.box(MENU_W / 2 - 2, MENU_H - 2, 3, 4, 2, 1, METAL);
}

const KANBAN_W = 100,
  KANBAN_H = 52;
function kanbanWall(): ArtGrid {
  const grid = wallGrid(KANBAN_W, KANBAN_H, 5),
    lane = 24,
    heads = [CORAL, MUSTARD, NAVY, TEAL],
    titles = ["TODO", "NOW", "TEST", "OK"];
  const back = new Painting(KANBAN_W, KANBAN_H).fill(rgb("#efe6f7"));
  heads.forEach(({ colour }, i) => {
    const x = 2 + i * lane;
    back
      .rect(x, 2, lane - 1, KANBAN_H - 4, mixRgb(colour, WHITE, 0.6))
      .rect(x, KANBAN_H - 11, lane - 1, 9, colour)
      .text(x + 3, KANBAN_H - 9, titles[i]!, WHITE);
  });
  grid.box(0, 0, 0, KANBAN_W, KANBAN_H, 2, (_x, _y, _z, u, v) =>
    u < 1 || v < 1 || u >= KANBAN_W - 1 || v >= KANBAN_H - 1 ? tone(PLUM.colour, 0.9) : back.at(u, v),
  );
  const cards = [5, 3, 2, 5];
  cards.forEach((count, i) => {
    for (let card = 0; card < count; card += 1) {
      const column = card % 2,
        x = 4 + i * lane + column * 10 + (card % 3),
        y = KANBAN_H - 22 - Math.floor(card / 2) * 12 - (card % 3);
      sheet(grid, x, y, 2, 9, 9, NOTES[(i * 2 + card) % NOTES.length]!, i === 3 ? "tick" : "lines");
    }
  });
  // One card is just being moved: it hangs crooked over the line, held by a magnet.
  sheet(grid, 44, 14, 3, 10, 10, NOTES[4]!);
  return pin(grid, 48, 23, 4, PIN_RED);
}

// ---- photographs

const POLAROID_W = 80,
  POLAROID_H = 24;
/** Photographs on a string with wooden pegs. */
function polaroidString(): ArtGrid {
  const grid = wallGrid(POLAROID_W, POLAROID_H, 3),
    string = (x: number) => POLAROID_H - 3 - Math.round(Math.sin((x / (POLAROID_W - 1)) * Math.PI) * 6);
  for (let x = 0; x < POLAROID_W; x += 1) grid.box(x, string(x), 0, 1, 1, 1, rgb("#b98a5e"));
  const views = [beachPhoto, couple, forestPhoto, catPhoto, family];
  views.forEach((view, i) => {
    const x = 3 + i * 15 + (i % 2),
      top = string(x + 6) + 1,
      h = 16;
    photo(grid, x, top - h, 1, 13, h, view, WHITE, 4);
    grid.box(x + 5, top - 2, 2, 2, 4, 1, [CORAL, MUSTARD, TEAL, ROSE, NAVY][i]!.colour);
  });
  return grid.box(0, POLAROID_H - 3, 0, 2, 3, 2, METAL).box(POLAROID_W - 2, POLAROID_H - 3, 0, 2, 3, 2, METAL);
}

const FAMILY_W = 82,
  FAMILY_H = 54;
/** Seven frames that grew over the years. */
function photoWall(frame: Rgb): ArtGrid {
  const grid = wallGrid(FAMILY_W, FAMILY_H, FRAME_DEPTH),
    other = tone(frame, 0.82);
  const hang = (x: number, y: number, w: number, h: number, colour: Rgb, view: motifs.Motif) => {
    const canvas = new Painting(w - 6, h - 6, y + 3);
    view(canvas);
    grid.box(x + 2, y + 2, 0, w - 4, h - 4, 1, WHITE).box(x + 3, y + 3, 0, w - 6, h - 6, 1, canvas.paint());
    const ring = wallGrid(w, h, FRAME_DEPTH);
    grid.add(frameRing(ring, 0, 0, w, h, FRAME_DEPTH, colour, 2), x, y, 0);
  };
  hang(24, 21, 32, 25, frame, family);
  hang(3, 28, 18, 22, other, grandma);
  hang(0, 5, 21, 19, frame, beachPhoto);
  hang(25, 0, 14, 17, other, catPhoto);
  hang(42, 0, 16, 17, frame, forestPhoto);
  hang(59, 31, 23, 23, other, couple);
  hang(61, 7, 18, 20, frame, child);
  return grid;
}

const CALENDAR_COLOURS = [CORAL, TEAL, MUSTARD, NAVY] as const;
const METAL_FRAMES = [
  { id: "silver", name: { en: "silver", th: "เงิน" }, swatch: STEEL, colour: STEEL },
  ...WOODS.slice(0, 2),
  TEAL,
  CORAL,
] as const;

export const BOARD_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(WOODS, (finish) => ({
    model: "board-cork",
    category: "office",
    name: { en: "Corkboard with notes", th: "บอร์ดไม้ก๊อกติดโน้ต" },
    search: ["pin board", "notes", "บอร์ด", "โน้ต"],
    size: [CORK_W, CORK_H, 5],
    wall: 32,
    build: () => corkBoard(finish.colour),
  })),
  ...inFinishes(METAL_FRAMES, (finish) => ({
    model: "board-white",
    category: "office",
    name: { en: "Wall whiteboard", th: "ไวท์บอร์ดติดผนัง" },
    search: ["whiteboard", "plan", "กระดานขาว", "กระดาน"],
    size: [WHITEBOARD_W, WHITEBOARD_H, 6],
    wall: 26,
    build: () => whiteboard(finish.colour),
  })),
  ...inFinishes(WOODS, (finish) => ({
    model: "board-chalk",
    category: "office",
    name: { en: "Blackboard", th: "กระดานดำ" },
    search: ["chalkboard", "school", "ชอล์ก", "โรงเรียน"],
    size: [BLACKBOARD_W, BLACKBOARD_H, 6],
    wall: 26,
    build: () => blackboard(finish.colour),
  })),
  ...inFinishes(WOODS, (finish) => ({
    model: "board-menu",
    category: "kitchen",
    name: { en: "Café menu board", th: "กระดานเมนูร้านกาแฟ" },
    search: ["menu", "coffee", "เมนู", "กาแฟ"],
    size: [MENU_W, MENU_H, 4],
    wall: 22,
    build: () => menuBoard(finish.colour),
  })),
  single({
    model: "board-kanban",
    category: "office",
    name: { en: "Kanban wall", th: "กระดานแบ่งงานติดผนัง" },
    search: ["kanban", "agile", "tasks", "sticky notes", "คัมบัง", "งาน"],
    size: [KANBAN_W, KANBAN_H, 5],
    wall: 22,
    build: kanbanWall,
  }),
  ...inFinishes(CALENDAR_COLOURS, (finish) => ({
    model: "calendar",
    category: "walls",
    name: { en: "Wall calendar", th: "ปฏิทินแขวน" },
    search: ["date", "month", "วันที่"],
    size: [CALENDAR_W, CALENDAR_H, 3],
    wall: 34,
    build: () => calendar(finish.colour),
  })),
  single({
    model: "polaroid-string",
    category: "walls",
    name: { en: "Photographs on a string", th: "รูปถ่ายแขวนบนเชือก" },
    search: ["polaroid", "photo", "โพลารอยด์", "รูปถ่าย"],
    size: [POLAROID_W, POLAROID_H, 3],
    wall: 44,
    build: polaroidString,
  }),
  ...inFinishes(FRAMES, (finish) => ({
    model: "photo-wall",
    category: "walls",
    name: { en: "Family photo wall", th: "ผนังรูปถ่ายครอบครัว" },
    search: ["photo", "frames", "family", "รูปถ่าย", "ครอบครัว"],
    size: [FAMILY_W, FAMILY_H, FRAME_DEPTH],
    wall: 22,
    build: () => photoWall(finish.colour),
  })),
];
