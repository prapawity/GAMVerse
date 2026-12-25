import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, FABRICS, HONEY, INK, LAMP_LIGHT, LEAVES, METAL, MOSS, MUSTARD, NAVY, OAK, PAPER, PLUM, ROSE, TEAL,
  WALNUT, WOODS, rgb, tone, wood,
} from "../materials.js";
import { accentsFor, disc, fabric, lathe, modulo, roundedRim, sleepingCat, steam, trimmed, type Surface } from "./loungeParts.js";
import { frontPicture, oval, type Palette } from "./workParts.js";

// Small things with a story, for tables, shelves and window sills.

const BRASS = rgb("#f0c25a");
const [LEAF_DARK, LEAF, LEAF_LIGHT] = LEAVES as readonly [Rgb, Rgb, Rgb];

// ---------- flowers

/** Bulging vase with one painted band. */
function vase(art: ArtGrid, cx: number, cz: number, colour: Rgb): ArtGrid {
  const glaze: Surface = (x, y) => (y === 4 || y === 7 ? tone(colour, 0.8) : y === 5 || y === 6 ? PAPER : x < cx - 2
    ? tone(colour, 1.24) : tone(colour, 1.08));
  [3.2, 4.2, 5, 5.4, 5.6, 5.6, 5.4, 4.8, 3.8, 3, 3, 3.8].forEach((r, y) => oval(art, cx, y, cz, r, r * 0.8, 1, glaze));
  return art;
}
type Stem = readonly [dx: number, height: number, dz: number];

/** Stems that start in the neck of a vase; `head` draws what grows at their ends. */
function bunch(
  art: ArtGrid,
  cx: number,
  from: number,
  cz: number,
  stems: readonly Stem[],
  green: Rgb,
  head: (x: number, y: number, z: number, i: number) => void,
): ArtGrid {
  for (const [dx, height, dz] of stems) art.bar(cx, from, cz, cx + dx, height, cz + dz, 1, green);
  stems.forEach(([dx, height, dz], i) => head(Math.round(cx + dx), height, Math.round(cz + dz), i));
  return art;
}

const TULIPS: readonly Stem[] = [[0, 21, -3], [-5, 19, -1], [5, 20, -1], [-3, 17, 3], [3, 17, 4], [0, 24, 0]];
export function tulips(colour: Rgb, pot: Rgb = TEAL.colour): ArtGrid {
  const art = vase(new ArtGrid(16, 29, 14), 8, 7, pot);
  for (const [x, z, h] of [[2, 7, 8], [13, 6, 7], [6, 11, 6], [10, 10, 7]] as const) {
    art.bar(8, 11, 7, x, 11 + h, z, 1, LEAF).box(x, 10 + h, z, 1, 3, 1, LEAF_LIGHT);
  }
  return bunch(art, 8, 11, 7, TULIPS, LEAF_DARK, (x, y, z, i) => {
    const petal = tone(colour, i % 2 ? 1 : 1.1);
    art.softBox(
      x - 2, y, z - 2, 4, 5, 4, 1,
      (_x, _y, _z, u, v) =>
        (v === 0 ? tone(petal, 0.84) : v === 4 && u % 2 ? tone(petal, 1.22) : u === 1 ? tone(petal, 0.92) : petal),
    );
  });
}

const SUNFLOWERS: readonly Stem[] = [[-7, 19, 2], [7, 20, 2], [0, 31, -2]];
/** Three large sunflowers in an enamel jug. Their heads look straight at the viewer. */
export function sunflowers(jug: Rgb): ArtGrid {
  const art = new ArtGrid(28, 42, 14), petal = rgb("#ffd23f"), cx = 14;
  [4.4, 5, 5.4, 5.6, 5.4, 5, 4.6, 4.2, 4.2, 4.6].forEach((r, y) =>
    oval(art, cx, y, 6, r, r * 0.8, 1, (x) => (y === 9 || y === 0 ? NAVY.colour : x < cx - 2 ? tone(jug, 1.24)
      : tone(jug, 1.08))));
  art.box(18, 2, 5, 4, 2, 2, jug).box(20, 3, 5, 2, 6, 2, jug).box(18, 7, 5, 4, 2, 2, jug);
  for (const [x, y] of [[5, 13], [18, 12]] as const) art.softBox(x, y, 7, 5, 3, 4, 1, LEAF);
  return bunch(art, cx, 9, 6, SUNFLOWERS, LEAF_DARK, (x, y, z) => {
    const far = (u: number, v: number) => Math.hypot(u - 6, (v - 8) * 0.75),
      ray = (u: number, v: number) => Math.cos(Math.atan2((v - 8) * 0.75, u - 6) * 8);
    art.shape(x - 6, y - 7, z + 1, 13, 17, 3, (u, v, t) => far(u, v) < (ray(u, v) > -0.2 ? 6.4 : 5) - (t === 2 ? 0.6 : 0),
      (_x, _y, _z, u, v) =>
      (far(u, v) < 1.4 ? tone(WALNUT.colour, 0.95) : far(u, v) < 2.9 ? tone(WALNUT.colour, 0.66) : ray(u, v) > 0
        ? tone(petal, 1.25) : tone(petal, 1.02)));
  });
}

const PLUMES: readonly Stem[] = [[-9, 21, 0], [9, 22, 0], [-5, 27, -1], [5, 28, -1], [0, 32, -2], [-2, 21, 2], [4, 18, 2]];
/** Golden grass: thin stems of different heights, each with a slim feathery ear, in a slim bottle. */
export function driedGrass(pot: Rgb): ArtGrid {
  const art = new ArtGrid(26, 44, 14), cx = 13, cz = 6.5, straw = rgb("#c98b3c"), ear = rgb("#ffd673");
  [3.4, 4.6, 5.2, 5.4, 5.4, 5, 4.2, 3, 2.4, 2.4, 2.4, 3.2].forEach((r, y) =>
    oval(art, cx, y, cz, r, r * 0.8, 1, (x) => (y === 4 || y === 5 ? CREAM.colour : tone(pot, x < 11 ? 1.2 : 1))));
  return bunch(art, cx, 11, cz, PLUMES, straw, (x, y, z) => {
    const lean = Math.sign(x - cx);
    for (let v = 0; v < 11; v += 1) {
      const middle = x + lean * Math.floor(v / 4), wide = v < 9 ? 1 : 0;
      art.box(middle - wide, y + v, z, 1 + wide * 2, 1, 2, (_x, _y, _z, u) =>
        (wide && u !== 1 && v % 3 === 0 ? tone(straw, 0.95) : u === wide ? tone(ear, 1.12) : ear));
    }
  });
}

