import { ART_EFFECT, ArtGrid } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, CREAM, HONEY, INK, METAL, MOSS, MUSTARD, NAVY, PAPER, PLUM, ROSE, RUBBER, SLATE, TEAL, WALNUT, WHITEWOOD, rgb,
  tone, wood } from "../materials.js";
import { bookPile, mug } from "../smallThings.js";
import { rubberDuck } from "./workTabletop.js";
import { castor, fourLegs, frontPicture, oval, ownFinish, panel, stickyNote, STICKY_NOTES, topPicture,
  type Palette } from "./workParts.js";

// Machines that print, copy, shred and compute, and the bins beside them.

const GLOW = ART_EFFECT.glow, BLINK = ART_EFFECT.blink;
const CASE = rgb("#f1f3f9"), CASE_SHADE = rgb("#cfd5e4"), LINE = rgb("#b3bad0"), SCAN = rgb("#8dffc4"), DISPLAY = rgb("#8fdcff");
const PRINTS: Palette = { p: PAPER, l: LINE, c: CORAL.colour, t: TEAL.colour, y: MUSTARD.colour, s: rgb("#bfe9ff"),
  g: rgb("#7fd08f"), v: rgb("#7a86e0"), k: INK };

/** A pack of paper in its coloured wrapper. */
const paperPack = (colour: Rgb): ArtGrid => new ArtGrid(11, 4, 14)
  .box(0, 0, 0, 11, 4, 14, (_x, _y, _z, u) => (u > 2 && u < 8 ? colour : PAPER))
  .box(4, 1, 13, 3, 2, 1, PAPER);

const PHOTO = ["pppppppppppp", "pssssyyssssp", "psssyyyysssp", "psssyyyysssp", "pggsssssssgp", "pgggggssgggp", "pppppppppppp"];
/** Small printer on a cupboard with paper in it; a photo has just come out. */
function smallPrinter(stand: Rgb): ArtGrid {
  const model = new ArtGrid(34, 46, 32), grain = wood(stand, 9, "y");
  model.box(1, 2, 1, 32, 21, 23, grain).box(4, 4, 6, 26, 17, 18, null).box(4, 4, 5, 26, 17, 1, tone(stand, 0.55))
    .box(4, 12, 6, 26, 2, 18, tone(stand, 1.05))
    .roundTop(0, 22, 0, 34, 3, 26, 2, wood(tone(stand, 1.06), 9));
  fourLegs(model, { x: 2, z: 2, w: 30, d: 21 }, 2, 4, INK);
  model.add(paperPack(CORAL.colour), 5, 4, 8).add(paperPack(TEAL.colour), 17, 4, 8).add(paperPack(MUSTARD.colour), 5, 14, 8)
    .add(bookPile(1), 18, 14, 13);
  model.softBox(3, 25, 3, 28, 13, 19, 2, CASE).box(5, 25, 21, 24, 6, 1, CASE_SHADE).box(6, 26, 14, 22, 4, 8, null)
    .box(6, 26, 13, 22, 4, 1, INK);
  model.box(7, 34, 1, 20, 9, 2, tone(METAL, 1.15)).box(8, 34, 3, 18, 12, 1, PAPER).box(6, 38, 6, 22, 1, 10, tone(CASE, 0.9))
    .box(7, 25, 20, 20, 1, 11, CASE_SHADE);
  topPicture(model, PHOTO, PRINTS, 11, 26, 23);
  for (const [i, light] of [rgb("#7dffb0"), DISPLAY, rgb("#ffcf5e")].entries())
    model.box(24 + i * 2, 33, 21, 1, 2, 1, light, i === 0 ? BLINK : GLOW);
  return model.box(6, 33, 21, 8, 2, 1, tone(CASE_SHADE, 0.8)).box(26, 22, 25, 3, 1, 1, tone(stand, 0.7));
}

