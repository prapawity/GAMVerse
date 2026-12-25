import { ArtGrid, PERSON_FRONT_LIGHT, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, CREAM, FABRICS, HONEY, INK, METAL, MOSS, MUSTARD, NAVY, PAPER, PLUM, ROSE, RUBBER, SLATE, TEAL, WALNUT, cloth,
  rgb, tone,
  wood } from "../materials.js";
import { fourLegs, frontPicture, inRing, oval, starFoot, type Coloured } from "./workParts.js";

// Chairs for desks and meetings. All face the viewer, with the seat in the middle of the model, where people sit.

const SEAT = 14, STOOL_SEAT = 20;
const FRAME_WHITE = rgb("#eef0f6"), FRAME_SHADE = rgb("#c3c9da"), LIGHT_GREY = rgb("#b9c2d6");

const colour = (id: string, en: string, th: string, hex: string): Coloured =>
  ({ id, name: { en, th }, swatch: rgb(hex), colour: rgb(hex) });
const LEATHERS = [
  colour("cognac", "cognac", "น้ำตาลคอนยัค", "#c9774a"), colour("night", "night violet", "ม่วงเข้ม", "#5d5078"),
    colour("ivory", "ivory", "งาช้าง", "#f2e2c8"),
  colour("wine", "wine red", "แดงไวน์", "#b04a60"), colour("bottle", "bottle green", "เขียวขวด", "#4f8a6c"),
    colour("ocean", "ocean blue", "น้ำเงินทะเล", "#4470ab"),
] as const;
const PAINTS = [CORAL, TEAL, MUSTARD, NAVY, CREAM, MOSS] as const;

/** Cloth on the top of a cushion with a stitched line two cubes inside its edge. */
function stitched(base: Rgb, w: number, d: number): ArtPaint {
  return (x, y, z, u, _v, t) => {
    const fromEdge = Math.min(u, w - 1 - u, t, d - 1 - t);
    return fromEdge === 2 ? tone(base, 0.87) : ((x >> 1) * 7 + (y >> 1) * 3 + (z >> 1) * 5) % 13 === 0 ? tone(base, 1.05) : base;
  };
}
/** Upright padding with a seam every `step` cubes and a light line beside it, as on sewn leather. */
const channels = (base: Rgb, step: number, offset = 0): ArtPaint => (_x, _y, _z, u) => {
  const place = (u + offset) % step;
  return place === 0 ? tone(base, 0.78) : place === 1 ? tone(base, 1.12) : base;
};

/** Gas spring, the plate under the seat and the lever that sets the height. */
const lift = (grid: ArtGrid, cx: number, cz: number, seatBottom: number) => grid
  .cylinder(cx, 3, cz, 2.2, 3, INK).cylinder(cx, 5, cz, 1.5, seatBottom - 5, METAL)
  .box(cx - 5, seatBottom - 1, cz - 5, 10, 1, 10, INK);

/** A pair of arm rests: a post beside the seat and a soft pad on top. */
function armRests(grid: ArtGrid, left: number, right: number, z: number, height: number, pad: Rgb, post: Rgb): ArtGrid {
  for (const x of [left, right])
    grid.box(x + 1, SEAT - 4, z + 3, 1, height - SEAT + 4, 3, post).roundTop(x, height, z, 3, 2, 9, 1, pad);
  return grid;
}

// ---------- chairs on wheels

function taskChair(base: Rgb, withArms = true): ArtGrid {
  const chair = new ArtGrid(24, 34, 24);
  starFoot(chair, 12, 12, 9.5);
  lift(chair, 12, 12, 9).softBox(4, 9, 5, 16, 5, 16, 2, stitched(tone(base, 1.06), 16, 16));
  // The dark shell behind the two pads gives the chair a waist, and its back a handle to pull it by.
  chair.box(10, 9, 2, 4, 9, 2, INK).softBox(4, 17, 1, 16, 17, 3, 2, INK).box(7, 20, 0, 10, 9, 1, tone(base, 0.95))
    .box(9, 30, 1, 6, 2, 1, METAL);
  chair.softBox(6, 15, 3, 12, 7, 3, 1, tone(base, 0.96)).softBox(5, 23, 2, 14, 10, 4, 2, channels(base, 12, 11));
  return withArms ? armRests(chair, 1, 20, 7, 19, INK, METAL) : chair;
}