const BLOSSOM = [" pp p", "ppppp", "ppyp ", " pppp", " p pp"];
/** One branch of cherry blossom in a round vase: single flowers, and bare dark wood between them. */
export function blossomBranch(pot: Rgb): ArtGrid {
  const art = new ArtGrid(28, 48, 14), bark = tone(WALNUT.colour, 0.85), cx = 12;
  [4, 5.4, 6.2, 6.6, 6.6, 6.4, 5.8, 4.8, 3.4, 2.8, 3.4].forEach((r, y) => oval(art, cx, y, 6, r, r * 0.8, 1, (x) =>
    (y === 3 || y === 6 ? tone(pot, 0.8) : y === 4 || y === 5 ? PAPER : x < cx - 2 ? tone(pot, 1.24) : tone(pot, 1.08))));
  const twigs = [[12, 9, 9, 22], [9, 22, 3, 31], [9, 22, 15, 33], [15, 33, 23, 38], [14, 31, 12, 42], [11, 15, 20, 24]] as const;
  for (const [x0, y0, x1, y1] of twigs) art.bar(x0, y0, 5, x1, y1, 5, 2, bark);
  const flowers = [[0, 28, 1], [6, 24, 0], [10, 39, 1], [18, 36, 0], [22, 32, 1], [15, 29, 1], [18, 20, 0], [3, 35, 0]] as const;
  for (const [x, y, light] of flowers) {
    const pink = light ? rgb("#ffe1ec") : rgb("#ff9fc4");
    frontPicture(art, BLOSSOM, { p: tone(pink, light ? 1.2 : 1.15), y: rgb("#ffd34d") }, x, y, 7);
  }
  for (const [x, y] of [[1, 24], [24, 42], [13, 45]] as const) art.box(x, y, 5, 2, 3, 2, rgb("#e8679a"));
  return art.box(3, 0, 11, 3, 1, 2, rgb("#ffb9d2")).box(18, 0, 10, 2, 1, 3, rgb("#ffd5e4"));
}

const DAISY = [" ww w ww ", "wwwwwwwww", " wwyyyww ", "wwwyyywww", " wwyyyww ", "wwwwwwwww", " ww w ww "];
/** Three large daisies in an old jam jar with a ribbon. */
export function daisyJar(ribbon: Rgb): ArtGrid {
  const art = new ArtGrid(24, 38, 12), glass = rgb("#c4ecf2"), cx = 12, cz = 5.5;
  for (let y = 0; y < 13; y += 1) {
    const r = y === 0 ? 5 : y > 10 ? 5.2 : 5.8;
    oval(art, cx, y, cz, r, r * 0.8, 1, (x) =>
      (y > 10 ? tone(glass, 1.2) : y === 8 || y === 9 ? ribbon : x === 8 ? PAPER : y < 7 && (x === 11 || x === 14) ? LEAF_DARK
        : y < 6 ? tone(glass, 0.9) : tone(glass, 1.1)));
  }
  art.box(8, 6, 9, 3, 4, 2, tone(ribbon, 1.2)).box(13, 6, 9, 3, 4, 2, tone(ribbon, 1.2))
    .box(11, 7, 9, 2, 2, 2, tone(ribbon, 0.8));
  for (const [x, y] of [[4, 12], [17, 13]] as const) art.box(x, y, 5, 3, 3, 1, LEAF);
  for (const [x, y, z] of [[0, 14, 6], [15, 16, 6], [7, 24, 4]] as const) {
    art.bar(cx, 11, cz, x + 4.5, y + 2, z, 1, LEAF_DARK);
    frontPicture(art, DAISY, { w: tone(PAPER, 1.2), y: rgb("#ffc93a") }, x, y, z + 1);
  }
  return art;
}

// ---------- books and pictures

/** One lying book: the back of its cover to the left, pages on the other sides, a title in gold. */
export function lyingBook(cover: Rgb, w = 14, d = 10): ArtGrid {
  return new ArtGrid(w, 3, d).box(0, 0, 0, w, 3, d, (_x, _y, _z, u, v, t) => {
    if (v === 1 && u > 0) return t === 0 || t === d - 1 || u === w - 1 ? (modulo(u, 4) === 0 ? tone(PAPER, 0.92) : PAPER) : cover;
    if (u < 2) return tone(cover, 0.86);
    const title = v === 2 && u > 4 && u < w - 3 && (t === 2 || t === 4 || (t > 5 && t < d - 2 && u > 6 && u < w - 5));
    return title ? tone(cover, 1.36) : cover;
  });
}
/** A pile of read books with their coloured backs to the front, reading glasses on the plain light cover on top. */
export function tallBookPile(palette: readonly Rgb[]): ArtGrid {
  const covers = [...palette.slice(0, 4), rgb("#fff3d6")], thick = 4, art = new ArtGrid(24, covers.length * thick + 1, 15);
  covers.forEach((cover, i) => art.add(backToFront(cover, 22 - i, 13), [0, 2, 1, 3, 2][i]!, i * thick, 1));
  const y = covers.length * thick;
  // Reading glasses with light lenses, their two arms folded behind them.
  for (const x of [4, 13]) art.roundTop(x, y, 5, 7, 1, 6, 2, (_x, _y, _z, u, _v, t) =>
    (u === 0 || u === 6 || t === 0 || t === 5 ? INK : rgb("#9fdcf2")));
  return art.box(11, y, 7, 2, 1, 1, INK).box(6, y, 3, 12, 1, 1, INK);
}
/** A lying book four cubes thick; its back with a title looks to the front, its pages show at the sides. */
function backToFront(cover: Rgb, w: number, d: number): ArtGrid {
  return new ArtGrid(w, 4, d).box(0, 0, 0, w, 4, d, (_x, _y, _z, u, v, t) => {
    const isPages = v > 0 && v < 3 && t < d - 1 && (u === 0 || u === w - 1 || t === 0);
    if (isPages) return PAPER;
    return t === d - 1 && v > 0 && v < 3 && u > 4 && u < w - 5 ? tone(cover, 1.4) : cover;
  });
}

/** An open book somebody put down for a moment. */
export function openBook(cover: Rgb): ArtGrid {
  const art = new ArtGrid(20, 3, 14).box(0, 0, 0, 20, 1, 14, cover);
  const page: ArtPaint = (_x, _y, z, u) =>
    (u % 9 > 0 && u % 9 < 7 && z % 2 === 0 && z > 2 && z < 11 ? tone(rgb("#b9b4cc"), 1.1) : PAPER);
  art.box(1, 1, 1, 18, 1, 12, page).box(3, 2, 1, 6, 1, 12, page).box(11, 2, 1, 6, 1, 12, page);
  return art.box(10, 1, 1, 1, 1, 13, CORAL.colour).box(10, 0, 13, 1, 1, 1, CORAL.colour);
}