const COPIES = ["pppppppppp", "pllllllllp", "pppppppppp", "plllllcccp", "pppppppccc", "pllllpcccp", "pppppppppp"];
/** The big copier of the floor: feeder on top, light leaking from its lid, copies in the bay, three paper drawers. */
function copier(accent: Rgb): ArtGrid {
  const model = new ArtGrid(58, 54, 36), x0 = 12, w = 44, z1 = 32;
  for (const x of [x0 + 2, x0 + w - 5]) for (const z of [2, 27]) castor(model, x, z);
  model.roundTop(x0, 3, 0, w, 21, z1, 2, (_x, y) => (y < 5 ? accent : CASE)).box(x0, 24, 0, 9, 9, z1, accent)
    .box(x0 + w - 3, 24, 0, 3, 9, z1, CASE)
    .box(x0, 24, 0, w, 9, 8, CASE).box(x0 + 9, 24, 8, w - 12, 9, 24, null).box(x0 + 9, 24, 7, w - 12, 9, 1, INK);
  model.roundTop(x0 - 1, 33, 0, w + 2, 7, z1 + 1, 2, CASE).box(x0, 33, z1, w, 3, 1, accent);
  for (const [i, y] of [4, 10, 16].entries())
    model.box(x0 + 3, y, z1 - 1, w - 6, 5, 2, panel(tone(CASE, i === 2 ? 1 : 0.97), w - 6, 5))
    .box(x0 + 16, y + 2, z1 + 1, 12, 1, 1, tone(CASE_SHADE, 0.8))
      .box(x0 + 5, y + 1, z1 + 1, 4, 2, 1, i === 1 ? CORAL.colour : LINE);
  // Finished copies in the bay.
  model.box(x0 + 13, 24, 12, 22, 2, 18, CASE_SHADE)
    .box(x0 + 15, 26, 13, 16, 3, 16, (_x, y) => (y % 2 === 0 ? PAPER : tone(PAPER, 0.85)));
  topPicture(model, COPIES, PRINTS, x0 + 18, 28, 21);
  // Glass, light and lid.
  model.box(x0 + 2, 40, 2, w - 16, 1, z1 - 4, SCAN, GLOW).roundTop(x0, 41, 0, w - 13, 4, z1 - 2, 2, CASE_SHADE)
    .softBox(x0 + 1, 44, 1, w - 15, 7, 19, 2, CASE)
    .box(x0 + 3, 49, 5, w - 19, 2, 12, accent).box(x0 + 5, 51, 5, w - 23, 1, 14, PAPER).box(x0 + 5, 52, 5, w - 23, 2, 2, PAPER);
  copierPanel(model, x0 + w - 13, 40, 15);
  // Side tray with a few large prints.
  model.box(2, 14, 7, x0 - 2, 2, 20, CASE_SHADE).box(1, 16, 9, x0 - 1, 1, 16, PAPER).box(3, 17, 11, 8, 1, 8, rgb("#bfe9ff"))
    .box(3, 17, 17, 8, 1, 4, rgb("#7fd08f"))
    .box(5, 17, 13, 3, 1, 2, MUSTARD.colour);
  return stickyNote(model, x0 + 3, 25, z1, STICKY_NOTES[0]!)
    .box(x0 + 6, 6, 0, w - 12, 14, 1, (_x, y) => (y % 3 === 0 ? tone(CASE_SHADE, 0.8) : CASE_SHADE));
}
function copierPanel(model: ArtGrid, x: number, y: number, z: number): void {
  model.box(x, y, z, 13, 3, 18, INK).box(x + 1, y + 3, z, 11, 1, 16, tone(INK, 1.2))
    .box(x + 1, y + 3, z + 1, 11, 1, 7, DISPLAY, GLOW);
  topPicture(model, ["wwww.wwwww", "..........", "gg.ww.rr..", "gg.ww.rr.."], { w: PAPER, g: rgb("#7dffb0"), r: rgb("#ff8f87") },
    x + 2, y + 3, z + 2, GLOW);
  topPicture(model, ["o.o.o..gg", "........", "o.o.o..rr"], { o: PAPER, g: rgb("#5fe39a"), r: CORAL.colour }, x + 2, y + 3,
    z + 11);
}

