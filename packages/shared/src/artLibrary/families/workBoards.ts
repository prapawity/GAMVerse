import { ART_EFFECT, ArtGrid } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import { BIRCH, CORAL, CREAM, HONEY, INK, METAL, MOSS, MUSTARD, NAVY, PAPER, PLUM, ROSE, RUBBER, TEAL, WALNUT, WHITEWOOD, noise,
  rgb, tone, wood } from "../materials.js";
import { STICKY_NOTES, fourCastors, frontPicture, rollingFeet, stickyNote, word, type Palette, inRing } from "./workParts.js";
import { callSpeaker } from "./workTabletop.js";

// Boards to write on, screens to present on: everything a meeting looks at. All have something on their back as well.

const GLOW = ART_EFFECT.glow, BLINK = ART_EFFECT.blink;
const BOARD = rgb("#fdfdff"), FRAME = rgb("#c3cada"), CORK = rgb("#dcae76");
const MARKERS: Palette = { n: NAVY.colour, c: CORAL.colour, t: TEAL.colour, m: MUSTARD.colour, p: PLUM.colour, g: MOSS.colour,
  k: INK, w: PAPER, y: rgb("#ffd56b"),
  o: rgb("#ff9f5e"), r: ROSE.colour };

/** A layer whose picture will be put on the back of a model: it is painted as seen from behind. */
const backLayer = (nx: number, ny: number, paint: (layer: ArtGrid) => void): ArtGrid => {
  const layer = new ArtGrid(nx, ny, 1);
  paint(layer);
  return layer.turned(2);
};

// ---------- drawings, one letter per pixel

const GROWTH = [
  "......................ccc", "......................ccc", ".n..................cc..c", ".n................cc.....",
  ".n......cc......cc.......", ".n....cc..cc..cc.........", ".n..cc......cc.......ggg.", ".n.c............ppp..ggg.",
  ".n..............ppp..ggg.", ".n.........mmm..ppp..ggg.", ".n.........mmm..ppp..ggg.", ".n...ttt...mmm..ppp..ggg.",
  ".n...ttt...mmm..ppp..ggg.", ".n...ttt...mmm..ppp..ggg.", ".nnnnnnnnnnnnnnnnnnnnnnnn",
];
const MIND_MAP = [
  "....ttttt.............ccccc....", "...t.....t...........c.....c...", "...t.nnn.t...........c.nnn.c...",
  "...t.....t...........c.....c...", "....ttttt..n.......n..ccccc....", "............n.....n............",
  "..........mmmmmmmmmmm..........", ".........m...........m.........", ".........m..nnn.nnn..m.........",
  ".........m...........m.........", "..........mmmmmmmmmmm..........", "............n.....n............",
  "....ppppp..n.......n..ggggg....", "...p.....p...........g.....g...", "...p.nnn.p...........g.nnn.g...",
  "...p.....p...........g.....g...", "....ppppp.............ggggg....",
];
const BULB = [
  "....yyyyy....", "...y.....y...", "..y..w....y..", "..y.w.....y..", "..y...o...y..", "..y..o.o..y..",
  "...y.o.o.y...", "....yoooy....", ".....kkk.....", ".....kkk.....", "......k......",
];
const CAT = [
  "..k......k..", ".kkk....kkk.", ".k.kkkkkk.k.", ".k........k.", "k..kk..kk..k", "k..kk..kk..k", "k.r......r.k",
  "k....cc....k", ".k..k..k..k.", "..kkkkkkkk..",
];

// ---------- boards on wheels

