import { ART_EFFECT, ArtGrid, PERSON_FRONT_LIGHT } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, CREAM, HONEY, INK, LAMP_LIGHT, METAL, MUSTARD, NAVY, PAPER, PLUM, ROSE, SLATE, TEAL, WALNUT, rgb, tone,
  wood } from "../materials.js";
import { STICKY_NOTES, frontPicture, oval, ownFinish, topPicture, type Coloured, type Palette } from "./workParts.js";

// Small things for desks and meeting tables. Each builder is also used to dress the furniture of the other work files.

const GLOW = ART_EFFECT.glow, BLINK = ART_EFFECT.blink;
const LINE = rgb("#b3bad0"), SCREEN_SKY = rgb("#8fdcff"), SCREEN_MINT = rgb("#8ff0d2"), WHITE_PLASTIC = rgb("#eceff7");
const BRASS = rgb("#e7b85a"), GREEN_LED = rgb("#7dffb0");

// ---------- telephones and screens

const KEYPAD = ["o.o.o", ".....", "o.o.o", ".....", "o.o.r"];
/** Desk telephone: receiver on the left, small display and keys on the right. */
export function deskPhone(body: Rgb): ArtGrid {
  const phone = new ArtGrid(14, 6, 11), dark = tone(body, 0.75), light = tone(body, 1.12);
  phone.roundTop(1, 0, 0, 13, 2, 11, 1, dark).roundTop(1, 2, 0, 13, 1, 9, 1, body).box(6, 3, 0, 8, 1, 4, body);
  phone.box(7, 3, 1, 6, 1, 2, SCREEN_MINT, GLOW);
  topPicture(phone, KEYPAD, { o: PAPER, r: CORAL.colour }, 7, 2, 4);
  phone.box(1, 3, 2, 3, 1, 6, dark).softBox(0, 3, 0, 5, 3, 4, 1, light).softBox(0, 3, 7, 5, 3, 4, 1, light)
    .box(1, 4, 3, 3, 2, 5, light);
  return phone.box(5, 0, 9, 1, 1, 2, INK);
}

/** Old telephone with a dial: the receiver rests at the back, so the dial in front of it stays in view. */
export function dialPhone(body: Rgb): ArtGrid {
  const phone = new ArtGrid(18, 14, 15), light = tone(body, 1.12), dark = tone(body, 0.78);
  phone.roundTop(1, 0, 1, 16, 2, 14, 2, dark).roundTop(2, 2, 1, 14, 4, 13, 2, body).roundTop(4, 6, 1, 10, 2, 5, 1, body)
    .box(4, 8, 2, 2, 2, 3, dark)
    .box(12, 8, 2, 2, 2, 3, dark);
  phone.cylinder(9, 6, 10, 4.3, 1,
    (x, _y, z) => { const r = Math.hypot(x - 8.5, z - 9.5); return r > 2 && r < 4 && (x + z) % 2 === 0 ? INK : PAPER; })
    .box(8, 6, 9, 2, 1, 2, CORAL.colour === body ? MUSTARD.colour : CORAL.colour);
  return phone.softBox(0, 9, 0, 5, 5, 6, 1, light).softBox(13, 9, 0, 5, 5, 6, 1, light).box(4, 11, 1, 10, 2, 3, light);
}

