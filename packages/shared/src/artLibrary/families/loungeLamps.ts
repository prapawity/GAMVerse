import { ART_EFFECT, ArtGrid } from "../../voxelArt/artGrid.js";
import { mixRgb, type Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, DARKWOOD, FABRICS, HONEY, INK, LAMP_LIGHT, METAL, MOSS, MUSTARD, NAVY, OAK, PAPER, PLUM, ROSE, TEAL,
  WALNUT, WOODS, rgb, tone,
} from "../materials.js";
import { modulo, trimmed, type Surface } from "./loungeParts.js";
import { oval, shownRow } from "./workParts.js";

// Lamps. Lit cloth and paper keeps its own colour in the dark, so every shade is painted with the light inside it.

const GLOW = ART_EFFECT.glow;
const BRASS = rgb("#f0c25a");
const WARM = { radiusM: 2.2, colour: LAMP_LIGHT };
const SMALL_WARM = { radiusM: 1.2, colour: LAMP_LIGHT };

type Oval = readonly [halfWidth: number, halfDepth: number];
const OPENING = rgb("#fff6cf");

/** Cloth with a bulb behind it: broad stripes of light, a little brighter low down, and a darker trim along both rims. */
function litCloth(colour: Rgb, cx: number, halfWidth: number, y0: number, h: number): Surface {
  return (x, y) => {
    const v = y - y0, side = (x + 0.5 - cx) / halfWidth;
    if (v === 0 || v === h - 1) return tone(colour, 0.84);
    const light = side < -0.45 ? 0.62 : side < 0.35 ? 0.5 : 0.34;
    return mixRgb(colour, LAMP_LIGHT, light + (v < h * 0.45 ? 0.12 : 0));
  };
}

/** Shade on an oval ground, so that its front is seen more than its roof. The light shines out of its upper opening. */
function ovalShade(art: ArtGrid, cx: number, y: number, cz: number, low: Oval, high: Oval, h: number, paint: Surface): ArtGrid {
  for (let v = 0; v < h; v += 1) {
    const k = v / (h - 1), rx = low[0] + (high[0] - low[0]) * k, rz = low[1] + (high[1] - low[1]) * k;
    oval(art, cx, y + v, cz, rx, rz, 1, paint, GLOW);
  }
  return oval(art, cx, y + h - 1, cz, high[0] - 1.3, high[1] - 1.3, 1, OPENING, GLOW);
}

/** The classic: a cloth shade on a turned wooden pole, with a chain to pull. */
function coneLamp(colour: Rgb): ArtGrid {
  const art = new ArtGrid(26, 62, 21), cx = 13, cz = 10, pole = WALNUT.colour;
  oval(oval(art, cx, 0, cz + 1, 8, 6, 2, pole), cx, 2, cz + 1, 5, 3.6, 1, tone(pole, 1.2));
  art.box(cx - 1, 3, cz, 3, 41, 3, (x) => (x === cx - 1 ? tone(pole, 1.2) : pole))
    .box(cx - 2, 14, cz - 1, 5, 3, 5, tone(pole, 1.15));
  for (const y of [18, 32]) art.box(cx - 1, y, cz, 3, 2, 3, BRASS);
  ovalShade(art, cx, 43, cz, [12.4, 9.8], [7.2, 5.6], 18, litCloth(colour, cx, 12.8, 43, 18));
  return art.box(19, 32, 16, 1, 11, 1, BRASS).box(18, 30, 15, 3, 3, 3, BRASS);
}

