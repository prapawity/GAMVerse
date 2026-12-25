import { hexRgb as rgb, mixRgb, toneRgb as tone, type Rgb } from "../voxelArt/artColour.js";
import { Clay, CUSHION, HARD, SOFT } from "./clay.js";
import type { Beak, EyeStyle, Muzzle, PetEyesLook } from "./petLook.js";

/** The box around a head, in cubes of the standing pet: half width, chin, top, back and front. */
export type HeadBox = { x: number; y: number; top: number; back: number; front: number };

export const INK = rgb("#2b1d33"), WHITE = rgb("#ffffff"), BLUSH = rgb("#ff6f7d"), TONGUE = rgb("#f0566f");

/** Rows from top to bottom. k ink, w shine of light, s the lighter bottom, o white of the eye, i its colour. */
const EYES: Record<EyeStyle, readonly string[]> = {
  big: ["kkk", "wkk", "wkk", "kkk", "kks"],
  tall: ["kkk", "wkk", "wkk", "kkk", "kkk", "kss"],
  small: ["wk", "wk", "kk", "ks"],
  bead: ["wk", "wk", "kk"],
  frog: ["ooooo", "owkko", "owkko", "okkko", "ooooo"],
  one: [".ooooo.", "oiiiiio", "oiwkkio", "oiwkkio", "oikkkio", "oiiiiio", ".ooooo."],
  hollow: ["kkkk", "kwkk", "kwkk", "kkkk", "kkkk", "kkkk"],
  glow: ["iii", "wii", "wii", "iii", "iii"],
  owl: [".iiii.", "iwkkii", "iwkkii", "ikkkii", "iikkii", ".iiii."],
};

/** What is seen of a single eye from the side. */
const ONE_EYE_ASIDE = ["oo.", "oio", "kio", "kio", "kio", "oio", "oo."];

type EyeCell = { x: number; y: number; z: number; row: number; column: number; under: Rgb };

/** Paints open eyes on the head and returns the lids: one clay for closed eyes and one for eyes that smile. */
export function paintEyes(head: Clay, box: HeadBox, look: PetEyesLook): { closed: Clay; happy: Clay } {
  const style = look.style ?? "big", aside = style === "one" && head.view === "side", rows = aside ? ONE_EYE_ASIDE : EYES[style], w = rows[0]!.length, h = rows.length, cells: EyeCell[] = [], [gap] = look.at, single = style === "one" && !aside, up = flatHeight(head, box, look, w, h);
  const add = (x: number, y: number, z: number | null, row: number, column: number) => { if (z !== null) { const under = head.at(x, y, z); if (under !== null) cells.push({ x, y, z, row, column, under }); } };
  for (let row = 0; row < h; row += 1) for (let column = 0; column < w; column += 1) {
    if (rows[row]![column] === ".") continue;
    const y = box.y + up + h - 1 - row;
    if (head.view === "side") {
      const front = head.deep(box.front) - 1 - (aside ? 1 : look.back ?? 3);
      for (const side of [-1, 1] as const) { const z = side < 0 ? front - w + 1 + column : front - column, x = head.sideOf(side, y, z); if (x !== null) add(x, y, z, row, column); }
    } else if (single) { const x = column - (w >> 1); add(x, y, head.frontOf(x, y), row, column); }
    else for (const x of [gap + column, -gap - w + column]) add(x, y, head.frontOf(x, y), row, column);
  }
  if (head.view !== "round") flatten(head, cells);
  if (look.rim !== false) socket(head, cells);
  const colour = look.colour ?? INK, glint = mixRgb(colour, WHITE, 0.5), light = mixRgb(colour, rgb("#c79bff"), 0.4), ink = style === "glow" ? colour : style === "one" || style === "frog" || style === "owl" ? INK : colour;
  const closed = new Clay(head.view), happy = new Clay(head.view), lash = style === "glow" ? tone(colour, 0.7) : INK, line = Math.max(1, Math.round(h * 0.55)), arc = Math.max(0, Math.round(h * 0.3));
  for (const { x, y, z, row, column, under } of cells) {
    const kind = rows[row]![column]!, lid = style === "frog" || style === "one" || style === "hollow" ? mixRgb(under, INK, 0.12) : under, edge = column === 0 || column === w - 1;
    head.put(x, y, z, kind === "k" ? ink : kind === "o" ? WHITE : kind === "w" ? (luma(under) > WHITE_FACE ? glint : WHITE) : kind === "i" ? (look.colour ?? tone(under, 0.8)) : light);
    closed.put(x, y, z, row === line || row === line + 1 ? lash : lid);
    happy.put(x, y, z, (edge ? row === arc + 1 || row === arc + 2 : row === arc || row === arc + 1) ? lash : lid);
  }
  return { closed, happy };
}

