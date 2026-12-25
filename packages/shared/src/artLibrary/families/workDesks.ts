import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import { BIRCH, CORAL, CREAM, DARKWOOD, HONEY, INK, LAMP_LIGHT, METAL, MOSS, MUSTARD, NAVY, PAPER, PLUM, ROSE, TEAL, WALNUT,
  WHITEWOOD, WOODS,
  rgb, tone, wood } from "../materials.js";
import { bookPile, keyboard, monitor, mouse, mug, paperSheet, pottedSprout } from "../smallThings.js";
import { callMonitor, deskMonitor, openLaptop } from "./workComputers.js";
import { drawer, fourLegs, frontPicture, inRing, oval, ownFinish, panel, stickyNote, STICKY_NOTES, topPicture, word,
  type Coloured,
  type Palette } from "./workParts.js";
import { calculator, deskPhone, headphones, letterTray, notebook, penCup, readingLamp,
  smallCounterBell } from "./workTabletop.js";

// Desks for one or two people, empty and in use. People sit in front, so every desk is open there.

const DESK_TOP = 23, HIGH_TOP = 37, COUNTER_TOP = 34;
const GLOW = ART_EFFECT.glow, BLINK = ART_EFFECT.blink;
const BRASS = rgb("#e7b85a"), STEEL_WHITE = rgb("#e9ecf4"), LEATHER_GREEN = rgb("#5f9a7c");

// ---------- desks in use, first set

/** A desk with drawers. `seed` picks what lies on it, so that no two desks of a team look the same. */
function dressedDesk(colour: Rgb, seed: number): ArtGrid {
  const desk = new ArtGrid(50, 42, 28).add(deskBody(colour), 0, 0, 0);
  if (seed === CALL_DESK) return callDesk(desk);
  const twoScreens = seed % 3 === 1;
  desk.add(deskMonitor(seed, 20, DESK_TOP), twoScreens ? 4 : 13, DESK_TOP, 2);
  if (twoScreens) desk.add(deskMonitor(seed + 2, 20, DESK_TOP), 25, DESK_TOP, 2);
  desk.add(keyboard(), 14, DESK_TOP, 15).add(mouse(), 32, DESK_TOP, 16);
  const things = [mug(CORAL.colour), bookPile(seed), pottedSprout(CREAM.colour), paperSheet()];
  desk.add(things[seed]!, 38, DESK_TOP, 14);
  if (!twoScreens) desk.add(things[(seed * 2 + 3) % 6]!, 1, DESK_TOP, 3);
  if (seed % 2 === 1) desk.add(paperSheet(), 2, DESK_TOP, 14);
  if (seed % 3 === 0) desk.add(pottedSprout(CREAM.colour), 38, DESK_TOP, 3);
  return seed % 4 < 2 ? stickyNote(desk, 43, 11, 26, STICKY_NOTES[seed]!) : desk;
}
const CALL_DESK = 3;
/** For online meetings: a wide screen with two faces, one notebook, a cup and a plant. Nothing else competes with the faces. */
const callDesk = (desk: ArtGrid): ArtGrid => desk.add(callMonitor(24, DESK_TOP), 11, DESK_TOP, 2)
  .add(keyboard(), 15, DESK_TOP, 15)
  .add(mouse(), 33, DESK_TOP, 16).add(notebook(CORAL.colour), 1, DESK_TOP, 12).add(mug(TEAL.colour), 41, DESK_TOP, 16)
  .add(pottedSprout(CREAM.colour, 1), 39, DESK_TOP, 3);

/** Top, one leg panel on the left and a chest with three drawers on the right. */
function deskBody(colour: Rgb): ArtGrid {
  const desk = new ArtGrid(50, DESK_TOP, 28), side = tone(colour, 0.82);
  desk.box(1, 0, 3, 3, DESK_TOP - 2, 22, wood(side, 9, "y")).box(1, 0, 25, 3, 2, 1, INK).box(4, 6, 3, 30, 13, 1, side);
  desk.box(34, 1, 3, 15, DESK_TOP - 3, 22, wood(colour, 20, "y")).box(35, 0, 4, 13, 1, 20, INK);
  for (const [y, h] of [[1, 8], [9, 6], [15, 6]] as const) drawer(desk, 35, y, 25, 13, h, tone(colour, 1.08), BRASS);
  return desk.roundTop(0, DESK_TOP - 2, 1, 50, 2, 27, 2, wood(colour, 9));
}

// ---------- desks in use, with a trade of their own

const PAINTING = [
  "ssssssssssssssssss", "sssssssssssyyyssss", "sswwwsssssyyyyysss", "swwwwwssssyyyyysss", "ssssssssssyyyyysss",
  "ppsssssssssyyyssss", "ppppssspppssssssss", "mpppppppppppsspppp", "mmmppmmmmppppppppp", "mmmmmmmmmmmmppmmmm",
  "tmmmmmmttttmmmmmmt", "tttttttttttttttttt",
];
const PAINTING_COLOURS: Palette = { s: rgb("#ffc9a8"), y: rgb("#fff0b0"), w: rgb("#ffe6d6"), p: rgb("#c793d6"), m: rgb("#7d7fd1"),
  t: rgb("#3f5fa8") };
const SWATCHES = ["cc.tt.yy", "cc.tt.yy", "........", "pp.nn.gg", "pp.nn.gg"];
/** For drawing: a large picture on the screen, a pen tablet, colour cards and paint. */
function artistDesk(colour: Rgb): ArtGrid {
  const desk = new ArtGrid(50, 42, 28).add(deskBody(colour), 0, 0, 0).add(monitor(2, 22), 12, DESK_TOP, 2);
  desk.box(13, 29, 7, 20, 12, 1, rgb("#ffc9a8"), GLOW);
  frontPicture(desk, PAINTING.slice(0, 9), PAINTING_COLOURS, 14, 29, 7, GLOW);
  desk.roundTop(12, DESK_TOP, 14, 20, 1, 12, 1, INK).box(14, DESK_TOP, 16, 14, 1, 8, rgb("#5a5470"))
    .box(29, DESK_TOP, 17, 2, 1, 2, rgb("#8ff0d2"), GLOW);
  desk.bar(24, DESK_TOP + 1, 21, 31, DESK_TOP + 2, 16, 1, PAPER);
  desk.box(1, DESK_TOP, 17, 10, 1, 7, PAPER);
  topPicture(desk, SWATCHES, { c: CORAL.colour, t: TEAL.colour, y: MUSTARD.colour, p: PLUM.colour, n: NAVY.colour,
    g: MOSS.colour }, 2, DESK_TOP, 18);
  for (const [i, paint] of [CORAL.colour, MUSTARD.colour, TEAL.colour].entries())
    desk.cylinder(37.5 + i * 4.5, DESK_TOP, 22 - i, 2, 3, PAPER)
    .cylinder(37.5 + i * 4.5, DESK_TOP + 3, 22 - i, 2, 1, paint);
  return desk.add(penCup(CORAL.colour), 1, DESK_TOP, 4).add(pottedSprout(CREAM.colour, 1), 38, DESK_TOP, 4);
}