const BOARD_W = 66, BOARD_H = 62;
/** Frame on two rolling feet with a surface on each side; `z` 6 is the back surface, 8 the front one. */
function rollingBoard(front: Rgb, back: (x: number, y: number) => Rgb): ArtGrid {
  const board = new ArtGrid(BOARD_W, BOARD_H, 18);
  rollingFeet(board, [4, BOARD_W - 7], 18, FRAME);
  for (const x of [4, BOARD_W - 7]) board.box(x, 4, 7, 3, 18, 3, FRAME);
  board.box(7, 10, 8, BOARD_W - 14, 2, 1, tone(FRAME, 0.85)).roundTop(0, 20, 6, BOARD_W, BOARD_H - 20, 5, 1, FRAME);
  return board.box(2, 22, 10, BOARD_W - 4, BOARD_H - 24, 1, front)
    .box(2, 22, 6, BOARD_W - 4, BOARD_H - 24, 1, (x, y) => back(x, y));
}
/** The ledge under a board with pens and a sponge. */
function penLedge(board: ArtGrid, x: number, y: number, z: number, w: number): ArtGrid {
  board.box(x, y, z, w, 1, 3, tone(FRAME, 0.9));
  for (const [i, pen] of [CORAL.colour, NAVY.colour, TEAL.colour].entries()) if (6 + i * 7 < w)
    board.box(x + 2 + i * 7, y + 1, z + 1, 4, 1, 1, pen)
    .box(x + 6 + i * 7, y + 1, z + 1, 1, 1, 1, PAPER);
  return w > 34 ? board.softBox(x + w - 9, y + 1, z, 7, 2, 3, 1, MUSTARD.colour) : board;
}

function whiteboard(): ArtGrid {
  const board = rollingBoard(BOARD, () => BOARD);
  for (let i = 0; i < 9; i += 1) if (i !== 7)
    stickyNote(board, 5 + (i % 3) * 7, 26 + Math.floor(i / 3) * 10 + (i % 2), 11, STICKY_NOTES[(i * 3 + 1) % 5]!);
  frontPicture(board, GROWTH, MARKERS, 34, 28, 10);
  frontPicture(board, word("PLAN"), { "#": TEAL.colour }, 38, 48, 10);
  frontPicture(board, ["..c..", "...c.", "ccccc", "...c.", "..c.."], MARKERS, 27, 36, 10);
  penLedge(board, 8, 21, 11, 48);
  return board.add(backLayer(BOARD_W, BOARD_H, (layer) => frontPicture(layer, MIND_MAP, MARKERS, 17, 29, 0)), 0, 0, 6);
}

const LANES: readonly [name: string, colour: Rgb][] = [["TODO", CORAL.colour], ["DO", MUSTARD.colour], ["DONE", TEAL.colour]];
/** What stands in each lane: colours of the cards from top to bottom. */
const LANE_CARDS: readonly (readonly number[])[] = [[0, 1, 3, 2], [4, 0], [2, 3, 1]];
function kanbanBoard(): ArtGrid {
  const cork = (x: number, y: number) => (noise(x >> 1, y >> 1) > 0.8 ? tone(CORK, 0.88) : CORK),
    board = rollingBoard(BOARD, cork);
  LANES.forEach(([name, colour], lane) => {
    const x = 3 + lane * 20;
    board.box(x, 50, 10, 19, 10, 1, colour);
    frontPicture(board, word(name), { "#": PAPER }, x + (name.length === 2 ? 6 : 2), 52, 10);
    if (lane > 0) board.box(x - 1, 23, 10, 1, 37, 1, tone(FRAME, 1.1));
    LANE_CARDS[lane]!.forEach((colourIndex, place) =>
      taskCard(board, x + 1 + (place % 2) * 9, 41 - Math.floor(place / 2) * 11 - (place % 2), colourIndex));
  });
  penLedge(board, 8, 21, 11, 48);
  return board.add(backLayer(BOARD_W, BOARD_H, pinnedPapers), 0, 0, 5);
}
/** A card with a coloured edge, two lines and the round face of the person who does it. */
function taskCard(board: ArtGrid, x: number, y: number, kind: number): void {
  const paper = STICKY_NOTES[kind]!, ink = tone(paper, 0.62);
  frontPicture(board, ["oooooooo", "oiiiiiio", "oooooooo", "oiiiooso", "ooooosso", "oooooooo"],
    { o: paper, i: ink, s: [PLUM.colour, CORAL.colour, NAVY.colour, TEAL.colour, INK][kind]! }, x, y, 11);
}

