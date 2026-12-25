import { ART_EFFECT, ArtGrid } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import { BIRCH, CORAL, CREAM, FABRICS, HONEY, INK, LAMP_LIGHT, METAL, MOSS, MUSTARD, NAVY, PAPER, PLUM, ROSE, RUBBER, SLATE, TEAL,
  WALNUT, WHITEWOOD, cloth, rgb, tone,
  wood } from "../materials.js";
import { mug } from "../smallThings.js";
import { catEars, frontPicture, oval, topPicture } from "./workParts.js";
import { phoneLying } from "./workTabletop.js";

// Small rooms for calls, and what stands near the entrance: coats, umbrellas, parcels, signs.

const GLOW = ART_EFFECT.glow;
const KRAFT = rgb("#e6b878"), BRASS = rgb("#e7b85a"), GLASS = rgb("#bfe6f7"), GREEN_LED = rgb("#7dffb0");
const SEAT = 14;

/** A painted pane with two slanting reflections. */
const pane = (_x: number, _y: number, _z: number, u: number, v: number, t: number): Rgb =>
  ((u + t + v) % 19 < 2 || (u + t + v) % 19 === 4 ? tone(GLASS, 1.35) : GLASS);

// ---------- rooms for calls

const BOOTH = { w: 32, h: 74, d: 32 } as const;
const HANDSET = [
  "ww..........", "wwww........", "wwwww.......", "wwwww.......", ".www........", "..www.......", "...www..ww..",
  "....wwwwwww.", ".....wwwwwww", "......wwwww.", "........ww..",
];
/** Booth for one: a padded bench, a shelf with a phone, a lamp in the roof. One can sit in it. */
function phoneBooth(colour: Rgb): ArtGrid {
  const { w, h, d } = BOOTH, booth = new ArtGrid(w, h, d), light = tone(colour, 1.1), lining = colour === CREAM.colour
    ? TEAL.colour : CREAM.colour;
  booth.roundTop(0, 0, 0, w, 2, d, 2, INK).box(2, 2, 2, w - 4, 1, d - 3, wood(HONEY.colour, 9, "z"));
  booth.box(1, 2, 0, w - 2, h - 8, 2, colour).box(3, 3, 2, w - 6, h - 9, 1, lining);
  for (const x of [0, w - 2]) {
    booth.box(x, 2, 1, 2, h - 8, d - 1, (_x, _y, z) => (z === d - 1 ? light : colour))
      .box(x === 0 ? 2 : w - 3, 3, 2, 1, h - 9, d - 4, lining);
    booth.box(x === 0 ? 0 : w - 1, 26, 7, 1, 32, 18, tone(colour, 0.7)).box(x === 0 ? 0 : w - 1, 27, 8, 1, 30, 16, pane);
  }
  // Bench with a cushion, narrow table across the front.
  booth.box(3, 3, 3, w - 6, 7, 16, wood(HONEY.colour, 9, "y"))
    .softBox(3, 9, 3, w - 6, 5, 18, 2, cloth(colour === CORAL.colour ? NAVY.colour : CORAL.colour));
  booth.box(2, 20, d - 8, w - 4, 2, 8, wood(BIRCH.colour, 9)).box(3, 14, d - 7, 2, 6, 3, METAL)
    .box(w - 5, 14, d - 7, 2, 6, 3, METAL)
    .add(mug(MUSTARD.colour), 5, 22, d - 6).add(phoneLying(PLUM.colour).turned(1), w - 13, 22, d - 7);
  // Roof with its lamp. The big handset on it is what one sees from above.
  booth.roundTop(0, h - 7, 0, w, 7, d, 3, light).box(6, h - 8, 10, w - 12, 1, 14, LAMP_LIGHT, GLOW)
    .roundTop(5, h - 1, 5, w - 10, 1, 19, 3, tone(colour, 0.78));
  topPicture(booth, HANDSET, { w: PAPER }, 10, h - 1, 9);
  booth.box(3, h - 6, d - 1, 4, 4, 1, GREEN_LED, GLOW).box(8, 6, 0, w - 16, 14, 1, tone(colour, 0.85))
    .box(7, 32, 0, 18, 22, 1, tone(colour, 0.78));
  return frontPicture(booth, HANDSET, { w: PAPER }, 10, 35, 0);
}