/** Green hills with a sun and one cloud. Upright pictures lie in the shade, so their colours are mixed bright. */
export const HILLS: Picture = {
  rows: [
    "ssssssssssssss", "sssssssssyyyss", "swwsssssyyyyys", "wwwwssssyyyyys", "sssssssssyyyss", "ssssssssssssss",
    "sssllllsssssss", "ssllllllssssll", "llllllllllllll", "llllllllllllgg", "llllllllllgggg", "llllllllgggggg",
    "gggglllggggggg", "gggggggggggggg",
  ],
  colours: { s: rgb("#c9f1ff"), w: rgb("#ffffff"), y: rgb("#ffe066"), l: rgb("#b4f09a"), g: rgb("#5fc07a") },
};
/** A cat that looks proudly out of its picture. */
const PET: Picture = {
  rows: [
    "bffbbbbbbbbffb", "bfpfbbbbbbfpfb", "bfppffffffppfb", "bfffffddfffffb", "bffffffffffffb", "bffkkffffkkffb",
    "bffkkffffkkffb", "bfffffnnfffffb", "wffwwwnnwwwffw", "bfffwwkkwwfffb", "wbffwwwwwwffbw", "bbbffffffffbbb",
    "bbttttttttttbb", "bbffffffffffbb",
  ],
  colours: { b: rgb("#6cc3e2"), f: rgb("#ffb765"), d: rgb("#c9743a"), p: rgb("#ff9fae"), k: INK, n: rgb("#ff7f92"),
    w: rgb("#ffffff"), t: rgb("#3fc7ae") },
};
type Picture = { rows: readonly string[]; colours: Palette };
/** Upright frame with the picture level with its front, so that no shade falls on it, and a foot behind. */
export function photoFrame(frame: Rgb, picture: Picture): ArtGrid {
  const art = new ArtGrid(18, 23, 7).box(0, 0, 4, 18, 23, 2,
    (_x, _y, _z, u, v) => (u === 0 || u === 17 || v === 0 ? tone(frame, 0.94) : tone(frame, 1.2)));
  return frontPicture(art, picture.rows, picture.colours, 2, 2, 5).bar(9, 14, 3, 9, 0, 0.5, 2, tone(frame, 0.76));
}

// ---------- treasures

const WINTER = [
  "ssssssssssssssssssss", "ssssssssssssssssssss", "ssssssssswssssssssss", "sssswsssssssswssssss",
  "ssssssssssssssssssss", "ssssssswssssssswssss", "ssswsssssWWsssssssss", "ssssssssWWWWssssssss",
  "ssssgssWWWWWWssssgss", "ssssgsWWWWWWWWsssgss", "sssgggshhhhhhssgggss", "sssgggshyyhhhssgggss",
  "ssggggghyyhkksgggggs", "wwwwbwwhhhhkkwwwbwww", "wwwwwwwwwwwwwwwwwwww", "wwwwwwwwwwwwwwwwwwww",
  "wwwcccwwwwwwwwcccwww", "wwwwwwwwwwwwwwwwwwww",
];
const WINTER_COLOURS: Palette = {
  s: rgb("#62aee6"), w: PAPER, W: rgb("#ffffff"), h: rgb("#e0644f"), y: rgb("#ffe27a"), k: WALNUT.colour, g: rgb("#2f8a5f"),
    b: WALNUT.colour, c: rgb("#cfe6f5"),
};
/** A cottage in the snow under glass. The scene is painted on the ball row by row as the viewer sees it. */
export function snowGlobe(base: Rgb): ArtGrid {
  const art = new ArtGrid(20, 25, 16), cx = 10, cy = 15.4, cz = 8;
  oval(oval(art, cx, 0, 9, 8.6, 6.4, 3, base), cx, 3, 9, 7.6, 5.6, 4, (_x, y) => (y === 3 ? BRASS : tone(base, 1.1)));
  const scene: Surface = (x, y, z) => {
    const up = (y + 0.5 - cy) * 0.75 - (z + 0.5 - cz) * (z < 4 && y < cy ? -1 : 1), side = x + 0.5 - cx;
    if (Math.hypot(side, up) > 8.7) return rgb("#d9f3ff");
    if (Math.hypot(side + 5.2, up - 5) < 1.3) return rgb("#ffffff");
    return WINTER_COLOURS[WINTER[Math.floor(9.6 - up)]?.[x] ?? "w"] ?? PAPER;
  };
  // The ball shines a little by itself: without that its steps would draw dark stripes over the scene.
  return art.ball(cx, cy, cz, 9.7, 9, 7, scene, ART_EFFECT.glow);
}

/** Flat music box: the lid stands wide open with a mirror, a white dancer turns before it, the crank sticks out at the side. */
export function musicBox(colour: Rgb): ArtGrid {
  const art = new ArtGrid(35, 34, 20), wide = 29, high = 9, skin = rgb("#ffd8b8"), dress = rgb("#fff4f4"), spin = ART_EFFECT.spin;
  art.roundTop(0, 0, 2, wide, high, 18, 1, (_x, _y, _z, _u, v) => (v < 2 || v === high - 1 ? BRASS : colour));
  art.box(2, high - 1, 4, wide - 4, 1, 14, tone(ROSE.colour, 0.8));
  // The lid with its mirror leans back a little.
  for (let v = 0; v < 24; v += 1) art.box(0, high + v, v < 12 ? 1 : 0, wide, 1, 2, (_x, _y, _z, u) =>
    (v > 21 || u < 2 || u > wide - 3 ? BRASS : v > 1 && u > 3 && u < wide - 4 && v < 20 ? rgb("#a9def2") : colour));
  frontPicture(art, NOTE, { n: CREAM.colour }, 12, 2, 19);
  art.bar(wide, 4, 11, 32, 4, 11, 2, METAL).box(32, 3, 10, 2, 9, 3, METAL).box(31, 11, 9, 4, 4, 5, CORAL.colour);
  const cx = 14.5, cz = 12;
  art.box(14, high, 11, 1, 6, 2, skin, spin);
  [6, 5.4, 4, 2.6].forEach((r, v) =>
    oval(art, cx, high + 6 + v, cz, r, r * 0.7, 1, v === 0 ? tone(ROSE.colour, 1.2) : dress, spin));
  art.box(13, high + 10, 11, 3, 4, 2, dress, spin).box(12, high + 14, 10, 5, 5, 4, (_x, y, z) =>
    (y > high + 16 || z < 12 ? WALNUT.colour : skin), spin).box(13, high + 19, 11, 3, 2, 2, WALNUT.colour, spin);
  for (const side of [-1, 1]) for (const [dx, dy, tall] of [[3, 12, 2], [5, 13, 5], [4, 18, 3], [2, 21, 2]] as const) {
    art.box(14 + side * dx, high + dy, 11, 1, tall, 2, skin, spin);
  }
  return art;
}
const NOTE = ["..nnn", "..n.n", "..n.n", "nnn..", "nnn.."];

/** Old radio: a big round loudspeaker, a big shining dial with a red needle and a long thin aerial. */
export function radio(colour: Rgb): ArtGrid {
  const art = new ArtGrid(34, 40, 11), wide = 32, front = 9, mesh = tone(HONEY.colour, 0.62);
  for (const x of [3, wide - 7]) art.box(x, 0, 2, 4, 1, 6, INK);
  art.softBox(0, 1, 0, wide, 19, 9, 2, (_x, _y, _z, _u, v) => (v < 2 || v > 16 ? tone(colour, 0.78) : colour));
  disc(art, 9.5, 11, front, 8, CREAM.colour);
  disc(art, 9.5, 11, front, 6.6, (x, y) => (modulo(x, 3) === 2 || modulo(y, 4) === 3 ? tone(mesh, 0.7) : mesh));
  disc(art, 23.5, 12, front, 6.6, CREAM.colour);
  disc(art, 23.5, 12, front, 5.4, LAMP_LIGHT, ART_EFFECT.glow);
  art.bar(23.5, 12, front, 26.5, 15, front, 1, rgb("#d83a2e")).box(23, 11, front, 2, 2, 2, INK);
  for (const x of [18, 26]) art.box(x, 3, front, 4, 2, 1, MUSTARD.colour);
  art.box(6, 20, 3, 2, 4, 3, METAL).box(18, 20, 3, 2, 4, 3, METAL).box(6, 23, 3, 14, 2, 3, tone(colour, 0.78));
  return art.bar(27, 19, 3, 31, 36, 3, 1, tone(METAL, 1.2)).box(30, 36, 2, 3, 3, 3, CORAL.colour);
}