/** A long bow of steel over the sofa table, held by a block of marble. */
function arcLamp(colour: Rgb): ArtGrid {
  const w = 58, cx = 45, cz = 11, art = new ArtGrid(w, 72, 22), bow: [number, number][] = [];
  art.roundTop(0, 0, 2, 16, 7, 16, 2, (x, y, z) => (modulo(x + y * 2 + z, 16) < 1 ? tone(METAL, 1.1) : PAPER))
    .box(6, 7, cz - 2, 5, 2, 5, BRASS);
  for (let i = 0; i <= 10; i += 1) { const a = Math.PI * (1 - i / 10);
    bow.push([27 + Math.cos(a) * 18.5, 46 + Math.sin(a) * 24]); }
  art.bar(8, 8, cz, 8, 46, cz, 2, METAL);
  bow.slice(1).forEach(([x, y], i) => art.bar(bow[i]![0], bow[i]![1], cz, x, y, cz, 2, METAL));
  // The dome: coloured outside, a bright rim of light below.
  const h = 12, dome: Surface = (x, y) => (y < 35 ? tone(colour, 0.7)
    : tone(colour, x < cx - 5 ? 1.12 : x < cx + 5 ? 0.98 : 0.86));
  for (let v = 0; v < h; v += 1) {
    const k = Math.sqrt(1 - (v / (h + 1)) ** 2.6);
    oval(art, cx, 33 + v, cz, 12.4 * k, 10 * k, 1, dome, GLOW);
  }
  oval(art, cx, 31, cz, 11.2, 9.2, 2, OPENING, GLOW);
  return art.box(cx - 2, 44, cz - 2, 4, 3, 4, BRASS);
}

/** One large round paper lantern on three long thin legs. */
function paperLamp(colour: Rgb): ArtGrid {
  const art = new ArtGrid(28, 52, 24), cx = 14, cz = 11, low = 24, h = 24, leg = WALNUT.colour,
    paper = mixRgb(colour, LAMP_LIGHT, 0.5);
  for (const [x, z] of [[4, 18], [24, 18], [14, 4]] as const) art.bar(cx, 27, cz, x, 0, z, 2, leg);
  oval(art, cx, 22, cz, 6, 4.4, 3, HONEY.colour);
  for (let v = 0; v < h; v += 1) {
    const k = Math.sqrt(1 - (((v + 0.5) / h - 0.5) * 1.84) ** 2);
    oval(art, cx, low + v, cz, 13 * k, 10.4 * k, 1, (x) => {
      if (v % 5 === 2) return mixRgb(tone(colour, 0.92), LAMP_LIGHT, 0.2);
      return x < cx - 5 ? mixRgb(paper, PAPER, 0.4) : x < cx + 6 ? paper : mixRgb(paper, colour, 0.35);
    }, GLOW);
  }
  return oval(oval(art, cx, low + h - 1, cz, 5.4, 4, 2, HONEY.colour), cx, low + h, cz, 3.8, 2.6, 1, OPENING, GLOW);
}

/** A drum of cloth on three legs of wood, like a camera stand. */
function tripodLamp(colour: Rgb): ArtGrid {
  const art = new ArtGrid(30, 62, 28), cx = 15, cz = 12, leg = OAK.colour;
  for (const [x, z] of [[2, 18], [27, 18], [15, 25]] as const) art.bar(cx, 40, cz, x, 1, z, 3, leg)
    .box(x - 1, 0, z - 1, 3, 2, 3, INK);
  oval(oval(art, cx, 38, cz, 4.4, 3.6, 3, INK), cx, 41, cz, 2, 2, 4, BRASS);
  const lit = litCloth(colour, cx, 13.6, 44, 17), trim = mixRgb(CREAM.colour, LAMP_LIGHT, 0.4);
  return ovalShade(art, cx, 44, cz, [13.4, 10.6], [11.8, 9], 17,
    (x, y, z, u, v, t) => (y === 46 || y === 58 ? trim : lit(x, y, z, u, v, t)));
}

/** Upright paper box with six big lit panes between thin bars; it lights up the board it stands on. */
function columnLamp(frame: Rgb): ArtGrid {
  const w = 26, h = 64, d = 22, art = new ArtGrid(w, h, d), dark = tone(frame, 0.72), left = 4, box = 18, back = 1, deep = 14;
  art.roundTop(0, 0, 0, w, 2, d, 3, dark);
  art.roundTop(2, 1, 1, w - 4, 1, d - 3, 3, (_x, _y, z) => (z > 17 ? mixRgb(frame, LAMP_LIGHT, 0.4) : LAMP_LIGHT), GLOW);
  art.box(left, 2, back, box, h - 4, deep, (_x, y) => (y > 14 && y < 46 ? rgb("#fff3c8") : rgb("#ffdc92")), GLOW);
  const bar = (x: number, y: number, z: number, wide: number, high: number, long: number) =>
    art.box(x, y, z, wide, high, long, dark);
  for (const x of [left - 1, left + box - 1]) for (const z of [back - 1, back + deep - 1]) bar(x, 2, z, 2, h - 2, 2);
  for (const y of [2, 21, 41, h - 3]) {
    for (const z of [back - 1, back + deep]) bar(left, y, z, box, 2, 1);
    for (const x of [left - 1, left + box]) bar(x, y, back, 1, 2, deep);
  }
  for (const z of [back - 1, back + deep]) bar(left + 8, 2, z, 2, h - 4, 1);
  return art.box(left, h - 2, back, box, 1, deep, rgb("#fff3c8"), GLOW);
}