/**
 * In a picture one step into the depth is one step up, so an eye that follows the round of the cheek would slant like
 * an angry one. The face is made even there, with skin above the eye so that its upper edge stays level too.
 */
function flatten(head: Clay, cells: readonly EyeCell[]): void {
  const flank = head.view === "side", most = Math.max(...cells.map(({ x, z }) => (flank ? Math.abs(x + 0.5) : z)));
  for (const cell of cells) {
    if (flank) cell.x = cell.x < 0 ? -most - 0.5 : most - 0.5; else cell.z = most;
    if (cell.row === 0 && head.at(cell.x, cell.y + 1, cell.z) === null) head.put(cell.x, cell.y + 1, cell.z, cell.under);
  }
}

/** On a dark face the eyes would be lost, so they get a lighter rim. */
function socket(head: Clay, cells: readonly EyeCell[]): void {
  const middle = cells[cells.length >> 1];
  if (!middle || luma(middle.under) > DARK_FACE) return;
  const rim = mixRgb(middle.under, SOCKET, 0.36);
  for (const { x, y, z } of cells) for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    if (head.view === "side") { const side = x < 0 ? -1 : 1, out = head.sideOf(side, y + v, z + u); if (out !== null && Math.abs(out - x) < 2) head.put(out, y + v, z + u, rim); }
    else { const front = head.frontOf(x + u, y + v); if (front !== null && Math.abs(front - z) < 2) head.put(x + u, y + v, front, rim); }
  }
}
const luma = (c: Rgb) => (0.3 * (c >> 16) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255)) / 255;
/** On a white face a white shine would look like a notch in the eye. */
const WHITE_FACE = 0.86, DARK_FACE = 0.4, SOCKET = rgb("#ffd9b8");

/** The eyes sit where the face is still nearly upright: farther up, an eye that is painted level would stand out from the forehead. */
const MOST_BEND = 2, BESIDE = -99;
/** Seen from the side, eyes on stalks would be a tower: there they lie lower. */
export const STALKS_LOWER = 3;
function flatHeight(head: Clay, box: HeadBox, { at: [gap, wanted], style, back = 3 }: PetEyesLook, w: number, h: number): number {
  if (style === "frog") return head.view === "side" ? wanted - STALKS_LOWER : wanted;
  const outer = style === "one" ? 3 : gap + w - 1;
  const bend = (y: number) => (head.view === "side" ? head.sideOf(1, y, head.deep(box.front) - 1 - back) : head.frontOf(outer, y)) ?? BESIDE;
  let up = wanted;
  while (up > 2 && (bend(box.y + up + h) === BESIDE || bend(box.y + up + h - 1) < bend(box.y + up) - MOST_BEND)) up -= 1;
  return up;
}

export function paintCheeks(head: Clay, box: HeadBox, eyes: PetEyesLook, colour: Rgb): void {
  const w = EYES[eyes.style ?? "big"][0]!.length, up = Math.max(0, eyes.at[1] - 2), dot = (x: number, y: number, z: number | null) => { if (z === null) return; const under = head.at(x, y, z); if (under !== null) head.put(x, y, z, mixRgb(under, colour, 0.55)); };
  for (let v = 0; v < 2; v += 1) for (let u = 0; u < 2; u += 1) {
    const y = box.y + up + v;
    if (head.view === "side") for (const side of [-1, 1] as const) { const z = head.deep(box.front) - 1 - (eyes.back ?? 3) - w - u + 1, x = head.sideOf(side, y, z); if (x !== null) dot(x, y, z); }
    else for (const x of [eyes.at[0] + w - 1 + u, -eyes.at[0] - w - u]) dot(x, y, head.frontOf(x, y));
  }
}