const CUP_SAUCER = 1;
function teacup(colour: Rgb): ArtGrid {
  const art = new ArtGrid(8, 5 + CUP_SAUCER, 7).cylinder(3.5, 0, 3.5, 3.4, CUP_SAUCER, PAPER);
  art.cylinder(3.5, 1, 3.5, 1.8, 4, (_x, y) => (y === 3 ? colour : PAPER), 0, 2.6).cylinder(3.5, 4, 3.5, 1.6, 1, rgb("#c9813c"));
  return art.box(6, 2, 3, 1, 2, 1, PAPER);
}
/** Round-bellied pot with a spout to the left. */
export function teapot(colour: Rgb): ArtGrid {
  const art = new ArtGrid(18, 14, 11), light = tone(colour, 1.16);
  lathe(
    art, 9, 0, 5.5, [3, 4.3, 5, 5.4, 5.4, 5.2, 4.6, 3.8],
    (x, y, z) => (y === 4 ? (modulo(x + z, 3) ? CREAM.colour : colour) : x < 7 && y > 4 ? light : colour),
  );
  art.cylinder(9, 8, 5.5, 3, 1, light).cylinder(9, 9, 5.5, 2, 1, colour).box(8, 10, 5, 2, 2, 2, MUSTARD.colour);
  art.bar(4, 3, 5.5, 1, 8, 5.5, 2, colour).box(0, 8, 5, 2, 1, 2, light);
  return art.box(14, 2, 5, 3, 2, 2, colour).box(16, 3, 5, 2, 5, 2, colour).box(14, 7, 5, 3, 2, 2, colour);
}

const POT = [
  ".......yyy.......", "......yyyyy......", "....ccccccccc....", "s..ccccccccccc...", "ss.ccllccccccchhh",
  "sssclllccccccc..h", ".ssclllcccccccc.h", "..scllccccccccc.h", "...ccccccccccchhh", "...cccccccccccc..",
  "....cccccccccc...", ".....kkkkkkkk....",
];
/** The same kind of pot, big and in one bright colour, for a table top seen from afar. */
export function bigTeapot(colour: Rgb, standsAt: number): ArtGrid {
  const art = new ArtGrid(17, 17, 8), dark = tone(colour, 0.7);
  const palette = { c: colour, l: tone(colour, 1.6), s: dark, h: dark, k: dark, y: MUSTARD.colour };
  for (let z = 1; z < 6; z += 1) frontPicture(art, POT, palette, 0, 0, z, 0, standsAt);
  return art;
}

/** A wide bowl with three big round fruits, each with a leaf. */
export function fruitBowl(bowl: Rgb, fruit: Rgb): ArtGrid {
  const art = new ArtGrid(20, 13, 14), leaf = rgb("#3f9a4f");
  [5, 7, 8.4, 9.2, 9.6].forEach((r, y) => oval(art, 10, y, 7, r, r * 0.7, 1, y === 4 ? tone(bowl, 1.3) : bowl));
  for (const [x, y, z] of [[2, 4, 4], [11, 4, 4], [6, 6, 2]] as const) {
    art.softBox(x, y, z, 7, 6, 6, 2, (_x, _y, _z, u, v) => (u < 3 && v > 3 ? tone(fruit, 1.25) : fruit))
      .box(x + 3, y + 6, z + 2, 3, 1, 2, leaf);
  }
  return art;
}
export function teaSet(colour: Rgb): ArtGrid {
  const art = new ArtGrid(38, 24, 26);
  art.roundTop(0, 0, 0, 38, 2, 26, 4, wood(HONEY.colour, 6))
    .roundTop(2, 1, 2, 34, 1, 22, 3, tone(HONEY.colour, 0.84))
    .box(0, 1, 9, 2, 2, 8, WALNUT.colour)
    .box(36, 1, 9, 2, 2, 8, WALNUT.colour);
  art.add(teapot(colour), 4, 2, 3).add(teacup(colour), 24, 2, 3).add(teacup(colour), 17, 2, 16);
  steam(art, 11, 15, 8, 6); steam(art, 27, 8, 6); steam(art, 20, 8, 19);
  // A plate of round biscuits, one of them bitten.
  art.cylinder(9, 2, 19, 5, 1, PAPER);
  for (const [x, y, z] of [[6, 3, 17], [10, 3, 18], [7, 3, 21], [8, 4, 18]] as const) {
    art.box(x, y, z, 3, 1, 3, (_x, _y, _z, u, _v, t) => ((u + t) % 3 === 1 ? WALNUT.colour : OAK.colour));
  }
  return art.box(29, 2, 15, 5, 4, 5, (_x, _y, _z, u, v, t) => (v === 3 && u > 0 && u < 4 && t > 0 && t < 4 ? PAPER : colour))
    .box(30, 5, 16, 2, 2, 2, PAPER);
}

/** Wicker: broad straw that runs over and under. */
export const wicker = (straw: Rgb = HONEY.colour): ArtPaint => (x, y, z) => {
  const over = modulo(Math.floor((x + z) / 3) + Math.floor(y / 2), 2) === 0;
  return over ? tone(straw, 1.1) : tone(straw, 0.84);
};
/** A ball of wool: strands wound in three directions. */
export function woolBall(colour: Rgb, r = 4): ArtGrid {
  const n = r * 2, art = new ArtGrid(n, n, n);
  return art.ball(
    r, r, r, r, r, r,
    (x, y, z) =>
      (modulo(x + y * 2 - z, 4) === 0 ? tone(colour, 0.82) : modulo(x - y + z * 2, 5) === 0 ? tone(colour, 1.2) : colour),
  );
}
export function knittingBasket(colour: Rgb): ArtGrid {
  const art = new ArtGrid(28, 24, 24), [first, second] = accentsFor(colour), cx = 13, cz = 11;
  art.cylinder(cx, 0, cz, 9, 9, wicker(), 0, 11)
    .cylinder(cx, 9, cz, 11.4, 2, (x, _y, z) => tone(HONEY.colour, modulo(x + z, 4) < 2 ? 1.16 : 0.9))
    .cylinder(cx, 5, cz, 9.4, 6, null)
    .cylinder(cx, 4, cz, 9.6, 2, tone(HONEY.colour, 0.6));
  art.add(woolBall(colour, 5), 5, 6, 3)
    .add(woolBall(first), 15, 7, 4)
    .add(woolBall(second), 8, 6, 12)
    .add(woolBall(CREAM.colour, 3), 16, 8, 12);
  for (const [x, z, tipX, tipZ] of [[14, 10, 20, 5], [15, 9, 9, 4]] as const) {
    art.bar(x, 9, z, tipX, 21, tipZ, 1, BIRCHWOOD).box(tipX - 1, 21, tipZ - 1, 2, 2, 2, CORAL.colour);
  }
  // The scarf that is not finished yet hangs over the rim.
  const rows: ArtPaint = (_x, y, _z, u) =>
    (Math.floor(y / 3) % 2 ? (u % 3 === 0 ? tone(first, 0.84) : first) : u % 3 === 0 ? tone(CREAM.colour, 0.88) : CREAM.colour);
  art.box(18, 1, 20, 7, 10, 2, rows).box(18, 11, 13, 7, 1, 9, rows);
  return art.add(woolBall(first, 3), 0, 0, 18).bar(6, 0, 21, 12, 0, 22, 1, first);
}
const BIRCHWOOD = rgb("#f0d6a4");

