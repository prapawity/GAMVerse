import { ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, CREAM, INK, METAL, MUSTARD, NAVY, PAPER, PLUM, ROSE, TEAL, WOODS, rgb, tone, wood } from "../materials.js";
import { mug, paperSheet, pottedSprout } from "../smallThings.js";
import { openLaptop } from "./workComputers.js";
import { callSpeaker, notebook } from "./workTabletop.js";
import { topPicture, inRing } from "./workParts.js";

// Meeting tables: every shape as an empty top for one's own things, and once more in the middle of a meeting.

const TOP = 23, HIGH_TOP = 40;
const SILVER = rgb("#c3cada");

// ---------- tables

/** An upright board on a foot, the leg of the long tables. */
function slabLeg(table: ArtGrid, x: number, depth: number, colour: Rgb): void {
  const half = Math.round(depth * 0.36), z = Math.round(depth / 2);
  table.roundTop(x - 4, 0, z - half - 3, 13, 2, half * 2 + 6, 3, tone(colour, 0.62))
    .box(x, 2, z - half, 5, TOP - 4, half * 2, wood(tone(colour, 0.78), 7, "y"))
    .box(x - 1, TOP - 4, z - half - 2, 7, 2, half * 2 + 4, tone(colour, 0.66));
}
/** A turned foot that opens like a trumpet at the floor. */
function trumpetLeg(table: ArtGrid, cx: number, cz: number, height: number, foot: number, colour: Rgb): void {
  table.cylinder(cx, 0, cz, foot, 2, tone(colour, 0.75)).cylinder(cx, 2, cz, foot * 0.7, 4, tone(colour, 0.85), 0, 3)
    .cylinder(cx, 6, cz, 3, height - 10, tone(colour, 0.85))
      .cylinder(cx, height - 5, cz, 3, 3, tone(colour, 0.75), 0, foot * 0.6);
}
/** Lid over the sockets in the middle of a table. */
const socketLid = (table: ArtGrid, x: number, y: number, z: number): ArtGrid =>
  topPicture(table.roundTop(x, y, z, 18, 1, 6, 2, INK), ["ss.ss.ss", "ss.ss.gg"],
  { s: METAL, g: rgb("#8ff0d2") }, x + 5, y, z + 2);

const LONG_6 = { w: 92, d: 46 }, LONG_10 = { w: 152, d: 50 }, OVAL = { w: 112, d: 52 }, ROUND = 54, HIGH = 28;

/** A lighter band along the rim, so that the edge of a large top is easy to see. */
const rimmed = (colour: Rgb, board: number, isRim: (u: number, t: number) => boolean): ArtPaint => {
  const grain = wood(colour, board) as (x: number, y: number, z: number, u: number, v: number, w: number) => Rgb;
  return (x, y, z, u, v, t) => (isRim(u, t) ? tone(colour, 0.88) : grain(x, y, z, u, v, t));
};

function longTable(colour: Rgb, { w, d }: { w: number; d: number }, legs: readonly number[]): ArtGrid {
  const table = new ArtGrid(w, TOP, d);
  for (const x of legs) slabLeg(table, x, d, colour);
  table.box(legs[0]!, 9, d / 2 - 2, legs.at(-1)! - legs[0]!, 4, 3, tone(colour, 0.62));
  table.roundTop(0, TOP - 3, 0, w, 3, d, 9, rimmed(colour, 11, (u, t) => t === 3 || t === d - 4 || u === 3 || u === w - 4));
  for (const x of w > 120 ? [w / 2 - 40, w / 2 + 22] : [w / 2 - 9]) socketLid(table, x, TOP - 1, d / 2 - 3);
  return table;
}

/** Between an ellipse and a rectangle: more room at the ends than on a true oval. */
const insideOval = (u: number, t: number, w: number, d: number,
  inset = 0) => Math.abs((u + 0.5 - w / 2) / (w / 2 - inset)) ** 2.6 + Math.abs((t + 0.5 - d / 2) / (d / 2 - inset)) ** 2.6 <= 1;