/** The front of a hooded jumper: open hood with a dark inside, two strings and a pocket for both hands. */
const HOODIE = [
  "...hhhhhhhhhh...", "..hhddddddddhh..", "..hhddddddddhh..", "cchhddddddddhhcc", "ccchhhddddhhhccc",
  "ccccphhhhhhpcccc", "ccccpccccccpcccc", "ccccpccccccpcccc", "cccccccccccccccc", "ccckkkkkkkkkkccc",
  "cckcccccccccckcc", "cckcccccccccckcc", "ssssssssssssssss",
];
/** The same chair, claimed by somebody's hoodie. It hangs low in front of the back; its sleeves dangle on both sides. */
function taskChairWithHoodie(base: Rgb, hoodie: Rgb): ArtGrid {
  const chair = new ArtGrid(26, 34, 25).add(taskChair(base, false), 1, 0, 1), shade = tone(hoodie, 0.66),
    seam = tone(hoodie, 0.5);
  chair.softBox(5, 13, 6, 16, 17, 3, 1, hoodie);
  frontPicture(chair, HOODIE, { c: hoodie, h: tone(hoodie, 1.35), d: tone(hoodie, 0.3), p: PAPER, k: seam, s: shade }, 5, 13, 8);
  for (const x of [0, 22]) chair.softBox(x, 6, 5, 4, 20, 5, 1, hoodie).box(x, 6, 5, 4, 4, 5, tone(hoodie, 1.35))
    .box(x === 0 ? 4 : 21, 13, 6, 1, 14, 3, seam);
  // Seen from behind: its back, folded over the top of the chair.
  return chair.softBox(5, 17, 0, 16, 12, 2, 1, tone(hoodie, 0.94));
}

function bossChair(base: Rgb): ArtGrid {
  const chair = new ArtGrid(28, 45, 28), roll = tone(base, 1.05);
  starFoot(chair, 14, 14, 11, HONEY.colour);
  lift(chair, 14, 14, 8).softBox(4, 8, 6, 20, 6, 19, 2, stitched(roll, 20, 19));
  // Shell of bent wood, then padding in three rolls that grow narrower toward the neck.
  chair.softBox(5, 11, 0, 18, 32, 3, 2, wood(WALNUT.colour, 6, "y"));
  chair.softBox(3, 14, 2, 22, 11, 6, 3, channels(base, 6, 1)).softBox(4, 24, 2, 20, 11, 5, 3, channels(base, 6, 2))
    .softBox(6, 34, 1, 16, 11, 6, 3, roll);
  for (const x of [8, 14, 19]) chair.set(x, 28, 7, tone(base, 0.62)).set(x, 20, 8, tone(base, 0.62));
  for (const x of [0, 23]) chair.softBox(x, 10, 7, 5, 10, 15, 2, base).roundTop(x, 19, 8, 5, 2, 14, 2, HONEY.colour);
  return chair;
}

/** Net stretched in a frame, painted: real holes would cost far more than they show. */
const net = (light: Rgb, dark: Rgb): ArtPaint => (x, y) => ((x + (y >> 1)) % 3 === 0 ? dark : light);
function meshChair(base: Rgb): ArtGrid {
  const chair = new ArtGrid(24, 40, 24), mesh = net(tone(base, 1.18), tone(base, 0.86));
  starFoot(chair, 12, 12, 9.5, FRAME_SHADE);
  lift(chair, 12, 12, 9).softBox(4, 9, 5, 16, 5, 16, 2, stitched(tone(base, 1.04), 16, 16));
  chair.bar(12, 9, 3, 12, 34, 1, 3, FRAME_SHADE);
  chair.softBox(3, 15, 2, 18, 17, 2, 2, FRAME_WHITE).box(5, 17, 2, 14, 13, 2, mesh).box(5, 20, 4, 14, 2, 1, FRAME_WHITE);
  chair.softBox(6, 34, 1, 12, 6, 4, 2, FRAME_WHITE).box(7, 35, 4, 10, 4, 1, mesh);
  return armRests(chair, 1, 20, 7, 19, FRAME_WHITE, FRAME_SHADE);
}