/** How far each paper strip hangs down from the cutter, from left to right. */
const STRIP_LENGTHS = [18, 20, 16, 20, 17] as const;
/** Shredder: a page goes into the bar on top, long strips hang out below it, and the clear bin overflows with them. */
function shredder(colour: Rgb): ArtGrid {
  const model = new ArtGrid(30, 53, 18), light = tone(colour, 1.12), glass = rgb("#bfe6f7"), shade = tone(PAPER, 0.74);
  // Clear bin with a coloured rim; one sees the strips in it.
  model.roundTop(2, 0, 1, 26, 2, 17, 1, tone(colour, 0.75)).box(3, 2, 2, 24, 12, 15, glass)
    .box(5, 3, 16, 20, 10, 1, (_x, _y, _z, u, v) => (v < 9 - (u % 6 < 3 ? 0 : 2) ? (u % 4 === 3 ? shade : PAPER) : glass));
  model.box(2, 14, 1, 26, 2, 17, light).box(5, 15, 3, 20, 1, 13, tone(INK, 0.85));
  // Two posts, the strips between them before a dark ground, and the bar with its slot.
  model.box(3, 16, 1, 24, 20, 3, tone(INK, 0.85)).box(2, 16, 2, 3, 20, 9, colour).box(25, 16, 2, 3, 20, 9, colour);
  STRIP_LENGTHS.forEach((length, i) => model.box(6 + i * 4, 36 - length, 13, 3, length, 1, tone(PAPER, 1.2)));
  model.softBox(0, 35, 0, 30, 9, 11, 2, colour).box(4, 43, 4, 22, 1, 3, INK).box(23, 38, 10, 4, 3, 1, rgb("#7dffb0"), BLINK);
  model.box(7, 43, 5, 16, 10, 1, PAPER);
  for (const y of [46, 49]) model.box(9, y, 5, 12, 1, 1, tone(LINE, 0.85));
  return model;
}

// ---------- server rack

const RACK = { w: 38, h: 76, d: 34 } as const, RACK_FACE = RACK.d - 5;
const RACK_UNIT = 11, RACK_UNITS = 6;
const LED_COLOURS = [rgb("#7dffb0"), rgb("#7dffb0"), DISPLAY, rgb("#ffcf5e"), rgb("#7dffb0"), rgb("#ff7a8a")] as const;
/** Rack full of servers. Every unit has its own face: drives, plugs with cables, or a small screen. */
function serverRack(accent: Rgb): ArtGrid {
  const { w, h, d } = RACK, rack = new ArtGrid(w, h, d), shell = tone(INK, 1.12);
  fourLegs(rack, { x: 1, z: 1, w: w - 2, d: d - 3 }, 2, 5, RUBBER);
  rack.box(0, 2, 0, w, h - 2, d - 2, (_x, y, z, u) =>
    ((u === 0 || u === w - 1) && z > 5 && z < 26 && y % 4 < 2 && y > 10 && y < 66 ? tone(INK, 0.8) : shell));
  rack.box(3, 5, d - 7, w - 6, h - 10, 6, null).box(3, 5, d - 8, w - 6, h - 10, 1, INK);
  for (let unit = 0; unit < RACK_UNITS; unit += 1) rackUnit(rack, 6 + unit * RACK_UNIT, unit, accent);
  // Rim of the glass door in the accent colour, fans on the roof.
  rack.box(0, 2, d - 2, 2, h - 2, 1, accent).box(w - 2, 2, d - 2, 2, h - 2, 1, accent).box(0, h - 3, d - 2, w, 3, 1, accent)
    .box(0, 2, d - 2, w, 2, 1, accent)
    .box(w - 3, 34, d - 1, 1, 8, 1, METAL);
  for (const x of [10, 28]) rack.cylinder(x, h - 1, 15, 6.5, 1, INK).box(x - 5, h - 1, 14, 10, 1, 2, tone(METAL, 0.8))
    .box(x - 1, h - 1, 10, 2, 1, 10, tone(METAL, 0.8));
  // Cable bundles down the back.
  for (const [i, colour] of [CORAL.colour, MUSTARD.colour, TEAL.colour, rgb("#8fb4ff"), PLUM.colour].entries()) {
    rack.box(7 + i * 5, 6 + (i % 3) * 4, 0, 2, 56 - (i % 2) * 9, 1, colour);
  }
  return stickyNote(rack, 4, 62, d - 2, STICKY_NOTES[0]!);
}
/** Six units, tall enough that drives, plugs and lights can be seen: each kind appears twice. */
function rackUnit(rack: ArtGrid, y: number, unit: number, accent: Rgb): void {
  const w = RACK.w - 8, z = RACK_FACE, face = unit % 2 === 0 ? tone(METAL, 0.95) : rgb("#5a5470"), kind = unit % 3;
  rack.box(4, y, z - 3, w, RACK_UNIT - 1, 4, face).box(4, y + RACK_UNIT - 2, z, w, 1, 1, tone(face, 1.2));
  if (kind === 0) for (let i = 0; i < 4; i += 1) {
    rack.box(6 + i * 5, y + 2, z, 4, 6, 1, INK).box(7 + i * 5, y + 5, z, 2, 2, 1, LED_COLOURS[(i + unit) % 4]!, BLINK);
  }
  if (kind === 1) cableRow(rack, y, accent);
  if (kind === 2) rack.box(6, y + 2, z, 14, 6, 1, rgb("#23405a")).box(8, y + 5, z, 9, 2, 1, SCAN, GLOW)
    .box(8, y + 3, z, 5, 1, 1, DISPLAY, GLOW);
  rack.box(28, y + 3, z, 4, 4, 1, kind === 1 ? LED_COLOURS[2]! : accent);
}
/** Four thick cables that hang out of their sockets. */
function cableRow(rack: ArtGrid, y: number, accent: Rgb): void {
  for (const [i, cable] of [CORAL.colour, MUSTARD.colour, PAPER, accent].entries()) {
    rack.box(6 + i * 5, y + 5, RACK_FACE, 3, 3, 1, INK).box(6 + i * 5, y - 2 - (i % 2) * 2, RACK_FACE + 1, 2, 9 + (i % 2) * 2, 1,
      cable);
  }
}