const POD = { w: 64, h: 66, d: 44 } as const;
/** High-backed corner for two: benches on the left and on the right that face each other, a narrow low table between them. */
function meetingPod(colour: Rgb): ArtGrid {
  const { w, h, d } = POD, pod = new ArtGrid(w, h, d), felt = colour === CREAM.colour ? MOSS.colour : tone(colour, 0.8),
    shell = HONEY.colour;
  const accent = colour === MUSTARD.colour ? CORAL.colour : MUSTARD.colour, seat = colour === CREAM.colour
    ? tone(CREAM.colour, 1.1) : tone(colour, 1.45);
  pod.roundTop(0, 0, 0, w, 2, d, 4, INK).roundTop(0, 2, 0, w, h - 6, d - 4, 5, shell).box(4, 2, 4, w - 8, h - 6, d - 8, null)
    .box(4, 2, 4, w - 8, 1, d - 6, wood(BIRCH.colour, 9)).box(4, 3, 3, w - 8, h - 7, 2, felt);
  for (const x of [4, w - 6]) pod.box(x, 3, 4, 2, h - 7, d - 9, felt)
    .box(x === 4 ? 0 : w - 4, 2, d - 4, 4, h - 6, 3, tone(shell, 1.08));
  // Two benches along the side walls, each with a high back and one pillow.
  for (const [bench, back, pillowAt] of [[6, 6, 9], [w - 24, w - 11, w - 14]] as const)
    pod.box(bench, 3, 6, 18, 6, 31, tone(shell, 0.78))
    .softBox(bench, 8, 5, 18, 6, 33, 2, seat).softBox(back, 13, 5, 5, 20, 32, 2, colour)
      .softBox(pillowAt, 14, 20, 5, 9, 10, 2, accent);
  // The table: narrow, low, and only one cup and one notebook on it.
  pod.box(w / 2 - 1, 3, 13, 3, 12, 3, METAL).roundTop(w / 2 - 6, 15, 6, 12, 2, 19, 3, wood(BIRCH.colour, 9, "z"))
    .add(mug(accent === CORAL.colour ? TEAL.colour : CORAL.colour), w / 2 - 3, 17, 18);
  // Half a roof: open in front, so the light and the people stay in view.
  pod.roundTop(0, h - 5, 0, w, 5, 18, 5, tone(colour, 1.06)).box(8, h - 7, 14, w - 16, 2, 3, LAMP_LIGHT, GLOW);
  return pod.box(10, 22, 0, w - 20, 22, 1, tone(shell, 0.7)).box(11, 23, 0, w - 22, 20, 1, pane);
}

// ---------- coats and umbrellas