/** Bedside lamp: linen shade with a coloured hem on a glazed, painted foot. */
function ceramicLamp(colour: Rgb): ArtGrid {
  const art = new ArtGrid(18, 32, 16), cx = 9, cz = 8;
  const glaze: Surface = (x, y) =>
    (y < 1 ? tone(colour, 0.76) : y > 5 && y < 9 ? (y === 7 && modulo(x, 4) < 2 ? tone(colour, 0.9) : PAPER) : x < 7
      ? tone(colour, 1.2) : colour);
  const foot = [4.6, 5.2, 5.8, 6.2, 6.4, 6.5, 6.5, 6.4, 6.2, 5.8, 5.2, 4.4, 3.4, 2.6, 2.2, 2.2, 2.2];
  foot.forEach((r, y) => oval(art, cx, y, cz + 1.5, r, r * 0.8, 1, glaze));
  const linen = litCloth(CREAM.colour, cx, 9, 17, 13), hem = mixRgb(colour, LAMP_LIGHT, 0.1);
  return ovalShade(art, cx, 17, cz, [8.6, 6.8], [5.8, 4.6], 13,
    (x, y, z, u, v, t) => (y === 17 || y === 18 || y === 29 ? hem : linen(x, y, z, u, v, t)))
    .box(cx - 1, 29, cz - 1, 2, 2, 2, BRASS);
}

/** A mushroom from the forest that somebody plugged in: a thick pale stem under a flat spotted cap. */
function mushroomLamp(colour: Rgb): ArtGrid {
  const art = new ArtGrid(26, 24, 20), cx = 13, cz = 8.5, stemZ = 11.5;
  const stem: Surface = (x) => (x < cx - 2 ? rgb("#fff8e2") : x < cx + 3 ? rgb("#ffefc8") : rgb("#f2d29a"));
  [6.6, 6.2, 5.6, 5.2, 4.8, 4.6, 4.6, 4.6, 4.6, 4.8, 5, 5.2, 5.4,
    5.6].forEach((r, y) => oval(art, cx, y, stemZ, r, r * 0.8, 1, stem, GLOW));
  const cap: Surface = (x) => (x < cx - 5 ? mixRgb(colour, LAMP_LIGHT, 0.34) : x < cx + 6 ? mixRgb(colour, LAMP_LIGHT, 0.12)
    : tone(colour, 0.92));
  oval(art, cx, 13, cz, 11.6, 7.4, 1, rgb("#ffdf9e"), GLOW);
  [12.8, 12.8, 12.4, 11.6, 10.4, 8.6, 6].forEach((r, v) => oval(art, cx, 14 + v, cz, r, r * 0.66, 1, cap, GLOW));
  // Each spot is painted through the cap from above, so it lies on the curve.
  const spots = [[13, 8, 3], [5, 9.5, 2.1], [21, 9.5, 2.1], [9.5, 14, 1.8], [17.5, 13.6, 2.1], [8.5, 3.6, 1.7],
    [18, 4, 1.8]] as const;
  for (let y = 15; y < 21; y += 1) for (const [x, z, r] of spots) {
    for (let a = Math.floor(x - r); a <= x + r; a += 1) for (let b = Math.floor(z - r); b <= z + r; b += 1) {
      if (Math.hypot(a + 0.5 - x, b + 0.5 - z) <= r && art.at(a, y, b)) art.set(a, y, b, rgb("#fff8e8"), GLOW);
    }
  }
  for (const [x, h] of [[4, 4], [6, 6], [19, 5], [21, 3]] as const) art.box(x, 0, 15, 2, h, 2, x === 6 || x === 19 ? MOSS.colour
    : tone(MOSS.colour, 0.8));
  return art;
}