// ---------- making things

/** 3D printer: a duck grows on the warm plate, layer by layer. */
function printer3d(frame: Rgb): ArtGrid {
  const model = new ArtGrid(34, 42, 28), light = tone(frame, 1.12), thread = rgb("#ffd34e"), plate = rgb("#4a4563");
  model.softBox(0, 0, 0, 30, 6, 28, 1, tone(INK, 1.15)).box(3, 2, 27, 10, 3, 1, DISPLAY, GLOW)
    .cylinder(22.5, 1, 26.5, 1.8, 4, light)
    .box(16, 2, 27, 2, 2, 1, rgb("#7dffb0"), BLINK).box(4, 6, 7, 22, 1, 19, tone(METAL, 1.1))
    .box(5, 6, 8, 20, 1, 17, (x, _y, z) => (x % 4 === 0 || z % 4 === 0 ? tone(plate, 1.2) : plate));
  for (const x of [0, 27]) model.box(x, 6, 3, 3, 33, 4, frame);
  model.box(0, 37, 3, 30, 5, 4, light).box(3, 30, 4, 24, 2, 2, METAL);
  // The duck, striped like everything that is built up from thin layers.
  const duck = rubberDuck(thread);
  for (let y = 1; y < duck.ny; y += 3) for (let z = 0; z < duck.nz; z += 1) for (let x = 0; x < duck.nx;
    x += 1) if ((duck.at(x, y, z) & 0xffffff) > 0xf00000) duck.set(x, y, z, tone(thread, 0.86));
  model.add(duck, 6, 7, 12).softBox(17, 27, 4, 9, 8, 6, 1, INK).box(20, 24, 7, 3, 3, 2, BRASS)
    .box(21, 23, 7, 1, 1, 1, rgb("#ffb35c"), GLOW)
    .box(18, 29, 9, 7, 4, 1, light);
  model.shape(30, 18, 7, 3, 15, 15, (_u, v, t) => Math.hypot(v - 7, t - 7) < 7.6,
    (_x, _y, _z, _u, v, t) => (Math.hypot(v - 7, t - 7) > 6.4 || Math.hypot(v - 7, t - 7) < 2.4 ? INK : thread))
      .box(30, 24, 13, 4, 2, 2, METAL);
  return model.bar(31, 33, 14, 22, 38, 9, 1, thread).bar(21, 35, 8, 22, 38, 9, 1, thread);
}