type Coat = { cx: number; top: number; z: number; length: number; colour: Rgb; lining: Rgb; button: Rgb };
/** A coat on its hook: narrow at the collar, sloping shoulders, wide straight hem, and sleeves that hang free beside it. */
function coat(rack: ArtGrid, { cx, top, z, length, colour, lining, button }: Coat): void {
  const halfWidth = (row: number) => (row < 2 ? 2 : row < 6 ? row + 1 : 6 + Math.floor((row - 6) / 14)),
    sleeve = tone(colour, 0.84), sleeveEnd = length * 0.72;
  for (let row = 0; row < length; row += 1) {
    const half = halfWidth(row), opening = row < 11 ? Math.max(0, Math.round((11 - row) / 4)) : 0;
    rack.box(cx - half, top - row, z, half * 2, 1, 5, row > length - 3 ? tone(colour, 0.7) : colour)
      .box(cx - opening, top - row, z + 4, opening * 2, 1, 1, lining);
  }
  for (let row = 5; row < sleeveEnd; row += 1) {
    const out = 8 + Math.floor((row - 5) / 9), paint = row > sleeveEnd - 4 ? tone(colour, 1.22) : sleeve;
    rack.box(cx - out - 3, top - row, z + 1, 3, 1, 4, paint).box(cx + out, top - row, z + 1, 3, 1, 4, paint);
  }
  for (const row of [13, 19]) rack.box(cx - 1, top - row, z + 4, 2, 2, 1, button);
}
/** Stand with a long blue coat, a short yellow raincoat and a straw hat on top. */
function coatRack(colour: Rgb): ArtGrid {
  const rack = new ArtGrid(48, 68, 28), grain = wood(colour, 9, "y"), cx = 24, cz = 13, straw = rgb("#f3cf86");
  for (const [dx, dz] of [[-11, 8], [11, 8], [0, -11]] as const) rack.bar(cx, 5, cz, cx + dx, 0, cz + dz, 3, grain);
  rack.cylinder(cx, 3, cz, 2, 58, grain);
  for (const dx of [-12, 12]) rack.bar(cx, 54, cz, cx + dx, 59, cz + 2, 2, tone(colour, 0.9));
  coat(rack, { cx: 11, top: 58, z: 15, length: 29, colour: MUSTARD.colour, lining: CREAM.colour, button: WALNUT.colour });
  coat(rack, { cx: 37, top: 58, z: 15, length: 40, colour: NAVY.colour, lining: CORAL.colour, button: METAL });
  oval(rack, cx, 62, cz, 9, 7, 1, straw);
  oval(rack, cx, 63, cz, 5.4, 4.2, 2, CORAL.colour);
  oval(rack, cx, 65, cz, 5, 3.8, 3, straw);
  // Shoulder bag at the back.
  rack.softBox(17, 28, 1, 14, 12, 5, 2, WALNUT.colour).box(18, 34, 0, 12, 5, 2, tone(WALNUT.colour, 1.2))
    .box(23, 33, 0, 2, 3, 1, BRASS);
  return rack.bar(19, 39, 3, 24, 56, 4, 1, WALNUT.colour).bar(29, 39, 3, 24, 56, 4, 1, WALNUT.colour);
}

/** `turn` says to which side the handle bends. */
type Umbrella = { x: number; z: number; top: number; colour: Rgb; turn: 1 | -1 };
/** Pot with three folded umbrellas, their crook handles in the air, and the puddle they made. */
function umbrellaStand(pot: Rgb): ArtGrid {
  const stand = new ArtGrid(28, 43, 20), other = pot === CORAL.colour ? TEAL.colour : CORAL.colour, cx = 11, cz = 9;
  oval(stand, 20, 0, 14, 7.6, 5.4, 1, rgb("#8fd3f0"));
  stand.box(17, 0, 16, 6, 1, 1, rgb("#e6f8ff")).box(20, 0, 18, 4, 1, 1, rgb("#e6f8ff"));
  oval(stand, cx, 0, cz, 7, 5.6, 16, (_x, y) => (y === 6 || y === 7 || y === 8 ? PAPER : pot));
  oval(stand, cx, 16, cz, 8, 6.4, 3, tone(pot, 1.16));
  oval(stand, cx, 16, cz, 6.6, 5, 3, INK);
  const umbrellas: readonly Umbrella[] = [{ x: 11, z: 5, top: 38, colour: NAVY.colour === pot ? ROSE.colour : NAVY.colour,
    turn: 1 },
    { x: 6, z: 8, top: 34, colour: other, turn: -1 }, { x: 15, z: 10, top: 33, colour: MUSTARD.colour === pot ? PLUM.colour
      : MUSTARD.colour, turn: 1 }];
  for (const { x, z, top, colour, turn } of umbrellas) {
    stand.cylinder(x + 1, 17, z + 1, 3.1, top - 22, colour, 0, 1.9).box(x - 1, 22, z + 3, 4, 2, 1, PAPER)
      .box(x, top - 6, z, 2, 9, 2, HONEY.colour);
    stand.box(turn > 0 ? x : x - 4, top + 3, z, 6, 2, 2, HONEY.colour).box(x + turn * 4, top - 1, z, 2, 5, 2, HONEY.colour);
  }
  return stand;
}

