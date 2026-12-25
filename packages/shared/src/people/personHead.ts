import { hexRgb as rgb, mixRgb, toneRgb as tone, type Rgb } from "../voxelArt/artColour.js";
import { ArtGrid, PERSON_FRONT_LIGHT } from "../voxelArt/artGrid.js";
import { EYE_COLOUR, type PersonLook } from "./personLook.js";

// A head is painted for its size: the 3D figure has a round one, while the sprites use a shallow one from the front and
// a narrow one from the side, because a pixel character must show mostly its face (see personParts.ts).
export type HeadShape = { width: number; depth: number; /** Eyes on the cheeks too, for the view from the side. */ sideEyes: boolean };

export const HEAD_HEIGHT = 22;
/** Room around the head for hair, hats and ears. */
const SPACE_X = 9, SPACE_BELOW = 10, SPACE_ABOVE = 22, SPACE_Z = 8;
const WHITE = rgb("#ffffff"), BLUSH = rgb("#ff7089"), MOUTH = rgb("#b8485c"), LIP = rgb("#8c3b4b"), FRAME = rgb("#5a4470"), DARK = rgb("#3a3346"), GOLD = rgb("#f2c14e"), SHINE = rgb("#f6d9ff");

/** Where things are on a head of this shape. */
function measure({ width, depth }: HeadShape) {
  const left = SPACE_X, right = left + width, bottom = SPACE_BELOW, back = SPACE_Z, front = back + depth - 1;
  return { left, right, bottom, back, front, middle: left + width / 2, top: bottom + HEAD_HEIGHT };
}
type Place = ReturnType<typeof measure>;
const emptyHead = ({ width, depth }: HeadShape) => new ArtGrid(width + SPACE_X * 2, SPACE_BELOW + HEAD_HEIGHT + SPACE_ABOVE, depth + SPACE_Z * 2, PERSON_FRONT_LIGHT);
/** Corner of a head grid, seen from the neck: the middle of the head stands on the neck. */
export const headCorner = ({ width, depth }: HeadShape) => ({ x: -(width / 2 + SPACE_X), y: -SPACE_BELOW, z: -(depth / 2 + SPACE_Z) });

const eyeColumns = (at: Place) => [at.middle - 7, at.middle + 4] as const;

export function headGrid(look: PersonLook, shape: HeadShape): ArtGrid {
  const grid = emptyHead(shape), at = measure(shape);
  grid.softBox(at.left, at.bottom, at.back, shape.width, HEAD_HEIGHT, shape.depth, 4, look.skin).box(at.middle - 3, at.bottom - 1, at.back + 2, 6, 2, Math.min(6, shape.depth - 4), tone(look.skin, 0.9));
  paintFace(grid, look, at, shape.sideEyes);
  paintHair(grid, look, at, shape.sideEyes);
  if (look.face) paintFaceThing(grid, look, at, shape.sideEyes);
  if (look.hat) paintHat(grid, look, at);
  return grid;
}

function paintFace(grid: ArtGrid, look: PersonLook, at: Place, sideEyes: boolean): void {
  const { bottom: b, front: f, middle: m, left, right } = at, eye = look.eyes ?? EYE_COLOUR, shine = mixRgb(eye, rgb("#a98be0"), 0.55), blush = mixRgb(look.skin, BLUSH, 0.45);
  if (!sideEyes) {
    for (const x of eyeColumns(at)) grid.box(x, b + 5, f, 3, 8, 1, eye).box(x, b + 10, f, 2, 2, 1, WHITE).box(x + 1, b + 5, f, 2, 2, 1, shine);
    for (const x of [m - 10, m + 7]) grid.box(x, b + 2, f, 3, 3, 1, blush);
    grid.box(m - 2, b + 3, f, 4, 1, 1, mixRgb(look.skin, LIP, 0.7)).box(m - 1, b + 2, f, 2, 1, 1, MOUTH);
  }
  // Eyes reach a little around the corner, so that a head seen half from the side still looks at somebody.
  for (const x of [left, right - 1]) {
    if (sideEyes) grid.box(x, b + 5, f - 5, 1, 8, 3, eye).box(x, b + 10, f - 4, 1, 2, 2, WHITE).box(x, b + 5, f - 4, 1, 2, 1, shine).box(x, b + 2, f - 7, 1, 3, 3, blush);
    else grid.box(x, b + 5, f - 3, 1, 8, 2, eye).box(x, b + 10, f - 3, 1, 2, 1, WHITE).box(x, b + 2, f - 4, 1, 3, 3, blush);
  }
}

