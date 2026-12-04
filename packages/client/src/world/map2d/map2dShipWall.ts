import { NIGHT } from "./map2dPalette";
// Solid ship-panel face for 2D walls (Gather-style: an opaque wall band with clear detail), replacing the faint
// painted finish. Pure layout math lives in shipWallFaceParts so it can be tested without a canvas.

/** Panel seams every this many metres, baseboard and top lip heights as shares of the face, window band in metres. */
const SEAM_SPACING_M = 1.2;
const BASEBOARD_RATIO = 0.1;
const TOP_LIP_RATIO = 0.06;
const WINDOW_SILL_M = 0.9;
const WINDOW_HEAD_M = 2.05;
const WINDOW_SIDE_M = 0.3;
const WINDOW_MIN_LENGTH_M = 1.4;
const ROOM_TINT = 0.15;

export type FacePart = { x: number; y: number; w: number; h: number; color: string };

function mix(a: string, b: string, t: number) {
  const pa = Number.parseInt(a.slice(1, 7), 16), pb = Number.parseInt(b.slice(1, 7), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}

/**
 * Rectangles (in face pixels, origin top-left) for a wall face `widthPx` × `heightPx` that stands `wallHeightM` tall
 * and `lengthM` long: panel base tinted toward the room colour, seams, baseboard, top lip and an optional window.
 */
export function shipWallFaceParts(roomColor: string, lengthM: number, wallHeightM: number, widthPx: number, heightPx: number, windowed: boolean): FacePart[] {
  // Dark steel panels with just a hint of the room colour, so walls sit below floors and props in value.
  const valid = /^#[0-9a-f]{6}$/i.test(roomColor) ? roomColor : NIGHT.wallFace;
  const base = mix(NIGHT.wallFace, valid, ROOM_TINT);
  const parts: FacePart[] = [{ x: 0, y: 0, w: widthPx, h: heightPx, color: base }];
  const pxPerM = widthPx / Math.max(lengthM, 0.01);
  const yAt = (heightM: number) => heightPx - (heightM / wallHeightM) * heightPx;
  if (windowed && lengthM >= WINDOW_MIN_LENGTH_M && wallHeightM > WINDOW_HEAD_M) {
    const x = WINDOW_SIDE_M * pxPerM, w = widthPx - 2 * x, top = yAt(WINDOW_HEAD_M), h = yAt(WINDOW_SILL_M) - top;
    // A window onto space: dark glass with a few stars and a thin cyan frame, not a bright sky band.
    parts.push({ x: x - 1, y: top - 1, w: w + 2, h: h + 2, color: NIGHT.cyan }, { x, y: top, w, h, color: NIGHT.glass });
    for (const [sx, sy] of [[0.18, 0.3], [0.42, 0.65], [0.63, 0.25], [0.86, 0.55]] as const) parts.push({ x: x + w * sx, y: top + h * sy, w: 1, h: 1, color: NIGHT.glassStar });
  } else {
    for (let at = SEAM_SPACING_M; at < lengthM - 0.2; at += SEAM_SPACING_M) parts.push({ x: at * pxPerM, y: 0, w: 1, h: heightPx, color: NIGHT.wallSeam });
  }
  parts.push({ x: 0, y: heightPx * (1 - BASEBOARD_RATIO), w: widthPx, h: heightPx * BASEBOARD_RATIO, color: NIGHT.wallSeam });
  parts.push({ x: 0, y: 0, w: widthPx, h: Math.max(1, heightPx * TOP_LIP_RATIO), color: NIGHT.wallFaceLight });
  return parts;
}

export function drawShipWallFace(ctx: CanvasRenderingContext2D, left: number, top: number, parts: readonly FacePart[]) {
  for (const part of parts) {
    ctx.fillStyle = part.color;
    ctx.fillRect(Math.round(left + part.x), Math.round(top + part.y), Math.max(1, Math.round(part.w)), Math.max(1, Math.round(part.h)));
  }
}