const PICTURE_SUN = ["ssssssssss", "sssssyysss", "ssssyyyyss", "sssssyysss", "gggsssssss", "gggggssggg", "gggggggggg"];
const LOST_CAT = [
  "pppppppppp", "pprrrrrrpp", "pppppppppp", "ppoppppopp", "ppoooooopp", "ppokookopp", "ppoooooopp", "pppooooppp",
  "pppppppppp", "ppiiiiiipp", "pppppppppp",
];
const NOTICE: Palette = { s: rgb("#bfe9ff"), y: rgb("#ffd76a"), g: rgb("#7fd08f"), p: PAPER, r: CORAL.colour, o: rgb("#ffb35c"),
  k: INK, i: rgb("#aab2cc"),
  t: TEAL.colour, m: MUSTARD.colour, v: PLUM.colour, w: PAPER };
/** Papers on cork: a picture postcard, a search for a cat, a party and small notes, each with its pin. */
function pinnedPapers(layer: ArtGrid): void {
  frontPicture(layer, PICTURE_SUN, NOTICE, 6, 44, 0);
  frontPicture(layer, LOST_CAT, NOTICE, 21, 37, 0);
  frontPicture(layer, [
    "vvvvvvvvvvvvvv", "vyvvvvvvvvrvvv", "vvvwwvwwvvvvyv", "vvvwwvwwvvtvvv", "vvvvvvvvvvvvvv", "vtvwwwwwwwvvvv",
    "vvvvwwwwwvvyvv", "vvvvvvvvvvvvvv",
  ],
    NOTICE, 36, 43, 0);
  frontPicture(layer, [
    "pppppppppppp", "piiiiiiiiipp", "pppppppppppp", "piiiiiiipppp", "pppppppppppp", "piiiiiiiiipp", "pppppppppppp",
  ], NOTICE, 6, 29, 0);
  frontPicture(layer, ["tttttttt", "tttttttt", "pppppppp", "pipipipp", "pppppppp", "pipripip", "pppppppp"], NOTICE, 38, 28, 0);
  for (const [i, x] of [22, 29, 50, 56].entries()) stickyNote(layer, x, i < 2 ? 25 : i === 2 ? 28 : 34, 0, STICKY_NOTES[i]!);
  for (const [i, [x, y]] of ([[11, 52], [26, 51], [43, 52], [12, 37], [42, 36]] as const).entries()) layer.box(x, y, 0, 1, 2, 1,
    [CORAL.colour, NAVY.colour, MUSTARD.colour, TEAL.colour, CORAL.colour][i]!);
}

// ---------- boards on legs

/** Paper pad on three legs; the last sheet hangs over the back. */
function flipChart(accent: Rgb): ArtGrid {
  const chart = new ArtGrid(40, 66, 26), leg = tone(METAL, 1.05);
  chart.bar(5, 0, 23, 9, 20, 13, 2, leg).bar(35, 0, 23, 31, 20, 13, 2, leg).bar(20, 0, 2, 20, 58, 10, 2, leg);
  for (const [x, z] of [[4, 22], [34, 22], [19, 1]] as const) chart.box(x, 0, z, 3, 2, 3, RUBBER);
  chart.box(3, 18, 14, 34, 46, 2, tone(accent, 0.8)).box(5, 21, 16, 30, 40, 1, tone(PAPER, 0.85))
    .box(4, 22, 17, 31, 39, 1, PAPER);
  chart.softBox(2, 60, 13, 36, 5, 6, 1, accent).box(18, 64, 13, 4, 2, 3, INK);
  frontPicture(chart, BULB, MARKERS, 13, 35, 17);
  frontPicture(chart, word("IDEA"), { "#": CORAL.colour }, 12, 52, 17);
  for (const [i, y] of [30, 26].entries())
    frontPicture(chart, [i === 0 ? "nnnnnn.nnnnnnnn" : "nnnn.nnnnn"], MARKERS, 9, y - 1, 17);
  // The lower corner of the sheet curls up.
  chart.box(30, 22, 17, 5, 4, 1, (_x, _y, _z, u, v) => (u + (3 - v) > 4 ? tone(PAPER, 0.8) : null))
    .box(30, 22, 18, 3, 2, 1, tone(PAPER, 0.9));
  penLedge(chart, 5, 18, 16, 30);
  return chart.box(5, 34, 12, 30, 28, 2, (_x, y) => (y % 6 === 0 ? tone(PAPER, 0.82) : tone(PAPER, 0.92)))
    .box(18, 34, 9, 4, 20, 3, leg);
}