/** Closed eyes and an open mouth lie over the face; the figure shows them for moments. */
export function lidsGrid(look: PersonLook, shape: HeadShape): ArtGrid {
  const grid = emptyHead(shape), at = measure(shape), { bottom: b, front: f, left, right } = at, lash = look.eyes ?? EYE_COLOUR;
  if (!shape.sideEyes) for (const x of eyeColumns(at)) grid.box(x, b + 5, f, 3, 8, 1, look.skin).box(x, b + 7, f, 3, 1, 1, lash).box(x === at.middle - 7 ? x - 1 : x + 3, b + 8, f, 1, 1, 1, lash);
  for (const x of [left, right - 1]) grid.box(x, b + 5, f - 5, 1, 8, shape.sideEyes ? 3 : 4, look.skin).box(x, b + 7, shape.sideEyes ? f - 5 : f - 3, 1, 1, shape.sideEyes ? 3 : 2, lash);
  return grid;
}
/** Eyes squeezed shut with joy. */
export function happyGrid(look: PersonLook, shape: HeadShape): ArtGrid {
  const grid = emptyHead(shape), at = measure(shape), { bottom: b, front: f, left, right } = at, lash = look.eyes ?? EYE_COLOUR;
  if (!shape.sideEyes) for (const x of eyeColumns(at)) grid.box(x, b + 5, f, 3, 8, 1, look.skin).box(x, b + 8, f, 3, 1, 1, lash).box(x - 1, b + 7, f, 1, 1, 1, lash).box(x + 3, b + 7, f, 1, 1, 1, lash);
  for (const x of [left, right - 1]) {
    grid.box(x, b + 5, f - 5, 1, 8, shape.sideEyes ? 3 : 4, look.skin);
    if (shape.sideEyes) grid.box(x, b + 7, f - 5, 1, 1, 3, lash).box(x, b + 8, f - 4, 1, 1, 1, lash); else grid.box(x, b + 8, f - 3, 1, 1, 2, lash);
  }
  return grid;
}
export function mouthGrid(shape: HeadShape): ArtGrid | null {
  if (shape.sideEyes) return null;
  const grid = emptyHead(shape), { bottom: b, front: f, middle: m } = measure(shape);
  return grid.box(m - 2, b + 1, f, 4, 3, 1, rgb("#7a2c44")).box(m - 1, b + 1, f, 2, 1, 1, rgb("#ff8f9f"));
}

// ---------- hair

/** Hair in long strands with one band of light across the crown, which must run across the view: along x or along z. */
const strands = (hair: Rgb, at: Place, side: boolean) => {
  const light = mixRgb(hair, SHINE, 0.24), dark = tone(hair, 0.86), crown = side ? Math.floor(at.middle) : Math.round(at.back + (at.front - at.back) * 0.4);
  return (x: number, y: number, z: number) => (y > at.bottom + 17 && (side ? x : z) === crown ? light : y < at.bottom + 20 && (x * 3 + z * 5) % 7 === 0 ? dark : hair);
};
/** Height of the hairline above the chin, per column. */
function fringe(style: PersonLook["hairStyle"], fromMiddle: number, x: number): number {
  const away = Math.abs(fromMiddle);
  switch (style) {
    case "bun": case "buns": case "pony": return 20 - (away > 7 ? 4 : 0);
    case "side": return fromMiddle < -2 ? 19 - Math.floor((away - 2) / 3) : 17 + (fromMiddle > 5 ? -2 : 0);
    case "messy": return 16 + ((x * 5) % 4);
    case "short": return 18 + (x % 4 === 0 ? 1 : 0) - (fromMiddle < -4 ? 2 : 0);
    case "spiky": return 17 + ((x * 2) % 5 > 2 ? 2 : 0);
    case "buzz": case "mohawk": return 20;
    case "afro": case "curly": return 17 + ((x * 3) % 3 === 0 ? 1 : 0);
    default: return 17 - (away > 8 ? 4 : 0) + (x % 5 === 0 ? 1 : 0);
  }
}