const HANDSET_SIGN = [".wwwwwwwww.", "wwwwwwwwwww", "www.....www", "www.....www"];
/** Conference phone with its three arms: sound holes on each, and in the middle a white receiver on green over big keys. */
export function callSpeaker(): ArtGrid {
  const speaker = new ArtGrid(25, 5, 21), cx = 12, cz = 9, shell = tone(INK, 1.2),
    arms = [[0, 8], [-9, -5], [9, -5]] as const;
  speaker.shape(0, 0, 0, 25, 3, 21, (u, _v, t) => Math.hypot(u - cx, t - cz) < 8 || arms.some(([dx, dz]) => {
    const along = Math.min(1, Math.max(0, ((u - cx) * dx + (t - cz) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(u - cx - dx * along, t - cz - dz * along) < 3.4;
  }), shell);
  for (const [x, z] of [[1, 2], [22, 2], [10, 16], [13, 16]] as const)
    speaker.box(x, 2, z, 2, 1, 2, METAL).box(x, 2, z + 3, 2, 1, 2, METAL);
  speaker.roundTop(4, 3, 0, 17, 2, 15, 2, tone(METAL, 1.25)).box(6, 4, 1, 13, 1, 6, rgb("#2f8f5b"));
  topPicture(speaker, HANDSET_SIGN, { w: PAPER }, 7, 4, 2);
  for (const x of [6, 11, 16]) for (const z of [8, 11]) speaker.box(x, 4, z, 3, 1, 2, x === 16 && z === 11 ? CORAL.colour : INK);
  return speaker;
}

const PHONE_SCREEN = ["wwww", "syyr", "ssss", "rgby", "ssss", "ygrb", "ssss", "gggg"];
const APPS: Palette = { w: PAPER, s: rgb("#6f7fe0"), r: rgb("#ff8f87"), g: rgb("#7fe0a8"), b: rgb("#9fd8ff"), y: rgb("#ffd76a") };
/** A phone that lies on the desk, its screen on. */
export function phoneLying(cover: Rgb): ArtGrid {
  const phone = new ArtGrid(6, 2, 10).roundTop(0, 0, 0, 6, 2, 10, 1, cover).box(1, 1, 1, 4, 1, 8, INK);
  return topPicture(phone, PHONE_SCREEN, APPS, 1, 1, 1, GLOW);
}
/** The same phone upright in a little wooden holder. */
export function phoneInHolder(cover: Rgb): ArtGrid {
  const phone = new ArtGrid(10, 14, 8).roundTop(0, 0, 0, 10, 3, 8, 2, wood(HONEY.colour, 4)).softBox(2, 2, 2, 6, 12, 2, 1, cover);
  phone.box(2, 3, 3, 6, 10, 1, INK);
  return frontPicture(phone, PHONE_SCREEN, APPS, 3, 3, 3, GLOW);
}

const TABLET_APPS = [
  "sssssssssssssssss", "srrrsyyysgggsbbbs", "srrrsyyysgggsbbbs", "srrrsyyysgggsbbbs", "sssssssssssssssss",
  "sgggsbbbsrrrsyyys", "sgggsbbbsrrrsyyys", "sgggsbbbsrrrsyyys", "sssssssssssssssss",
];
/** Tablet on a folding stand: rows of coloured apps inside a thin frame, and a thick pencil beside it. */
export function tabletOnStand(cover: Rgb): ArtGrid {
  const tablet = new ArtGrid(24, 17, 11), pencil = MUSTARD.colour;
  tablet.box(3, 0, 1, 13, 2, 8, tone(cover, 0.75)).box(7, 2, 1, 5, 9, 1, tone(cover, 0.75)).softBox(0, 2, 3, 19, 15, 2, 1, cover)
    .box(1, 3, 4, 17, 13, 1, INK);
  frontPicture(tablet, TABLET_APPS, APPS, 1, 4, 5, GLOW);
  return tablet.box(21, 0, 1, 2, 2, 8, pencil).box(21, 0, 1, 2, 2, 2, ROSE.colour).box(21, 0, 9, 2, 1, 1, rgb("#f7d9a8"))
    .box(21, 0, 10, 2, 1, 1, INK);
}

const WIFI_SIGN = [".#######.", "#.......#", "..#####..", ".#.....#.", "...###...", "...###..."];
/** Wi-Fi box: flat, with the sign of radio waves on its top and three long aerials that spread out. */
export function router(body: Rgb): ArtGrid {
  const box = new ArtGrid(23, 22, 11), sign = body === TEAL.colour || body === GRAPHITE.colour ? PAPER : NAVY.colour;
  for (const [low, high] of [[4, 1], [11, 11], [18, 21]] as const) box.bar(low, 2, 1.5, high, 20, 1.5, 2, INK);
  box.softBox(1, 0, 1, 21, 4, 10, 1, body);
  topPicture(box, WIFI_SIGN, { "#": sign }, 7, 3, 3);
  for (const [i, x] of [4, 8, 12].entries()) box.box(x, 1, 10, 2, 1, 1, [GREEN_LED, GREEN_LED, SCREEN_SKY][i]!, BLINK);
  return box;
}

// ---------- paper

const WRITING = [
  "pppppppppppp", "plllllllllpp", "plllllllllpp", "pppppppppppp", "pllllllllllp", "pppppppppppp", "plllllllpppp",
  "pppppppppppp", "pllllllllllp", "pppppppppppp",
];
const SHEET: Palette = { p: PAPER, l: LINE };
/** How far each bundle of the pile lies from its place, to the side and to the front. */
const BUNDLE_SHIFTS = [[1, 1], [3, 0], [0, 2], [2, 0], [1, 2]] as const;
const BUNDLE_H = 4;
/** A high pile of paper that nobody straightened: `bundles` thick bundles, each lying askew, with one blue folder between. */
export function paperStack(bundles = 4): ArtGrid {
  const pile = new ArtGrid(17, bundles * BUNDLE_H, 13);
  for (let i = 0; i < bundles; i += 1) {
    const [dx, dz] = BUNDLE_SHIFTS[i % BUNDLE_SHIFTS.length]!, isFolder = i === bundles - 2, cover = tone(NAVY.colour, 1.15);
    pile.box(dx, i * BUNDLE_H, dz, 14, BUNDLE_H, 11,
      (_x, _y, _z, _u, v) => (v === 0 ? tone(isFolder ? cover : PAPER, 0.72) : isFolder && v < 3 ? cover : PAPER));
  }
  const [dx, dz] = BUNDLE_SHIFTS[(bundles - 1) % BUNDLE_SHIFTS.length]!;
  return topPicture(pile, WRITING, SHEET, dx + 1, pile.ny - 1, dz + 1);
}

/** Two letter trays above each other on steel posts: a dark gap parts them, and in each lies written paper, a little askew. */
export function letterTray(body: Rgb): ArtGrid {
  const w = 20, d = 13, upper = 13, tray = new ArtGrid(w, upper + 6, d), light = tone(body, 1.12), ink = tone(LINE, 0.8);
  for (const y of [0, upper]) {
    tray.box(0, y, 0, w, 1, d, tone(body, 0.78));
    for (const [x, z, long, deep] of [[0, d - 1, w, 1], [0, 0, w, 1], [0, 0, 1, d], [w - 1, 0, 1, d]] as const)
      tray.box(x, y, z, long, 4, deep, light);
  }
  for (const x of [1, w - 3]) for (const z of [1, d - 4]) tray.box(x, 1, z, 2, upper - 1, 2, METAL);
  tray.box(1, 1, 1, w - 2, 1, d - 2, INK).box(3, 1, 7, w - 6, 3, 5, PAPER).box(5, 3, 8, 8, 1, 1, ink);
  tray.box(1, upper + 1, 2, 13, 3, 10, tone(PAPER, 0.84)).box(5, upper + 4, 1, 14, 2, 9, PAPER);
  for (const [z, length] of [[3, 10], [5, 10], [7, 5]] as const) tray.box(7, upper + 5, z, length, 1, 1, ink);
  return tray;
}

/** A thick yellow pad whose lowest corner curls up, and a smaller pink one beside it. */
export function stickyPads(): ArtGrid {
  const pads = new ArtGrid(21, 6, 14), yellow = rgb("#ffd34e"), pink = rgb("#ff7f9f"), ink = tone(yellow, 0.6);
  pads.box(0, 0, 0, 13, 4, 14, (_x, y) => (y < 2 ? tone(yellow, 0.8) : yellow));
  for (const [z, length] of [[2, 9], [5, 9], [8, 5]] as const) pads.box(2, 3, z, length, 1, 1, ink);
  // The curl: the corner is lifted, its pale underside shows and a shadow lies where it was.
  pads.shape(8, 3, 9, 5, 1, 5, (u, _v, t) => u + t > 4, tone(yellow, 0.68))
    .shape(8, 4, 9, 5, 2, 5, (u, _v, t) => u + t > 2 && u + t < 6, tone(yellow, 1.35));
  pads.box(14, 0, 4, 7, 3, 8, (_x, y) => (y < 1 ? tone(pink, 0.8) : pink));
  for (const z of [6, 8]) pads.box(15, 2, z, 4, 1, 1, tone(pink, 0.6));
  return pads;
}

/** Notebook with a spiral, a ribbon and a pen on it. */
export function notebook(cover: Rgb): ArtGrid {
  const book = new ArtGrid(12, 4, 14), dark = tone(cover, 0.75);
  book.roundTop(1, 0, 0, 11, 1, 13, 1, dark).box(1, 1, 1, 10, 1, 11, PAPER).roundTop(1, 2, 0, 11, 1, 13, 1, cover);
  for (let z = 1; z < 12; z += 2) book.box(0, 1, z, 2, 2, 1, METAL);
  book.box(4, 2, 2, 6, 1, 3, PAPER).box(5, 2, 3, 4, 1, 1, LINE).box(9, 0, 12, 1, 1, 2, CORAL.colour);
  return book.box(3, 3, 9, 7, 1, 1, tone(MUSTARD.colour, 1.1)).box(10, 3, 9, 2, 1, 1, INK);
}

export function envelopes(): ArtGrid {
  const pile = new ArtGrid(15, 5, 12), kraft = rgb("#dda76a");
  pile.box(0, 0, 2, 13, 2, 9, kraft).box(2, 2, 1, 12, 1, 9, rgb("#bcd9ff")).box(1, 3, 3, 13, 1, 9, PAPER);
  pile.shape(1, 3, 3, 13, 1, 9, (u, _v, t) => t === Math.round(Math.abs(6 - Math.abs(u - 6)) * 0.75) || t === 0,
    tone(PAPER, 0.8));
  return pile.cylinder(7.5, 4, 8, 1.6, 1, CORAL.colour).box(11, 2, 1, 2, 1, 2, CORAL.colour);
}

const DAY_PAGE = [
  "ccccccccccccc", "ccccccccccccc", "ppppppppppppp", "ppp##ppp#pppp", "ppppp#p##pppp", "pppp#ppp#pppp",
  "ppp#pppp#pppp", "ppp###p###ppp", "ppppppppppppp",
];
/** Tear-off calendar that shows the day in big figures. */
export function deskCalendar(head: Rgb): ArtGrid {
  const block = new ArtGrid(15, 14, 9), stand = tone(head, 0.78);
  for (let y = 0; y < 11; y += 1) block.box(0, y, Math.floor(y / 3), 15, 1, 8 - Math.floor(y / 3), stand);
  block.box(0, 0, 0, 15, 1, 9, stand).box(1, 1, 7, 13, 11, 1, PAPER);
  frontPicture(block, DAY_PAGE, { c: head, p: PAPER, "#": INK }, 1, 1, 7);
  for (const x of [3, 7, 11]) block.box(x, 10, 6, 1, 4, 2, METAL).box(x, 10, 8, 1, 3, 1, tone(METAL, 1.2));
  return block;
}

// ---------- tools

type Pen = readonly [x: number, z: number, top: number, body: Rgb];
/** Pencils, a pair of scissors and a wooden ruler in a cup. */
export function penCup(cup: Rgb): ArtGrid {
  const other = (first: Rgb, second: Rgb) => (cup === first ? second : first), steel = tone(METAL, 1.1);
  const pens: readonly Pen[] = [[0, 3, 12, other(MUSTARD.colour, TEAL.colour)], [2, 1, 15, other(TEAL.colour, CORAL.colour)],
    [7, 3, 13, other(NAVY.colour, ROSE.colour)]];
  const holder = new ArtGrid(9, 16, 8);
  holder.cylinder(4.5, 0, 4, 3.9, 8, (_x, y) => (y === 3 || y === 4 ? PAPER : y >= 6 ? tone(cup, 1.15) : cup))
    .cylinder(4.5, 7, 4, 2.9, 1, INK);
  for (const [x, z, top, body] of pens)
    holder.box(x, 7, z, 2, top - 8, 1, body).box(x, top - 1, z, 1, 1, 1, rgb("#f7d9a8")).box(x + 1, top - 2, z, 1, 1, 1, body);
  holder.box(5, 7, 1, 2, 9, 1, (_x, y, _z, u) => (u === 1 && y % 2 === 0 ? INK : HONEY.colour));
  return holder.box(4, 7, 4, 1, 3, 1, steel).box(3, 10, 4, 1, 3, 1, CORAL.colour).box(5, 10, 4, 1, 3, 1, CORAL.colour)
    .box(4, 12, 4, 1, 1, 1, CORAL.colour);
}

const KEYS = ["o.o.o.r", ".......", "o.o.o.a", ".......", "o.o.o.a", ".......", "o.o.o.a"];
export function calculator(body: Rgb): ArtGrid {
  const calc = new ArtGrid(9, 3, 13).roundTop(0, 0, 0, 9, 1, 13, 1, tone(body, 0.75)).roundTop(0, 1, 0, 9, 1, 13, 1, body)
    .box(0, 2, 0, 9, 1, 4, body);
  calc.box(1, 2, 1, 7, 1, 2, rgb("#cfe8bf")).box(5, 2, 1, 1, 1, 2, rgb("#5e7d5a")).box(7, 2, 1, 1, 1, 2, rgb("#5e7d5a"));
  return topPicture(calc, KEYS, { o: PAPER, r: CORAL.colour, a: MUSTARD.colour }, 1, 1, 5);
}

/** Desk lamp: a wide flat shade on a brass arm, with a strip of warm light under its edge. */
export function readingLamp(shade: Rgb): ArtGrid {
  const lamp = new ArtGrid(18, 18, 9);
  oval(lamp, 4.5, 0, 4.5, 4.4, 3.4, 2, tone(shade, 0.7));
  lamp.box(2, 2, 3, 2, 14, 2, BRASS).box(2, 14, 3, 6, 2, 2, BRASS);
  oval(lamp, 11, 8, 4.5, 6, 3.9, 4, LAMP_LIGHT, GLOW);
  oval(lamp, 11, 12, 4.5, 7, 4.4, 4, shade);
  oval(lamp, 11, 16, 4, 4.6, 2.4, 2, tone(shade, 1.12));
  return lamp;
}

/** Stapler from the side: the arm is hinged at the left and stands wide open, so that one sees through its mouth. */
export function stapler(body: Rgb): ArtGrid {
  const tool = new ArtGrid(23, 15, 6), light = tone(body, 1.1), base = tone(INK, 1.15);
  tool.roundTop(0, 0, 1, 23, 2, 5, 1, base).box(18, 2, 2, 4, 1, 3, tone(METAL, 1.15)).box(0, 2, 1, 5, 3, 4, base);
  for (let x = 0; x < 22; x += 1) {
    const low = 3 + Math.floor(Math.max(0, x - 1) * 0.42);
    tool.box(x, low, 1, 1, 1, 4, tone(METAL, 1.2)).box(x, low + 1, 1, 1, x > 19 ? 3 : 4, 4, light);
  }
  return tool;
}

const TAPE_ROLL = { cx: 10, cz: 10, outer: 9.8, core: 6.2, hole: 4.9 } as const;
/** Tape on its dispenser, lying down: a clear ring with an open hole, whose end runs over steel teeth to a jagged edge. */
export function tapeDispenser(body: Rgb): ArtGrid {
  const holder = new ArtGrid(31, 6, 23), tape = body === MUSTARD.colour ? rgb("#9fd3ea") : rgb("#ffd25e");
  const { cx, cz, outer, core, hole } = TAPE_ROLL, reach = (x: number, z: number) => Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
  holder.roundTop(8, 0, 10, 19, 3, 13, 2, body).box(25, 1, 11, 3, 3, 12, METAL);
  holder.cylinder(cx, 1, cz, outer, 5, (x, _y, z) =>
    (reach(x, z) < core ? rgb("#a9683a") : reach(x, z) > outer - 1 ? tone(tape, 0.85) : tape))
    .cylinder(cx, 0, cz, hole, 6, null);
  // The free end of the tape.
  holder.box(10, 3, 14, 18, 2, 6, tape);
  for (const z of [14, 17]) holder.box(28, 3, z, 1, 2, 3, tape).box(29, 3, z + 1, 1, 2, 1, tape);
  return holder;
}

/** A round spot, four cubes wide. */
const isRoundSpot = (u: number, _v: number, t: number): boolean => (u > 0 && u < 3) || (t > 0 && t < 3);
/** Hole punch: a raised handle on two springs. In front of it a written sheet with two round holes at its left edge. */
export function holePunch(body: Rgb): ArtGrid {
  const punch = new ArtGrid(26, 17, 23), light = tone(body, 1.1), ink = tone(LINE, 0.8);
  // Foot, springs in the open gap, handle.
  punch.roundTop(0, 0, 1, 20, 3, 6, 1, tone(INK, 1.3)).box(1, 3, 1, 18, 9, 1, tone(INK, 0.9));
  for (const x of [3, 13]) punch.box(x, 3, 4, 4, 9, 2, (_x, y) => (y % 3 === 0 ? METAL : rgb("#f4f7ff")));
  punch.softBox(0, 11, 0, 20, 4, 5, 1, body).softBox(1, 12, 0, 18, 5, 6, 2, light);
  // The sheet lies in front of it, as it goes into a binder.
  punch.box(3, 0, 8, 23, 1, 15, PAPER);
  for (const z of [10, 17]) punch.shape(4, 0, z, 4, 1, 4, isRoundSpot, INK);
  punch.box(10, 0, 8, 1, 1, 15, rgb("#ff8f87"));
  for (const [z, length] of [[10, 12], [13, 12], [16, 12], [19, 7]] as const) punch.box(12, 0, z, length, 1, 1, ink);
  return punch.shape(21, 0, 3, 4, 1, 4, isRoundSpot, PAPER);
}

const STAMPED_STAR = ["....#....", "...###...", "#########", ".#######.", "..#####..", ".###.###.", ".#.....#."];
/** A big stamp with a round wooden knob, in front of it the red star it has just printed, and apart from it the ink pad. */
export function stampAndPad(): ArtGrid {
  const set = new ArtGrid(28, 17, 19), grip = HONEY.colour, red = CORAL.colour, tin = tone(INK, 1.3);
  set.box(0, 0, 3, 14, 1, 16, PAPER);
  topPicture(set, STAMPED_STAR, { "#": red }, 2, 0, 11);
  set.box(1, 0, 1, 12, 5, 8, tone(red, 0.95)).box(1, 5, 1, 12, 1, 8, tone(red, 1.15));
  oval(set, 7, 6, 5, 2.2, 1.8, 4, tone(grip, 0.85));
  for (const [v, radius] of [4, 5, 5.2, 5.2, 5, 4.2, 3].entries())
    oval(set, 7, 10 + v, 5, radius, radius * 0.66, 1, v > 3 ? tone(grip, 1.15) : grip);
  // The pad: its lid stands open behind the wet blue cushion.
  set.box(17, 0, 8, 11, 3, 10, tin).box(18, 2, 9, 9, 1, 8, tone(NAVY.colour, 1.05)).box(17, 3, 7, 11, 9, 1, tin);
  return set.box(19, 5, 8, 7, 5, 1, tone(NAVY.colour, 1.25));
}

/** Small chest of drawers for the desk, with pens and notes in its open top. */
export function deskOrganiser(body: Rgb): ArtGrid {
  const chest = new ArtGrid(18, 15, 10), light = tone(body, 1.08);
  chest.roundTop(0, 0, 0, 18, 9, 9, 1, wood(body, 9)).box(1, 8, 1, 16, 1, 7, tone(body, 0.6)).box(9, 8, 1, 1, 1, 7, body);
  for (const [x, y, face] of [[1, 1, light], [10, 1, CORAL.colour], [1, 5, TEAL.colour], [10, 5, light]] as const)
    chest.box(x, y, 9, 7, 3, 1, face)
    .box(x + 3, y + 1, 9, 1, 1, 1, INK);
  for (const [i, pen] of [MUSTARD.colour, CORAL.colour, NAVY.colour].entries())
    chest.box(2 + i * 2, 9, 2 + (i % 2) * 2, 1, 4 + i, 1, pen);
  return chest.box(10, 9, 2, 6, 3, 3, STICKY_NOTES[0]!).box(11, 9, 5, 5, 2, 2, STICKY_NOTES[1]!);
}

const COVER_FACE = [
  "rwwwwwwwwwr", "rrrrrrrrrrr", "rrrhhhhhrrr", "rrhhhhhhhrr", "rrhfffffhrr", "rrhfefefhrr", "rrhfffffhrr",
  "rrrfmmmfrrr", "rrtttttttrr", "rtttttttttr",
];
/** Standing file seen from its side: high at the back, cut down in a slant, and magazines with covers that look out of it. */
export function magazineFile(body: Rgb): ArtGrid {
  const file = new ArtGrid(20, 26, 9), cover = body === TEAL.colour ? MUSTARD.colour : TEAL.colour, light = tone(body, 1.12);
  const rimAt = (u: number) => (u < 4 ? 19 : Math.max(6, Math.round(19 - (u - 3) * 0.95)));
  file.box(7, 1, 2, 12, 25, 2, PAPER).box(6, 1, 4, 13, 22, 2, cover);
  frontPicture(file, COVER_FACE,
    { r: cover, w: PAPER, h: rgb("#5b3324"), f: rgb("#ffd2ad"), e: INK, m: rgb("#c9566a"), t: ROSE.colour }, 7, 9, 5);
  file.box(0, 0, 1, 20, 1, 8, tone(body, 0.75)).box(0, 0, 1, 2, 19, 7, body);
  for (const z of [1, 7]) file.shape(0, 0, z, 20, 20, 1, (u, v) => v < rimAt(u), (_x, _y, _z, u, v) =>
    (v > rimAt(u) - 3 ? light : body));
  return file.box(3, 2, 8, 9, 4, 1, PAPER).box(4, 3, 8, 7, 1, 1, INK);
}

// ---------- things to like

/** Headphones on a small stand: a thin dark band, and two fat coloured ear cups that bulge out below it. */
export function headphones(colour: Rgb): ArtGrid {
  const stand = new ArtGrid(25, 28, 6), middle = 12, light = tone(colour, 1.3), dark = tone(INK, 1.05);
  stand.roundTop(8, 0, 1, 9, 2, 5, 2, HONEY.colour).box(middle, 2, 3, 1, 24, 1, HONEY.colour);
  stand.shape(3, 14, 2, 19, 14, 2, (u, v) => Math.hypot((u - 9) / 9, v / 13.4) <= 1.02
    && Math.hypot((u - 9) / 7.4, v / 11.6) > 1, dark);
  for (const left of [true, false]) {
    stand.shape(left ? 0 : 19, 6, 0, 6, 12, 6, (u, v) => Math.hypot((left ? 5.5 - u : u + 0.5) / 6, (v - 5.5) / 6.5) <= 1.03,
      colour);
    stand.box(left ? 6 : 18, 7, 0, 1, 10, 6, dark).box(left ? 2 : 21, 9, 5, 2, 6, 1, light)
      .box(left ? 0 : 24, 10, 1, 1, 4, 4, light);
  }
  return stand;
}

const OCEAN = rgb("#5db7e8"), LAND = rgb("#7ec86a"), ICE = rgb("#f3fbff");
/** Continents in one round picture: eleven columns that wrap around, rows from pole to pole. */
const EARTH = [
  "iiiiiiiiiiiiiiii", "..ggg....gggggg.", ".gggggo.gggggggg", ".ggggo.o.gggggdg", "..ggd....ggdgg.g",
  "...dgg...gggg..o", "....ggd...ggd...", "....gg....gg..gg", ".....g....g...gd", "......o.......o.",
  "iiiiiiiiiiiiiiii",
];
/** Globe on a brass arc. The ball is flatter than it is wide, so that it looks round in the 2D view. */
export function globe(): ArtGrid {
  const model = new ArtGrid(18, 21, 13), cx = 8.5, cy = 12, cz = 6.5,
    turnOf = (x: number, z: number) => Math.atan2(x + 0.5 - cx, z + 0.5 - cz);
  oval(model, cx, 0, cz, 5.5, 4.5, 2, wood(WALNUT.colour, 5));
  model.box(7, 2, 5, 3, 3, 3, BRASS);
  model.shape(0, 3, 5, 18, 18, 3, (u, v) => { const r = Math.hypot(u - 8, v - 9); return r <= 9 && r > 7.4 && (u > 9 || v < 4);
    }, BRASS);
  model.ball(cx, cy, cz, 7, 6, 5.8, (x, y, z) => {
    const row = EARTH[Math.min(10, Math.max(0, Math.round((cy + 5.5 - y) * 0.9)))]!, turn = turnOf(x, z) / (Math.PI * 2) + 0.35;
    const spot = row[Math.floor(((turn % 1) + 1) * 16) % 16]!;
    return spot === "g" || spot === "d" ? LAND : spot === "i" ? ICE : OCEAN;
  });
  return model.box(8, 18, 6, 2, 3, 1, BRASS);
}

const TROPHY_STAR = ["..#..", "#####", ".###.", "##.##"];
/** A cup with two big handles and a star. It is shallow from front to back, so that one sees the cup and not its hole. */
export function trophy(metal: Rgb): ArtGrid {
  const prize = new ArtGrid(21, 23, 8), light = tone(metal, 1.2), dark = tone(metal, 0.72), cx = 10.5, cz = 4;
  prize.box(4, 0, 0, 13, 4, 8, WALNUT.colour).box(7, 1, 7, 7, 2, 1, light);
  oval(prize, cx, 4, cz, 4, 3, 1, dark);
  prize.box(9, 5, 3, 3, 3, 2, metal);
  const bowl = [3, 4.2, 5, 5.5, 5.5, 5.5, 5.5, 5.5, 5.5, 5.5, 5.5, 5.5, 5.5];
  bowl.forEach((radius, v) => oval(prize, cx, 8 + v, cz, radius, Math.min(3, radius * 0.7), 1,
    (x) => (x < 7 ? light : x > 13 ? dark : metal)));
  oval(prize, cx, 21, cz, 6.4, 3.8, 2, light);
  oval(prize, cx, 21, cz, 5, 2.4, 2, dark);
  for (const [outer, inner] of [[0, 2], [19, 17]] as const) prize.box(outer, 12, 3, 2, 7, 2, metal)
    .box(inner, 18, 3, 3, 2, 2, metal)
    .box(inner, 11, 3, 3, 2, 2, metal);
  return frontPicture(prize, TROPHY_STAR, { "#": rgb("#fff6cf") }, 8, 12, 6);
}

const NAME_TAG = [
  ".###................", ".###...###########..", "..#.................", "#####..#######......",
  "#####...............",
];
/** Name plate of polished wood. A little person and two lines say what it is without a word. */
export function namePlate(base: Rgb): ArtGrid {
  const plate = new ArtGrid(26, 12, 7).box(0, 0, 0, 26, 2, 7, wood(tone(base, 0.85), 9)).box(1, 2, 1, 24, 10, 4, wood(base, 9));
  plate.box(2, 3, 5, 22, 8, 1, tone(BRASS, 1.15));
  return frontPicture(plate, NAME_TAG, { "#": INK }, 3, 4, 5);
}

/** The duck that listens to every programming problem. It stands sideways: that is the outline everybody knows. */
export function rubberDuck(body: Rgb): ArtGrid {
  const duck = new ArtGrid(19, 15, 11), beak = rgb("#ff8a3c"), light = tone(body, 1.08), wing = tone(body, 0.86),
    eye = rgb("#2d2140");
  duck.ball(10.5, 3.4, 5.5, 7.6, 4, 4.9, body).box(16, 5, 4, 2, 3, 3, body).box(17, 7, 4, 2, 2, 3, light);
  duck.ball(7, 10.6, 5.5, 4.4, 4.6, 4, light);
  duck.box(0, 8, 4, 4, 2, 3, beak).box(1, 10, 4, 3, 1, 3, tone(beak, 1.25));
  for (const z of [1, 8]) duck.box(5, 10, z, 2, 3, 2, eye).set(5, 12, z === 1 ? 1 : 9, PAPER);
  for (const z of [0, 9]) duck.softBox(9, 3, z, 7, 4, 2, 1, wing);
  return duck;
}

/** How wide the dome of a bell is at each height, from its rim to its top. */
const BELL_DOME = [8.4, 8.4, 8.4, 8.2, 7.8, 7.2, 6.2, 4.6] as const, SMALL_BELL_DOME = [5, 5, 4.7, 3.8] as const;
/** Bell for the counter: a round golden dome with a bright spot, on a dark plate, with a steel button on top. */
export function counterBell(dome: readonly number[] = BELL_DOME): ArtGrid {
  // Lit like a face, so that the steps of the dome melt into one round shape.
  const wide = Math.round(dome[0]! + 2),
    bell = new ArtGrid(wide * 2 + 1, dome.length + 6, Math.round(wide * 1.4), PERSON_FRONT_LIGHT);
  const cx = bell.nx / 2, cz = bell.nz / 2, button = 2 + dome.length, gold = rgb("#f7b52c"), shine = rgb("#fff6cf");
  oval(bell, cx, 0, cz, cx - 0.1, cz - 0.1, 2, tone(INK, 0.8));
  dome.forEach((radius, v) => oval(bell, cx, 2 + v, cz, radius, radius * 0.7, 1,
    (x, y) => (x > 4 && x < 8 && y > 4 && y < 8 ? shine : y < 4 ? tone(gold, 0.8) : gold)));
  return bell.box(wide, button, Math.floor(cz) - 1, 1, 2, 2, INK)
    .box(wide - 1, button + 1, Math.floor(cz) - 2, 3, 3, 3, tone(METAL, 0.85));
}
/** The same bell in the size that fits between other things on a counter. */
export const smallCounterBell = (): ArtGrid => counterBell(SMALL_BELL_DOME);

const CALLER = ["hhhhh", "fffff", "fefef", "fffff", "ttttt"];
/** A ring of light on a foot, open in its middle, with a phone clamped to the post below: for video calls. */
export function ringLight(): ArtGrid {
  const lamp = new ArtGrid(23, 47, 11), cx = 11, cy = 12.5;
  const ring = (u: number, v: number) => { const r = Math.hypot(u - cx, (v - cy) * 0.88); return r <= 11.4 && r > 8; };
  oval(lamp, 11.5, 0, 5, 7, 5, 2, METAL);
  lamp.box(10, 2, 4, 3, 21, 2, INK).shape(0, 21, 4, 23, 26, 1, ring, WHITE_PLASTIC)
    .shape(0, 21, 5, 23, 26, 1, ring, LAMP_LIGHT, GLOW);
  lamp.softBox(7, 6, 6, 9, 13, 2, 1, tone(INK, 0.9)).box(8, 7, 7, 7, 11, 1, SCREEN_SKY, GLOW);
  return frontPicture(lamp, CALLER, { h: rgb("#6b4030"), f: rgb("#ffd2ad"), e: rgb("#2d2140"), t: CORAL.colour }, 9, 8, 7, GLOW);
}

// ---------- the list

const GRAPHITE = ownFinish("graphite", "graphite", "เทาเข้ม", "#565069");
const TOOL_COLOURS = [CORAL, TEAL, MUSTARD, NAVY, ROSE, CREAM] as const;
const PHONE_COLOURS = [GRAPHITE, CORAL, TEAL, CREAM, MUSTARD] as const;
const PRIZES = [ownFinish("gold", "gold", "ทอง", "#f2bd4b"), ownFinish("silver", "silver", "เงิน", "#c5cede"),
  ownFinish("bronze", "bronze", "ทองแดง", "#cf8554")] as const;

type Text = readonly [en: string, th: string];
const small = (model: string, [en, th]: Text, search: readonly string[],
  size: ArtModelDef["size"]) => ({ model, category: "tabletop" as const, name: { en, th },
    search: ["desk", "ของบนโต๊ะ", ...search], size, small: true });
const coloured = (finishes: readonly Coloured[], model: string, text: Text, search: readonly string[], size: ArtModelDef["size"],
  build: (colour: Rgb) => ArtGrid): ArtModelDef[] =>
  inFinishes(finishes, (finish) => ({ ...small(model, text, search, size), build: () => build(finish.colour) }));
const one = (model: string, text: Text, search: readonly string[], size: ArtModelDef["size"],
  build: () => ArtGrid): ArtModelDef => single({ ...small(model, text, search, size), build });

/** Things that people look for beside the computers. */
const asEquipment = (models: readonly ArtModelDef[]): ArtModelDef[] => models.map((def) => ({ ...def, category: "office" }));

export const TABLETOP_MODELS: readonly ArtModelDef[] = [
  ...coloured(PHONE_COLOURS, "desk-telephone", ["Desk telephone", "โทรศัพท์ตั้งโต๊ะ"], ["phone", "call", "โทร"], [14, 6, 11],
    deskPhone),
  ...coloured([CORAL, TEAL, CREAM, MUSTARD, GRAPHITE], "dial-telephone", ["Old dial telephone", "โทรศัพท์แป้นหมุน"],
    ["retro", "phone", "โบราณ"], [18, 14, 15],
    dialPhone),
  one("call-speaker", ["Conference speaker", "ลำโพงประชุมสาย"], ["phone", "meeting", "ประชุม"], [25, 5, 21], callSpeaker),
  ...coloured(TOOL_COLOURS, "phone-lying", ["Mobile phone", "โทรศัพท์มือถือ"], ["smartphone", "มือถือ"], [6, 2, 10], phoneLying),
  ...coloured(TOOL_COLOURS, "phone-holder", ["Mobile phone in a holder", "มือถือบนแท่นไม้"], ["smartphone", "stand", "แท่นวาง"],
    [10, 14, 8], phoneInHolder),
  ...asEquipment(coloured([SLATE, ROSE, TEAL, CREAM], "tablet-stand", ["Tablet on a stand", "แท็บเล็ตบนแท่น"],
    ["drawing", "วาดรูป"], [24, 17, 11], tabletOnStand)),
  ...asEquipment(coloured([ownFinish("white", "white", "ขาว", "#eceff7"), GRAPHITE, TEAL], "router",
    ["Wi-Fi router", "เราเตอร์ไวไฟ"], ["internet", "network", "อินเทอร์เน็ต", "เน็ต"],
    [23, 22, 11], router)),
  one("paper-stack", ["Stack of papers", "กองกระดาษ"], ["documents", "เอกสาร"], [17, 16, 13], paperStack),
  ...coloured(TOOL_COLOURS, "letter-tray", ["In-tray", "ถาดเอกสาร"], ["inbox", "documents", "เอกสาร"], [20, 19, 13], letterTray),
  one("sticky-notes", ["Sticky notes", "กระดาษโน้ตกาว"], ["memo", "โพสต์อิต"], [21, 6, 14], stickyPads),
  ...coloured(TOOL_COLOURS, "notebook", ["Notebook with a pen", "สมุดจดพร้อมปากกา"], ["journal", "pen", "จด"], [12, 4, 14],
    notebook),
  one("envelopes", ["Pile of letters", "กองจดหมาย"], ["mail", "post", "ซอง"], [15, 5, 12], envelopes),
  ...coloured(TOOL_COLOURS, "desk-calendar", ["Desk calendar", "ปฏิทินตั้งโต๊ะ"], ["date", "month", "วันที่"], [15, 14, 9],
    deskCalendar),
  ...coloured(TOOL_COLOURS, "pen-cup", ["Pen cup", "แก้วใส่ปากกา"], ["pencil", "ดินสอ"], [9, 16, 8], penCup),
  ...coloured([SLATE, ROSE, TEAL, CREAM, NAVY], "calculator", ["Calculator", "เครื่องคิดเลข"], ["numbers", "บัญชี"], [9, 3, 13],
    calculator),
  ...coloured(TOOL_COLOURS, "stapler", ["Stapler", "ที่เย็บกระดาษ"], ["แม็ก"], [23, 15, 6], stapler),
  ...coloured(TOOL_COLOURS, "tape-dispenser", ["Tape dispenser", "แท่นตัดเทปใส"], ["sticky tape", "เทป"], [31, 6, 23],
    tapeDispenser),
  ...coloured(TOOL_COLOURS, "hole-punch", ["Hole punch", "ที่เจาะกระดาษ"], ["paper", "เจาะรู"], [26, 17, 23], holePunch),
  one("stamp-pad", ["Stamp and ink pad", "ตรายางกับแท่นหมึก"], ["office", "ปั๊มตรา"], [28, 17, 19], stampAndPad),
  ...coloured([HONEY, ownFinish("birch", "birch", "ไม้เบิร์ช", "#ecd0a0"), WALNUT], "desk-organiser",
    ["Small drawers for the desk", "ลิ้นชักเล็กบนโต๊ะ"],
    ["organizer", "จัดระเบียบ"], [18, 15, 10], deskOrganiser),
  ...coloured(TOOL_COLOURS, "magazine-file", ["Magazine file", "กล่องใส่นิตยสาร"], ["folder", "แฟ้ม"], [20, 26, 9], magazineFile),
  ...coloured([CORAL, TEAL, PLUM, MUSTARD, CREAM, GRAPHITE], "headphones-stand", ["Headphones on a stand", "หูฟังบนแท่น"],
    ["music", "headset", "เพลง"], [25, 28, 6],
    headphones),
  one("globe", ["Globe", "ลูกโลก"], ["world", "earth", "แผนที่"], [18, 21, 13], globe),
  ...coloured(PRIZES, "trophy", ["Trophy", "ถ้วยรางวัล"], ["prize", "winner", "ชนะ"], [21, 23, 8], trophy),
  ...coloured([WALNUT, HONEY, GRAPHITE], "name-plate", ["Name plate", "ป้ายชื่อตั้งโต๊ะ"], ["sign", "ชื่อ"], [26, 12, 7],
    namePlate),
  ...coloured([ownFinish("yellow", "yellow", "เหลือง", "#ffd34e"), ROSE, ownFinish("sky", "sky blue", "ฟ้า", "#8ecdf2"), TEAL],
    "rubber-duck", ["Rubber duck", "เป็ดยาง"],
    ["debugging", "toy", "ของเล่น"], [19, 15, 11], rubberDuck),
  one("counter-bell", ["Counter bell", "กระดิ่งเรียกพนักงาน"], ["reception", "ring", "ต้อนรับ"], [21, 14, 14], counterBell),
  single({ ...small("ring-light", ["Ring light with a phone", "ไฟวงแหวนพร้อมมือถือ"], ["video", "call", "ไลฟ์"], [23, 47, 11]),
    light: { radiusM: 1.4, colour: LAMP_LIGHT }, build: ringLight }),
];