// ---------- parcels, boxes, signs

type Parcel = { at: readonly [number, number, number]; size: readonly [number, number, number]; colour: Rgb; tape: Rgb };
/** Card box with tape over its lid and a label on its front. */
function parcel(pile: ArtGrid, { at: [x, y, z], size: [w, h, d], colour, tape }: Parcel): void {
  const middle = Math.floor(w / 2) - 1;
  pile.box(x, y, z, w, h, d, (_x, _y, _z, u, v) => (u >= middle && u < middle + 3 && (v === h - 1 || v > h - 5) ? tape : colour))
    .box(x + 2, y + 2, z + d - 1, Math.max(5, Math.floor(w / 3)), 4, 1, PAPER);
  pile.box(x + 3, y + 4, z + d - 1, 3, 1, 1, INK).box(x + 3, y + 2, z + d - 1, 4, 1, 1, METAL)
    .box(x + w - 4, y + 2, z + d - 1, 2, 3, 1, tone(colour, 0.6));
}
const PARCELS: readonly Parcel[] = [
  { at: [0, 0, 4], size: [24, 17, 22], colour: KRAFT, tape: tone(KRAFT, 1.22) },
    { at: [25, 0, 2], size: [20, 13, 18], colour: tone(KRAFT, 0.92), tape: CORAL.colour },
    { at: [3, 17, 6], size: [17, 11, 16], colour: rgb("#e9c08a"), tape: TEAL.colour },
];
/** Today's deliveries. The office cat has moved into the open one. */
function parcelPile(): ArtGrid {
  const pile = new ArtGrid(58, 38, 34), cat = rgb("#f0a257");
  for (const one of PARCELS) parcel(pile, one);
  pile.box(6, 28, 9, 11, 7, 10, ROSE.colour).box(10, 28, 9, 3, 7, 10, PAPER).box(6, 31, 18, 11, 2, 1, PAPER)
    .softBox(7, 35, 12, 4, 3, 4, 1, PAPER)
    .softBox(12, 35, 12, 4, 3, 4, 1, PAPER);
  pile.shape(27, 13, 3, 7, 7, 17, (u, v) => Math.hypot(u - 3, v - 3) < 3.6, (_x, _y, z) =>
    (z < 5 || z > 17 ? CORAL.colour : PAPER)).box(29, 14, 19, 3, 3, 1, INK);
  // Open box: flaps outward, ears and eyes above its rim.
  pile.box(36, 0, 15, 19, 12, 17, KRAFT).box(37, 1, 16, 17, 11, 15, tone(KRAFT, 0.5)).box(34, 11, 16, 3, 1, 15, tone(KRAFT, 1.12))
    .box(54, 11, 16, 3, 1, 15, tone(KRAFT, 1.12)).box(37, 9, 32, 17, 3, 1, tone(KRAFT, 1.12)).box(39, 3, 31, 6, 4, 1, PAPER)
      .box(40, 5, 31, 4, 1, 1, INK);
  pile.softBox(40, 8, 17, 12, 11, 10, 2, cat);
  catEars(pile, 40, 19, 24, 12, cat).box(45, 18, 19, 2, 1, 7, tone(cat, 0.72));
  for (const x of [42, 48]) pile.box(x, 13, 26, 2, 3, 1, INK);
  pile.box(42, 9, 26, 8, 3, 1, PAPER).box(45, 11, 26, 2, 1, 1, ROSE.colour);
  // Paws on the edge of the box, and the tail over its side.
  return pile.box(41, 11, 29, 3, 2, 4, PAPER).box(48, 11, 29, 3, 2, 4, PAPER).box(55, 6, 22, 2, 7, 3, cat)
    .box(55, 4, 22, 2, 2, 3, PAPER);
}