/** Snout with nose, mouth, teeth and what else grows there. Returns the open mouth, if there is room for one. */
export function paintMuzzle(head: Clay, box: HeadBox, look: Muzzle): Clay | null {
  const [w, h, d] = look.size, half = w / 2, low = box.y + look.y, top = low + h, f = box.front, tip = f + d;
  if (look.trunk) {
    head.tube([[0, top - 1, f - 1, 2.6], [0, low + 1, f + 2.4, 2.3], [0, low - 4, f + 3.4, 1.9], [0, low - 6, f + 5.4, 1.6]], (t, _x, y) => (t > 0.94 ? tone(look.c, 0.8) : (y & 1) && t > 0.3 ? tone(look.c, 0.93) : look.c));
  } else head.solid([-half, low, f - 3], [half, top, tip], d > 3 ? CUSHION : SOFT + 0.6, look.c);
  const front = (x: number, y: number, c: Rgb) => { const z = head.frontOf(x, y); if (z !== null) head.put(x, y, z, c); };
  if (look.disc) head.solid([-half - 0.4, low, tip - 1.4], [half + 0.4, top + 0.4, tip + 0.6], SOFT, look.disc);
  if (look.nose) {
    const { w: nw, h: nh, c } = look.nose;
    head.solid([-nw / 2, top - nh, head.view === "front" ? f + d - 1 : tip - 1.4], [nw / 2, top + 0.4, tip + 0.6], HARD, c);
  }
  if (look.nostrils) for (let v = 0; v < 2; v += 1) for (const x of [1, -2]) front(x, low + Math.floor(h / 2) + v - 1, look.nostrils);
  const lip = look.mouth;
  if (lip && !look.trunk) { front(0, low + 1, lip); front(-1, low + 1, lip); if (w > 5) { front(1, low, lip); front(-2, low, lip); } }
  if (look.tusks) head.tubes(look.trunk ? [[4, low + 0.8, f, 0.9], [4.4, low, f + 3.4, 0.7]] : [[half - 0.4, low + 0.6, tip - 2.6, 0.9], [half + 1.4, low + 1.4, tip - 1.6, 0.9], [half + 1.6, low + 4.4, tip - 1.4, 0.6]], look.tusks);
  if (look.beard) head.tube([[0, low + 0.5, tip - 1.4, 1.7], [0, low - 4, tip - 1, 0.8]], look.beard);
  if (!lip || look.trunk) return null;
  const mouth = new Clay(head.view);
  for (const x of [-1, 0]) for (const [y, c] of [[low + 1, rgb("#7a2c44")], [low, TONGUE], [low - 1, TONGUE]] as const) { const z = head.frontOf(x, low + 1); if (z !== null) mouth.put(x, y, z, c); }
  return mouth;
}

export function paintBeak(head: Clay, box: HeadBox, { kind, y, c, tip = c, wattle }: Beak): void {
  // A thin beak that points at the viewer is only a dot: in the picture from the front it turns to one side.
  const f = box.front - 1, b = box.y + y, dark = tone(c, 0.84), aside = head.view === "front" ? 3 : 0;
  switch (kind) {
    case "cone": head.tube([[0, b + 1.6, f, 1.9, 1.9], [0, b + 1.2, f + 3, 0.8]], (t, _x, v) => (v < b + 1 ? dark : t > 0.75 ? tip : c)); break;
    case "flat": head.solid([-4.6, b, f - 1], [4.6, b + 3.4, f + 5], SOFT, (_p, q) => (q < -0.2 ? dark : c)); break;
    case "bill": head.tube([[0, b + 1.8, f, 2.2, 1.7], [0, b + 0.8, f + 4, 1.4, 0.9]], (t, _x, v) => (t > 0.86 ? tip : v < b + 1 ? dark : c)); break;
    case "hook": head.solid([-2, b, f - 1], [2, b + 5, f + 4], SOFT, (_p, q, r) => (r > 0.3 && q < 0.2 ? tip : c)).solid([-1, b - 2, f + 1.6], [1, b + 1, f + 4], HARD, tip); break;
    case "huge": head.tube([[0, b + 3, f, 2.6, 3], [0, b + 3, f + 5, 2.3, 2.8], [0, b + 1, f + 9, 1.5, 1.7]], (t, _x, v) => (t > 0.86 ? tip : v < b + 2 ? dark : c)); break;
    // The pouch hangs deepest at the throat.
    case "pouch": head.tube([[0, b - 0.6, f + 0.6, 3.4, 3.4], [0, b, f + 4, 2.8, 2.8], [0, b + 2, f + 8.4, 1.4, 1]], (_t, _x, v) => (v < b - 2 ? tone(tip, 0.88) : tip)).tube([[0, b + 3, f, 2.4, 1.2], [0, b + 2.8, f + 9.4, 1.5, 1]], (t) => (t > 0.9 ? tip : c)); break;
    case "needle": head.tube([[0, b + 2.6, f, 1.6], [aside, b + 0.2, f + 8, 0.7]], (t, x, v) => (t > 0.82 ? tip : t > 0.12 && (head.view === "side" ? v < b + 2.4 - t * 2.4 : x + 0.5 < aside * t) ? tone(c, 0.62) : c)); break;
    case "bent": head.tube([[0, b + 2.6, f, 1.9], [0, b + 2, f + 3.4, 1.7], [0, b - 1.6, f + 4.6, 1.1]], (t) => (t > 0.55 ? tip : c)); break;
  }
  if (wattle) head.pair([0.2, b - 3, f - 0.4], [2, b + 0.6, f + 1.4], CUSHION, wattle);
}
