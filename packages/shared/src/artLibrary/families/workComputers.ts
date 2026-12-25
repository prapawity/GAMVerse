import { ART_EFFECT, ArtGrid, cellEffect } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { CORAL, CREAM, INK, METAL, MOSS, MUSTARD, NAVY, PAPER, PLUM, ROSE, SLATE, TEAL, rgb, tone } from "../materials.js";
import { monitor, mouse } from "../smallThings.js";
import { frontPicture, topPicture, type Palette, ownFinish, type Coloured } from "./workParts.js";

// Computers and what belongs to them. They stand on desks as well as on the floor.

const GLOW = ART_EFFECT.glow, BLINK = ART_EFFECT.blink;
const MINT = rgb("#8ff0d2");

/** Colours of the little pictures on screens and lids. */
const PICTURE: Palette = {
  w: PAPER, d: rgb("#2d2a4a"), p: rgb("#ff93b5"), o: rgb("#ffb37a"), y: rgb("#ffd76a"), g: rgb("#7fd8a4"), b: rgb("#8fb4ff"),
    v: rgb("#a58cf0"), l: rgb("#cdd6ee"),
    c: CORAL.colour, t: TEAL.colour, s: rgb("#bfe9ff"), f: rgb("#ffd2ad"),
};

const LAPTOP_SCREENS: readonly (readonly string[])[] = [
  [
    "vvvvvvvvvvvvvv", "wwwwwwwwwwwwww", "wllllwwwwwwoow", "wwwwwwwwggwoow", "wlllwwppggwoow", "wwwwwwppggwoow",
    "wllllwppggwoow", "wwwwwwwwwwwwww",
  ],
  [
    "dddddddddddddd", "dpppdddddddddd", "ddggggdddddddd", "ddoooooddddddd", "ddddbbbbdddddd", "ddggggdddddddd",
    "dppppppddddddd", "dddddddddddddd",
  ],
  [
    "sssssssssyyyss", "sswwsssssyyyss", "swwwwssssssssd", "ssssssssdsssdd", "sssssssdddsddd", "ggssssdddddddd",
    "gggggggggggddd", "gggggggggggggg",
  ],
];
/** Open laptop. The lid carries a round sticker, so that it looks good from behind on a meeting table. */
export function openLaptop(lid: Rgb, picture = 0): ArtGrid {
  const computer = new ArtGrid(16, 13, 13), base = tone(METAL, 1.12);
  computer.roundTop(0, 0, 2, 16, 1, 11, 1, base).box(2, 0, 4, 12, 1, 4, (x, _y, z) => ((x + z) % 2 === 0 ? INK : tone(INK, 1.3)))
    .box(6, 0, 9, 4, 1, 3, tone(METAL, 0.85));
  computer.softBox(0, 1, 0, 16, 12, 2, 1, lid).box(1, 1, 1, 14, 11, 1, INK);
  frontPicture(computer, LAPTOP_SCREENS[picture % LAPTOP_SCREENS.length]!, PICTURE, 1, 1, 1, GLOW);
  const sticker = frontPicture(new ArtGrid(16, 13, 1), [".##.", "#oo#", "#oo#", ".##."],
    { "#": PAPER, o: lid === CORAL.colour || lid === ROSE.colour ? TEAL.colour : CORAL.colour }, 6, 4, 0);
  return computer.add(sticker, 0, 0, 0);
}
const LID_HEART = [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."];
/** Closed laptop: a dark gap parts lid and base, two hinges stand out at the back, one heart in the middle of the lid. */
export function closedLaptop(lid: Rgb): ArtGrid {
  const computer = new ArtGrid(22, 6, 15), sign = lid === ROSE.colour || lid === MUSTARD.colour ? tone(CORAL.colour, 0.9) : PAPER;
  computer.roundTop(0, 0, 1, 22, 2, 14, 1, tone(METAL, 0.8)).box(1, 2, 1, 20, 2, 13, INK).roundTop(0, 4, 1, 22, 2, 14, 2, lid);
  for (const x of [3, 15]) computer.box(x, 1, 0, 4, 5, 2, INK);
  return topPicture(computer.box(9, 1, 14, 4, 1, 1, INK), LID_HEART, { "#": sign }, 7, 5, 5);
}

const CALLERS: readonly (readonly string[])[] = [
  ["bbhhhhbb", "bhhhhhhb", "bhffffhb", "bheffehb", "bhffffhb", "bbfmmfbb", "bbbffbbb", "bccccccb", "cccccccc"],
  ["ooddddoo", "oddddddo", "odffffdo", "ofeffefo", "offffffo", "ooqmmqoo", "oooffooo", "otttttto", "tttttttt"],
];
const CALL_SIZE = { w: 18, h: 12 } as const;
/** A monitor on its foot with two people in a video call, each large enough to show a face. `standsAt`: height of its desk. */
export function callMonitor(width = 20, standsAt = 0): ArtGrid {
  const model = monitor(0, width).box(1, 6, 5, width - 2, CALL_SIZE.h, 1, PICTURE.d!, GLOW),
    left = Math.floor((width - CALL_SIZE.w) / 2);
  const people: Palette = { ...PICTURE, b: rgb("#9fd8ff"), h: rgb("#7a4426"), f: rgb("#ffd2ad"), m: rgb("#d2506a"), e: INK };
  frontPicture(model, CALLERS[0]!, people, left, 6, 5, GLOW, standsAt);
  return frontPicture(model, CALLERS[1]!, { ...people, f: rgb("#b97a50"), o: rgb("#ffe08a"), q: rgb("#b97a50") }, left + 10, 6, 5,
    GLOW, standsAt);
}
const CALL_PICTURE = 3;
/** The monitors of smallThings.ts, with a video call that shows real faces. */
export const deskMonitor = (picture = 0, width = 20, standsAt = 0): ArtGrid =>
  (picture % 4 === CALL_PICTURE ? callMonitor(width, standsAt) : monitor(picture, width));

const WIDE_SCREEN = [
  "ddddddddddddddwwwwwwwwwwwwwwwwww", "dpppddddddddddwvvvvvvvvvvvvvvvvw", "ddggggggddddddwwwwwwwwwwwwwwwwww",
  "ddooooddddddddwllllwwwwwwwwwwwww", "ddddbbbbbbddddwwwwwwwwwwwwwccwww", "ddddggggddddddwlllwwwggwwwwccwww",
  "ddooooooooddddwwwwwwwggwoowccwww", "dppppdddddddddwllllwwggwoowccwww", "ddbbbbbbddddddwwwwwwwggwoowccwww",
  "dddddddddddddddwwwwwwwwwwwwwwwww", "ddddddddddddddvvvvvvvvvvvvvvvvvv",
];
function wideMonitor(): ArtGrid {
  const model = new ArtGrid(36, 22, 9).roundTop(11, 0, 1, 14, 1, 8, 3, METAL).box(16, 1, 2, 4, 7, 2, tone(METAL, 0.9))
    .softBox(0, 5, 3, 36, 17, 3, 1, INK)
    .box(12, 9, 2, 12, 7, 1, tone(INK, 1.3));
  return frontPicture(model, WIDE_SCREEN, PICTURE, 2, 7, 5, GLOW);
}
const CODE_PAGE = ["ddddddddddddddddd", "dpppppdddddddddd", "ddddddddddddddddd", "dddggggggggdddddd", "ddddddddddddddddd",
  "dddoooooodbbbbddd",
  "ddddddddddddddddd", "dddbbbbbbbbbddddd", "ddddddddddddddddd", "dpppppppddddddddd", "ddddddddddddddddd"];
const CHART_PAGE = [
  "vvvvvvvvvvvvvvvvv", "vvvvvvvvvvvvvvvvv", "wwwwwwwwwwwwwwwww", "wwwwwwwwwwwwoooww", "wwwwwwwwwwwwoooww",
  "wwwwwwwwtttwoooww", "wwwwwwwwtttwoooww", "wwoooowwtttwoooww", "wwoooowwtttwoooww", "wwoooowwtttwoooww",
  "wwwwwwwwwwwwwwwww",
];
/** One screen of the pair; the picture fills it to a thin dark frame. */
const pairScreen = (page: readonly string[]): ArtGrid =>
  frontPicture(new ArtGrid(19, 17, 3).softBox(0, 0, 0, 19, 17, 2, 1, INK).box(1, 1, 1, 17, 15, 1, INK),
  page, PICTURE, 1, 1, 1, GLOW);
/** Turns a screen a little toward the person in front: from its inner edge on, every fifth column stands one cube nearer. */
function addTurned(model: ArtGrid, part: ArtGrid, x: number, y: number, z: number, innerEdge: "left" | "right"): void {
  for (let u = 0; u < part.nx; u += 1) {
    const nearer = Math.floor((innerEdge === "left" ? u : part.nx - 1 - u) / 5);
    for (let v = 0; v < part.ny; v += 1) for (let t = 0; t < part.nz; t += 1) {
      const cell = part.at(u, v, t);
      if (cell) model.set(x + u, y + v, z + t + nearer, cell & 0xffffff, cellEffect(cell));
    }
  }
}
/** Two screens side by side, turned toward each other. The light post and its arms show in the gap between them. */
function twinMonitors(): ArtGrid {
  const model = new ArtGrid(44, 27, 12), steel = tone(METAL, 1.15);
  model.roundTop(14, 0, 1, 16, 2, 10, 3, steel).box(20, 2, 3, 4, 23, 3, steel).box(9, 15, 3, 26, 3, 2, METAL);
  addTurned(model, pairScreen(CODE_PAGE), 0, 10, 5, "right");
  addTurned(model, pairScreen(CHART_PAGE), 25, 10, 5, "left");
  return model;
}
const DESKTOP = [
  "ssssssssssssssssssssssssss", "swwwwwwwwwwwwwwwsssssssyys", "svvvvvvvvvvvvvvvsssssssyys",
  "swwwwwwwwwwwwwwwssssssssss", "swlllllllwwooowwsssssssggs", "swwwwwwwwwwooowwsssssssggs",
  "swllllllwggooowwssssssssss", "swwwwwwwwggooowwsssssssccs", "swllllwppggooowwsssssssccs",
  "swwwwwwwwwwwwwwwssssssssss", "ssssssssssssssssssssssssss", "dddwwddooddggddppddddddddd",
];
/** Computer in one piece: a thin coloured frame with a window and icons on its screen, and keyboard and mouse in front of it. */
function allInOne(colour: Rgb): ArtGrid {
  const model = new ArtGrid(30, 28, 20), light = tone(colour, 1.12), keys = rgb("#c5cbdc");
  model.roundTop(8, 0, 0, 14, 1, 9, 3, tone(METAL, 1.1)).box(12, 1, 2, 6, 7, 2, METAL).softBox(0, 6, 3, 30, 22, 3, 1, colour)
    .box(1, 6, 5, 28, 4, 1, light).box(1, 11, 5, 28, 16, 1, INK);
  frontPicture(model, DESKTOP, { ...PICTURE, s: rgb("#5f8fe0") }, 2, 11, 5, GLOW);
  model.roundTop(1, 0, 11, 21, 2, 8, 1, PAPER);
  topPicture(model, [
    "ooo.ooo.ooo.ooo.ooo", "...................", "ooo.ooo.ooo.ooo.ooo", "...................",
    "ooo.ooooooooooo.ooo",
  ], { o: keys }, 2, 1, 12);
  return model.roundTop(24, 0, 12, 5, 2, 7, 2, PAPER).box(26, 1, 12, 1, 1, 3, keys);
}
const HAPPY_SCREEN = [
  "ddddddddddddd", "dddgddddgdddd", "dddgddddgdddd", "ddddddddddddd", "ddgddddddgddd", "dddggggggdddd",
  "ddddddddddddd", "dgggdggdddddd", "ddddddddddddd",
];
/** The first home computer: screen, disk slot and keyboard in one round-cornered case. */
function oldComputer(shell: Rgb): ArtGrid {
  const model = new ArtGrid(22, 24, 26), light = tone(shell, 1.1), dark = tone(shell, 0.78);
  model.softBox(0, 0, 0, 22, 7, 18, 1, shell).box(11, 3, 17, 9, 2, 1, INK).box(2, 3, 17, 4, 1, 1, CORAL.colour)
    .box(7, 3, 17, 2, 1, 1, MINT, BLINK);
  model.softBox(1, 6, 1, 20, 18, 16, 2, light).softBox(3, 9, 0, 16, 12, 2, 1, dark).box(3, 8, 16, 16, 14, 1, dark)
    .box(4, 9, 16, 14, 12, 1, rgb("#23334a"));
  frontPicture(model, HAPPY_SCREEN, { d: rgb("#23405a"), g: MINT }, 4, 9, 16, GLOW);
  for (let slot = 0; slot < 5; slot += 1) model.box(5 + slot * 3, 23, 4, 1, 1, 9, dark);
  model.softBox(0, 0, 19, 22, 2, 7, 1, dark);
  return topPicture(model, ["o.o.o.o.o.o.o.o.oo", "...................", ".o.o.o.o.o.o.o.o.c", "...................",
    "..o.wwwwwwwww.o.o."],
    { o: light, w: PAPER, c: CORAL.colour }, 2, 1, 20);
}

/** Keyboard and mouse on a coloured mat. */
export function deskMat(colour: Rgb): ArtGrid {
  const mat = new ArtGrid(34, 2, 13), stitch = tone(colour, 1.2);
  mat.roundTop(0, 0, 0, 34, 1, 13, 1,
    (_x, _y, _z, u, _v, t) => (u === 0 || t === 0 || u === 33 || t === 12 ? stitch : (u + t * 2) % 17 < 2 ? tone(colour, 0.92)
      : colour));
  mat.roundTop(2, 1, 3, 21, 1, 7, 1, tone(PAPER, 0.92));
  topPicture(mat, [
    "oooooooooooooooooco", "ooooooooooooooooooo", "tooooooooooooooooop", "oooowwwwwwwwwoooooo",
    "ooooooooooooooooooo",
  ].map((row, line) => (line % 2 === 0
    ? [...row].map((key, i) => (i % 2 === 0 ? key : "."))
    .join("") : ".".repeat(row.length))), { o: rgb("#c5cbdc"), w: PAPER, c: CORAL.colour, t: TEAL.colour, p: MUSTARD.colour }, 3,
      1, 4);
  return mat.add(mouse(), 27, 1, 5);
}

/** Computer tower. Slot, big power button and air holes are large enough to tell it from a cupboard. */
function computerTower(shell: Rgb): ArtGrid {
  const tower = new ArtGrid(14, 27, 18), light = tone(shell, 1.15), dark = tone(shell, 0.6);
  for (const z of [1, 13]) tower.box(0, 0, z, 14, 1, 3, INK);
  tower.softBox(0, 1, 0, 14, 26, 18, 1, shell).box(2, 22, 17, 10, 2, 1, INK).box(2, 19, 17, 10, 2, 1, light);
  tower.shape(4, 11, 17, 6, 7, 1, (u, v) => Math.hypot(u - 2.5, (v - 3) * 0.85) < 3.2, dark).box(6, 13, 17, 2, 3, 1, MINT, GLOW);
  for (const y of [3, 6]) tower.box(3, y, 17, 8, 2, 1, dark);
  for (const z of [4, 7, 10]) tower.box(3, 26, z, 8, 1, 2, dark);
  for (const x of [0, 13]) tower.box(x, 4, 3, 1, 17, 11, rgb("#2b2550"))
    .box(x, 9, 5, 1, 7, 7, shell === TEAL.colour ? CORAL.colour : TEAL.colour, GLOW);
  // Back with plugs and a fan, for the desks that stand in the middle of a room.
  return tower.shape(3, 15, 0, 8, 8, 1, (u, v) => Math.hypot(u - 3.5, v - 3.5) < 4, INK).box(2, 4, 0, 4, 7, 1, INK)
    .box(8, 4, 0, 4, 3, 1, NAVY.colour)
    .box(8, 9, 0, 4, 3, 1, METAL);
}

/** Pen tablet with a sketch on it. */
function penTablet(shell: Rgb): ArtGrid {
  const tablet = new ArtGrid(26, 3, 16).roundTop(0, 0, 0, 26, 1, 15, 2, shell).box(4, 0, 1, 20, 1, 13, rgb("#4a4563"));
  topPicture(tablet, [
    "....................", "......ww....ww......", ".....w..w..w..w.....", ".....w...ww...w.....",
    ".....w........w.....", "....w..w....w..w....", "....w....pp....w....", "....w...w..w...w....",
    ".....w...ww...w.....", "......wwwwwwww......",
  ],
      { w: rgb("#d9d4f5"), p: rgb("#ff93b5") }, 4, 0, 2);
  for (const z of [3, 6, 9]) tablet.box(1, 0, z, 2, 1, 2, tone(shell, 1.25));
  return tablet.bar(17, 1, 11, 24, 2, 5, 1, PAPER).box(17, 1, 11, 1, 1, 1, INK);
}

const SILVER = ownFinish("silver", "silver", "เงิน", "#bcc4d6"), WHITE = ownFinish("white", "white", "ขาว", "#eef0f6"),
  GRAPHITE = ownFinish("graphite", "graphite", "เทาเข้ม", "#565069");
const LIDS = [SILVER, ROSE, TEAL, NAVY, MUSTARD, PLUM] as const;

const base = (model: string, en: string, th: string, search: readonly string[], size: ArtModelDef["size"]) =>
  ({ model, category: "office" as const,
  name: { en, th } satisfies LocalText, search: ["computer", "คอมพิวเตอร์", ...search], size, small: true });
const coloured = (finishes: readonly Coloured[], text: ReturnType<typeof base>, build: (colour: Rgb) => ArtGrid): ArtModelDef[] =>
  inFinishes(finishes,
  (finish) => ({ ...text, build: () => build(finish.colour) }));

const MONITORS: readonly LocalText[] = [
  { en: "Monitor with code", th: "จอคอมพิวเตอร์ โค้ด" }, { en: "Monitor with a chart", th: "จอคอมพิวเตอร์ กราฟ" },
    { en: "Monitor with a drawing", th: "จอคอมพิวเตอร์ ภาพวาด" },
      { en: "Monitor with a video call", th: "จอคอมพิวเตอร์ ประชุมออนไลน์" },
];
export const COMPUTER_MODELS: readonly ArtModelDef[] = [
  ...coloured(LIDS, base("laptop-open", "Laptop", "โน้ตบุ๊ก", ["notebook", "แล็ปท็อป"], [16, 13, 13]), (lid) => openLaptop(lid)),
  ...coloured(LIDS, base("laptop-closed", "Closed laptop", "โน้ตบุ๊กปิดฝา", ["notebook", "แล็ปท็อป"], [22, 6, 15]), closedLaptop),
  ...MONITORS.map((name, i) => single({ ...base(`monitor-${i + 1}`, name.en, name.th, ["screen", "display", "หน้าจอ"],
    [20, 19, 7]), build: () => deskMonitor(i) })),
  single({ ...base("monitor-wide", "Wide monitor", "จอกว้าง", ["screen", "ultrawide", "หน้าจอ"], [36, 22, 9]),
    build: wideMonitor }),
  single({ ...base("monitor-twin", "Two monitors on an arm", "จอคู่บนแขนจับ", ["screen", "dual", "สองจอ"], [44, 27, 12]),
    build: twinMonitors }),
  ...coloured([TEAL, CORAL, MUSTARD, ROSE, PLUM, MOSS, WHITE],
    base("computer-slim", "All-in-one computer", "คอมพิวเตอร์ออลอินวัน", ["desktop", "จอ"], [30, 28, 20]),
    allInOne),
  ...coloured([CREAM, TEAL, ROSE, SLATE],
    base("computer-old", "Old home computer", "คอมพิวเตอร์รุ่นเก่า", ["retro", "vintage", "ย้อนยุค"], [22, 24, 26]), oldComputer),
  ...coloured([NAVY, TEAL, ROSE, PLUM, MOSS, SLATE],
    base("keyboard-mat", "Keyboard and mouse on a mat", "คีย์บอร์ดและเมาส์บนแผ่นรอง", ["keys", "แป้นพิมพ์"], [34, 2, 13]),
      deskMat),
  ...coloured([GRAPHITE, WHITE, TEAL, CORAL], base("computer-tower", "Computer tower", "เคสคอมพิวเตอร์",
    ["desktop", "pc", "เครื่อง"], [14, 27, 18]), computerTower),
  ...coloured([GRAPHITE, WHITE, ROSE, TEAL],
    base("pen-tablet", "Pen tablet with a sketch", "เมาส์ปากกาพร้อมภาพร่าง", ["drawing", "design", "วาดรูป"], [26, 3, 16]),
    penTablet),
];