function ovalTable(colour: Rgb): ArtGrid {
  const { w, d } = OVAL, table = new ArtGrid(w, TOP, d);
  for (const x of [32, w - 32]) trumpetLeg(table, x, d / 2, TOP, 20, colour);
  table.shape(0, TOP - 3, 0, w, 3, d, (u, _v, t) => insideOval(u, t, w, d),
    rimmed(colour, 11, (u, t) => !insideOval(u, t, w, d, 3) && insideOval(u, t, w, d, 2)));
  return socketLid(table, w / 2 - 9, TOP - 1, d / 2 - 3);
}
function roundTable(colour: Rgb): ArtGrid {
  const table = new ArtGrid(ROUND, TOP, ROUND), c = ROUND / 2;
  // Four legs that spread toward the rim: a single foot would stay hidden under so wide a top.
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const)
    table.bar(c + x * 6, TOP - 7, c + z * 6, c + x * 17, 0, c + z * 17, 4,
    wood(tone(colour, 0.85), 9, "y"));
  table.cylinder(c, TOP - 8, c, 11, 3, tone(colour, 0.7));
  table.cylinder(c, TOP - 3, c, c, 3, rimmed(colour, 9, (u, t) => inRing(u + 0.5 - c, t + 0.5 - c, c - 4, c - 3)));
  return table.cylinder(c, TOP - 1, c, 4, 1, INK).cylinder(c, TOP - 1, c, 2.5, 1, METAL);
}
/** A small round top high above the floor: the long bare pole on its round foot shows that one stands at it. */
function highTable(colour: Rgb): ArtGrid {
  const table = new ArtGrid(HIGH, HIGH_TOP, HIGH), c = HIGH / 2;
  table.cylinder(c, 0, c, 11, 2, INK).cylinder(c, 2, c, 9, 1, tone(INK, 1.25), 0, 6).cylinder(c, 3, c, 2.6, HIGH_TOP - 6, SILVER);
  return table.cylinder(c, HIGH_TOP - 4, c, 6, 1, INK)
    .cylinder(c, HIGH_TOP - 3, c, c, 3, rimmed(colour, 9, (u, t) => inRing(u + 0.5 - c, t + 0.5 - c, c - 3, c - 2)));
}

// ---------- what lies on them

/** A thing on the table: a builder, its place, and quarter turns so that it faces its owner. */
type Laid = readonly [thing: ArtGrid, x: number, z: number, turn?: number];
function laid(table: ArtGrid, height: number, top: number, things: readonly Laid[]): ArtGrid {
  const scene = new ArtGrid(table.nx, height, table.nz).add(table, 0, 0, 0);
  for (const [thing, x, z, turn = 0] of things) scene.add(thing.turned(turn), x, top, z);
  return scene;
}

/** A plate of ring cakes; one has been bitten and one is already gone. */
function cakePlate(): ArtGrid {
  const plate = new ArtGrid(15, 4, 13).cylinder(7.5, 0, 6.5, 6.4, 1, PAPER),
    icings = [ROSE.colour, rgb("#7a4a35"), MUSTARD.colour];
  for (const [i, [x, z]] of ([[4.5, 4.5], [10, 4.5], [6, 9]] as const).entries()) {
    plate.cylinder(x, 1, z, 2.8, 1, rgb("#dda25c")).cylinder(x, 2, z, 2.6, 1, icings[i]!)
      .box(Math.floor(x), 2, Math.floor(z), 1, 1, 1, rgb("#8a5a3c"))
      .box(Math.floor(x) - 1, 2, Math.floor(z) + 1, 1, 1, 1, PAPER);
  }
  return plate.box(12, 1, 3, 2, 2, 2, null).box(10, 1, 9, 2, 1, 1, rgb("#dda25c"));
}
/** A jug of water with two glasses. */
function waterJug(): ArtGrid {
  const water = rgb("#7cc6f5"), glass = rgb("#d6effb"), set = new ArtGrid(16, 11, 9);
  set.cylinder(4.5, 0, 4.5, 3.4, 10, (_x, y) => (y < 7 ? water : glass)).cylinder(4.5, 9, 4.5, 2.4, 1, null)
    .box(8, 3, 4, 2, 1, 1, glass).box(9, 3, 4, 1, 5, 1, glass)
    .box(8, 7, 4, 2, 1, 1, glass).box(3, 6, 5, 2, 1, 2, rgb("#ffe27a"));
  for (const z of [2.5, 7]) set.cylinder(13.5, 0, z, 1.7, 5, (_x, y) => (y < 3 ? water : glass));
  return set;
}