const CODE = [
  "nnnnnnnnnn", "npppnnnnnn", "nnngggnnnn", "nnnooooonn", "nnnnbbbnnn", "nnngggggnn", "nppnnnnnnn", "nnnbbbbnnn",
  "nnnoonnnnn", "nnnngggnnn", "nnnbbnnnnn", "npppppnnnn", "nnnnnnnnnn", "ngggnnnnnn",
];
const CODE_COLOURS: Palette = { n: rgb("#262a45"), p: rgb("#ff93b5"), g: rgb("#8be0c4"), o: rgb("#ffb37a"), b: rgb("#9cb4ff") };
/** For programming: a second screen turned upright, three mugs, a listening duck. */
function coderDesk(colour: Rgb): ArtGrid {
  const desk = new ArtGrid(50, 48, 28).add(deskBody(colour), 0, 0, 0).add(monitor(0, 22), 5, DESK_TOP, 2);
  desk.roundTop(30, DESK_TOP, 3, 9, 1, 6, 2, METAL).box(33, DESK_TOP + 1, 4, 2, 6, 2, METAL)
    .softBox(28, DESK_TOP + 4, 5, 13, 21, 2, 1, INK);
  frontPicture(desk, CODE, CODE_COLOURS, 29, DESK_TOP + 5, 7, GLOW);
  desk.add(littleDuck(), 1, DESK_TOP, 17).add(keyboard(), 16, DESK_TOP, 17).add(mouse(), 33, DESK_TOP, 18);
  desk.add(mug(CORAL.colour), 43, DESK_TOP, 8).add(mug(MUSTARD.colour), 44, DESK_TOP, 15).add(mug(TEAL.colour), 39, DESK_TOP, 20);
  for (const [i, x] of [6, 13].entries()) stickyNote(desk, x, 39, 7, STICKY_NOTES[i]!);
  return stickyNote(desk, 42, 11, 26, STICKY_NOTES[3]!);
}

/** The duck of workTabletop.ts at two thirds of its size, so that it does not hide the keyboard. */
function littleDuck(): ArtGrid {
  const duck = new ArtGrid(13, 11, 7), yellow = rgb("#ffcf45"), light = rgb("#ffdf6e");
  duck.softBox(3, 0, 0, 10, 5, 7, 2, yellow).box(11, 5, 2, 2, 2, 3, light).softBox(2, 5, 1, 6, 6, 5, 2, light);
  return duck.box(0, 6, 2, 3, 2, 3, rgb("#ff8a3c")).box(4, 7, 5, 2, 2, 1, INK).box(4, 7, 1, 2, 2, 1, INK)
    .box(6, 2, 6, 5, 2, 1, tone(yellow, 0.84));
}

/** For people who water: plants along the back, a can beside the laptop. */
function plantLoverDesk(colour: Rgb): ArtGrid {
  const desk = new ArtGrid(50, 37, 28).add(deskBody(colour), 0, 0, 0);
  desk.add(pottedSprout(CORAL.colour, 1), 1, DESK_TOP, 1).add(pottedSprout(CREAM.colour), 11, DESK_TOP, 1);
  desk.box(28, DESK_TOP, 1, 21, 4, 9, wood(HONEY.colour, 4)).add(pottedSprout(MUSTARD.colour, 1), 29, DESK_TOP + 3, 1)
    .add(pottedSprout(ROSE.colour), 39, DESK_TOP + 3, 1);
  desk.add(openLaptop(tone(METAL, 1.1)), 16, DESK_TOP, 13).add(pottedSprout(TEAL.colour), 2, DESK_TOP, 15);
  return desk.add(wateringCan(CORAL.colour), 36, DESK_TOP, 14);
}
function wateringCan(colour: Rgb): ArtGrid {
  const can = new ArtGrid(12, 11, 8), light = tone(colour, 1.12);
  can.cylinder(5, 0, 4, 3.6, 6, colour).cylinder(5, 5, 4, 2.6, 1, rgb("#8fd3f5")).bar(8, 2, 4, 10, 7, 4, 1, light)
    .box(9, 7, 3, 3, 2, 3, light);
  return can.box(0, 2, 3, 1, 5, 2, light).box(1, 6, 3, 1, 2, 2, light).box(2, 8, 3, 5, 1, 2, light);
}

const LEDGER = [
  "pppppppbppppppp", "pgggpppbpgggppp", "pppppppbppppppp", "pllllppbplllllp", "pppppppbppppppp", "plllpppbpllllpp",
  "pppppppbppppppp", "pllllppbplllllp", "pppppppbppppppp", "pppprrpbppprrrp", "pppppppbppppppp",
];
/** For counting: an open ledger under a warm lamp, a calculator, letter trays and a cup. */
function ledgerDesk(colour: Rgb): ArtGrid {
  const desk = new ArtGrid(50, 42, 28).add(deskBody(colour), 0, 0, 0);
  desk.add(letterTray(TEAL.colour), 0, DESK_TOP, 1).add(readingLamp(MOSS.colour), 21, DESK_TOP, 2)
    .add(mug(MUSTARD.colour), 42, DESK_TOP, 6);
  desk.box(13, DESK_TOP, 14, 17, 1, 13, NAVY.colour);
  topPicture(desk, LEDGER, { p: PAPER, b: rgb("#cfd4e2"), g: TEAL.colour, l: rgb("#aab2cc"), r: CORAL.colour }, 14, DESK_TOP, 15);
  return desk.add(calculator(CORAL.colour), 35, DESK_TOP, 15);
}

// ---------- empty desks