/** Racing seat for playing: a dark shell with two coloured stripes, a neck and a back cushion, and a wide bright star foot. */
function gamingChair(accent: Rgb): ArtGrid {
  const chair = new ArtGrid(26, 46, 28), shell = tone(INK, 1.05), light = tone(accent, 1.18), dark = tone(INK, 0.8);
  starFoot(chair, 13, 15, 11.5, tone(METAL, 1.1));
  lift(chair, 13, 13, 9);
  // The seat ends well before the foot does, so that the foot stays in view. A dark gap parts it from the back.
  chair.softBox(3, 9, 7, 20, 5, 15, 2, accent).box(6, 13, 9, 14, 1, 10, light).box(4, 9, 6, 18, 6, 2, dark);
  chair.softBox(3, 14, 1, 20, 24, 5, 2, shell).softBox(5, 34, 1, 16, 12, 5, 3, shell).box(4, 28, 2, 18, 8, 4, shell);
  for (const x of [3, 20]) chair.box(x, 16, 3, 3, 20, 4, accent);
  // Neck cushion with a badge, and the cushion for the lower back.
  chair.softBox(7, 36, 4, 12, 7, 4, 2, light).softBox(7, 16, 4, 12, 8, 4, 2, light).box(11, 38, 8, 4, 3, 1, PAPER);
  chair.box(6, 15, 0, 14, 24, 1, shell).box(9, 20, 0, 8, 12, 1, accent);
  return armRests(chair, 0, 23, 8, 19, FRAME_SHADE, METAL);
}

function draftingStool(base: Rgb): ArtGrid {
  const stool = new ArtGrid(22, 31, 22), ringOuter = 7.4, ringInner = 5.6;
  starFoot(stool, 11, 11, 8.5, METAL);
  stool.cylinder(11, 3, 11, 2.2, 6, INK).cylinder(11, 8, 11, 1.5, 9, METAL).cylinder(11, 15, 11, 4, 1, INK);
  stool.shape(3, 7, 3, 16, 2, 16, (u, _v, t) => inRing(u - 7.5, t - 7.5, ringInner, ringOuter), METAL);
  for (const [w, d] of [[14, 2], [2, 14]] as const) stool.box(11 - w / 2, 7, 11 - d / 2, w, 1, d, METAL);
  stool.cylinder(11, 16, 11, 8, 4, (x, y, z) => (y === 17 ? tone(base, 0.8) : Math.hypot(x - 10.5, z - 10.5) < 1.2
    ? tone(base, 0.75) : Math.round(Math.hypot(x - 10.5, z - 10.5)) === 5 ? tone(base, 0.9) : tone(base, 1.05)));
  return stool.box(9, 15, 2, 4, 9, 2, METAL).softBox(3, 22, 2, 16, 9, 4, 2, channels(base, 14, 13)).box(9, 24, 1, 4, 5, 1, METAL);
}

/**
 * An exercise ball on wheels: the ball fills the chair and ends at the height of the seat, a thin dark ring holds it, and a
 * dark back rest stands behind it. It is lit like a face, so that the ball looks round and not stepped.
 */