const BACK = 2;
const meeting6 = (colour: Rgb) => laid(longTable(colour, LONG_6, [14, 73]), 36, TOP, [
  [openLaptop(SILVER, 0), 13, 31], [mug(TEAL.colour), 32, 34], [cakePlate(), 40, 30], [openLaptop(ROSE.colour, 1), 62, 31],
    [mug(MUSTARD.colour), 81, 33],
  [openLaptop(NAVY.colour), 24, 2, BACK], [paperSheet(), 45, 4], [notebook(TEAL.colour), 66, 2, BACK], [mug(CORAL.colour), 82, 6],
  [pottedSprout(CREAM.colour, 1), 4, 17],
]);
const meeting10 = (colour: Rgb) => laid(longTable(colour, LONG_10, [16, 74, 131]), 36, TOP, [
  [openLaptop(SILVER, 0), 12, 35], [mug(CORAL.colour), 30, 38], [paperSheet(), 40, 37], [openLaptop(TEAL.colour, 1), 56, 35],
    [mug(MUSTARD.colour), 75, 38],
  [cakePlate(), 92, 34], [openLaptop(MUSTARD.colour, 2), 122, 35],
  [openLaptop(PLUM.colour), 20, 2, BACK], [mug(TEAL.colour), 40, 5], [notebook(MUSTARD.colour), 56, 3, BACK],
    [paperSheet(), 80, 4],
  [openLaptop(CORAL.colour), 104, 2, BACK], [mug(PAPER), 124, 5],
  [callSpeaker(), 74, 17], [pottedSprout(TEAL.colour, 1), 4, 19], [waterJug(), 134, 18],
]);
const meetingOval = (colour: Rgb) => laid(ovalTable(colour), 36, TOP, [
  [openLaptop(TEAL.colour, 2), 22, 35], [mug(MUSTARD.colour), 42, 39], [cakePlate(), 51, 36], [openLaptop(SILVER, 1), 74, 35],
  [openLaptop(ROSE.colour), 34, 3, BACK], [paperSheet(), 56, 5], [notebook(NAVY.colour), 72, 5, BACK], [waterJug(), 8, 18],
    [mug(CORAL.colour), 95, 22],
]);
const meetingRound = (colour: Rgb) => laid(roundTable(colour), 36, TOP, [
  [openLaptop(CORAL.colour, 0), 19, 38], [openLaptop(NAVY.colour), 20, 3, BACK], [notebook(MUSTARD.colour), 5, 20, 3],
    [paperSheet(), 40, 22, 1],
  [mug(TEAL.colour), 38, 38], [pottedSprout(CREAM.colour, 1), 23, 18],
]);
const meetingHigh = (colour: Rgb) => laid(highTable(colour), HIGH_TOP + 13, HIGH_TOP, [
  [openLaptop(MUSTARD.colour, 1), 3, 8], [mug(CORAL.colour), 21, 11],
]);

// ---------- the list

type Shape = { model: string; en: string; th: string; search: readonly string[]; size: ArtModelDef["size"]; dressedHeight: number;
  top?: number;
  empty: (colour: Rgb) => ArtGrid; dressed: (colour: Rgb) => ArtGrid };
const SHAPES: readonly Shape[] = [
  { model: "table-meeting-6", en: "Meeting table for six", th: "โต๊ะประชุมหกที่นั่ง", search: ["rectangle", "6"],
    size: [LONG_6.w, TOP, LONG_6.d], dressedHeight: 36,
    empty: (colour) => longTable(colour, LONG_6, [14, 73]), dressed: meeting6 },
  { model: "table-meeting-10", en: "Long meeting table for ten", th: "โต๊ะประชุมยาวสิบที่นั่ง",
    search: ["boardroom", "10", "ยาว"], size: [LONG_10.w, TOP, LONG_10.d],
    dressedHeight: 36, empty: (colour) => longTable(colour, LONG_10, [16, 74, 131]), dressed: meeting10 },
  { model: "table-meeting-round", en: "Round meeting table for four", th: "โต๊ะประชุมกลมสี่ที่นั่ง",
    search: ["circle", "4", "กลม"], size: [ROUND, TOP, ROUND],
    dressedHeight: 36, empty: roundTable, dressed: meetingRound },
  { model: "table-meeting-oval", en: "Oval meeting table", th: "โต๊ะประชุมวงรี", search: ["ellipse", "วงรี"],
    size: [OVAL.w, TOP, OVAL.d], dressedHeight: 36,
    empty: ovalTable, dressed: meetingOval },
  { model: "table-stand-up", en: "Small stand-up table", th: "โต๊ะสูงสำหรับยืนคุย", search: ["high", "standing", "สูง", "ยืน"],
    size: [HIGH, HIGH_TOP, HIGH],
    dressedHeight: HIGH_TOP + 13, top: HIGH_TOP, empty: highTable, dressed: meetingHigh },
];
const tables = ({ model, en, th, search, size, dressedHeight, top = TOP, empty, dressed }: Shape): ArtModelDef[] => [
  ...inFinishes(WOODS, ({ colour }) =>
    ({ model, category: "desks", name: { en, th }, search: ["meeting", "conference", "ประชุม", "โต๊ะ", ...search], size,
    solid: true,
    top, build: () => empty(colour) })),
  ...inFinishes(WOODS, ({ colour }) => ({ model: `${model}-dressed`, category: "desks",
    name: { en: `${en}, in use`, th: `${th} จัดของแล้ว` },
    search: ["meeting", "conference", "laptop", "ประชุม", "โต๊ะ", ...search], size: [size[0], dressedHeight, size[2]],
      solid: true, top, build: () => dressed(colour) })),
];
export const MEETING_MODELS: readonly ArtModelDef[] = SHAPES.flatMap(tables);