/** A thick ring to sleep in, and its owner. */
function catBed(colour: Rgb): ArtGrid {
  const width = 34;
  const depth = 30;
  const height = 18;
  const art = new ArtGrid(width, height, depth);
  const cx = 17;
  const cz = 15;
  const [first] = accentsFor(colour);
  const ringHeight = 8;
  art.shape(0, 0, 0, width, ringHeight, depth, (u, v, t) => {
    const cut = roundedRim(v, ringHeight, 4);
    const r = Math.hypot((u + 0.5 - cx) / 17, (t + 0.5 - cz) / 15);
    const low = t > 22 && Math.abs(u - cx) < 8 && v > 4;
    return r <= 1 - cut / 16 && (r > 0.68 + cut / 16 || v < 3) && !low;
  }, (x, y, z) =>
    (Math.hypot((x + 0.5 - cx) / 17, (z + 0.5 - cz) / 15) < 0.68 ? tone(first, 1.1)
      : Math.abs(Math.sin(Math.atan2(z - cz, x - cx) * 6)) < 0.12 ? tone(colour, 0.84)
      : fabric(colour)(x, y, z, 0, 0, 0)));
  art.box(12, 1, 29, 10, 3, 1, (_x, _y, _z, u, v) => (v === 1 && u % 3 !== 1 ? WALNUT.colour : PAPER));
  return art.add(sleepingCat(rgb("#ffdfb2"), rgb("#b9744a")), 7, 3, 8);
}

/** Twin-bell alarm clock. */
export function alarmClock(colour: Rgb): ArtGrid {
  const art = new ArtGrid(16, 19, 8), c = 7.5;
  for (const x of [2, 11]) art.box(x, 0, 2, 3, 3, 3, BRASS).ball(x + 1.5, 15, 4, 3, 2.6, 3, BRASS);
  art.shape(0, 1, 1, 16, 15, 6, (u, v) => Math.hypot(u - c, v - 7) < 7.4, colour);
  art.shape(0, 1, 6, 16, 15, 2, (u, v) => Math.hypot(u - c, v - 7) < 6.4, (_x, _y, _z, u, v, t) => {
    const r = Math.hypot(u - c, v - 7);
    if (r > 5.3) return t ? tone(colour, 1.2) : colour;
    if ((Math.abs(u - c) < 1 && v >= 7 && v < 12) || (v > 6 && v < 9 && u > 7 && u < 12)) return INK;
    return r > 4.2 && (Math.abs(u - c) < 1 || Math.abs(v - 7) < 1) ? CORAL.colour : PAPER;
  });
  return art.box(7, 15, 3, 2, 3, 2, INK).box(5, 18, 3, 6, 1, 2, INK);
}

const BEAR_FACE = ["kk      kk", "kk      kk", "    nn    ", "   mnnm   ", "  mmmmmm  ", "   mmmm   "];
/** The bear that sits in every good chair: legs stretched forward, soles and belly in cream. */
export function teddyBear(fur: Rgb, bow: Rgb = CORAL.colour): ArtGrid {
  const art = new ArtGrid(24, 31, 16), pale = tone(rgb("#ffedcf"), 1.15), light = tone(fur, 1.2), dark = tone(fur, 0.9);
  art.softBox(6, 0, 2, 12, 14, 8, 3, tone(light, 1.1)).box(9, 2, 10, 6, 9, 1, pale).box(10, 1, 10, 4, 11, 1, pale)
    .softBox(10, 2, 0, 4, 4, 3, 1, pale);
  for (const x of [0, 17]) {
    art.softBox(x, 0, 5, 7, 7, 10, 2, fur).box(x + 1, 1, 15, 5, 5, 1, pale).box(x + 2, 0, 15, 3, 7, 1, pale);
    art.softBox(x === 0 ? 1 : 18, 5, 4, 5, 9, 6, 1, dark);
    art.softBox(x === 0 ? 2 : 16, 23, 4, 6, 8, 4, 2, (_x, _y, _z, u, v, t) => (t === 3 && u > 1 && u < 5 && v > 2 && v < 6
      ? rgb("#ffc2a8") : fur));
  }
  // The face is painted brighter than the top of the head, because upright sides lie in the shade.
  art.softBox(4, 13, 4, 16, 14, 7, 4, (_x, _y, _z, _u, _v, t) => (t > 4 ? tone(fur, 1.26) : tone(fur, 1.06)));
  frontPicture(art, BEAR_FACE, { k: INK, m: pale, n: INK }, 7, 15, 11);
  return art.box(7, 11, 11, 4, 4, 2, tone(bow, 1.2)).box(13, 11, 11, 4, 4, 2, tone(bow, 1.2))
    .box(11, 12, 11, 2, 2, 2, tone(bow, 0.8));
}

/** Painted wooden dolls that fit into each other. */
export function nestingDolls(colour: Rgb): ArtGrid {
  const art = new ArtGrid(38, 24, 14), [first, second] = accentsFor(colour), skin = rgb("#ffdcc0");
  const doll = (cx: number, cz: number, size: number, coat: Rgb) => {
    const radius = (q: number) =>
      size * (q < 0.5 ? 0.26 + Math.sin(q * 5) * 0.04 : 0.265 * Math.sqrt(Math.max(0.1, 1 - ((q - 0.68) / 0.36) ** 2)));
    lathe(art, cx, 0, cz, Array.from({ length: size }, (_, v) => radius(v / size)), (x, y, z) => {
      const q = y / size, side = Math.abs(x + 0.5 - cx) / size, front = z + 0.5 > cz;
      if (front && q > 0.55 && q < 0.88 && side < 0.17) {
        return q > 0.68 && q < 0.8 && side > 0.05 && side < 0.12 ? INK : q > 0.6 && q < 0.67 && side < 0.05 ? CORAL.colour : skin;
      }
      if (q > 0.52) return tone(coat, 0.84);
      if (front && Math.hypot(side, q - 0.28) < 0.15) return Math.hypot(side, q - 0.28) < 0.065 ? MUSTARD.colour : PAPER;
      return q < 0.08 ? tone(coat, 0.8) : coat;
    });
  };
  doll(7, 7, 24, colour);
  doll(20, 7, 19, first);
  doll(32, 7, 14, second);
  return art;
}