/** Dark woods get light leather, light woods dark leather, so that the writing place always stands out. */
const leatherOn = (wooden: Rgb): Rgb => ([WALNUT.colour, DARKWOOD.colour].includes(wooden) ? rgb("#c57a45") : rgb("#7d4128"));
/** Desk for letters: a brown leather field with a gold line, and on it a sheet, an envelope, and an ink pot with its feather. */
function writingDesk(colour: Rgb): ArtGrid {
  const desk = new ArtGrid(52, DESK_TOP + 18, 28), dark = tone(colour, 0.8), leather = leatherOn(colour);
  // Legs that grow thinner toward brass feet.
  fourLegs(desk, { x: 3, z: 3, w: 46, d: 22 }, 14, 3, wood(dark, 9, "y"));
  fourLegs(desk, { x: 2, z: 2, w: 48, d: 24 }, 11, 5, wood(tone(colour, 0.9), 9, "y"), 10).box(3, 13, 3, 46, 8, 22, dark);
  fourLegs(desk, { x: 3, z: 3, w: 46, d: 22 }, 2, 3, BRASS);
  for (const x of [8, 27]) drawer(desk, x, 13, 25, 18, 8, tone(colour, 1.08), BRASS);
  desk.roundTop(0, DESK_TOP - 2, 0, 52, 2, 28, 2, wood(colour, 9));
  desk.box(8, DESK_TOP - 1, 5, 36, 1, 19, (_x, _y, _z, u, _v, t) => {
    const fromEdge = Math.min(u, 35 - u, t, 18 - t);
    return fromEdge === 1 ? BRASS : fromEdge === 0 ? tone(leather, 0.8) : leather;
  });
  // A begun letter, a sealed envelope, and the ink pot at the back.
  desk.box(20, DESK_TOP, 8, 13, 1, 14, PAPER);
  for (const [z, length] of [[10, 9], [13, 9], [16, 5]] as const) desk.box(22, DESK_TOP, z, length, 1, 1, rgb("#7f86a8"));
  desk.box(10, DESK_TOP, 14, 9, 1, 7, rgb("#ffe3a6"));
  topPicture(desk, ["o.......o", ".o.....o.", "..o...o..", "...rrr...", "...rrr..."], { o: rgb("#c99a55"), r: CORAL.colour }, 10,
    DESK_TOP, 14);
  return inkPot(desk, 40, DESK_TOP, 5);
}
/** A round ink pot with a large white feather in it. (x, z) is its middle. */
function inkPot(desk: ArtGrid, x: number, y: number, z: number): ArtGrid {
  desk.cylinder(x, y, z, 3.6, 4, rgb("#27336b")).cylinder(x, y + 4, z, 2.4, 1, BRASS);
  for (let step = 0; step < 13; step += 1) {
    const width = step < 3 ? 1 : step > 11 ? 2 : step > 9 ? 4 : 5;
    desk.box(x - 1 + Math.floor(step / 3), y + 5 + step, z - 1, width, 1, 1, (_x, _y, _z, u) =>
      (u === 2 ? rgb("#aebbe0") : PAPER));
  }
  return desk;
}

/** Column and foot of a desk that goes up and down: a wide white tube with a thinner steel one that slides out of it. */
function liftingLeg(desk: ArtGrid, x: number, depth: number): void {
  const middle = depth / 2;
  desk.roundTop(x - 2, 0, 1, 9, 2, depth - 1, 2, STEEL_WHITE).box(x, 2, middle - 3, 5, 15, 6, STEEL_WHITE)
    .box(x, 17, middle - 3, 5, 2, 6, CORAL.colour).box(x + 1, 19, middle - 2, 3, HIGH_TOP - 21, 4, tone(METAL, 0.85));
}
const UP_AND_DOWN = [
  "...ww......wwwwww.", "..wwww....wwwwwwww", ".wwwwww....wwwwww.", "wwwwwwww....wwww..", ".wwwwww......ww...",
];
/** A high desk on lifting legs. A plate with an arrow up and one down, and a big red crank, say what it can do. */
function standingDesk(colour: Rgb): ArtGrid {
  const desk = new ArtGrid(56, HIGH_TOP, 29);
  for (const x of [5, 46]) liftingLeg(desk, x, 26);
  desk.box(10, HIGH_TOP - 8, 11, 36, 4, 3, STEEL_WHITE);
  desk.roundTop(0, HIGH_TOP - 3, 0, 56, 3, 26, 3, wood(colour, 9));
  desk.box(12, HIGH_TOP - 14, 24, 22, 11, 1, INK);
  frontPicture(desk, UP_AND_DOWN, { w: rgb("#8ff0b4") }, 14, HIGH_TOP - 13, 24);
  // The crank: a rod out of the frame, an arm down and a red knob to turn.
  return desk.box(39, HIGH_TOP - 6, 14, 3, 3, 12, METAL).box(39, HIGH_TOP - 18, 26, 3, 15, 2, tone(METAL, 1.15))
    .softBox(37, HIGH_TOP - 22, 25, 7, 6, 4, 1, CORAL.colour);
}
function dressedStandingDesk(colour: Rgb): ArtGrid {
  const desk = new ArtGrid(56, HIGH_TOP + 19, 29).add(standingDesk(colour), 0, 0, 0);
  desk.add(callMonitor(26, HIGH_TOP), 15, HIGH_TOP, 2).add(keyboard(), 18, HIGH_TOP, 14).add(mouse(), 36, HIGH_TOP, 15);
  return desk.add(mug(MUSTARD.colour), 47, HIGH_TOP, 15).add(pottedSprout(TEAL.colour, 1), 45, HIGH_TOP, 3)
    .add(notebook(PLUM.colour), 2, HIGH_TOP, 10);
}