function paintHair(grid: ArtGrid, look: PersonLook, at: Place, side: boolean): void {
  const style = look.hairStyle;
  if (style === "bald") return;
  const { left, right, bottom: b, back, front, middle: m } = at, paint = strands(look.hair, at, side), width = right - left, depth = front - back + 1, sideburn = back + depth * 0.45, close = style === "buzz" || style === "mohawk";
  const covers = (x: number, y: number, z: number) => {
    if (z >= front) return y >= b + fringe(style, x - m + 0.5, x);
    if (x < left + 1 || x >= right - 1) return y >= b + (z > sideburn ? 17 : side ? 10 : 6);
    return z < back + 2 ? y >= b + 2 : y >= b + 19;
  };
  const shell = (x: number, y: number, z: number) => (covers(x, y, z) ? (close ? tone(paint(x, y, z), 1.08) : paint(x, y, z)) : null);
  if (close) grid.softBox(left, b + 1, back, width, HEAD_HEIGHT, depth, 4, shell); else grid.softBox(left - 1, b + 1, back - 1, width + 2, 23, depth + 2, 5, shell).softBox(left + 2, b + 20, back + 1, width - 4, 6, depth - 2, 4, paint);
  const behind = (low: number) => {
    grid.softBox(left - 1, low, back - 3, width + 2, b + 17 - low, 6, 3, paint);
    for (const x of [left - 2, right - 1]) grid.softBox(x, low + 1, back - 1, 3, b + 17 - low, Math.round(depth * 0.5) + 1, 1, paint);
  };
  switch (style) {
    case "bob": behind(b - 1); break;
    case "long": behind(b - 8); break;
    case "bun": grid.ball(m, b + 27, back + 4, 6, 5, 5, paint); break;
    case "buns": for (const x of [left + 2, right - 2]) grid.ball(x, b + 25, back + depth / 2, 5, 5, 5, paint); break;
    case "pony": grid.ball(m, b + 17, back - 3, 4, 4, 4, paint).softBox(m - 3, b - 4, back - 6, 6, 21, 5, 2, paint).box(m - 2, b + 15, back - 5, 4, 3, 4, look.extra ?? rgb("#e8735f")); break;
    case "twin": for (const [x, out] of [[left - 1, -1], [right + 1, 1]] as const) grid.box(x - 1 + out, b + 13, back + 3, 2, 3, 4, look.extra ?? rgb("#e8735f")).softBox(x - 3 + out * 2, b - 4, back + 1, 6, 18, 6, 2, paint); break;
    case "braids": for (const x of [left - 1, right - 2]) for (let i = 0; i < 5; i += 1) grid.ball(x + 1.5, b + 8 - i * 3.4, back + 5, 2.4, 2.2, 2.6, i % 2 ? tone(look.hair, 0.88) : look.hair); break;
    case "curly": case "afro": {
      const size = style === "afro" ? 5.4 : 4, spread = style === "afro" ? 1.08 : 0.88;
      for (let i = 0; i < 26; i += 1) {
        const a = i * 2.39996, y = b + 11 + (i % 6) * 2.6;
        grid.ball(m + Math.cos(a) * (width / 2) * spread, y, (back + front) / 2 + Math.sin(a) * (depth / 2) * spread, size, size, size * 0.95, (px, py, pz) => (pz >= front - 1 && py < b + 17 ? null : paint(px, py, pz)));
      }
      if (style === "afro") grid.softBox(left - 3, b + 17, back - 2, width + 6, 13, depth + 3, 6, (px, py, pz) => (pz >= front && py < b + 18 ? null : paint(px, py, pz)));
      break;
    }
    case "spiky": for (let i = 0; i < 9; i += 1) { const x = left + 1 + (i * (width - 4)) / 8, z = back + 2 + ((i * 5) % Math.max(3, depth - 5)), tall = 4 + (i % 3) * 2; for (let k = 0; k < tall; k += 1) grid.box(Math.round(x + (k > 2 ? (x < m ? -1 : 1) : 0)), b + 23 + k, z, k > tall - 3 ? 2 : 3, 1, k > tall - 3 ? 2 : 4, paint); } break;
    case "messy": for (let i = 0; i < 6; i += 1) grid.softBox(left + (i * 7) % (width - 4), b + 22 + (i % 3), back + ((i * 5) % Math.max(2, depth - 5)), 5, 4, 5, 1, paint); break;
    case "mohawk": grid.softBox(m - 2, b + 18, back - 1, 4, 11, depth + 1, 1, paint); break;
    default: break;
  }
}

// ---------- things on the face