/** The moon in a wooden cradle. It is flatter than a ball, because the view from above stretches round things. */
function moonLamp(stand: Rgb): ArtGrid {
  const art = new ArtGrid(26, 28, 20), cx = 13, cy = 18, cz = 8, light = tone(stand, 1.2);
  const craters = [[8, 4, 3], [17, 1, 2.2], [12, -5, 2.4], [18, -5, 1.4]] as const;
  art.ball(cx, cy, cz, 10.4, 9, 7.6, (x, y, z) => {
    // `up` counts the rows of the picture from the middle of the moon.
    const up = (y + 0.5 - cy) * 0.75 - (z + 0.5 - cz), side = x + 0.5 - cx;
    if (craters.some(([a, b, r]) => Math.hypot(x + 0.5 - a, up - b) < r)) return rgb("#eec878");
    return Math.hypot(side + 4, up - 3) > 10.4 ? rgb("#f3d58c") : Math.hypot(side + 4, up - 3) < 6 ? rgb("#fffbe4")
      : rgb("#ffefb8");
  }, GLOW);
  oval(oval(art, cx, 0, cz + 4, 8, 4.6, 2, stand), cx, 2, cz + 2, 2.4, 2.4, 9, stand);
  for (const side of [-1, 1]) art.bar(cx, 6, cz + 3, cx + side * 7, 9, cz + 3, 2, light)
    .bar(cx + side * 7, 9, cz + 3, cx + side * 10.5, 14, cz + 2, 2, light);
  return art;
}

/** Shade of big glass panes in lead that shine from inside, on a high bronze foot with a chain to pull. */
function stainedGlassLamp(colour: Rgb): ArtGrid {
  const art = new ArtGrid(32, 42, 20), cx = 16, cz = 9, bronze = rgb("#a8743f"), lead = rgb("#6b4630"), shadeY = 24;
  oval(oval(art, cx, 0, cz + 3, 9, 6, 2, tone(bronze, 0.8)), cx, 2, cz + 3, 6, 4, 2, tone(bronze, 1.2));
  art.box(cx - 2, 4, cz + 1, 4, 21, 4, (x) => (x === cx - 2 ? tone(bronze, 1.4) : bronze));
  art.box(cx + 7, 12, cz + 5, 1, 14, 1, BRASS).box(cx + 6, 9, cz + 4, 3, 4, 3, BRASS);
  oval(art, cx, shadeY - 1, cz, 13.4, 7.8, 1, LAMP_LIGHT, GLOW);
  const pane = tone(colour, 1.25), amber = rgb("#ffc64f"), petal = rgb("#ff7d5c");
  const glass: Surface = (x, y) => {
    const v = y - shadeY, field = Math.floor(x / 6), u = modulo(x, 6);
    if (u === 5 || v === 4 || v === 12) return lead;
    if (v < 4) return field % 2 ? amber : petal;
    const lit = v < 12 && u > 0 && u < 4 && v > 5 && v < 10;
    return field % 2 ? (lit ? tone(colour, 1.7) : pane) : mixRgb(amber, LAMP_LIGHT, lit ? 0.6 : 0);
  };
  [15, 15, 14.8, 14.6, 14.2, 13.8, 13.2, 12.4, 11.6, 10.6, 9.4, 8, 6.4, 4.6]
    .forEach((r, v) => oval(art, cx, shadeY + v, cz, r, r * 0.6, 1, glass, GLOW));
  return oval(art, cx, shadeY + 14, cz, 2.6, 2, 3, bronze);
}