/** A painter's easel with a small whiteboard on it. */
function boardEasel(colour: Rgb): ArtGrid {
  const easel = new ArtGrid(38, 62, 26), grain = wood(colour, 9, "y"), light = tone(colour, 1.12);
  easel.bar(4, 0, 23, 7, 19, 13, 3, grain).bar(34, 0, 23, 31, 19, 13, 3, grain).bar(8, 18, 11, 15, 58, 9, 3, grain)
    .bar(30, 18, 11, 23, 58, 9, 3, grain)
    .bar(19, 0, 2, 19, 54, 8, 3, wood(tone(colour, 0.82), 9, "y"));
  easel.box(9, 9, 18, 20, 3, 2, light).box(17, 50, 8, 4, 12, 3, grain);
  easel.box(2, 17, 14, 34, 3, 6, wood(light, 9)).box(2, 20, 13, 34, 32, 2, wood(colour, 9)).box(4, 22, 15, 30, 28, 1, BOARD)
    .box(15, 51, 13, 8, 4, 4, light);
  frontPicture(easel, CAT, MARKERS, 8, 24, 15);
  frontPicture(easel, word("HI!"), { "#": TEAL.colour }, 7, 40, 15);
  frontPicture(easel, ["m.m.m", ".mmm.", "mmmmm", ".mmm.", "m.m.m"], MARKERS, 26, 40, 15);
  frontPicture(easel, ["..g..", ".grg.", "..g..", "..g.."], MARKERS, 26, 24, 15);
  for (const [i, pen] of [CORAL.colour, TEAL.colour, NAVY.colour].entries()) easel.box(6 + i * 7, 20, 17, 5, 1, 1, pen);
  return easel.box(29, 20, 16, 5, 2, 3, MUSTARD.colour).box(6, 24, 12, 26, 2, 1, tone(colour, 0.78))
    .box(6, 44, 12, 26, 2, 1, tone(colour, 0.78));
}

/** Notice board of the house: cork in a wooden frame with a little roof, papers on both sides. */
function noticeBoard(frame: Rgb): ArtGrid {
  const board = new ArtGrid(68, 66, 18), grain = wood(frame, 9, "y"), dark = tone(frame, 0.8);
  const cork = (x: number, y: number) => (noise(x >> 1, y >> 1) > 0.8 ? tone(CORK, 0.88) : CORK);
  for (const x of [3, 61]) board.box(x, 0, 7, 4, 60, 4, grain).roundTop(x - 1, 0, 2, 6, 3, 14, 1, dark)
    .box(x, 3, 4, 4, 3, 10, dark);
  board.box(5, 18, 7, 58, 40, 4, wood(frame, 9)).box(7, 21, 10, 54, 34, 1, cork).box(7, 21, 7, 54, 34, 1, cork);
  const papers = new ArtGrid(BOARD_W, BOARD_H, 1);
  pinnedPapers(papers);
  board.add(papers, 1, -4, 11).add(backLayer(BOARD_W, BOARD_H, pinnedPapers), 1, -4, 6);
  // The roof: three rows of boards that step down to both sides.
  for (const [step, y] of [[0, 57], [1, 59], [2, 61]] as const) board.box(step, y, 2 + step * 2, 68 - step * 2, 3, 14 - step * 4,
    wood(step === 1 ? tone(CORAL.colour, 1.06) : CORAL.colour, 5, "x"));
  return board.box(3, 63, 7, 62, 3, 4, tone(CORAL.colour, 0.82));
}

// ---------- projector, screens

