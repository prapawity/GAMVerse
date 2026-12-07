// Floor shading inside a room, so the 2D map reads as a lit 3/4 scene (Gather-style depth cues): the north wall's face
// casts a band of shadow onto the floor below it, side walls cast thinner bands, and corners darken (ambient
// occlusion). Light comes from the top-left, so the east band is a little stronger than the west one.
const SHADE_COLOR = "28, 20, 48";
const NORTH_BAND_M = 0.7, SIDE_BAND_M = 0.35, SOUTH_BAND_M = 0.15;
const NORTH_ALPHA = 0.3, EAST_ALPHA = 0.2, WEST_ALPHA = 0.14, SOUTH_ALPHA = 0.1;
const CORNER_M = 0.6, CORNER_ALPHA = 0.18;

export type ShadeBand = { x: number; y: number; w: number; h: number; alpha: number; fade: "down" | "up" | "left" | "right" | "radial" };

/** Bands in room-local pixels (origin at the room's top-left), strongest at the wall and fading into the room. */
export function roomShadeBands(widthPx: number, depthPx: number, pxPerM: number): ShadeBand[] {
  const band = (m: number, limit: number) => Math.min(m * pxPerM, limit / 2);
  const north = band(NORTH_BAND_M, depthPx), side = band(SIDE_BAND_M, widthPx), south = band(SOUTH_BAND_M, depthPx), corner = band(CORNER_M, Math.min(widthPx, depthPx));
  return [
    { x: 0, y: 0, w: widthPx, h: north, alpha: NORTH_ALPHA, fade: "down" },
    { x: 0, y: 0, w: side, h: depthPx, alpha: WEST_ALPHA, fade: "right" },
    { x: widthPx - side, y: 0, w: side, h: depthPx, alpha: EAST_ALPHA, fade: "left" },
    { x: 0, y: depthPx - south, w: widthPx, h: south, alpha: SOUTH_ALPHA, fade: "up" },
    { x: 0, y: 0, w: corner, h: corner, alpha: CORNER_ALPHA, fade: "radial" },
    { x: widthPx - corner, y: 0, w: corner, h: corner, alpha: CORNER_ALPHA, fade: "radial" },
  ];
}

export function drawRoomShading(ctx: CanvasRenderingContext2D, left: number, top: number, widthPx: number, depthPx: number, pxPerM: number) {
  for (const b of roomShadeBands(widthPx, depthPx, pxPerM)) {
    const x = left + b.x, y = top + b.y;
    const gradient = b.fade === "radial"
      ? ctx.createRadialGradient(b.x === 0 ? x : x + b.w, y, 0, b.x === 0 ? x : x + b.w, y, b.w)
      : ctx.createLinearGradient(b.fade === "left" ? x + b.w : x, b.fade === "up" ? y + b.h : y, b.fade === "right" ? x + b.w : b.fade === "left" ? x : x, b.fade === "down" ? y + b.h : b.fade === "up" ? y : y);
    gradient.addColorStop(0, `rgba(${SHADE_COLOR}, ${b.alpha})`);
    gradient.addColorStop(1, `rgba(${SHADE_COLOR}, 0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, b.w, b.h);
  }
}