/** Five round paper lanterns on a line between two bamboo posts. */
function lanternString(first: Rgb): ArtGrid {
  const w = 92, h = 66, depth = 14, cz = 7, art = new ArtGrid(w, h, depth), cane = HONEY.colour, cord = tone(WALNUT.colour, 0.9);
  const colours = [first, MUSTARD.colour, TEAL.colour, ROSE.colour,
    PLUM.colour].map((c, i, all) => (i && c === first ? CORAL.colour : all[i]!));
  for (const x of [5, w - 8]) {
    oval(art, x + 1.5, 0, cz, 5.5, 4.4, 4, WALNUT.colour);
    art.box(x, 4, cz - 1, 3, h - 4, 3, (_x, y) => (y % 12 === 0 ? tone(cane, 0.7) : y % 12 === 1 ? tone(cane, 1.2) : cane))
      .box(x, h - 2, cz - 1, 3, 2, 3, CORAL.colour);
  }
  const sag = (x: number) => h - 5 - Math.round(7 * (1 - ((x - w / 2) / (w / 2 - 6)) ** 2));
  for (let x = 7; x < w - 6; x += 1) art.box(x, sag(x), cz - 1, 1, 1, 1, cord);
  colours.forEach((tint, i) => paperLantern(art, 18 + i * 14, sag(18 + i * 14) - 2, cz, tint));
  return art;
}
/** Round lantern whose upper ring touches the height `top`, with a tassel below. */
function paperLantern(art: ArtGrid, cx: number, top: number, cz: number, tint: Rgb): void {
  const tall = 15, low = top - tall, light = mixRgb(tint, LAMP_LIGHT, 0.36), bright = mixRgb(tint, LAMP_LIGHT, 0.6);
  for (let v = 0; v < tall; v += 1) {
    const k = Math.sqrt(1 - (((v + 0.5) / tall - 0.5) * 1.6) ** 2);
    oval(art, cx, low + v, cz, 6.4 * k, 4.6 * k, 1, (x) => (v % 5 === 2 ? tone(tint, 0.95) : x < cx - 2 ? bright : light), GLOW);
  }
  oval(oval(art, cx, top - 1, cz, 2.6, 2, 2, BRASS), cx, low - 1, cz, 2.6, 2, 1, BRASS);
  art.box(cx - 1, low - 7, cz - 1, 2, 6, 2, tone(tint, 0.86));
}

/** Three candles on a slice of wood, with a few leaves and berries. */
function candleSet(wax: Rgb): ArtGrid {
  const art = new ArtGrid(28, 24, 18), core = rgb("#efcf95");
  oval(art, 14, 0, 9, 13.6, 8.6, 2, (x, y, z) => (y === 0 || Math.hypot((x + 0.5 - 14) / 13.6, (z + 0.5 - 9) / 8.6) > 0.86
    ? WALNUT.colour : core));
  const candle = (x: number, z: number, h: number, tint: Rgb) => {
    art.softBox(x, 2, z, 6, h, 5, 1, (px, _y, _z, _u, v) => (v === h - 1 ? mixRgb(tint, LAMP_LIGHT, 0.65) : px < x + 2
      ? tone(tint, 1.14) : tint))
      .box(x + 4, h - 3, z + 4, 1, 4, 1, tone(tint, 1.24));
    art.box(x + 2, h + 2, z + 2, 2, 4, 2, rgb("#ffb13d"), GLOW).box(x + 2, h + 2, z + 3, 2, 2, 1, rgb("#fff0a0"), GLOW)
      .box(x + 2, h + 6, z + 2, 1, 1, 1, rgb("#ff8a3c"), GLOW);
  };
  candle(5, 4, 14, wax); candle(12, 3, 9, tone(wax, 1.12)); candle(18, 6, 5, tone(wax, 0.92));
  art.box(6, 2, 12, 5, 1, 3, MOSS.colour).box(8, 2, 14, 5, 1, 2, tone(MOSS.colour, 0.8));
  for (const [x, z] of [[5, 13], [11, 13], [13, 11]] as const) art.box(x, 2, z, 2, 2, 2, rgb("#e5574f"));
  return art;
}

