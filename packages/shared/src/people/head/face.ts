import { hexRgb as rgb, mixRgb, toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import { ArtGrid } from "../../voxelArt/artGrid.js";
import { faceThings, type PersonLook } from "../personLook.js";
import { paintEyes } from "./eyes.js";
import { domeAt, emptyHead, HEAD_HEIGHT, headPlace, type HeadPlace, type HeadShape } from "./place.js";

const BLUSH = rgb("#ff6f7d"), MOUTH = rgb("#b8485c"), LIP = rgb("#8c3b4b"), TONGUE = rgb("#ff8f9f"), THROAT = rgb("#7a2c44");
/** An ear seen from its side, from the top: a light rim around a dark shell. */
const EAR = ["rrr", "rdr", "rdd", "rdm", "mmm", ".m."], EAR_LOW = 5;

/** Skulls of one shape are the same for everybody: which cubes of the grid belong to it. */
const skulls = new Map<string, Uint32Array>();
function skullCells({ nx, nz }: ArtGrid, at: HeadPlace): Uint32Array {
  const { left, bottom, back, middle, centre, width, depth } = at, key = `${width} ${depth} ${at.side}`, known = skulls.get(key), cells: number[] = [];
  if (known) return known;
  const fourth = (value: number) => value * value * value * value;
  for (let v = 0; v < HEAD_HEIGHT; v += 1) {
    const [domeX, domeZ] = domeAt(at, v + 0.5, HEAD_HEIGHT + 0.6), jaw = Math.max(0, 3 - v) * 0.6, halfW = (width / 2 - jaw) * domeX, halfD = (depth / 2) * domeZ;
    for (let z = back; z < back + depth; z += 1) for (let x = left; x < left + width; x += 1)
      if (fourth((x + 0.5 - middle) / halfW) + fourth((z + 0.5 - centre) / halfD) <= 1.02) cells.push(((bottom + v) * nz + z) * nx + x);
  }
  const out = Uint32Array.from(cells);
  skulls.set(key, out);
  return out;
}
/** Neck and skull with ears and a small nose, which only the profile shows. */
export function paintSkull(grid: ArtGrid, { skin }: Pick<PersonLook, "skin">, at: HeadPlace): void {
  const { bottom: b, back, front: f, middle: m, depth } = at, cell = new ArtGrid(1, 1, 1).set(0, 0, 0, skin).cells[0]!;
  for (const i of skullCells(grid, at)) grid.cells[i] = cell;
  grid.box(m - 3, b - 1, back + 2, 6, 2, Math.min(6, depth - 4), tone(skin, 0.88));
  paintEars(grid, skin, at);
  if (!at.flat) grid.box(m - 2, b + 4, f + 1, 4, 2, 1, at.side ? skin : tone(skin, 1.04));
}
function paintEars(grid: ArtGrid, skin: Rgb, { left, right, bottom, centre, flat }: HeadPlace): void {
  const ear = Math.round(centre) - 2, colours: Record<string, Rgb> = flat ? { r: skin, d: skin, m: skin } : { r: tone(skin, 1.1), d: tone(skin, 0.62), m: tone(skin, 0.84) };
  for (const x of [left - 1, right]) EAR.forEach((row, v) => [...row].forEach((sign, t) => {
    if (sign !== ".") grid.set(x, bottom + EAR_LOW + EAR.length - 1 - v, ear + t, colours[sign]!);
  }));
}

export function paintFace(grid: ArtGrid, look: PersonLook, at: HeadPlace): void {
  const { bottom: b, front: f, middle: m, left, right } = at, blush = mixRgb(look.skin, BLUSH, 0.42), lip = mixRgb(look.skin, LIP, 0.75);
  const low = b + (faceThings(look).some((thing) => thing === "moustache" || thing.endsWith("beard")) ? 0 : 1);
  paintEyes(grid, look, at);
  if (at.side) {
    for (const x of [left, right - 1]) grid.box(x, b + 2, f - 7, 1, 3, 3, blush);
    grid.box(left, low + 2, f - 1, right - left, 1, 2, (x, y, z) => (grid.at(x, y, z) ? lip : null));
    return;
  }
  for (const x of [m - 10, m + 7]) grid.box(x, b + 2, f, 3, 3, 1, blush);
  if (!at.flat) for (const x of [left, right - 1]) grid.box(x, b + 2, f - 4, 1, 3, 3, blush);
  grid.box(m - 2, low + 2, f, 4, 1, 1, lip).box(m - 1, low + 1, f, 2, 1, 1, MOUTH);
}

export function mouthGrid(shape: HeadShape): ArtGrid | null {
  if (shape.sideEyes) return null;
  const grid = emptyHead(shape), { bottom: b, front: f, middle: m } = headPlace(shape);
  return grid.box(m - 2, b + 1, f, 4, 3, 1, THROAT).box(m - 1, b + 1, f, 2, 1, 1, TONGUE);
}