function paintFaceThing(grid: ArtGrid, look: PersonLook, at: Place, side: boolean): void {
  const { bottom: b, front: f, middle: m, left, right } = at, [leftEye, rightEye] = eyeColumns(at), hairy = tone(look.hair, 0.95);
  const lens = (colour: Rgb | null, frame: Rgb, w: number, h: number, low: number) => {
    const edge = (u: number, v: number) => u === 0 || u === w - 1 || v === 0 || v === h - 1;
    if (!side) for (const x of [leftEye - 1, rightEye + 3 + 1 - w]) grid.box(x, b + low, f + 1, w, h, 1, (_x, _y, _z, u, v) => (edge(u, v) ? frame : colour));
    if (!side) grid.box(leftEye - 1 + w, b + low + h - 3, f + 1, rightEye + 4 - w - (leftEye - 1 + w), 1, 1, frame);
    for (const x of [left - 1, right]) { grid.box(x, b + low + h - 3, at.back + 4, 1, 1, f - at.back - 3, frame); if (side) grid.box(x, b + low, f - 5, 1, h, 6, (_x, _y, _z, _u, v, w2) => (v === 0 || v === h - 1 || w2 === 0 || w2 === 5 ? frame : colour)); }
  };
  switch (look.face) {
    case "glasses": lens(null, FRAME, 5, 10, 4); break;
    case "round-glasses": lens(null, GOLD, 6, 9, 5); break;
    case "shades": lens(rgb("#2a2440"), rgb("#1b1730"), 6, 7, 6); break;
    case "beard": grid.softBox(left, b - 1, f - 4, right - left, 7, 6, 2, (x, y, z) => (Math.abs(x - m + 0.5) < 3 && y > b + 1 && y < b + 4 && z >= f ? null : hairy)); break;
    case "moustache": if (!side) grid.box(m - 4, b + 4, f + 1, 8, 1, 1, hairy).box(m - 5, b + 3, f + 1, 3, 1, 1, hairy).box(m + 2, b + 3, f + 1, 3, 1, 1, hairy); break;
    case "stubble": grid.shape(left, b, f - 5, right - left, 5, 6, null, (x, y, z) => ((x + y + z) % 2 === 0 && grid.at(x, y, z) ? mixRgb(look.skin, look.hair, 0.35) : null)); break;
    case "freckles": if (!side) for (const [x, y] of [[-9, 6], [-7, 4], [-4, 4], [3, 4], [6, 4], [8, 6]] as const) grid.box(m + x, b + y - 1, f, 1, 1, 1, mixRgb(look.skin, rgb("#a0522d"), 0.6)); break;
    case "mask": grid.softBox(left + (side ? -1 : 1), b, f - 5, right - left - (side ? -2 : 2), 6, 7, 1, look.extra ?? rgb("#cfe7ff")); break;
    case "eyepatch": if (!side) grid.box(leftEye - 1, b + 5, f + 1, 5, 7, 1, DARK).box(left, b + 12, f + 1, right - left, 1, 1, DARK); else grid.box(left - 1, b + 5, f - 4, 1, 7, 4, DARK); break;
    default: break;
  }
}

// ---------- hats