const SLIDE = [
  "vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv",
  "vvwwwwwwwwwvwwwwwwvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvyyvyyvvw",
  "vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv",
  "wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww",
  "wwwwwwwccccwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww",
  "wwwwwcccccctttwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwtttwwww",
  "wwwwccccccctttttwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwtttwww",
  "wwwcccccccctttttwwwwwyywaaaaaaaaaawwwwwwwwwwwwwwwwwtttwwww",
  "wwwccccccccttttttwwwwyywwwwwwwwwwwwwwwwwwwwwwwwpppwwtttwww",
  "wwwccccccccttttttwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwpppwwtttwww",
  "wwwyyyyyyyyttttttwwwwccwaaaaaaaaaaaawwwwwwwwwwwpppwwtttwww",
  "wwwyyyyyyyyyttttwwwwwccwwwwwwwwwwwwwwwwwwwyyywwpppwwtttwww",
  "wwwwyyyyyyyyyttwwwwwwwwwwwwwwwwwwwwwwwwwwyyywwpppwwtttwwww",
  "wwwwwyyyyyyyyywwwwwwwttwaaaaaaaawwwwwcccwyyywwpppwwtttwwww",
  "wwwwwwwyyyywwwwwwwwwwttwwwwwwwwwwwwwwcccwyyywwpppwwtttwwww",
  "wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwkkkkkkkkkkkkkkkkkkkkkww",
  "wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww",
];
const SLIDE_COLOURS: Palette = { ...MARKERS, v: rgb("#7a86e0"), w: rgb("#fbfbff"), a: rgb("#b9c3e6"), c: rgb("#ff8f7a"),
  t: rgb("#58c7b5"), y: rgb("#ffcf5e"),
  p: rgb("#b48cf0"), k: rgb("#5a5480") };
/** Roll-up screen on a tripod, with the slide of the day on it. */
function projectorScreen(): ArtGrid {
  const model = new ArtGrid(70, 70, 24), shell = tone(METAL, 1.1);
  model.bar(35, 14, 12, 14, 0, 21, 2, INK).bar(35, 14, 12, 56, 0, 21, 2, INK).bar(35, 14, 12, 35, 0, 2, 2, INK)
    .box(33, 8, 11, 3, 60, 2, INK);
  for (const [x, z] of [[12, 20], [54, 20], [34, 1]] as const) model.box(x, 0, z, 4, 2, 3, CORAL.colour);
  model.box(3, 22, 13, 64, 42, 1, INK).box(3, 22, 12, 64, 42, 1, tone(PAPER, 0.9)).box(5, 25, 14, 60, 37, 1, PAPER)
    .box(6, 26, 14, 58, 5, 1, PAPER, GLOW);
  frontPicture(model, SLIDE, SLIDE_COLOURS, 6, 31, 14, GLOW);
  model.softBox(1, 63, 11, 68, 6, 5, 2, shell).box(1, 20, 12, 68, 3, 3, shell).box(33, 69, 12, 4, 1, 2, INK)
    .softBox(32, 16, 14, 6, 4, 2, 1, CORAL.colour);
  return model.box(33, 23, 11, 3, 40, 1, INK);
}