/** Slow blobs of wax in a rocket of glass between a metal foot and cap. */
function lavaLamp(colour: Rgb, liquid: Rgb): ArtGrid {
  const art = new ArtGrid(16, 40, 13), cx = 8, cz = 6.5, metal: Surface = (x) => (x < 7 ? tone(METAL, 1.25) : METAL);
  [7.4, 7.4, 6.4, 6.4, 5.4, 5.4, 5.4, 5.8].forEach((r, y) => oval(art, cx, y, cz, r, r * 0.8, 1, metal));
  const blobs = [[8, 10, 4], [6, 19, 2.6], [10, 24, 2.2], [7.5, 29, 1.5]] as const, hot = mixRgb(colour, LAMP_LIGHT, 0.45);
  const wax: Surface = (x, y) => {
    const blob = blobs.find(([bx, by, r]) => Math.hypot(x + 0.5 - bx, (y + 0.5 - by) * 0.8) < r);
    if (blob) return y < 12 || x + 0.5 < blob[0] - blob[2] * 0.3 ? hot : colour;
    return x < 5 ? mixRgb(liquid, PAPER, 0.35) : liquid;
  };
  for (let v = 0; v < 24; v += 1) { const r = 6.4 - Math.max(0, v - 3) * 0.13;
    oval(art, cx, 8 + v, cz, r, r * 0.8, 1, wax, GLOW); }
  [4.2, 4.2, 3.4, 3.4, 2.4, 2.4].forEach((r, v) => oval(art, cx, 32 + v, cz, r, r * 0.8, 1, metal));
  return art;
}

/** Round lights of three sizes over dark grass: y is the light itself, a its glow. */
const FIREFLIES = [
  "...................", ".............aa....", "....aa......ayya...", "...ayya.....ayya...", "...ayya......aa....",
  "....aa.............", "........aaa........", ".......ayyya.......", ".......ayyya.......", ".......ayyya.......",
  "........aaa....a...", "...a..........aya..", "..aya..........a...", "...a...............", "..g...g...g..g...g.",
  "ggggggggggggggggggg",
];
const NIGHT = rgb("#1f3d63"), FIREFLY_COLOURS: Readonly<Record<string, Rgb>> =
  { y: rgb("#fff9c0"), a: rgb("#e3ad3a"), g: rgb("#2f7a5c") };
/** Fireflies, or a very good imitation, in a night-blue jar with a ribbon and a wooden lid. */
function fireflyJar(ribbon: Rgb): ArtGrid {
  const art = new ArtGrid(20, 32, 15), cx = 10, cz = 7, glassEdge = rgb("#bfe6f2");
  const scene: Surface = (x, y, z) => {
    const side = Math.abs(x + 0.5 - cx), isRim = side > 8.2 && Math.abs(z + 0.5 - cz) < 1;
    if (y === 0 || isRim) return glassEdge;
    // Rows are counted as the viewer sees them, so that the curve of the glass does not bend the lights.
    // At its two narrow sides the jar shows the same lights, counted along z there.
    const isEnd = side > 7, run = isEnd ? z + 3 : x, line = shownRow(y) + (isEnd ? Math.round(cx - side) : Math.min(13 - z, z));
    return FIREFLY_COLOURS[FIREFLIES[FIREFLIES.length - 1 - line]?.[run] ?? "."] ?? NIGHT;
  };
  for (let y = 0; y < 23; y += 1) {
    const r = y === 0 ? 8.4 : y > 21 ? 8 : 9.2;
    oval(art, cx, y, cz, r, r * 0.72, 1, scene, GLOW);
  }
  return oval(oval(art, cx, 23, cz, 8, 5.8, 3, ribbon), cx, 26, cz, 8.4, 6, 4, HONEY.colour);
}