/** Record player: in front the record and its arm, behind it the horn, which opens like a large flower. */
export function gramophone(colour: Rgb): ArtGrid {
  const art = new ArtGrid(28, 48, 24), box = WALNUT.colour;
  art.box(1, 0, 3, 26, 2, 21, tone(box, 0.8)).box(2, 2, 4, 24, 7, 19,
    (_x, _y, _z, u, v, t) => (t === 18 && v > 1 && v < 5 && u > 2 && u < 21 ? tone(box, 1.3) : box))
    .box(1, 9, 3, 26, 1, 21, tone(box, 1.15));
  oval(oval(art, 12, 10, 14, 9.6, 8.6, 1, (x, _y, z) => (Math.floor(Math.hypot(x + 0.5 - 12, z + 0.5 - 14)) === 6
    ? tone(INK, 1.5) : INK)), 12, 10, 14, 3, 2.6, 1, CORAL.colour);
  art.box(23, 10, 6, 3, 3, 3, BRASS).bar(24, 13, 7, 24, 13, 15, 2, METAL).bar(24, 13, 15, 18, 12, 16, 2, METAL);
  art.bar(24, 11, 5, 25, 24, 4, 3, BRASS).bar(25, 24, 4, 16, 32, 3, 3, BRASS);
  // Each ring of the horn is higher than wide, so that its mouth looks round from above.
  const cx = 11.5, cy = 32, far = (u: number, v: number) => Math.hypot(u + 0.5 - cx, (v + 0.5 - cy) * 0.75);
  [5, 7.5, 10, 11.4].forEach((r, i) => art.shape(0, 0, 3 + i, 24, 48, 1, (u, v) => far(u, v) < r, (_x, _y, _z, u, v) => {
    if (i < 3) return tone(colour, 0.9);
    const petal = Math.floor((Math.atan2((v + 0.5 - cy) * 0.75, u + 0.5 - cx) / Math.PI + 1) * 6) % 2;
    return far(u, v) > 10 ? tone(BRASS, 1.2) : far(u, v) < 3 ? tone(colour, 0.45) : far(u, v) < 5.4
      ? tone(colour, petal ? 0.86 : 1) : tone(colour, petal ? 1.12 : 1.36);
  }));
  return art.box(26, 4, 12, 2, 1, 1, METAL).box(27, 4, 12, 1, 4, 2, BRASS);
}

/** A sailing ship that nobody knows how to get out again. */
export function shipInBottle(sail: Rgb): ArtGrid {
  const art = new ArtGrid(34, 17, 14), glass = rgb("#bfe6ea"), c = 7;
  for (const x of [5, 19]) art.box(x, 0, 2, 3, 3, 10, WALNUT.colour);
  art.box(5, 1, 6, 17, 1, 2, WALNUT.colour);
  /** Like the snow globe: the picture is laid around the glass, its rows run up along the curve. */
  const inside: ArtPaint = (x, y, z) => {
    const v = Math.atan2(y + 0.5 - 8.5, Math.abs(z + 0.5 - c)) * 6.5;
    if (v < -0.5) return modulo(x + Math.round(v), 5) < 2 ? tone(rgb("#4fa6d8"), 1.2) : rgb("#4fa6d8");
    if (v < 2) return x > 5 - v && x < 20 + v ? WALNUT.colour : tone(glass, 1.1);
    if (x === 9 || x === 16) return tone(WALNUT.colour, 0.9);
    if ((x > 9 && x < 20 - v) || (x > 16 && x < 25 - v)) return Math.floor(v) % 3 === 0 ? sail : PAPER;
    return x < 4 || x === 22 ? PAPER : glass;
  };
  rollInside(art, 1, 2, 24, 13, c, inside);
  return art.shape(25, 5, 4, 5, 7, 6, (_u, v, t) => Math.hypot(v - 3, t - 2.5) < 3.2, tone(glass, 0.92))
    .shape(30, 5, 4, 4, 6, 6, (_u, v, t) => Math.hypot(v - 3, t - 2.5) < 2.4, OAK.colour);
}
/** Lying bottle: a roll along x whose ends are rounded. */
function rollInside(art: ArtGrid, x: number, y: number, length: number, size: number, cz: number, paint: ArtPaint): void {
  art.shape(x, y, 0, length, size, size + 1, (u, v, t) => {
    const end = Math.min(u, length - 1 - u), cut = end === 0 ? 1.8 : end === 1 ? 0.7 : 0;
    return Math.hypot(v + 0.5 - size / 2, t + 0.5 - cz) <= size / 2 - cut;
  }, paint);
}

/** Two bulbs of glass between two slim plates; the sand is still running. */
export function hourglass(sand: Rgb): ArtGrid {
  const art = new ArtGrid(17, 32, 7), cx = 8.5, cz = 3.5, glass = rgb("#dff6f8"), frame = HONEY.colour, half = 13;
  for (const y of [0, 29]) art.roundTop(0, y, 0, 17, 3, 7, 1, y ? tone(frame, 1.1) : frame);
  for (const x of [1, 14]) art.box(x, 3, 2, 2, 26, 3, tone(WALNUT.colour, 1.1));
  for (let v = 0; v < half * 2; v += 1) {
    const fromNeck = Math.min(5.2, 1.2 + Math.abs(v + 0.5 - half) * 0.62), end = Math.min(v, half * 2 - 1 - v) === 0 ? 0.8 : 0;
    const sandy = v < 7 || (v > half && v < half + 5);
    oval(art, cx, 3 + v, cz, fromNeck - end, (fromNeck - end) * 0.6, 1, (x) =>
      (sandy || (v < half + 1 && x === 8) ? (x < 7 ? tone(sand, 1.4) : tone(sand, 1.2)) : x < 7 ? rgb("#ffffff")
        : tone(glass, 1.15)));
  }
  return art;
}

/** Old camera: a silver top, a coloured body and one large round lens. */
export function camera(colour: Rgb): ArtGrid {
  const art = new ArtGrid(24, 21, 14), silver = rgb("#dfe3ee");
  art.softBox(0, 0, 1, 24, 16, 7, 1, (_x, _y, _z, _u, v) => (v > 11 ? silver : v < 2 ? tone(silver, 0.9) : tone(colour, 1.16)))
    .box(8, 16, 2, 8, 3, 5, silver).box(2, 16, 3, 4, 2, 4, rgb("#ff6a55")).box(18, 16, 3, 4, 1, 4, tone(INK, 1.2))
    .box(18, 11, 8, 4, 3, 1, rgb("#fff3b0")).box(10, 16, 6, 4, 2, 1, rgb("#8fd0ff"));
  // The lens is higher than wide, so that it looks round from above.
  const far = (u: number, v: number) => Math.hypot(u - 5.5, (v - 7) * 0.75);
  return art.shape(6, 1, 8, 12, 15, 3, (u, v, t) => far(u, v) < (t < 2 ? 5.9 : 5), (_x, _y, _z, u, v, t) => {
    if (t < 2) return t === 1 ? silver : tone(INK, 1.3);
    return far(u, v) > 3.6 ? tone(INK, 1.1) : Math.hypot(u - 4, (v - 9) * 0.75) < 1.4 ? PAPER : rgb("#5b86ea");
  });
}