const CORNER = { w: 66, d: 56, run: 26, inner: 7 } as const;
/** The top of the corner desk; the inside corner is rounded, so one can sit close to it. */
function inCorner(u: number, t: number): boolean {
  const { w, d, run, inner } = CORNER;
  if ((u > w - 3 && (t < 1 || t > run - 2)) || (t > d - 3 && (u < 1 || u > run - 2)) || (u < 1 && t < 1)) return false;
  if (u < run || t < run) return true;
  return u < run + inner && t < run + inner && Math.hypot(u - run - inner, t - run - inner) > inner;
}
function cornerDesk(colour: Rgb): ArtGrid {
  const { w, d, run } = CORNER, desk = new ArtGrid(w, DESK_TOP, d), side = tone(colour, 0.82);
  desk.box(1, 5, 2, w - 3, 16, 1, side).box(2, 5, 2, 1, 16, d - 6, side)
    .box(w - 5, 0, 3, 3, DESK_TOP - 2, run - 5, wood(side, 9, "y"))
    .box(1, 0, 1, 5, DESK_TOP - 2, 5, side);
  desk.box(3, 1, d - 22, run - 5, DESK_TOP - 3, 19, wood(colour, 20, "y")).box(4, 0, d - 21, run - 7, 1, 17, INK);
  for (const [y, h] of [[1, 8], [9, 6], [15, 6]] as const) drawer(desk, 4, y, d - 3, run - 7, h, tone(colour, 1.08), BRASS);
  return desk.shape(0, DESK_TOP - 2, 0, w, 2, d, (u, _v, t) => inCorner(u, t), cornerGrain(colour));
}
/** Boards along both runs, with a mitre joint where they meet. */
function cornerGrain(colour: Rgb): ArtPaint {
  const across = wood(colour, 9), along = wood(colour, 9, "z");
  return (...place) => {
    const [x, , z] = place;
    return x === z && x < CORNER.run ? tone(colour, 0.8) : painted(x > z ? across : along, place);
  };
}
type Place = [x: number, y: number, z: number, u: number, v: number, w: number];
/** The colour a paint gives to one cube. */
const painted = (paint: ArtPaint, place: Place): Rgb | null => (typeof paint === "function" ? paint(...place) : paint);

function dressedCornerDesk(colour: Rgb): ArtGrid {
  const desk = new ArtGrid(CORNER.w, 42, CORNER.d).add(cornerDesk(colour), 0, 0, 0);
  desk.add(monitor(1, 24), 23, DESK_TOP, 2).add(keyboard(), 27, DESK_TOP, 15).add(mouse(), 45, DESK_TOP, 16);
  desk.add(readingLamp(CORAL.colour), 2, DESK_TOP, 4).add(bookPile(1), 53, DESK_TOP, 3).add(mug(TEAL.colour), 55, DESK_TOP, 16);
  return desk.add(notebook(MUSTARD.colour), 7, DESK_TOP, 20).add(penCup(NAVY.colour), 3, DESK_TOP, 40)
    .add(paperSheet(), 14, DESK_TOP, 40);
}

const BENCH_PLACE = 52;
/** One long top for two people: a chest of drawers for each, room for the knees, and a thin felt screen on posts behind. */
function benchDesk(colour: Rgb, felt: Rgb): ArtGrid {
  const desk = new ArtGrid(BENCH_PLACE * 2, 44, 32), steel = STEEL_WHITE;
  desk.box(50, 0, 3, 4, 21, 3, steel).box(50, 0, 26, 4, 21, 3, steel).box(50, 0, 3, 4, 2, 26, tone(steel, 0.9))
    .box(7, 13, 5, 90, 6, 2, tone(colour, 0.6));
  for (const x of [2, desk.nx - 19]) {
    desk.box(x, 1, 3, 17, DESK_TOP - 3, 25, wood(tone(colour, 0.92), 20, "y")).box(x + 1, 0, 4, 15, 1, 23, INK);
    for (const [y, h] of [[1, 8], [9, 6], [15, 6]] as const) drawer(desk, x + 1, y, 28, 15, h, tone(colour, 1.08), BRASS);
  }
  desk.roundTop(0, DESK_TOP - 2, 0, desk.nx, 2, 32, 2, wood(colour, 9))
    .box(BENCH_PLACE, DESK_TOP - 1, 3, 1, 1, 29, tone(colour, 0.72));
  for (const x of [0, BENCH_PLACE])
    desk.box(x + 2, 27, 0, BENCH_PLACE - 4, 17, 2, felt).box(x + 2, 42, 0, BENCH_PLACE - 4, 2, 2, tone(felt, 1.2))
    .box(x + 6, 18, 0, 2, 9, 2, METAL).box(x + BENCH_PLACE - 8, 18, 0, 2, 9, 2, METAL);
  return desk.roundTop(BENCH_PLACE - 7, DESK_TOP - 1, 4, 14, 1, 5, 1, INK).box(BENCH_PLACE - 5, DESK_TOP - 1, 6, 4, 1, 1, PAPER)
    .box(BENCH_PLACE + 1, DESK_TOP - 1, 6, 4, 1, 1, rgb("#8ff0d2"), GLOW);
}
function dressedBenchDesk(colour: Rgb, felt: Rgb): ArtGrid {
  const desk = benchDesk(colour, felt);
  desk.add(deskMonitor(1, 22), 13, DESK_TOP, 4).add(keyboard(), 15, DESK_TOP, 18).add(mouse(), 33, DESK_TOP, 19)
    .add(mug(CORAL.colour), 4, DESK_TOP, 17)
    .add(pottedSprout(CREAM.colour), 3, DESK_TOP, 5).add(paperSheet(), 39, DESK_TOP, 16);
  desk.add(callMonitor(22, DESK_TOP), 67, DESK_TOP, 4).add(keyboard(), 69, DESK_TOP, 18).add(mouse(), 87, DESK_TOP, 19)
    .add(bookPile(2), 92, DESK_TOP, 5)
    .add(penCup(TEAL.colour), 94, DESK_TOP, 17).add(notebook(MUSTARD.colour), 55, DESK_TOP, 15);
  for (const [i, x] of [38, 45, 57].entries()) stickyNote(desk, x, 32, 2, STICKY_NOTES[(i + 1) % 5]!);
  return desk;
}