const GLASS_LIGHT = rgb("#fffbe4"), GLASS_WARM = rgb("#ffeeb2"), GLASS_EDGE = rgb("#f3d182");
/** A shining bunny head on a dark lamp foot with a switch: warm glass like the moon lamp, only the ears are tinted. */
function bunnyLight(colour: Rgb): ArtGrid {
  const art = new ArtGrid(24, 38, 16), cx = 12, faceY = 14, foot = tone(WALNUT.colour, 0.72),
    blush = rgb("#ff9aa0");
  oval(oval(art, cx, 0, 8, 10, 6.6, 3, foot), cx, 3, 8, 6, 4, 2, tone(foot, 1.3));
  art.box(16, 1, 13, 3, 2, 2, MUSTARD.colour);
  const isEar = (x: number, y: number, thinner: number) => [6.8, 17.2].some((ear) =>
    ((x + 0.5 - ear) / (3.2 - thinner)) ** 2 + ((y + 0.5 - 27) / (10 - thinner * 1.6)) ** 2 <= 1);
  art.shape(0, 18, 5, 24, 20, 4, (u, v) => isEar(u, v + 18, 0),
    (x, y) => (isEar(x, y, 1.6) ? (colour === CREAM.colour ? blush : colour) : GLASS_EDGE), GLOW);
  art.shape(0, 4, 4, 24, 21, 7, (u, v) => Math.hypot((u + 0.5 - cx) / 10.6, (v + 4.5 - faceY) / 10) <= 1, (x, y) => {
    const out = Math.hypot((x + 1.5 - cx) / 10.6, (y - faceY) / 10);
    return out < 0.55 ? GLASS_LIGHT : out < 0.86 ? GLASS_WARM : GLASS_EDGE;
  }, GLOW);
  for (const x of [6, 16]) art.box(x, 14, 11, 2, 4, 1, INK);
  for (const x of [3, 17]) art.box(x, 10, 11, 4, 3, 1, blush, GLOW);
  return art.box(11, 12, 11, 2, 2, 1, blush, GLOW);
}

const LAVAS = [
  {
    id: "sunset",
    name: { en: "sunset", th: "พระอาทิตย์ตก" },
    swatch: rgb("#ff7a4d"),
    liquid: rgb("#8a4fc0"),
  }, { id: "ocean", name: { en: "ocean", th: "มหาสมุทร" }, swatch: rgb("#6fe6d8"), liquid: rgb("#3f62c8") },
  {
    id: "candy",
    name: { en: "candy", th: "ลูกกวาด" },
    swatch: rgb("#ff8fc4"),
    liquid: rgb("#6fc4f0"),
  }, { id: "lime", name: { en: "lime", th: "มะนาว" }, swatch: rgb("#d8f06a"), liquid: rgb("#2f9a78") },
] as const satisfies readonly (ArtFinish & { liquid: Rgb })[];
const SHADES = [MUSTARD, CREAM, CORAL, TEAL, ROSE, MOSS, PLUM, NAVY] as const;

const LAMP_WORDS = ["lamp", "light", "โคมไฟ", "ไฟ"] as const;
type LampModel = Pick<ArtModelDef, "model" | "name" | "size" | "light" | "solid" | "small"> & { words?: readonly string[] };
const lamp = ({ words = [], ...rest }: LampModel, build: () => ArtGrid): Omit<ArtModelDef, "asset" | "finish"> =>
  ({ category: "lighting", search: [...LAMP_WORDS, ...words], ...rest, build: () => trimmed(build()) });
const standing = (def: LampModel, build: () => ArtGrid) =>
  lamp({ solid: true, light: WARM, ...def, words: ["floor lamp", "โคมตั้งพื้น", ...(def.words ?? [])] }, build);
const onTable = (def: LampModel, build: () => ArtGrid) =>
  lamp({ small: true, light: SMALL_WARM, ...def, words: ["table lamp", "โคมตั้งโต๊ะ", ...(def.words ?? [])] }, build);