export function piggyBank(colour: Rgb): ArtGrid {
  const art = new ArtGrid(22, 18, 14), dark = tone(colour, 0.84);
  for (const x of [5, 14]) for (const z of [2, 8]) art.box(x, 0, z, 3, 4, 3, dark);
  art.softBox(
    2, 2, 1, 18, 12, 11, 4,
    (x, y, z) =>
      (y === 13 && x > 8 && x < 14 && z > 5 && z < 8 ? INK
        : (x - 13) ** 2 + (y - 7) ** 2 < 5 && z > 10 ? tone(colour, 1.24)
        : colour),
  );
  // It looks toward the viewer over its shoulder.
  art.softBox(0, 4, 5, 10, 9, 8, 2, colour)
    .box(2, 5, 13, 5, 4, 1, dark)
    .box(3, 6, 13, 1, 2, 1, INK)
    .box(5, 6, 13, 1, 2, 1, INK)
    .box(1, 9, 12, 2, 2, 1, INK)
    .box(6, 9, 12, 2, 2, 1, INK);
  for (const x of [0, 7]) art.box(x, 12, 8, 3, 3, 2, dark);
  art.box(20, 7, 6, 2, 2, 2, dark).cylinder(12, 14, 6.5, 2.4, 1, null);
  return art.box(10, 14, 6, 4, 4, 1, (_x, _y, _z, u, v) => ((u === 0 || u === 3) && (v === 0 || v === 3) ? null : BRASS));
}

const LEAF_SIGN = ["    ggg", "  ggggg", " gggwgg", " ggwggg", " gwgggg", " wgggg ", "w      "];
const MIST = [[9, 21, 4], [11, 25, 5], [8, 29, 6], [11, 34, 4]] as const;
/** Scent machine: a round white pot with a green leaf on its belly, a band of light at the wooden foot and thick mist above. */
export function diffuser(colour: Rgb): ArtGrid {
  const art = new ArtGrid(24, 40, 18), cx = 12, cz = 8, shell = rgb("#fff6e6");
  oval(oval(art, cx, 0, cz, 10, 8, 3, tone(HONEY.colour, 0.9)), cx, 3, cz, 9.6, 7.8, 2, rgb("#ffd257"), ART_EFFECT.glow);
  oval(oval(oval(art, cx, 5, cz, 11.4, 8, 10, shell), cx, 15, cz, 10, 6.6, 1, shell), cx, 16, cz, 7.6, 5, 1, shell);
  oval(oval(art, cx, 17, cz, 5, 3.6, 3, colour), cx, 19, cz, 3, 2, 1, INK);
  frontPicture(art, LEAF_SIGN, { g: rgb("#3f9a4f"), w: rgb("#d9f2b0") }, 8, 5, 15);
  for (const [x, y, size] of MIST) art.softBox(x, y + 2, 7, size, 3, 2, 1, PAPER, ART_EFFECT.steam);
  return art;
}

// ---------- the library entries

const FLOWER_COLOURS = [
  {
    id: "red",
    name: { en: "red", th: "แดง" },
    swatch: rgb("#e5574f"),
  }, { id: "pink", name: { en: "pink", th: "ชมพู" }, swatch: rgb("#f58fb0") },
  {
    id: "yellow",
    name: { en: "yellow", th: "เหลือง" },
    swatch: rgb("#f7c843"),
  }, { id: "white", name: { en: "white", th: "ขาว" }, swatch: rgb("#fff6ea") },
  {
    id: "purple",
    name: { en: "purple", th: "ม่วง" },
    swatch: rgb("#a274d6"),
  }, { id: "orange", name: { en: "orange", th: "ส้ม" }, swatch: rgb("#f79a4b") },
] as const satisfies readonly ArtFinish[];
const FURS = [
  {
    id: "brown",
    name: { en: "brown", th: "น้ำตาล" },
    swatch: rgb("#b67a48"),
  }, { id: "honey", name: { en: "honey", th: "น้ำผึ้ง" }, swatch: rgb("#e2aa5c") },
  {
    id: "cream",
    name: { en: "cream", th: "ครีม" },
    swatch: rgb("#f0dcb8"),
  }, { id: "pink", name: { en: "pink", th: "ชมพู" }, swatch: rgb("#f0a0b4") },
] as const satisfies readonly ArtFinish[];
const LIBRARIES = [
  {
    id: "warm",
    name: { en: "warm colours", th: "โทนอุ่น" },
    swatch: CORAL.colour,
    covers: [MUSTARD.colour, WALNUT.colour, CREAM.colour, ROSE.colour, CORAL.colour],
  },
  {
    id: "cool",
    name: { en: "cool colours", th: "โทนเย็น" },
    swatch: TEAL.colour,
    covers: [NAVY.colour, CREAM.colour, PLUM.colour, MOSS.colour, TEAL.colour],
  },
  {
    id: "mixed",
    name: { en: "mixed colours", th: "หลากสี" },
    swatch: MUSTARD.colour,
    covers: [TEAL.colour, CORAL.colour, CREAM.colour, NAVY.colour, MUSTARD.colour],
  },
] as const satisfies readonly (ArtFinish & { covers: readonly Rgb[] })[];
const SOFT_GLAZES = [TEAL, CORAL, NAVY, CREAM, MUSTARD, ROSE] as const;

type SmallModel = Pick<ArtModelDef, "model" | "name" | "size" | "search">;
const keepsake = (def: SmallModel, build: () => ArtGrid): Omit<ArtModelDef, "asset" | "finish"> =>
  ({ ...def, category: "tabletop", small: true, build: () => trimmed(build()) });
const FLOWER_WORDS = ["flowers", "vase", "ดอกไม้", "แจกัน"] as const;