/** Pale boards inside a coloured rim that follows the round corners. */
function rimmedTop(rim: Rgb, pale: Rgb): ArtPaint {
  const boards = wood(pale, 9);
  return (...place) => {
    const [, , , u, , w] = place, fromCorner = Math.hypot(Math.max(0, 10.5 - u, u - 42.5), Math.max(0, 10.5 - w, w - 20.5));
    return fromCorner > 9 ? rim : painted(boards, place);
  };
}
/** A desk with soft corners, thick round legs and a coloured rim, with a laptop and a cup ready for work. */
function roundDesk(accent: Rgb): ArtGrid {
  const desk = new ArtGrid(54, 40, 32), light = tone(accent, 1.12), pale = BIRCH.colour;
  const leg = (_x: number, y: number): Rgb => (y < 3 ? BRASS : accent);
  for (const [x, z] of [[8, 8], [46, 8], [8, 25], [46, 25]] as const) desk.cylinder(x, 0, z, 3.4, 15, leg, 0, 4);
  desk.softBox(8, 8, 5, 38, 13, 22, 3, light);
  drawer(desk, 14, 9, 26, 26, 11, tone(accent, 1.25), BRASS);
  desk.roundTop(0, DESK_TOP - 2, 0, 54, 2, 32, 11, rimmedTop(accent, pale));
  bookBoxes(desk, accent);
  return desk.add(openLaptop(tone(METAL, 1.1)), 18, DESK_TOP, 12)
    .add(mug(accent === CORAL.colour ? NAVY.colour : CORAL.colour), 39, DESK_TOP, 15);
}
/** Two open boxes at the back of the round desk, filled with books, and a heart on their back. */
function bookBoxes(desk: ArtGrid, accent: Rgb): void {
  const back = 1, depth = 6, y = DESK_TOP, inside = tone(accent, 0.6),
    books = [CORAL, MUSTARD, NAVY, CREAM, PLUM].map((finish) => finish.colour);
  desk.box(8, y, back, 38, 11, depth, tone(accent, 1.08));
  for (const x of [10, 28]) {
    desk.box(x, y + 1, back + 1, 16, 8, depth - 1, null).box(x, y + 1, back + 1, 16, 8, 1, inside);
    for (let i = 0; i < 4; i += 1)
      desk.box(x + 1 + i * 3, y + 1, back + 2, 3, 6 + (i % 2) * 2, 4, books[(i + (x > 20 ? 2 : 0)) % books.length]!);
  }
  frontPicture(desk, [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."], { "#": PAPER }, 24, y + 1, back);
  desk.add(pottedSprout(CREAM.colour, 1), 33, y + 11 - 5, back - 1);
}

// ---------- gaming desk

const GAME = [
  "ssssssssssssssssssssssss", "smmssssssssssccccsssssss", "smmssccccsssccccccssssys", "sssscccccccsssssssssssss",
  "ssssssssssssssssbbbbssss", "ssssssshsssssssssssssssg", "ssssssshhsssbbbbssssssgg", "ggsssssrrsssssssssssgggg",
  "gggssssrrssssssgggssdddd", "ddgggggggggggggdddgggddd", "ddddddddddddddddddddddww", "ddwwwwddddddddwwwwdddddd",
];
const GAME_COLOURS: Palette = { s: rgb("#6a5cd6"), m: rgb("#fff3c4"), c: rgb("#9c8df0"), b: rgb("#ffb35c"), h: rgb("#ffd9b8"),
  r: rgb("#ff6f8f"), g: rgb("#5fe0a0"),
  d: rgb("#7a4a8a"), w: rgb("#4fc3f7"), y: rgb("#ffe27a") };
const RAINBOW = ["#ff7a8a", "#ffb35c", "#ffe27a", "#7de88f", "#6fd3ff", "#b79bff"].map(rgb);
function gamingDesk(neon: Rgb): ArtGrid {
  const desk = new ArtGrid(66, 51, 32), body = tone(INK, 1.05);
  for (const x of [4, 57]) desk.bar(x + 2, 0, 4, x + 2, 19, 24, 4, body).box(x, 0, 2, 5, 2, 27, body)
    .box(x, 17, 4, 5, 4, 24, body)
    .box(x + 1, 2, 28, 3, 1, 1, neon, GLOW);
  desk.box(8, 12, 5, 50, 6, 2, body);
  desk.roundTop(0, DESK_TOP - 3, 0, 66, 3, 32, 3, tone(INK, 1.1));
  // Light runs around the front edge.
  desk.box(3, DESK_TOP - 2, 31, 60, 2, 1, neon, GLOW).box(0, DESK_TOP - 2, 4, 1, 2, 25, neon, GLOW)
    .box(65, DESK_TOP - 2, 4, 1, 2, 25, neon, GLOW);
  desk.roundTop(9, DESK_TOP - 1, 13, 38, 1, 17, 2,
    (_x, _y, _z, u, _v, t) => (t === 0 || t === 16 || u === 0 || u === 37 ? neon : rgb("#544d70")));
  // The screen stands a little to the right, so that the headphones fit beside it.
  desk.roundTop(25, DESK_TOP, 3, 14, 1, 7, 2, body).box(31, DESK_TOP + 1, 5, 3, 7, 2, body)
    .softBox(19, DESK_TOP + 4, 6, 28, 19, 2, 1, body);
  desk.box(19, DESK_TOP + 6, 5, 28, 15, 1, neon, GLOW).box(21, DESK_TOP + 6, 4, 24, 15, 2, body);
  frontPicture(desk, GAME, GAME_COLOURS, 21, DESK_TOP + 6, 8, GLOW);
  desk.roundTop(13, DESK_TOP, 18, 20, 1, 8, 1, body)
    .box(14, DESK_TOP, 19, 18, 1, 6, (_x, _y, _z, u, _v, t) =>
      (u % 2 === 1 || t % 2 === 1 ? body : RAINBOW[Math.floor(u / 3) % 6]!), GLOW)
    .add(mouse(), 37, DESK_TOP, 20);
  return gamingTower(desk, 50, neon).add(headphones(neon), 0, DESK_TOP, 4).add(mug(neon), 3, DESK_TOP, 19);
}
/** The computer beside the screen: a glass front with two turning lights behind it. */
function gamingTower(desk: ArtGrid, x: number, neon: Rgb): ArtGrid {
  desk.softBox(x, DESK_TOP, 3, 13, 22, 18, 1, tone(INK, 1.15)).box(x + 1, DESK_TOP + 2, 20, 11, 18, 1, rgb("#2b2550"));
  for (const [i, y] of [DESK_TOP + 3, DESK_TOP + 12].entries()) desk.shape(x + 2, y, 20, 9, 9, 1,
    (u, v) => inRing(u - 4, v - 4, 2.4, 4.4), i === 0 ? neon : tone(neon, 1.25), GLOW);
  return desk.box(x + 6, DESK_TOP + 7, 20, 1, 1, 1, PAPER, GLOW).box(x + 6, DESK_TOP + 16, 20, 1, 1, 1, PAPER, GLOW)
    .box(x + 2, DESK_TOP + 21, 15, 2, 1, 2, neon, BLINK);
}

// ---------- reception, lectern, bureau, drawing table

const LEAF_BADGE = [
  "....##....", "..######..", ".########.", ".###..###.", "####..####", ".###..###.", "..######..", "....##....",
];
/** Counter for visitors in front, a lower desk for the person behind it. */
function receptionDesk(colour: Rgb): ArtGrid {
  const desk = new ArtGrid(92, 47, 36), front = 34, slat = tone(colour, 1.06), gap = tone(colour, 0.66),
    accent = colour === WHITEWOOD.colour
    ? CORAL.colour : TEAL.colour;
  desk.roundTop(2, 0, 2, 88, 3, front - 2, 9, INK).roundTop(1, 3, 1, 90, 28, front - 1, 10, (x) => (x % 5 === 4 ? gap : slat));
  desk.box(8, 0, 0, 76, 31, 18, null).box(8, 3, 18, 76, 28, 1, wood(colour, 9, "y"));
  // The lower desk with its drawers looks to the back, where the receptionist sits.
  desk.box(8, DESK_TOP - 2, 1, 76, 2, 17, wood(tone(colour, 1.05), 9)).box(60, 0, 2, 20, DESK_TOP - 2, 15, tone(colour, 0.85));
  for (const y of [2, 11]) desk.box(61, y, 1, 18, 8, 1, panel(tone(colour, 1.05), 18, 8)).box(67, y + 4, 0, 6, 2, 1, BRASS);
  desk.box(8, 0, 2, 3, DESK_TOP - 2, 15, tone(colour, 0.85));
  // Stone counter with a line of light under its edge.
  desk.roundTop(3, 28, 3, 86, 2, front - 2, 9, (_x, _y, z) => (z >= 30 ? LAMP_LIGHT : null), GLOW)
    .roundTop(0, COUNTER_TOP - 3, 0, 92, 3, 36, 11, (x, _y, z) => ((x >> 2) * 5 + (z >> 2) * 3) % 11 === 0 ? tone(PAPER, 0.93)
      : PAPER);
  desk.box(12, COUNTER_TOP - 3, 0, 68, 3, 15, null);
  desk.softBox(33, 6, front - 1, 26, 19, 2, 2, accent);
  frontPicture(desk, LEAF_BADGE, { "#": PAPER }, 41, 9, front + 1);
  desk.add(monitor(1, 20).turned(2), 24, DESK_TOP, 5).add(keyboard().turned(2), 26, DESK_TOP, 1)
    .add(deskPhone(CORAL.colour).turned(2), 60, DESK_TOP, 3);
  desk.add(smallCounterBell(), 48, COUNTER_TOP, 19).add(bouquet(CORAL.colour), 10, COUNTER_TOP, 17);
  desk.softBox(72, COUNTER_TOP, 20, 13, 8, 3, 1, accent);
  return frontPicture(desk, word("HI!"), { "#": PAPER }, 74, COUNTER_TOP + 2, 23);
}
/** A vase with five round flowers. */
function bouquet(vase: Rgb): ArtGrid {
  const flowers = new ArtGrid(14, 14, 11), blooms = [ROSE.colour, PAPER, MUSTARD.colour, ROSE.colour, rgb("#ffb27a")];
  flowers.cylinder(7, 0, 5.5, 2.4, 5, vase, 0, 3.2).ball(7, 7, 5.5, 5.5, 3, 4.6, rgb("#55ad57"));
  for (const [i, [x, y, z]] of ([[3, 9, 6], [7, 11, 4], [11, 9, 6], [6, 8, 9], [9, 7, 9]] as const).entries())
    flowers.ball(x, y, z, 2.4, 2.4, 2.2, blooms[i]!)
    .set(x - 0.5, y + 1, z + 1.5, rgb("#ffe27a"));
  return flowers;
}

const SPEECH = ["pppppppppppp", "plllllllllpp", "pppppppppppp", "plllllllllpp", "pppppppppppp", "plllllpppppp"];
/** Speaker's stand: people see its front with the badge, the slanted board with the notes looks the other way. */
function lectern(colour: Rgb): ArtGrid {
  const stand = new ArtGrid(30, 48, 24), dark = tone(colour, 0.78);
  stand.roundTop(1, 0, 2, 28, 3, 21, 3, dark).box(6, 3, 6, 18, 28, 13, wood(colour, 9, "y"))
    .box(5, 3, 18, 20, 27, 2, wood(tone(colour, 1.06), 7, "y"))
    .box(5, 3, 20, 20, 2, 1, dark);
  // The board falls away from the audience: every step lies one cube lower and two further back.
  for (let step = 0; step < 10; step += 1)
    stand.box(1, 30 + step, 2 + step * 2, 28, 2, 20 - step * 2, wood(step === 9 ? tone(colour, 1.12) : colour, 9));
  stand.box(0, 30, 21, 30, 12, 2, wood(tone(colour, 0.95), 9)).box(0, 40, 20, 30, 2, 3, tone(colour, 1.15))
    .box(1, 32, 1, 28, 2, 2, dark);
  SPEECH.forEach((_, line) => stand.box(8, 33 + line, 5 + line * 2, 13, 1, 2,
    (_x, _y, _z, u, _v, t) => (t === 1 && u > 1 && u < 10 - (line % 3) ? rgb("#aab2cc") : PAPER)));
  stand.softBox(8, 9, 20, 14, 15, 2, 2, TEAL.colour).ball(15, 16.5, 21.5, 4.6, 5.6, 1.4, PAPER);
  stand.shape(12, 13, 22, 6, 7, 1, (u, v) => v >= 4 ? (u !== 0 && u !== 5) || v < 6 : v >= 1 && u >= 4 - v && u <= 1 + v,
    CORAL.colour);
  // Two microphones on bent necks.
  for (const x of [11, 18]) stand.bar(x, 41, 19, x, 44, 16, 1, INK).ball(x + 0.5, 46, 15, 1.7, 2, 1.7, INK);
  return stand.box(24, 41, 20, 4, 5, 3, rgb("#bfe6f7")).box(24, 41, 20, 4, 3, 3, rgb("#7cc6f5"));
}

/** Writing cabinet: four wide letter holes over four small drawers, and a warm lamp under its roof. */
function bureau(colour: Rgb): ArtGrid {
  const desk = new ArtGrid(52, 52, 28), dark = tone(colour, 0.5), light = tone(colour, 1.1);
  desk.box(1, 2, 2, 50, DESK_TOP - 4, 23, wood(tone(colour, 0.85), 9, "y")).box(15, 0, 6, 22, DESK_TOP - 2, 20, null)
    .box(15, 2, 5, 22, DESK_TOP - 4, 1, dark);
  fourLegs(desk, { x: 1, z: 2, w: 50, d: 23 }, 2, 4, INK).box(15, 0, 3, 22, 2, 20, null);
  for (const x of [2, 38]) for (const [y, h] of [[2, 9], [11, 9]] as const) drawer(desk, x, y, 25, 12, h, light, BRASS);
  desk.roundTop(0, DESK_TOP - 2, 0, 52, 2, 28, 2, wood(colour, 9)).box(13, DESK_TOP - 1, 13, 26, 1, 12, LEATHER_GREEN);
  desk.box(1, DESK_TOP, 1, 50, 26, 8, wood(colour, 9, "y")).box(0, DESK_TOP + 26, 0, 52, 3, 10, wood(light, 9));
  for (let hole = 0; hole < 4; hole += 1) {
    const x = 3 + hole * 12;
    desk.box(x, DESK_TOP + 8, 3, 10, 16, 6, null).box(x, DESK_TOP + 8, 2, 10, 16, 1, dark)
      .box(x, DESK_TOP + 1, 9, 10, 6, 1, panel(light, 10, 6)).box(x + 3, DESK_TOP + 3, 10, 4, 2, 1, BRASS);
  }
  letterHoles(desk, DESK_TOP + 8);
  return desk.box(18, DESK_TOP + 25, 9, 16, 1, 1, LAMP_LIGHT, GLOW).add(notebook(CORAL.colour), 20, DESK_TOP, 13);
}
/** Letters, books, a heart and a rolled map: one kind of thing in every hole. */
function letterHoles(desk: ArtGrid, y: number): void {
  for (const [i, letter] of [PAPER, rgb("#bcd9ff"), ROSE.colour].entries()) desk.box(3 + i * 3, y, 4, 3, 11 - i * 2, 4, letter);
  for (const [i, book] of [NAVY, MUSTARD, TEAL].entries()) desk.box(15 + i * 3, y, 4, 3, 10 + (i % 2) * 2, 4, book.colour);
  frontPicture(desk, [".rr..rr.", "rrrrrrrr", "rrrrrrrr", ".rrrrrr.", "..rrrr..", "...rr..."], { r: CORAL.colour }, 28, y + 1, 5);
  for (const [i, roll] of [PAPER, MUSTARD.colour].entries()) desk.box(40 + i * 5, y, 4, 4, 12 - i * 3, 4, roll)
    .box(40 + i * 5, y + 4, 7, 4, 2, 1, CORAL.colour);
}

const PLAN = [
  "wwwwwwwwwwwwwwwwwwwwwwwwww", "wbbbbbbbbbbwbbbbbbbbbbbbbw", "wbbbbbbbbbbwbbbbbbbbbbbbbw",
  "wbbbbbbbbbbbbbbbbbbbbbbbbw", "wbbbbbbbbbbbbbbbbbbbbbbbbw", "wbbbbbbbbbbwbbbbbbbbbbbbbw",
  "wwwwwbbwwwwwwwwwwwbbwwwwww", "wbbbbbbbbbbbbbbwbbbbbbbbbw", "wbbbbbbbbbbbbbbwbbbbbbbbbw",
  "wbbbbbbbbbbbbbbbbbbbbbbbbw", "wbbbbbbbbbbbbbbbbbbbbbbbbw", "wbbbbbbbbbbbbbbwbbbbbbbbbw",
  "wwwwwwbbbwwwwwwwwwwwwwwwww",
];
/** Drawing table: a wide board on crossed legs with a large blueprint, a ruler, a pencil and a lamp clamped to it. */
function drawingTable(colour: Rgb): ArtGrid {
  const board = 25, table = new ArtGrid(54, 43, 34), frame = tone(colour, 0.8), blue = rgb("#4a86cf");
  for (const x of [5, 45]) table.bar(x + 2, 0, 4, x + 2, board - 6, 27, 4, wood(frame, 9, "y"))
    .bar(x + 2, 0, 29, x + 2, board - 6, 6, 4, wood(frame, 9, "y"))
    .cylinder(x + 2, 11, 17, 2, 3, BRASS);
  table.box(9, 6, 15, 36, 3, 4, frame).roundTop(0, board - 3, 0, 54, 3, 34, 1, wood(colour, 9))
    .box(0, board, 32, 54, 1, 2, tone(colour, 1.12));
  table.box(5, board, 7, 32, 1, 21, blue);
  topPicture(table, PLAN, { w: PAPER, b: blue }, 8, board, 9);
  table.box(3, board + 1, 23, 36, 1, 3, tone(MUSTARD.colour, 1.1));
  for (let x = 6; x < 38; x += 5) table.box(x, board + 1, 23, 1, 1, 2, INK);
  table.box(41, board, 14, 10, 1, 9, STICKY_NOTES[0]!).box(43, board, 26, 8, 2, 2, CORAL.colour).box(41, board, 26, 2, 2, 2, INK);
  oval(table, 49, board, 5, 3.4, 2.6, 2, INK);
  table.box(48, board + 2, 4, 2, 15, 2, INK).box(38, board + 16, 4, 12, 2, 2, INK);
  oval(table, 39, board + 9, 6, 6, 4, 4, LAMP_LIGHT, GLOW);
  oval(table, 39, board + 13, 6, 7, 4.6, 3, CORAL.colour);
  return oval(table, 39, board + 16, 6, 4.4, 2.6, 2, tone(CORAL.colour, 1.1));
}

// ---------- the list

const NEONS = [ownFinish("aqua", "aqua light", "ไฟฟ้าอมเขียว", "#4fe3e8"), ownFinish("pink", "pink light", "ไฟชมพู", "#ff7ac6"),
  ownFinish("lime", "lime light", "ไฟเขียวมะนาว", "#a5f06a"), ownFinish("violet", "violet light", "ไฟม่วง", "#a98bff"),
  ownFinish("sunset", "orange light", "ไฟส้ม", "#ff9d57")] as const;
const FELTS: Readonly<Record<string,
  Rgb>> = { oak: TEAL.colour, honey: MOSS.colour, walnut: MUSTARD.colour, birch: CORAL.colour, white: NAVY.colour,
  dark: ROSE.colour };

type Options = { search: readonly string[]; size: ArtModelDef["size"]; top?: number; light?: { radiusM: number; colour?: Rgb } };
const desks = (model: string, en: string, th: string, finishes: readonly Coloured[], { search, size, top, light }: Options,
  build: (finish: Coloured) => ArtGrid): ArtModelDef[] =>
  inFinishes(finishes, (finish) =>
    ({ model, category: "desks", name: { en, th }, search: ["desk", "โต๊ะ", ...search], size, solid: true,
    ...(top === undefined ? {} : { top }), ...(light ? { light: { ...light, colour: light.colour ?? finish.colour } } : {}),
      build: () => build(finish) }));

const COMPUTER = ["computer", "monitor", "คอมพิวเตอร์", "จอ"];
/** The everyday desks carry the name of what one sees on them; the place in the list is their number. */
const EVERYDAY_DESKS = [["Desk with one screen", "โต๊ะทำงานจอเดียว"], ["Desk with two screens", "โต๊ะทำงานสองจอ"],
  ["Desk with a screen and books", "โต๊ะทำงานกับกองหนังสือ"],
  ["Desk for online meetings", "โต๊ะทำงานประชุมออนไลน์"]] as const;
export const DESK_MODELS: readonly ArtModelDef[] = [
  ...EVERYDAY_DESKS.flatMap(([en, th], seed) => desks(`desk-dressed-${seed + 1}`, en, th, WOODS,
    { search: COMPUTER, size: [50, 42, 28], top: DESK_TOP },
    ({ colour }) => dressedDesk(colour, seed))),
  ...desks("desk-artist", "Designer's desk", "โต๊ะนักออกแบบ", WOODS,
    { search: [...COMPUTER, "drawing", "art", "วาดรูป"], size: [50, 42, 28], top: DESK_TOP },
    ({ colour }) => artistDesk(colour)),
  ...desks("desk-coder", "Programmer's desk", "โต๊ะโปรแกรมเมอร์", WOODS,
    { search: [...COMPUTER, "code", "โค้ด"], size: [50, 48, 28], top: DESK_TOP },
    ({ colour }) => coderDesk(colour)),
  ...desks("desk-plants", "Plant lover's desk", "โต๊ะคนรักต้นไม้", WOODS,
    { search: ["plants", "laptop", "ต้นไม้"], size: [50, 37, 28], top: DESK_TOP },
    ({ colour }) => plantLoverDesk(colour)),
  ...desks("desk-ledger", "Accountant's desk", "โต๊ะนักบัญชี", WOODS,
    { search: ["papers", "calculator", "บัญชี"], size: [50, 42, 28], top: DESK_TOP,
      light: { radiusM: 1.4, colour: LAMP_LIGHT } }, ({ colour }) => ledgerDesk(colour)),
  ...desks("desk-writing", "Writing desk", "โต๊ะเขียนหนังสือ", WOODS,
    { search: ["letters", "leather", "จดหมาย"], size: [52, DESK_TOP + 18, 28], top: DESK_TOP },
    ({ colour }) => writingDesk(colour)),
  ...desks("desk-standing", "Standing desk with a crank", "โต๊ะยืนทำงานแบบมือหมุน", WOODS,
    { search: ["sit-stand", "high", "ปรับระดับ", "ยืน"], size: [56, HIGH_TOP, 29], top: HIGH_TOP }, ({ colour }) =>
      standingDesk(colour)),
  ...desks("desk-standing-dressed", "Standing desk in use", "โต๊ะยืนทำงานจัดของแล้ว", WOODS,
    { search: [...COMPUTER, "high", "ยืน"], size: [56, HIGH_TOP + 19, 29], top: HIGH_TOP },
    ({ colour }) => dressedStandingDesk(colour)),
  ...desks("desk-corner", "Corner desk", "โต๊ะเข้ามุมตัวแอล", WOODS,
    { search: ["L-shaped", "มุม"], size: [66, 23, 56], top: DESK_TOP },
    ({ colour }) => cornerDesk(colour)),
  ...desks("desk-corner-dressed", "Corner desk in use", "โต๊ะเข้ามุมจัดของแล้ว", WOODS,
    { search: [...COMPUTER, "L-shaped", "มุม"], size: [66, 42, 56], top: DESK_TOP },
    ({ colour }) => dressedCornerDesk(colour)),
  ...desks("desk-bench", "Shared desk for two", "โต๊ะยาวสำหรับสองคน", WOODS,
    { search: ["bench", "team", "ทีม"], size: [104, 44, 32], top: DESK_TOP },
    ({ id, colour }) => benchDesk(colour, FELTS[id]!)),
  ...desks("desk-bench-dressed", "Shared desk for two, in use", "โต๊ะยาวสำหรับสองคนจัดของแล้ว", WOODS,
    { search: [...COMPUTER, "bench", "team", "ทีม"], size: [104, 44, 32], top: DESK_TOP }, ({ id, colour }) =>
      dressedBenchDesk(colour, FELTS[id]!)),
  ...desks("desk-round", "Round-cornered desk", "โต๊ะมนน่ารัก", [TEAL, CORAL, MUSTARD, ROSE, PLUM, MOSS, NAVY],
    { search: ["laptop", "soft", "โน้ตบุ๊ก", "มน"], size: [54, 40, 32], top: DESK_TOP }, ({ colour }) => roundDesk(colour)),
  ...desks("desk-gaming", "Gaming desk with lights", "โต๊ะเกมมิ่งมีไฟ", NEONS,
    { search: [...COMPUTER, "neon", "เกม"], size: [66, 51, 32], top: DESK_TOP, light: { radiusM: 1.8 } },
      ({ colour }) => gamingDesk(colour)),
  ...desks("desk-reception", "Reception desk", "โต๊ะต้อนรับ", WOODS,
    { search: ["counter", "lobby", "front desk", "ประชาสัมพันธ์", "เคาน์เตอร์"], size: [92, 47, 36], top: COUNTER_TOP,
      light: { radiusM: 2, colour: LAMP_LIGHT } },
    ({ colour }) => receptionDesk(colour)),
  ...desks("desk-bureau", "Writing cabinet with letter holes", "โต๊ะเขียนหนังสือมีช่องจดหมาย", [...WOODS],
    { search: ["secretary", "bureau", "letters", "จดหมาย"], size: [52, 52, 28], top: DESK_TOP,
      light: { radiusM: 1.2, colour: LAMP_LIGHT } },
    ({ colour }) => bureau(colour)),
  ...desks("desk-drawing", "Drawing table", "โต๊ะเขียนแบบ", WOODS,
    { search: ["architect", "blueprint", "drafting", "สถาปนิก", "แบบแปลน"], size: [54, 43, 34],
      light: { radiusM: 1.4, colour: LAMP_LIGHT } },
    ({ colour }) => drawingTable(colour)),
  ...desks("lectern", "Lectern", "แท่นบรรยาย", WOODS,
    { search: ["speech", "podium", "talk", "โพเดียม", "พูด"], size: [30, 48, 24] }, ({ colour }) => lectern(colour)),
];