const BRASS = rgb("#e7b85a");

const POSTER = [
  "ssssssssssssssssssssssssssssssssssssssss", "ssssssssssssssssssssssssssssyyyyssssssss",
  "ssspppsssssssssssssssssssssyyyyyysssssss", "ssppppppsssssssssspppssssssyyyyyysssssss",
  "sssssssssssssssspppppppssssyyyyyysssssss", "sssssssssssvssssssssssssssssyyyyssssssss",
  "ssssssssssvvvssssssssssssssssssssvssssss", "sssssssssvvvvvsssssvssssssssssssvvvsssss",
  "ssssssssvvvvvvvsssvvvssssssssssvvvvvssss", "ssgggssvvvvvvvvvsvvvvvssssgggsvvvvvvvsss",
  "ggggggggvvvvvvvvvvvvvvvggggggggvvvvvvvgg", "gggggggggggggggggggggggggggggggggggggggg",
  "ggggcggggggyggggggggcgggggggggyggggggcgg", "gggggggggggggggggggggggggggggggggggggggg",
];
/** Large printer for posters and plans; a landscape rolls out into the basket. */
function posterPrinter(accent: Rgb): ArtGrid {
  const model = new ArtGrid(74, 45, 32), body = tone(INK, 1.15);
  for (const x of [6, 63]) model.box(x, 2, 8, 5, 24, 5, CASE_SHADE).roundTop(x - 1, 1, 0, 7, 2, 30, 2, CASE_SHADE)
    .box(x, 0, 1, 4, 1, 4, RUBBER)
    .box(x, 0, 25, 4, 1, 4, RUBBER);
  model.box(11, 6, 9, 52, 2, 3, CASE_SHADE).softBox(0, 25, 0, 74, 17, 21, 3, CASE).box(8, 28, 20, 54, 5, 1, INK)
    .box(8, 34, 20, 54, 6, 1, rgb("#6b6486"))
    .box(9, 37, 20, 52, 2, 1, tone(rgb("#6b6486"), 1.3)).box(0, 25, 20, 7, 14, 2, accent).box(66, 25, 20, 8, 14, 2, body);
  model.box(67, 33, 22, 6, 5, 1, DISPLAY, GLOW).box(67, 29, 22, 2, 2, 1, rgb("#7dffb0"), BLINK)
    .box(70, 29, 22, 2, 2, 1, CORAL.colour).box(17, 41, 5, 38, 4, 7, PAPER)
    .box(15, 41, 6, 2, 3, 5, INK).box(55, 41, 6, 2, 3, 5, INK);
  // The print bends out of the slot and hangs down in front.
  model.box(15, 28, 20, 44, 2, 3, PAPER).box(15, 8, 22, 44, 21, 1, PAPER).box(15, 6, 23, 44, 3, 2, PAPER);
  frontPicture(model, POSTER, { ...PRINTS, v: rgb("#8f8fe0"), p: PAPER }, 17, 9, 22);
  return model.box(12, 4, 24, 50, 1, 6, tone(accent, 0.8)).box(12, 4, 29, 50, 4, 1, accent);
}

// ---------- bins

/** Paper basket with crumpled paper on top; one ball missed. */
function paperBasket(colour: Rgb): ArtGrid {
  const basket = new ArtGrid(26, 17, 17), cx = 9, cz = 8, dark = tone(colour, 0.7), shade = tone(PAPER, 0.88);
  // The basket grows wider toward its rim. Upright slats two cubes wide keep it from looking like a flowerpot.
  for (let y = 0; y < 13; y += 1) oval(basket, cx, y, cz, 6.6 + y * 0.17, 5 + y * 0.14, 1,
    (x) => (y > 1 && y < 10 && x % 4 < 1 ? dark : colour));
  oval(basket, cx, 13, cz, 9, 7, 2, tone(colour, 1.2));
  oval(basket, cx, 12, cz, 7.4, 5.4, 3, INK);
  for (const [x, z, paper] of [[3, 5, shade], [9, 3, PAPER], [6, 8, PAPER], [11, 8, shade]] as const) basket.softBox(x, 12, z, 5,
    5, 4, 1, paper);
  basket.box(8, 16, 9, 2, 1, 2, tone(PAPER, 0.75)).box(11, 16, 4, 2, 1, 2, tone(PAPER, 0.75));
  return basket.softBox(20, 0, 11, 6, 4, 5, 1, PAPER).box(22, 3, 13, 2, 1, 2, tone(PAPER, 0.75));
}