function ballChair(base: Rgb): ArtGrid {
  const chair = new ArtGrid(28, 33, 27, PERSON_FRONT_LIGHT), cx = 14, cz = 15.5, frame = tone(SLATE.colour, 0.85),
    pad = tone(SLATE.colour, 0.6);
  for (const x of [1, 24]) for (const z of [7, 20]) chair.box(x, 0, z, 3, 3, 3, RUBBER);
  for (const x of [4, 21]) chair.box(x, 3, 2, 3, 18, 2, frame);
  oval(chair, cx, 3, cz, 13.9, 11.4, 2, tone(INK, 0.95));
  chair.ball(cx, 6.4, cz, 13, 8, 10.6, (x, y, z) => ballShade(base, x - cx, y, z - cz)).box(0, SEAT, 0, 28, 3, 27, null);
  for (const x of [4, 21]) chair.box(x, SEAT, 2, 3, 6, 2, frame);
  return chair.softBox(2, 19, 1, 24, 14, 4, 2, frame).softBox(4, 21, 4, 20, 10, 2, 1, pad)
    .box(5, 29, 5, 18, 1, 1, tone(pad, 1.3));
}
/** Light on the ball: a bright spot at the upper left, a pale rib around its middle, dark below. */
function ballShade(base: Rgb, dx: number, y: number, dz: number): Rgb {
  if (y > 10 && Math.hypot(dx + 4, dz + 3) < 2.6) return tone(base, 1.5);
  if (y === 8 || y === 12) return tone(base, 1.16);
  return y < 5 ? tone(base, 0.72) : dx > 8 ? tone(base, 0.88) : base;
}

// ---------- chairs on legs

function visitorChair(base: Rgb): ArtGrid {
  const chair = new ArtGrid(24, 32, 24), frame = HONEY.colour, grain = wood(frame, 9, "y");
  fourLegs(chair, { x: 2, z: 3, w: 20, d: 18 }, 12, 3, grain);
  chair.box(2, 9, 4, 20, 2, 16, tone(frame, 0.88)).box(4, 4, 5, 1, 2, 14, frame).box(19, 4, 5, 1, 2, 14, frame);
  chair.softBox(4, 10, 5, 16, 4, 17, 1, stitched(tone(base, 1.05), 16, 17));
  chair.box(2, 12, 3, 3, 15, 3, grain).box(19, 12, 3, 3, 15, 3, grain);
  chair.softBox(3, 15, 3, 18, 17, 2, 2, wood(frame, 9)).softBox(5, 17, 4, 14, 13, 3, 2, cloth(base))
    .box(8, 25, 2, 8, 2, 1, tone(frame, 0.6));
  for (const x of [1, 20]) chair.box(x + (x > 9 ? 0 : 1), 12, 18, 2, 7, 2, grain)
    .roundTop(x, 19, 4, 3, 2, 17, 1, wood(tone(frame, 1.08), 9, "z"));
  return chair;
}

/** Folding chair in one clear colour: seat, two slats for the back, and crossed legs that stand wider than the seat. */
function foldingChair(base: Rgb): ArtGrid {
  const chair = new ArtGrid(24, 31, 21), dark = tone(base, 0.72), frame = tone(METAL, 1.05);
  for (const x of [1, 21]) chair.bar(x + 1, 0, 19, x + 1, 12, 4, 2, frame).bar(x + 1, 0, 3, x + 1, 12, 18, 2, frame)
    .box(x, 0, 18, 3, 1, 3, RUBBER)
    .box(x, 0, 2, 3, 1, 3, RUBBER).box(x === 1 ? 3 : 19, 12, 2, 2, 19, 2, frame);
  chair.box(3, 4, 16, 18, 2, 2, frame).box(2, 11, 3, 20, 1, 17, dark);
  chair.roundTop(2, 12, 3, 20, 2, 17, 2, (_x, _y, _z, _u, _v, t) => (t === 8 ? dark : t >= 15 ? tone(base, 1.18) : base));
  for (const y of [18, 25]) chair.softBox(3, y, 3, 18, 6, 2, 1, base).box(4, y + 5, 4, 16, 1, 1, tone(base, 1.18));
  return chair;
}