/** Projector on a cart; the shelf below holds its cable, a remote and a box. */
function projectorCart(colour: Rgb): ArtGrid {
  const cart = new ArtGrid(34, 39, 26), shelf = wood(BIRCH.colour, 9), body = rgb("#f4f5fa"), lens = rgb("#fff3b8");
  fourCastors(cart, { x: 1, z: 1, w: 32, d: 24 });
  for (const x of [1, 31]) for (const z of [1, 23]) cart.box(x, 3, z, 2, 24, 2, colour);
  cart.box(0, 6, 0, 34, 2, 26, colour).box(2, 7, 2, 30, 1, 22, shelf).roundTop(0, 26, 0, 34, 3, 26, 2, colour)
    .box(2, 28, 2, 30, 1, 22, shelf);
  cart.box(4, 8, 8, 13, 9, 12, wood(HONEY.colour, 4)).box(4, 14, 19, 13, 1, 2, tone(HONEY.colour, 0.7))
    .box(8, 10, 20, 5, 2, 1, PAPER);
  cart.shape(19, 8, 10, 11, 3, 11, (u, _v, t) => inRing(u - 5, t - 5, 2.6, 5.6), (_x, y) => (y === 9 ? tone(INK, 1.35) : INK));
  cart.softBox(5, 29, 5, 24, 10, 16, 2, body).box(7, 30, 21, 20, 6, 1, tone(body, 0.86)).cylinder(12, 38, 13, 3, 1, INK)
    .box(19, 38, 9, 6, 1, 2, TEAL.colour)
    .box(19, 38, 13, 2, 1, 2, CORAL.colour).box(23, 38, 13, 2, 1, 2, MUSTARD.colour);
  cart.shape(18, 29, 21, 9, 9, 3, (u, v) => Math.hypot(u - 4, v - 4) < 4.6, INK)
    .shape(18, 29, 23, 9, 9, 1, (u, v) => Math.hypot(u - 4, v - 4) < 3.3, lens, GLOW);
  for (let slot = 0; slot < 4; slot += 1) cart.box(8 + slot * 2, 31, 21, 1, 4, 1, tone(INK, 1.3));
  return cart.box(8, 36, 21, 1, 1, 1, rgb("#7dffb0"), BLINK).bar(5, 33, 8, 1, 20, 3, 1, INK)
    .box(8, 31, 5, 18, 5, 1, (x) => (x % 2 === 0 ? tone(body, 0.7) : body))
    .box(3, 29, 20, 3, 1, 4, INK);
}

// ---------- a call on the big screen