const BULB = ["..yyy..", ".y...y.", "y.y.y.y", "y..y..y", ".y.y.y.", "..yyy..", "..kkk..", "...k..."];
/** Box for good ideas, with a card half in the slot and a pencil on a string. */
function suggestionBox(colour: Rgb): ArtGrid {
  const box = new ArtGrid(26, 28, 17), light = tone(colour, 1.12);
  box.roundTop(0, 0, 0, 23, 2, 17, 1, tone(colour, 0.75)).box(1, 2, 1, 21, 16, 15, colour).box(2, 3, 15, 19, 14, 1, light)
    .box(3, 4, 15, 17, 12, 1, PAPER)
    .roundTop(0, 18, 0, 23, 3, 17, 1, light).box(5, 20, 7, 13, 1, 3, INK);
  frontPicture(box, BULB, { y: tone(MUSTARD.colour, 0.96), k: INK }, 8, 4, 15);
  box.box(7, 20, 8, 9, 8, 1, PAPER).box(8, 26, 8, 6, 1, 1, METAL).box(8, 24, 8, 7, 1, 1, METAL)
    .box(8, 22, 8, 4, 1, 1, CORAL.colour);
  // Little lock on the side, pencil in front of it.
  box.box(22, 9, 6, 2, 5, 5, BRASS).box(22, 14, 7, 1, 3, 3, METAL).bar(23, 18, 12, 24, 9, 14, 1, PAPER);
  return box.box(24, 1, 13, 2, 8, 2, MUSTARD.colour).box(24, 0, 13, 2, 1, 2, INK).box(24, 9, 13, 2, 1, 2, ROSE.colour)
    .box(5, 5, 1, 13, 9, 1, tone(colour, 0.85));
}

const SLIPPING = [
  "......kk...", "......kk...", "..kkkkk....", ".k..kk.k...", "...kk...k..", "..kkkkkk...", ".kk....kk..",
  "k........k.",
];
/** How far the two boards of the sign have come together at height `y`. */
const signLean = (y: number): number => Math.floor(y / 5);
/** Folding sign for a wet floor, with the puddle it warns of. */
function wetFloorSign(): ArtGrid {
  const sign = new ArtGrid(30, 34, 24), yellow = rgb("#ffcf3f");
  sign.shape(8, 0, 10, 22, 1, 14, (u, _v, t) => (u - 11) ** 2 / 110 + (t - 7) ** 2 / 42 <= 1,
    (_x, _y, _z, u, _v, t) => ((u + t) % 9 < 2 ? rgb("#d9f4ff") : rgb("#9fd8f0")));
  for (let y = 0; y < 32; y += 1) {
    const inset = Math.floor(y / 12), width = 20 - inset * 2;
    sign.box(inset, y, 16 - signLean(y), width, 1, 2, yellow).box(inset, y, 1 + signLean(y), width, 1, 2, tone(yellow, 0.86));
  }
  sign.softBox(4, 30, 7, 12, 4, 5, 1, tone(yellow, 1.1)).box(8, 31, 6, 4, 2, 7, null);
  warningOnSign(sign);
  return sign;
}
/** Red border and a slipping figure; both follow the slope of the boards. */
function warningOnSign(sign: ArtGrid): void {
  for (let y = 3; y < 26; y += 1) {
    for (let x = 2; x < 18; x += 1) {
      const border = y === 3 || y === 25 || x === 2 || x === 17;
      if (border) sign.set(x, y, 17 - signLean(y), CORAL.colour);
    }
  }
  SLIPPING.forEach((row, line) => [...row].forEach((spot, column) => {
    if (spot !== "k") return;
    for (const y of [21 - line * 2, 20 - line * 2])
      sign.set(4 + column, y, 17 - signLean(y), INK).set(15 - column, y, 1 + signLean(y), INK);
  }));
}