const ARROWS = [".www..", "w...w.", "w..www", "w...w.", "w.....", ".www.."];
/** Three bins side by side: paper, bottles, and the rest. */
function sortingBins(): ArtGrid {
  const bins = new ArtGrid(56, 36, 21), kinds = [NAVY.colour, MUSTARD.colour, rgb("#4f9d62")];
  bins.box(1, 0, 2, 54, 2, 16, INK);
  kinds.forEach((colour, i) => {
    const x = i * 19, light = tone(colour, 1.14);
    bins.roundTop(x, 2, 1, 18, 25, 18, 2, colour).softBox(x, 25, 0, 18, 6, 20, 2, light).box(x + 4, 30, 6, 10, 1, 7, INK)
      .box(x + 3, 4, 0, 12, 18, 1, tone(colour, 0.85));
    frontPicture(bins, ARROWS, { w: PAPER }, x + 6, 11, 18);
    bins.box(x + 5, 6, 18, 8, 2, 1, tone(colour, 1.35));
  });
  bins.box(5, 29, 9, 8, 6, 1, PAPER).box(6, 32, 9, 5, 1, 1, LINE).cylinder(28, 28, 9.5, 2, 5, rgb("#8fd3f5"))
    .cylinder(28, 33, 9.5, 1.2, 2, rgb("#8fd3f5"))
    .cylinder(28, 35, 9.5, 1.2, 1, CORAL.colour);
  return bins.ball(47, 31, 9.5, 3, 2.6, 3, CORAL.colour).box(46, 33, 9, 1, 2, 1, WALNUT.colour);
}

/** An ink box: white, with one large drop in its colour. */
function inkBox(ink: Rgb): ArtGrid {
  const box = new ArtGrid(8, 11, 10).box(0, 0, 0, 8, 11, 10, (_x, _y, _z, _u, v) => (v < 2 ? ink : PAPER));
  return frontPicture(box, ["..ii..", "..ii..", ".iiii.", "iiiiii", "iiiiii", ".iiii."], { i: ink }, 1, 3, 9);
}
/** A block of white paper, held by one coloured band. */
const paperBlock = (band: Rgb): ArtGrid => new ArtGrid(15, 9, 13)
  .box(0, 0, 0, 15, 9, 13, (_x, y) => (y % 3 === 0 ? tone(PAPER, 0.82) : PAPER))
  .box(5, 0, 0, 5, 9, 13, band);
/** A shelf for the printer: a white pile in a half torn wrapper on top, four ink boxes, and blocks of paper at the bottom. */
function supplyShelf(colour: Rgb): ArtGrid {
  const shelf = new ArtGrid(40, 47, 20), grain = wood(colour, 9, "y"),
    inks = [rgb("#1fa3dc"), rgb("#d93b86"), rgb("#f0b400"), INK];
  fourLegs(shelf, { x: 0, z: 0, w: 40, d: 18 }, 36, 3, grain).box(3, 4, 1, 34, 30, 1, tone(colour, 0.5));
  for (const y of [2, 18, 34]) shelf.roundTop(0, y, 0, 40, 3, 19, 1, wood(tone(colour, 1.05), 9));
  shelf.add(paperBlock(CORAL.colour), 4, 5, 5).add(paperBlock(TEAL.colour), 21, 5, 5);
  inks.forEach((ink, i) => shelf.add(inkBox(ink), 3 + i * 9, 21, 8));
  return shelf.add(openPaperPack(rgb("#3f7fd0")), 3, 37, 4).add(mug(MUSTARD.colour), 31, 37, 9);
}
/** A pack of paper, its wrapper torn off on the right: there the white sheets show one above the other. */
function openPaperPack(wrapper: Rgb): ArtGrid {
  const pack = new ArtGrid(25, 10, 12).box(0, 0, 0, 25, 9, 12, (_x, y) => (y % 3 === 0 ? tone(PAPER, 0.7) : PAPER));
  const tornAt = (place: number) => 9 + [0, 2, 3, 1][place % 4]!;
  return pack.shape(0, 0, 0, 14, 10, 12, (u, v, t) => u < tornAt(v === 9 ? t : v + 1), wrapper)
    .box(2, 9, 3, 5, 1, 5, tone(wrapper, 1.5));
}