type Look = { wall: string; hair: string; skin: string; shirt: string; face: readonly string[] };
const SHORT = [
  ".....hhhhh.....", "....hhhhhhh....", "...hhhhhhhhh...", "...hffhffffh...", "...ffefffeff...", "...ffefffeff...",
  "...ffffffff f..", "....ffmmmff....", ".....fffff.....", "...ttttttttt...", "..ttttttttttt..",
];
const LONG = [
  ".....hhhhh.....", "...hhhhhhhhh...", "...hhhhhhhhh...", "..hhffffffhhh..", "..hffefffefhh..", "..hffefffefhh..",
  "..hfffffffffh..", "..hhffmmmffhh..", "..hhhfffffhhh..", "..hhtttttttthh.", "..ttttttttttt..",
];
const GLASSES = [
  "......hhh......", ".....hhhhh.....", "...hhhhhhhhh...", "...hfffffffh...", "...kkkkfkkkk...", "...kekkfkkek...",
  "...kkkkfkkkk...", "....ffmmmff....", ".....fffff.....", "...ttttttttt...", "..ttttttttttt..",
];
const BEARD = [
  "...............", "....ccccccc....", "...ccccccccc...", "...cccccccccc..", "...ffefffeff...", "...ffefffeff...",
  "...hffffffffh..", "...hhhmmmhhh...", "....hhhhhhh....", "...ttttttttt...", "..ttttttttttt..",
];
const PEOPLE: readonly Look[] = [
  { wall: "#bfe3ff", hair: "#7a4a2e", skin: "#ffdcc0", shirt: "#e8735f", face: LONG },
    { wall: "#ffe0b0", hair: "#33252b", skin: "#a86d47", shirt: "#3fa79a", face: SHORT },
    { wall: "#d6f0c8", hair: "#d9793b", skin: "#ffdcc0", shirt: "#46569c", face: GLASSES },
  { wall: "#ffd0dd", hair: "#5b3626", skin: "#f3c49c", shirt: "#e9b44c", face: BEARD },
    { wall: "#d9ccff", hair: "#2a2030", skin: "#d99b6c", shirt: "#f6ead2", face: LONG },
    { wall: "#c5ece4", hair: "#4b3a5a", skin: "#f3c49c", shirt: "#8d62b8", face: SHORT },
];
const TILE_W = 20;
/** One person of a video call: a coloured room, head and shoulders. The one who speaks gets a bright frame. */
function callTile(screen: ArtGrid, x: number, y: number, z: number, look: Look, speaking: boolean): void {
  const wall = rgb(look.wall), edge = speaking ? "g" : "b", side = `${edge}${".".repeat(TILE_W - 2)}${edge}`;
  const palette: Palette = { b: wall, g: rgb("#5fe39a"), h: rgb(look.hair), f: rgb(look.skin), t: rgb(look.shirt),
    e: rgb("#2d2140"), m: rgb("#c9566a"),
    k: rgb("#4a4070"), c: rgb(look.shirt), ".": wall, " ": rgb(look.skin) };
  const rows = [edge.repeat(TILE_W), side, ...look.face.map((row) => `${edge}..${row}.${edge}`), edge.repeat(TILE_W)];
  frontPicture(screen, rows, palette, x, y, z, GLOW);
}
const TV = { w: 72, bottom: 26, h: 44 } as const;
/** Big television on a rolling stand with a camera on top and a shelf for the loudspeaker. */
function rollingTv(paint: (tv: ArtGrid, z: number) => void): ArtGrid {
  const tv = new ArtGrid(TV.w, TV.bottom + TV.h + 4, 24), post = tone(METAL, 0.95);
  rollingFeet(tv, [18, TV.w - 21], 24, post);
  for (const x of [26, TV.w - 30]) tv.box(x, 4, 9, 4, 50, 3, post);
  tv.box(18, 3, 10, TV.w - 36, 3, 3, post).roundTop(20, 17, 6, TV.w - 40, 2, 16, 2, wood(BIRCH.colour, 9))
    .add(callSpeaker(), 24, 19, 2);
  tv.softBox(0, TV.bottom, 11, TV.w, TV.h, 4, 1, INK).box(8, TV.bottom + 8, 10, TV.w - 16, TV.h - 16, 1, tone(INK, 1.25))
    .box(30, TV.bottom + 14, 9, 12, 12, 1, METAL);
  paint(tv, 14);
  // Camera with its small red light.
  return tv.softBox(28, TV.bottom + TV.h, 11, 16, 4, 5, 1, tone(INK, 1.2))
    .box(34, TV.bottom + TV.h + 1, 16, 4, 2, 1, rgb("#8fdcff"), GLOW)
    .box(40, TV.bottom + TV.h + 1, 15, 1, 1, 1, rgb("#ff6b6b"), BLINK);
}
const callTv = () => rollingTv((tv, z) => {
  tv.box(2, TV.bottom + 2, z, TV.w - 4, TV.h - 4, 1, rgb("#2b2a48"), GLOW);
  PEOPLE.forEach((look, i) => callTile(tv, 4 + (i % 3) * 22, TV.bottom + 3 + (1 - Math.floor(i / 3)) * 20 - 1, z, look, i === 1));
});
const DASHBOARD_BARS = [5, 8, 6, 11, 9, 14, 12, 17] as const;
/** The same television with the numbers of the team. */
const chartTv = () => rollingTv((tv, z) => {
  const bottom = TV.bottom + 2, page = rgb("#f4f6ff"), card = rgb("#ffffff");
  tv.box(2, bottom, z, TV.w - 4, TV.h - 4, 1, page, GLOW).box(2, bottom + 33, z, TV.w - 4, 7, 1, rgb("#6f7fe0"), GLOW)
    .box(6, bottom + 36, z, 18, 2, 1, card, GLOW);
  for (const [i, x] of [54, 59, 64].entries())
    tv.box(x, bottom + 35, z, 3, 3, 1, [rgb("#ffd76a"), rgb("#ff93b5"), rgb("#8ff0d2")][i]!, GLOW);
  tv.box(5, bottom + 3, z, 35, 27, 1, card, GLOW);
  DASHBOARD_BARS.forEach((height, i) =>
    tv.box(7 + i * 4, bottom + 5, z, 3, height, 1, [rgb("#ff9f7a"), rgb("#58c7b5"), rgb("#ffcf5e"), rgb("#a58cf0")][i % 4]!,
    GLOW));
  tv.box(43, bottom + 3, z, 24, 27, 1, card, GLOW);
  tv.shape(46, bottom + 10, z, 18, 19, 1, (u, v) => inRing(u - 8.5, (v - 9) * 0.92, 4, 8.6),
    (_x, _y, _z, u, v) => (u > 8 && v > 8 ? rgb("#ff8f7a") : v > 8 ? rgb("#ffcf5e") : rgb("#6f7fe0")), GLOW);
  tv.box(47, bottom + 5, z, 6, 2, 1, rgb("#6f7fe0"), GLOW).box(56, bottom + 5, z, 7, 2, 1, rgb("#ff8f7a"), GLOW);
});