/** Meeting chair on one bent steel tube: it stands on runners and has no back legs. */
function cantileverChair(base: Rgb): ArtGrid {
  const chair = new ArtGrid(24, 32, 24), steel = tone(METAL, 1.1);
  for (const x of [2, 20]) {
    chair.box(x, 0, 3, 2, 2, 19, steel).box(x, 0, 20, 2, 12, 2, steel).box(x, 10, 4, 2, 2, 18, steel);
    chair.bar(x + 1, 11, 4, x + 1, 27, 2, 2, steel).box(x, 11, 17, 2, 9, 2, steel).roundTop(x - 1, 19, 5, 3, 2, 14, 1, INK);
  }
  chair.box(3, 0, 3, 18, 2, 2, steel);
  chair.softBox(3, 10, 4, 18, 4, 18, 1, stitched(tone(base, 1.05), 18, 18));
  return chair.softBox(3, 16, 1, 18, 16, 4, 2, channels(base, 6, 5)).box(3, 29, 1, 18, 1, 1, tone(base, 0.8));
}

const BEAM_SEATS = 3, BEAM_STEP = 32;
/** Three linked chairs for the waiting corner. */
function waitingSeats(base: Rgb): ArtGrid {
  const row = new ArtGrid(BEAM_SEATS * BEAM_STEP, 30, 24), steel = tone(METAL, 1.05);
  row.box(6, 6, 10, row.nx - 12, 3, 4, INK);
  for (const x of [10, row.nx - 14]) row.box(x, 2, 11, 4, 5, 2, steel).roundTop(x - 1, 0, 2, 6, 2, 20, 1, steel);
  for (let place = 0; place < BEAM_SEATS; place += 1) {
    const x = place * BEAM_STEP, seat = place === 1 ? tone(base, 1.12) : base;
    row.box(x + 13, 8, 5, 6, 3, 14, INK).softBox(x + 5, 10, 4, 22, 4, 19, 1, stitched(seat, 22, 19));
    row.softBox(x + 5, 13, 1, 22, 17, 4, 2, channels(seat, 11, 0)).box(x + 9, 17, 0, 14, 8, 2, INK);
  }
  for (let arm = 0; arm <= BEAM_SEATS; arm += 1) {
    const x = Math.min(row.nx - 4, Math.max(0, arm * BEAM_STEP - 2));
    row.box(x + 1, 8, 12, 2, 11, 3, steel).roundTop(x, 19, 5, 4, 2, 14, 1, wood(HONEY.colour, 9, "z"));
  }
  return row;
}

const STACK = { chairs: 4, up: 2, forward: 6, seat: 14, depth: 14 } as const;
/** Four chairs of one kind pushed into each other on a low trolley: their backs stand one behind the other. */
function chairStack(): ArtGrid {
  const last = STACK.chairs - 1,
    stack = new ArtGrid(28, STACK.seat + last * STACK.up + 19, last * STACK.forward + STACK.depth + 5);
  const steel = tone(METAL, 1.3), shell = CORAL.colour, front = stack.nz;
  for (const x of [1, 24]) for (const z of [1, front - 4]) stack.box(x, 0, z, 3, 2, 3, RUBBER);
  stack.box(0, 2, 0, 28, 2, front, tone(INK, 0.95)).box(0, 2, front - 1, 28, 2, 1, tone(MUSTARD.colour, 1.05));
  for (let i = 0; i < STACK.chairs; i += 1) {
    const y = STACK.seat + i * STACK.up, z = 1 + i * STACK.forward, light = tone(shell, 1.15);
    for (const x of [3, 23]) stack.box(x, 4, z + STACK.depth - 2, 2, y - 4, 2, steel).box(x, 4, z + 1, 2, y + 4, 2, steel);
    stack.roundTop(3, y, z, 22, 2, STACK.depth, 2, light).box(4, y, z + STACK.depth - 1, 20, 2, 1, shell);
    stack.softBox(4, y + 5, z, 20, 14, 2, 2, shell).box(6, y + 18, z, 16, 1, 2, light)
      .box(10, y + 14, z, 8, 3, 2, tone(shell, 0.4));
  }
  return stack;
}