// ---------- the list

const ACCENTS = [TEAL, CORAL, NAVY, MUSTARD] as const;
const machine = (model: string, en: string, th: string, search: readonly string[],
  size: ArtModelDef["size"]) => ({ model, category: "office" as const, name: { en, th }, search, size, solid: true });

export const MACHINE_MODELS: readonly ArtModelDef[] = [
  ...inFinishes([HONEY, WALNUT, WHITEWOOD, TEAL], ({ colour }) =>
    ({ ...machine("printer-small", "Printer on a cupboard", "เครื่องพิมพ์บนตู้",
    ["paper", "photo", "ปริ้นเตอร์", "กระดาษ"], [34, 46, 32]), build: () => smallPrinter(colour) })),
  ...inFinishes(ACCENTS, ({ colour }) =>
    ({ ...machine("copier", "Big copier", "เครื่องถ่ายเอกสาร", ["printer", "scan", "สแกน", "พิมพ์"], [58, 54, 36]),
    light: { radiusM: 0.9, colour: SCAN }, build: () => copier(colour) })),
  ...inFinishes(ACCENTS, ({ colour }) =>
    ({ ...machine("poster-printer", "Poster printer", "เครื่องพิมพ์โปสเตอร์", ["plotter", "plans", "พล็อตเตอร์", "แบบแปลน"],
    [74, 45, 32]), build: () => posterPrinter(colour) })),
  ...inFinishes([ownFinish("orange", "orange", "ส้ม", "#ff9d57"), TEAL, PLUM, SLATE], ({ colour }) =>
    ({ model: "printer-3d-duck", category: "office",
    name: { en: "3D printer making a duck", th: "เครื่องพิมพ์สามมิติกำลังพิมพ์เป็ด" },
      search: ["maker", "model", "ปริ้นเตอร์", "โมเดล"], size: [34, 42, 28],
    small: true, solid: true, build: () => printer3d(colour) })),
  ...inFinishes([SLATE, TEAL, CORAL, CREAM], ({ colour }) =>
    ({ ...machine("shredder", "Paper shredder", "เครื่องทำลายเอกสาร", ["paper", "secret", "กระดาษ", "ความลับ"],
    [30, 53, 18]), build: () => shredder(colour) })),
  ...inFinishes([TEAL, CORAL, MUSTARD, PLUM], ({ colour }) => ({ ...machine("server-rack", "Server rack", "ตู้เซิร์ฟเวอร์",
    ["computer", "network", "data", "คอมพิวเตอร์", "เครือข่าย"], [RACK.w, RACK.h, RACK.d]), light: { radiusM: 1, colour: SCAN },
      build: () => serverRack(colour) })),
  ...inFinishes([HONEY, WALNUT, WHITEWOOD], ({ colour }) =>
    ({ ...machine("printer-supplies", "Shelf with paper and ink", "ชั้นวางกระดาษและหมึกพิมพ์",
    ["supplies", "paper", "หมึก", "กระดาษ"], [40, 47, 20]), build: () => supplyShelf(colour) })),
  ...inFinishes([TEAL, CORAL, NAVY, MUSTARD, ROSE, MOSS], ({ colour }) => ({ model: "paper-basket", category: "office",
    name: { en: "Paper basket", th: "ตะกร้าทิ้งกระดาษ" }, search: ["bin", "trash", "ถังขยะ"], size: [26, 17, 17], solid: true,
      build: () => paperBasket(colour) })),
  single({ ...machine("sorting-bins", "Bins for sorting waste", "ถังขยะแยกประเภท", ["recycling", "trash", "รีไซเคิล", "ถังขยะ"],
    [56, 36, 21]), build: sortingBins }),
];