/** Fire extinguisher on a stand with its sign. */
function extinguisher(): ArtGrid {
  const model = new ArtGrid(22, 52, 18), red = rgb("#e84d4d");
  model.roundTop(3, 0, 1, 15, 2, 15, 4, METAL).box(9, 2, 2, 3, 36, 2, METAL).box(3, 36, 2, 16, 16, 1, red)
    .box(4, 37, 3, 14, 14, 1, red);
  frontPicture(model, [
    "....w.....", "...ww.....", "...www.w..", "..wwwwww..", ".wwwwwwww.", ".wwwyywww.", ".wwyyyyww.", "..wyyyyw..",
  ], { w: PAPER, y: rgb("#ffcf5e") },
    6, 39, 3);
  model.box(3, 36, 1, 16, 16, 1, tone(red, 0.8));
  model.cylinder(10.5, 2, 10, 5, 21, (x, y) => (y === 21 || y === 22 ? tone(red, 0.8) : x < 8 ? tone(red, 1.22) : red))
    .cylinder(10.5, 23, 10, 5, 3, red, 0, 2.4)
    .box(7, 9, 14, 7, 7, 1, PAPER).box(8, 13, 14, 5, 1, 1, red).box(8, 11, 14, 5, 1, 1, METAL);
  model.box(9, 26, 9, 3, 3, 3, METAL).box(8, 29, 6, 5, 2, 9, INK).box(9, 27, 12, 2, 1, 4, INK).box(7, 27, 11, 2, 2, 2, BRASS);
  return model.bar(12, 27, 10, 17, 24, 11, 2, RUBBER).bar(17, 24, 11, 17, 9, 11, 2, RUBBER).box(16, 5, 10, 3, 5, 3, INK);
}

const BIG_QUESTION = [
  ".wwwwww.", "wwwwwwww", "www..www", ".....www", "...wwww.", "...www..", "...www..", "........",
  "...www..", "...www..",
];
/** Box of lost things that still wait for their owners: an umbrella, a hat, a glove and a bunch of keys. */
function lostAndFound(): ArtGrid {
  const box = new ArtGrid(44, 48, 26), slat = wood(BIRCH.colour, 6), front = 24, red = CORAL.colour, straw = rgb("#f3cf86");
  box.box(1, 0, 3, 42, 24, 22, slat).box(3, 3, 5, 38, 21, 18, null).box(3, 3, 5, 38, 17, 18, tone(WALNUT.colour, 0.6));
  for (const x of [0, 40]) for (const z of [2, 22]) box.box(x, 0, z, 4, 26, 4, tone(BIRCH.colour, 0.85));
  // The sign fills the whole front.
  box.box(6, 3, front, 32, 19, 1, NAVY.colour).box(6, 21, front, 32, 1, 1, tone(NAVY.colour, 1.3));
  frontPicture(box, BIG_QUESTION, { w: rgb("#ffe08a") }, 18, 6, front);
  lostUmbrella(box, 7, 20, 12);
  lostHat(box, 20, 20, 13, straw, red);
  lostGlove(box, 33, 20, 14, red);
  return lostKeys(box, 34, 8, front + 1);
}
/** Folded umbrella that stands on its tip, its crook in the air. */
function lostUmbrella(box: ArtGrid, x: number, y: number, z: number): void {
  box.cylinder(x + 2, y, z, 3.6, 16, PLUM.colour, 0, 2.2).box(x - 1, y + 9, z + 2, 6, 2, 1, tone(PLUM.colour, 1.5))
    .box(x + 1, y + 15, z - 1, 2, 11, 2, WALNUT.colour)
    .box(x + 1, y + 26, z - 1, 7, 2, 2, WALNUT.colour).box(x + 6, y + 22, z - 1, 2, 5, 2, WALNUT.colour);
}
/** Straw hat with a red band, its brim tipped toward the viewer. */
function lostHat(box: ArtGrid, x: number, y: number, z: number, straw: Rgb, band: Rgb): void {
  oval(box, x + 6, y, z + 1, 9, 7, 2, straw);
  oval(box, x + 6, y + 2, z, 5.6, 4.4, 3, band);
  oval(box, x + 6, y + 5, z, 5.4, 4.2, 4, tone(straw, 1.1));
}
/** A single glove, fingers up. */
function lostGlove(box: ArtGrid, x: number, y: number, z: number, wool: Rgb): void {
  box.box(x, y, z, 7, 4, 3, PAPER).box(x, y + 4, z, 7, 7, 3, wool).box(x - 2, y + 6, z, 2, 5, 3, wool);
  for (const [finger, high] of [[0, 4], [2, 6], [4, 6], [6, 4]] as const)
    box.box(x + finger, y + 11, z, finger === 6 ? 1 : 2, high, 3, finger % 4 === 0 ? wool : tone(wool, 1.2));
}
/** Two keys on a ring that hangs from the front of the box. */
function lostKeys(box: ArtGrid, x: number, y: number, z: number): ArtGrid {
  return frontPicture(box, ["..mmm..", ".m...m.", ".m...m.", "..mmm..", ".yy.yy.", ".yy.yy.", ".y...y.", ".yy.yy.", ".y...y."],
    { m: METAL, y: BRASS }, x, y, z);
}