// ---------- the list

const SCREEN_LIGHT = rgb("#cfe0ff");
const board = (model: string, en: string, th: string, search: readonly string[],
  size: ArtModelDef["size"]) => ({ model, category: "office" as const, name: { en, th },
    search: ["meeting", "board", "ประชุม", ...search], size, solid: true });
export const BOARD_MODELS: readonly ArtModelDef[] = [
  single({ ...board("whiteboard-wheels", "Whiteboard on wheels", "ไวต์บอร์ดมีล้อ", ["writing", "chart", "กระดานขาว"],
    [66, 62, 18]), build: whiteboard }),
  single({ ...board("kanban-wheels", "Task board on wheels", "กระดานงานมีล้อ", ["kanban", "to do", "cards", "คัมบัง", "การ์ดงาน"],
    [66, 62, 18]), build: kanbanBoard }),
  ...inFinishes([TEAL, CORAL, MUSTARD, NAVY, PLUM], ({ colour }) =>
    ({ ...board("flip-chart", "Flip chart", "กระดานกระดาษพลิก", ["paper", "idea", "ฟลิปชาร์ต", "ไอเดีย"],
    [40, 66, 26]), build: () => flipChart(colour) })),
  ...inFinishes([HONEY, WALNUT, BIRCH, WHITEWOOD], ({ colour }) =>
    ({ ...board("whiteboard-easel", "Whiteboard on an easel", "ไวต์บอร์ดบนขาตั้งไม้",
    ["drawing", "cat", "ขาตั้ง", "กระดานขาว"], [38, 62, 26]), build: () => boardEasel(colour) })),
  ...inFinishes([HONEY, WALNUT, WHITEWOOD, TEAL], ({ colour }) =>
    ({ ...board("notice-board", "Notice board with a roof", "บอร์ดประกาศมีหลังคา",
    ["news", "cork", "ประกาศ", "ข่าว"], [68, 66, 18]), build: () => noticeBoard(colour) })),
  ...inFinishes([TEAL, CORAL, NAVY, CREAM], ({ colour }) =>
    ({ ...board("projector-cart", "Projector on a cart", "โปรเจกเตอร์บนรถเข็น",
    ["beamer", "slides", "ฉายภาพ", "สไลด์"], [34, 39, 26]), light: { radiusM: 1.2, colour: rgb("#fff3b8") }, build: () =>
      projectorCart(colour) })),
  single({ ...board("screen-tripod", "Projector screen on a tripod", "จอโปรเจกเตอร์ขาตั้ง",
    ["slides", "presentation", "ฉายภาพ", "สไลด์"], [70, 70, 24]),
    light: { radiusM: 2.2, colour: SCREEN_LIGHT }, build: projectorScreen }),
  single({ ...board("tv-wheels", "Big screen on wheels with a video call", "ทีวีจอใหญ่มีล้อ ประชุมออนไลน์",
    ["television", "video call", "โทรทัศน์"], [72, 74, 24]),
    light: { radiusM: 2.2, colour: SCREEN_LIGHT }, build: callTv }),
  single({ ...board("tv-wheels-chart", "Big screen on wheels with charts", "ทีวีจอใหญ่มีล้อ กราฟผลงาน",
    ["television", "dashboard", "โทรทัศน์", "กราฟ"], [72, 74, 24]),
    light: { radiusM: 2.2, colour: SCREEN_LIGHT }, build: chartTv }),
];