export const LAMP_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(
    SHADES,
    ({ colour }) =>
      standing(
        { model: "lamp-floor", name: { en: "Floor lamp", th: "โคมไฟตั้งพื้น" }, size: [24, 61, 20] },
        () => coneLamp(colour),
      ),
  ),
  ...inFinishes(
    SHADES,
    ({ colour }) =>
      standing(
        { model: "lamp-arc", name: { en: "Arc lamp", th: "โคมไฟโค้ง" }, words: ["bow", "โค้ง"], size: [57, 72, 20] },
        () => arcLamp(colour),
      ),
  ),
  ...inFinishes(
    [CREAM, ROSE, MUSTARD, TEAL],
    ({ colour }) =>
      standing(
        {
          model: "lamp-paper",
          name: { en: "Paper lantern lamp", th: "โคมไฟกระดาษ" },
          words: ["paper", "lantern", "กระดาษ"],
          size: [26, 49, 20],
        },
        () => paperLamp(colour),
      ),
  ),
  ...inFinishes(
    SHADES,
    ({ colour }) =>
      standing(
        { model: "lamp-tripod", name: { en: "Tripod lamp", th: "โคมไฟสามขา" }, words: ["tripod", "สามขา"], size: [28, 61, 26] },
        () => tripodLamp(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      standing(
        {
          model: "lamp-column",
          name: { en: "Paper column lamp", th: "โคมไฟเสาโชจิ" },
          words: ["japanese", "shoji", "ญี่ปุ่น"],
          size: [26, 64, 22],
        },
        () => columnLamp(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      onTable(
        {
          model: "lamp-table-ceramic",
          name: { en: "Ceramic table lamp", th: "โคมไฟเซรามิก" },
          words: ["bedside", "ข้างเตียง"],
          size: [18, 31, 14],
        },
        () => ceramicLamp(colour),
      ),
  ),
  ...inFinishes(
    [CORAL, TEAL, PLUM, MUSTARD, ROSE],
    ({ colour }) =>
      onTable(
        {
          model: "lamp-table-mushroom",
          name: { en: "Mushroom lamp", th: "โคมไฟเห็ด" },
          words: ["mushroom", "เห็ด"],
          size: [26, 21, 17],
        },
        () => mushroomLamp(colour),
      ),
  ),
  ...inFinishes(
    [WALNUT, OAK, DARKWOOD],
    ({ colour }) =>
      onTable(
        {
          model: "lamp-table-moon",
          name: { en: "Moon lamp", th: "โคมไฟพระจันทร์" },
          words: ["moon", "night", "พระจันทร์"],
          size: [23, 27, 17],
        },
        () => moonLamp(colour),
      ),
  ),
  ...inFinishes(
    [TEAL, CORAL, PLUM, NAVY, ROSE],
    ({ colour }) =>
      onTable(
        {
          model: "lamp-table-stained-glass",
          name: { en: "Stained glass lamp", th: "โคมไฟกระจกสี" },
          words: ["glass", "mosaic", "กระจกสี"],
          size: [30, 41, 18],
        },
        () => stainedGlassLamp(colour),
      ),
  ),
  ...inFinishes(
    [CORAL, NAVY, MOSS, CREAM],
    ({ colour }) =>
      standing(
        {
          model: "lantern-string",
          name: { en: "String of paper lanterns", th: "โคมกระดาษแขวนเรียงกัน" },
          words: ["festival", "party", "เทศกาล"],
          size: [90, 66, 10],
        },
        () => lanternString(colour),
      ),
  ),
  ...inFinishes(
    [CREAM, CORAL, TEAL, PLUM, MUSTARD],
    ({ colour }) =>
      onTable(
        {
          model: "candle-set",
          name: { en: "Candles on a wood slice", th: "ชุดเทียนบนแผ่นไม้" },
          words: ["candle", "เทียน"],
          size: [28, 21, 18],
        },
        () => candleSet(colour),
      ),
  ),
  ...inFinishes(
    LAVAS,
    ({ swatch, liquid }) =>
      onTable(
        {
          model: "lava-lamp",
          name: { en: "Lava lamp", th: "โคมไฟลาวา" },
          words: ["lava", "retro", "ลาวา"],
          size: [14, 38, 11],
          light: { radiusM: 1.2, colour: swatch },
        },
        () => lavaLamp(swatch, liquid),
      ),
  ),
  ...inFinishes(
    [CORAL, MUSTARD, ROSE, TEAL],
    ({ colour }) =>
      onTable(
        {
          model: "firefly-jar",
          name: { en: "Jar of fireflies", th: "โหลหิ่งห้อย" },
          words: ["fairy lights", "jar", "หิ่งห้อย", "ขวดโหล"],
          size: [18, 30, 14],
        },
        () => fireflyJar(colour),
      ),
  ),
  ...inFinishes(
    [ROSE, CREAM, TEAL, PLUM],
    ({ colour }) =>
      onTable(
        {
          model: "night-light-bunny",
          name: { en: "Bunny night light", th: "โคมไฟหัวเตียงรูปกระต่าย" },
          words: ["rabbit", "bunny", "กระต่าย", "ไฟกลางคืน"],
          size: [22, 37, 14],
        },
        () => bunnyLight(colour),
      ),
  ),
];