// ---------- the list

const thing = (model: string, category: ArtModelDef["category"], en: string, th: string, search: readonly string[],
  size: ArtModelDef["size"]) => ({ model, category, name: { en, th }, search, size, solid: true });
const CALLS = ["call", "quiet", "meeting", "โทร", "เงียบ"];
const BOOTH_LIGHT = { radiusM: 1.4, colour: LAMP_LIGHT };
export const HALL_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(FABRICS, ({ colour }) =>
    ({ ...thing("phone-booth", "office", "Phone booth for one", "ตู้โทรศัพท์ส่วนตัว", [...CALLS, "phone"],
    [BOOTH.w, BOOTH.h, BOOTH.d]), seat: SEAT, light: BOOTH_LIGHT, build: () => phoneBooth(colour) })),
  ...inFinishes(FABRICS, ({ colour }) =>
    ({ ...thing("meeting-pod", "office", "Meeting pod for two", "มุมคุยงานสองคน", [...CALLS, "sofa", "โซฟา"],
    [POD.w, POD.h, POD.d]), seat: SEAT, light: { radiusM: 1.8, colour: LAMP_LIGHT }, build: () => meetingPod(colour) })),
  ...inFinishes([WALNUT, HONEY, WHITEWOOD, BIRCH], ({ colour }) =>
    ({ ...thing("coat-rack", "storage", "Coat rack with coats", "ราวแขวนเสื้อโค้ต",
    ["hat", "jacket", "entrance", "หมวก", "แขวน"], [48, 68, 28]), build: () => coatRack(colour) })),
  ...inFinishes([TEAL, CREAM, NAVY, CORAL, MUSTARD, SLATE], ({ colour }) =>
    ({ ...thing("umbrella-stand", "storage", "Umbrella stand", "ที่เสียบร่ม",
    ["rain", "entrance", "ร่ม", "ฝน"], [28, 43, 20]), build: () => umbrellaStand(colour) })),
  ...inFinishes([HONEY, TEAL, CORAL, WHITEWOOD], ({ colour }) => ({ model: "suggestion-box", category: "office",
    name: { en: "Suggestion box", th: "กล่องรับความคิดเห็น" }, search: ["ideas", "vote", "ไอเดีย", "โหวต"], size: [26, 28, 17],
      small: true, solid: true,
    build: () => suggestionBox(colour) })),
  single({ ...thing("parcel-pile", "storage", "Parcels with a cat in one of them", "กองพัสดุกับแมวในกล่อง",
    ["delivery", "boxes", "post", "ไปรษณีย์", "แมว"],
    [58, 38, 34]), build: parcelPile }),
  single({ ...thing("lost-and-found", "storage", "Box of lost things", "กล่องของหาย",
    ["umbrella", "keys", "lost", "ร่ม", "กุญแจ", "ลืมของ"], [44, 48, 26]), build: lostAndFound }),
  single({ ...thing("wet-floor-sign", "office", "Sign for a wet floor", "ป้ายระวังพื้นลื่น",
    ["warning", "cleaning", "ทำความสะอาด", "เตือน"], [30, 34, 24]),
    build: wetFloorSign }),
  single({ ...thing("extinguisher-stand", "office", "Fire extinguisher on a stand", "ถังดับเพลิงบนขาตั้ง",
    ["safety", "fire", "ความปลอดภัย", "ไฟไหม้"], [22, 52, 18]),
    build: extinguisher }),
];