const chairs = (model: string, en: string, th: string, search: readonly string[], size: ArtModelDef["size"],
  finishes: readonly Coloured[],
  build: (colour: Rgb) => ArtGrid, seat = SEAT): ArtModelDef[] =>
  inFinishes(finishes, (finish) =>
    ({ model, category: "seating", name: { en, th }, search: ["chair", "เก้าอี้", ...search], size, solid: true, seat,
    build: () => build(finish.colour) }));

const SWIVEL = ["office", "swivel", "wheels", "ล้อเลื่อน", "หมุน"];
export const CHAIR_MODELS: readonly ArtModelDef[] = [
  ...chairs("chair-task", "Task chair", "เก้าอี้ทำงาน", SWIVEL, [24, 34, 24], FABRICS, taskChair),
  ...chairs("chair-task-hoodie", "Task chair with a hoodie", "เก้าอี้ทำงานพาดเสื้อฮู้ด", [...SWIVEL, "jacket", "เสื้อ"],
    [26, 34, 25], [NAVY, TEAL, CREAM, CORAL, SLATE],
    (base) => taskChairWithHoodie(base, base === CORAL.colour ? LIGHT_GREY : base === CREAM.colour ? TEAL.colour : CORAL.colour)),
  ...chairs("chair-boss", "Big boss chair", "เก้าอี้ผู้บริหารพนักสูง", [...SWIVEL, "leather", "executive", "หนัง"], [28, 45, 28],
    LEATHERS, bossChair),
  ...chairs("chair-mesh", "Mesh chair with head rest", "เก้าอี้ตาข่ายมีที่พิงหัว", [...SWIVEL, "ergonomic", "เพื่อสุขภาพ"],
    [24, 40, 24],
    [TEAL, CORAL, NAVY, MOSS, PLUM, SLATE], meshChair),
  ...chairs("chair-gaming", "Gaming chair", "เก้าอี้เกมมิ่ง", [...SWIVEL, "racing", "เล่นเกม"], [26, 46, 28],
    [CORAL, TEAL, PLUM, MUSTARD, ROSE, NAVY], gamingChair),
  ...chairs("chair-ball", "Exercise ball chair", "เก้าอี้ลูกบอลออกกำลัง", ["balance", "ลูกบอล"], [28, 33, 27],
    [CORAL, TEAL, PLUM, MUSTARD, ROSE], ballChair),
  ...chairs("stool-drafting", "Drafting stool with foot ring", "เก้าอี้เขียนแบบมีที่พักเท้า", ["high", "stool", "สูง"],
    [22, 31, 22], FABRICS, draftingStool, STOOL_SEAT),
  ...chairs("chair-visitor", "Visitor chair", "เก้าอี้รับแขก", ["guest", "wood", "ไม้"], [24, 32, 24], FABRICS, visitorChair),
  ...chairs("chair-folding", "Folding chair", "เก้าอี้พับ", ["event", "งาน"], [24, 31, 21], [...PAINTS, SLATE], foldingChair),
  ...chairs("chair-cantilever", "Meeting chair on a steel tube", "เก้าอี้ประชุมขาตัวซี", ["conference", "ห้องประชุม"],
    [24, 32, 24], LEATHERS, cantileverChair),
  ...chairs("seats-waiting", "Waiting room seats for three", "เก้าอี้แถวสามที่นั่ง", ["lobby", "bench", "รอ", "ล็อบบี้"],
    [96, 30, 24], [NAVY, TEAL, CORAL, MOSS, PLUM],
    waitingSeats),
  single({ model: "chair-stack", category: "seating", name: { en: "Stacked chairs on a trolley", th: "เก้าอี้ซ้อนบนรถเข็น" },
    search: ["spare", "event", "สำรอง"],
    size: [28, 39, 37], solid: true, build: chairStack }),
];