function paintHat(grid: ArtGrid, look: PersonLook, at: Place): void {
  const { left, right, bottom: b, back, front, middle: m } = at, c = look.hatColour ?? look.top, dark = tone(c, 0.82), width = right - left, depth = front - back + 1, mid = (back + front) / 2;
  const seam = (x: number, _y: number, z: number) => ((x + z) % 9 === 0 ? tone(c, 0.9) : c);
  switch (look.hat) {
    case "cap": grid.softBox(left - 1, b + 16, back - 1, width + 2, 11, depth + 2, 5, seam).roundTop(m - Math.min(9, width / 2 - 1), b + 17, front + 1, Math.min(18, width - 2), 2, 5, 2, dark).box(m - 2, b + 21, front + 1, 4, 3, 1, look.trim ?? rgb("#f6ead2")); break;
    case "beanie": grid.softBox(left - 1, b + 15, back - 1, width + 2, 13, depth + 2, 5, (x) => (x % 3 === 0 ? tone(c, 0.92) : c)).softBox(left - 2, b + 15, back - 2, width + 4, 4, depth + 4, 2, (x) => (x % 2 ? dark : tone(c, 0.9))).ball(m, b + 29, mid, 3, 3, 3, look.trim ?? rgb("#f6ead2")); break;
    case "hood": grid.softBox(left - 2, b - 1, back - 3, width + 4, 28, depth + 4, 6, (x, y, z) => (z >= front - 1 && (((x - m + 0.5) / (width / 2 + 0.6)) ** 2 + ((y - b - 10.5) / 13) ** 2 < 1) ? null : (z >= front - 1 ? dark : seam(x, y, z)))); break;
    case "headset": for (const x of [left - 3, right]) grid.softBox(x, b + 5, Math.round(mid) - 3, 3, 8, 7, 1, DARK).box(x + (x < m ? 0 : 2), b + 7, Math.round(mid) - 1, 1, 4, 3, c); grid.box(left - 1, b + 25, Math.round(mid) - 1, width + 2, 2, 3, DARK).box(left - 2, b + 12, Math.round(mid) - 1, 2, 14, 3, DARK).box(right, b + 12, Math.round(mid) - 1, 2, 14, 3, DARK).box(left - 2, b + 3, Math.round(mid) + 3, 1, 2, Math.max(2, front - Math.round(mid) - 1), DARK); break;
    case "wizard": { grid.roundTop(left - 6, b + 19, back - 4, width + 12, 2, depth + 8, 7, dark); for (let i = 0; i < 20; i += 1) { const r = (1 - i / 22) * (width / 2 + 1), rz = (1 - i / 22) * (depth / 2 + 1); grid.ball(m + i * 0.18, b + 21 + i, mid - i * 0.12, r, 1.2, rz, i < 3 ? look.trim ?? GOLD : seam); } break; }
    case "helmet": grid.softBox(left - 2, b + 6, back - 2, width + 4, 21, depth + 4, 6, (x, y, z) => (z >= front - 2 && y < b + 17 && Math.abs(x - m + 0.5) < width / 2 - 1 ? null : y === b + 17 ? dark : c)).box(m - 1, b + 17, front + 1, 2, 10, 2, look.trim ?? GOLD); break;
    case "crown": grid.box(left + 1, b + 23, back, width - 2, 3, depth, (_x, _y, _z, u, _v, w) => (u === 0 || w === 0 || u === width - 3 || w === depth - 1 ? GOLD : null)); for (let i = 0; i < 5; i += 1) grid.box(left + 1 + Math.round((i * (width - 5)) / 4), b + 26, front, 3, 3 - (i % 2), 1, GOLD).box(left + 1 + Math.round((i * (width - 5)) / 4), b + 26, back, 3, 2, 1, GOLD); grid.box(m - 1, b + 24, front, 2, 2, 1, rgb("#e0506b")); break;
    case "bow": grid.softBox(m + 2, b + 24, mid - 2, 6, 6, 3, 1, c).softBox(m - 6, b + 24, mid - 2, 6, 6, 3, 1, c).box(m - 1, b + 25, mid - 2, 3, 4, 4, dark); break;
    case "flower": { const x = right - 4, z = Math.round(mid) + 1; for (const [dx, dy] of [[-2, 0], [2, 0], [0, 2], [0, -2]] as const) grid.box(x + dx - 1, b + 21 + dy, z, 3, 3, 3, c); grid.box(x - 1, b + 21, z, 3, 3, 4, GOLD); break; }
    case "cat-ears": for (const x of [left + 1, right - 7]) for (let i = 0; i < 6; i += 1) grid.box(x + (i >> 1), b + 23 + i, Math.round(mid) - 1, 6 - i, 1, 3, (_x, _y, _z, u, _v, w) => (w === 2 && u > 0 && u < 5 - i && i < 4 ? rgb("#ffb3c4") : c)); break;
    case "band": grid.softBox(left - 2, b + 16, back - 2, width + 4, 3, depth + 4, 2, c).box(m - 4, b + 15, front + 1, 8, 4, 2, look.trim ?? rgb("#c8cfdd")); break;
    case "straw": grid.roundTop(left - 7, b + 19, back - 6, width + 14, 2, depth + 12, 9, (x, _y, z) => ((x + z) % 3 === 0 ? tone(rgb("#efc96e"), 0.88) : rgb("#efc96e"))).softBox(left, b + 20, back, width, 8, depth, 4, (_x, _y, _z, _u, v) => (v < 3 ? c : v % 2 ? rgb("#efc96e") : tone(rgb("#efc96e"), 0.92))); break;
    case "beret": grid.softBox(left - 3, b + 21, back - 2, width + 5, 6, depth + 4, 3, seam).box(m, b + 27, mid, 2, 2, 2, dark); break;
    default: break;
  }
}