export const KEEPSAKE_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(
    FLOWER_COLOURS,
    ({ swatch }) =>
      keepsake(
        { model: "vase-tulips", name: { en: "Vase of tulips", th: "แจกันดอกทิวลิป" }, search: FLOWER_WORDS, size: [14, 29, 11] },
        () => tulips(swatch),
      ),
  ),
  ...inFinishes(
    SOFT_GLAZES,
    ({ colour }) =>
      keepsake(
        {
          model: "vase-sunflowers",
          name: { en: "Jug of sunflowers", th: "เหยือกดอกทานตะวัน" },
          search: FLOWER_WORDS,
          size: [27, 41, 10],
        },
        () => sunflowers(colour),
      ),
  ),
  ...inFinishes(
    SOFT_GLAZES,
    ({ colour }) =>
      keepsake(
        {
          model: "vase-dried-grass",
          name: { en: "Vase of dried grass", th: "แจกันหญ้าแห้ง" },
          search: FLOWER_WORDS,
          size: [25, 43, 9],
        },
        () => driedGrass(colour),
      ),
  ),
  ...inFinishes(
    SOFT_GLAZES,
    ({ colour }) =>
      keepsake(
        {
          model: "vase-blossom",
          name: { en: "Vase with a blossom branch", th: "แจกันกิ่งซากุระ" },
          search: FLOWER_WORDS,
          size: [27, 48, 12],
        },
        () => blossomBranch(colour),
      ),
  ),
  ...inFinishes(
    [CORAL, TEAL, MUSTARD, PLUM],
    ({ colour }) =>
      keepsake(
        {
          model: "vase-daisy-jar",
          name: { en: "Daisies in a jar", th: "ดอกเดซี่ในขวดโหล" },
          search: FLOWER_WORDS,
          size: [24, 33, 10],
        },
        () => daisyJar(colour),
      ),
  ),
  ...inFinishes(
    LIBRARIES,
    ({ covers }) =>
      keepsake(
        {
          model: "book-stack",
          name: { en: "Stack of books with glasses", th: "กองหนังสือกับแว่นตา" },
          search: ["books", "reading", "หนังสือ", "อ่าน"],
          size: [23, 21, 13],
        },
        () => tallBookPile(covers),
      ),
  ),
  ...inFinishes(
    [CORAL, TEAL, NAVY, PLUM],
    ({ colour }) =>
      keepsake(
        {
          model: "book-open",
          name: { en: "Open book", th: "หนังสือที่เปิดอยู่" },
          search: ["reading", "อ่าน"],
          size: [20, 3, 14],
        },
        () => openBook(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      keepsake(
        {
          model: "photo-frame-cat",
          name: { en: "Picture of a cat", th: "กรอบรูปแมว" },
          search: ["photo", "frame", "รูปถ่าย"],
          size: [18, 23, 6],
        },
        () => photoFrame(colour, PET),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      keepsake(
        {
          model: "photo-frame-hills",
          name: { en: "Picture of green hills", th: "กรอบรูปเนินเขา" },
          search: ["photo", "frame", "รูปถ่าย"],
          size: [18, 23, 6],
        },
        () => photoFrame(colour, HILLS),
      ),
  ),
  ...inFinishes(
    [WALNUT, HONEY, CORAL, TEAL],
    ({ colour }) =>
      keepsake(
        {
          model: "snow-globe",
          name: { en: "Snow globe", th: "ลูกแก้วหิมะ" },
          search: ["winter", "house", "หิมะ"],
          size: [20, 24, 14],
        },
        () => snowGlobe(colour),
      ),
  ),
  ...inFinishes(
    [TEAL, ROSE, PLUM, NAVY],
    ({ colour }) =>
      keepsake(
        {
          model: "music-box",
          name: { en: "Music box with a dancer", th: "กล่องดนตรีนักเต้น" },
          search: ["music", "ballerina", "ดนตรี"],
          size: [35, 33, 20],
        },
        () => musicBox(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      keepsake(
        { model: "radio", name: { en: "Old radio", th: "วิทยุเก่า" }, search: ["music", "retro", "ดนตรี"], size: [33, 39, 11] },
        () => radio(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      keepsake(
        {
          model: "tea-set",
          name: { en: "Tea set with biscuits", th: "ชุดน้ำชากับคุกกี้" },
          search: ["teapot", "cup", "กาน้ำชา", "ถ้วยชา"],
          size: [38, 20, 26],
        },
        () => teaSet(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      keepsake(
        {
          model: "knitting-basket",
          name: { en: "Knitting basket", th: "ตะกร้าไหมพรม" },
          search: ["wool", "yarn", "ถักนิตติ้ง"],
          size: [25, 23, 24],
        },
        () => knittingBasket(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      keepsake(
        {
          model: "alarm-clock",
          name: { en: "Alarm clock", th: "นาฬิกาปลุก" },
          search: ["time", "bell", "เวลา"],
          size: [14, 19, 7],
        },
        () => alarmClock(colour),
      ),
  ),
  ...inFinishes(
    FURS,
    ({ swatch }) =>
      keepsake(
        {
          model: "teddy-bear",
          name: { en: "Teddy bear", th: "ตุ๊กตาหมี" },
          search: ["toy", "plush", "ตุ๊กตา"],
          size: [24, 31, 16],
        },
        () => teddyBear(swatch),
      ),
  ),
  ...inFinishes(
    [CORAL, TEAL, PLUM, NAVY],
    ({ colour }) =>
      keepsake(
        {
          model: "nesting-dolls",
          name: { en: "Nesting dolls", th: "ตุ๊กตาซ้อน" },
          search: ["wooden", "ไม้", "ตุ๊กตา"],
          size: [36, 24, 14],
        },
        () => nestingDolls(colour),
      ),
  ),
  ...inFinishes(
    [CORAL, TEAL, PLUM, ROSE, MUSTARD],
    ({ colour }) =>
      keepsake(
        {
          model: "gramophone",
          name: { en: "Gramophone", th: "เครื่องเล่นแผ่นเสียงปากแตร" },
          search: ["music", "record", "แผ่นเสียง"],
          size: [28, 47, 22],
        },
        () => gramophone(colour),
      ),
  ),
  ...inFinishes(
    [CORAL, NAVY, MUSTARD],
    ({ colour }) =>
      keepsake(
        {
          model: "ship-in-bottle",
          name: { en: "Ship in a bottle", th: "เรือในขวดแก้ว" },
          search: ["sail", "sea", "เรือใบ", "ทะเล"],
          size: [33, 15, 14],
        },
        () => shipInBottle(colour),
      ),
  ),
  ...inFinishes(
    [CORAL, TEAL, MUSTARD, ROSE],
    ({ colour }) =>
      keepsake(
        {
          model: "hourglass",
          name: { en: "Hourglass", th: "นาฬิกาทราย" },
          search: ["time", "sand", "เวลา", "ทราย"],
          size: [17, 32, 7],
        },
        () => hourglass(colour),
      ),
  ),
  ...inFinishes(
    [WALNUT, TEAL, CORAL, NAVY],
    ({ colour }) =>
      keepsake(
        { model: "camera", name: { en: "Old camera", th: "กล้องถ่ายรูปเก่า" }, search: ["photo", "ถ่ายรูป"], size: [24, 19, 10] },
        () => camera(colour),
      ),
  ),
  ...inFinishes(
    [ROSE, TEAL, MUSTARD, PLUM],
    ({ colour }) =>
      keepsake(
        {
          model: "piggy-bank",
          name: { en: "Piggy bank", th: "กระปุกออมสินหมู" },
          search: ["money", "coin", "เงิน", "ออมเงิน"],
          size: [22, 18, 13],
        },
        () => piggyBank(colour),
      ),
  ),
  ...inFinishes(
    [TEAL, ROSE, PLUM, CREAM],
    ({ colour }) =>
      keepsake(
        {
          model: "scent-diffuser",
          name: { en: "Scent diffuser", th: "เครื่องพ่นกลิ่นหอม" },
          search: ["aroma", "mist", "อโรมา"],
          size: [22, 39, 16],
        },
        () => diffuser(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      ({
        model: "cat-bed",
        category: "home",
        name: { en: "Cat bed with a sleeping cat", th: "ที่นอนแมวกับแมวหลับ" },
        search: ["cat", "pet", "แมว", "สัตว์เลี้ยง"],
        size: [34, 16, 30],
        solid: true,
        build: () => trimmed(catBed(colour)),
      }),
  ),
];
