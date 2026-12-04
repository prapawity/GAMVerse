import type { Box } from "../../assets/boxModels/shipBoxModels";
import { MAP2D_VERTICAL_LIFT_RATIO } from "./map2dProjection";

// Draws a prop's 3D box model in the 2D map's 3/4 view (top face plus south-facing front face), so the 2D map shows
// exactly the 3D model and turns with the prop in 90° steps. Units are metres around the prop's ground centre;
// screen y grows south and height lifts by MAP2D_VERTICAL_LIFT_RATIO, matching worldToScreen.
const FRONT_SHADE = 0.72;
const OUTLINE = "#2a2433";
const OUTLINE_WIDTH_PX = 1;
const SHADOW = "rgba(30, 24, 44, 0.22)";
const SHADOW_OFFSET_PX = 1;
const RIM = "rgba(255, 255, 255, 0.35)";
const CREASE = "rgba(0, 0, 0, 0.18)";
const QUARTER_RAD = Math.PI / 2;

export type BoxFace = { left: number; top: number; right: number; bottom: number; color: string; front: boolean };

/** Nearest quarter turn (0..3) for a prop yaw; the 2D map shows the four facings. */
export const quarterTurn = (rotationRad: number) => ((Math.round(rotationRad / QUARTER_RAD) % 4) + 4) % 4;

/** Turns boxes by quarter turns around y, the same way the 3D object's rotation.y does. */
export function turnBoxes(boxes: readonly Box[], quarter: number): Box[] {
  const cos = [1, 0, -1, 0][quarter]!, sin = [0, 1, 0, -1][quarter]!;
  return boxes.map(([x, y, z, w, h, d, color]) => [x * cos + z * sin, y, -x * sin + z * cos, quarter % 2 ? d : w, h, quarter % 2 ? w : d, color]);
}

/**
 * Paint order for boxes seen from the south and above: a box wholly behind another (in z) or wholly below it (in y)
 * paints first. Boxes that interpenetrate (a headboard standing in a bed base) fall back to lower top first, then
 * further back first.
 */
export function paintOrder(boxes: readonly Box[]): Box[] {
  const rank = (box: Box) => [box[1] + box[4], box[2] + box[5] / 2] as const;
  const byRank = [...boxes].sort((a, b) => rank(a)[0] - rank(b)[0] || rank(a)[1] - rank(b)[1]);
  const before = (a: Box, b: Box) => {
    const overlapX = a[0] - a[3] / 2 < b[0] + b[3] / 2 && b[0] - b[3] / 2 < a[0] + a[3] / 2;
    if (!overlapX) return false;
    return a[2] + a[5] / 2 <= b[2] - b[5] / 2 + 1e-6 || a[1] + a[4] <= b[1] + 1e-6;
  };
  const placed: Box[] = [];
  const remaining = new Set(byRank);
  while (remaining.size) {
    // The first box (in rank order) that no remaining box must precede; on a cycle, take the first by rank.
    const next = [...remaining].find((box) => ![...remaining].some((other) => other !== box && before(other, box) && !before(box, other))) ?? remaining.values().next().value!;
    placed.push(next);
    remaining.delete(next);
  }
  return placed;
}

/** Faces in back-to-front paint order (see paintOrder): each box gives its darker front face and its top face. */
export function projectBoxFaces(boxes: readonly Box[]): BoxFace[] {
  const order = paintOrder(boxes);
  return order.flatMap(([x, y, z, w, h, d, color]) => {
    const left = x - w / 2, right = x + w / 2, near = z + d / 2, far = z - d / 2;
    const lift = (height: number) => height * MAP2D_VERTICAL_LIFT_RATIO;
    return [
      { left, right, top: near - lift(y + h), bottom: near - lift(y), color: shade(color, FRONT_SHADE), front: true },
      { left, right, top: far - lift(y + h), bottom: near - lift(y + h), color, front: false },
    ];
  });
}

function shade(hex: string, factor: number) {
  const value = Number.parseInt(hex.slice(1, 7), 16);
  const channel = (shift: number) => Math.round(((value >> shift) & 255) * factor);
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
}

const faceCache = new Map<string, BoxFace[]>();
/** Cached faces per model and facing; box lists are static, so the key is their identity plus the quarter. */
function facesFor(asset: string, boxes: readonly Box[], quarter: number) {
  const key = `${asset}|${quarter}`;
  let faces = faceCache.get(key);
  if (!faces) faceCache.set(key, faces = projectBoxFaces(turnBoxes(boxes, quarter)));
  return faces;
}

/** Draws the model with its ground centre at (centerX, groundY) on screen, in three passes: a soft ground shadow, a dark
 * silhouette (every face grown by the outline width, so only the outer edge stays dark), then the faces with a light
 * rim on top faces and a crease where a front face meets the top above it. */
export function drawBoxModel(ctx: CanvasRenderingContext2D, asset: string, boxes: readonly Box[], rotationRad: number, centerX: number, groundY: number, pxPerM: number) {
  const quarter = quarterTurn(rotationRad);
  const faces = facesFor(asset, boxes, quarter);
  const rects = faces.map((face) => ({
    face,
    x0: Math.round(centerX + face.left * pxPerM), x1: Math.round(centerX + face.right * pxPerM),
    y0: Math.round(groundY + face.top * pxPerM), y1: Math.round(groundY + face.bottom * pxPerM),
  })).filter(({ x0, x1, y0, y1 }) => x1 - x0 >= 1 && y1 - y0 >= 1);
  if (!rects.length) return;
  const footprint = groundFootprint(turnedBoxes(asset, boxes, quarter));
  ctx.save();
  ctx.fillStyle = SHADOW;
  ctx.beginPath();
  ctx.ellipse(centerX + footprint.x * pxPerM + SHADOW_OFFSET_PX, groundY + footprint.z * pxPerM, Math.max(2, footprint.halfW * pxPerM * 1.05), Math.max(1.5, footprint.halfD * pxPerM * 0.9), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = OUTLINE;
  for (const { x0, x1, y0, y1 } of rects) ctx.fillRect(x0 - OUTLINE_WIDTH_PX, y0 - OUTLINE_WIDTH_PX, x1 - x0 + OUTLINE_WIDTH_PX * 2, y1 - y0 + OUTLINE_WIDTH_PX * 2);
  for (const { face, x0, x1, y0, y1 } of rects) {
    ctx.fillStyle = face.color;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    if (x1 - x0 < 3 || y1 - y0 < 2) continue;
    ctx.fillStyle = face.front ? CREASE : RIM;
    ctx.fillRect(x0, y0, x1 - x0, 1);
  }
  ctx.restore();
}

const turnedCache = new Map<string, Box[]>();
function turnedBoxes(asset: string, boxes: readonly Box[], quarter: number) {
  const key = `${asset}|${quarter}`;
  let turned = turnedCache.get(key);
  if (!turned) turnedCache.set(key, turned = turnBoxes(boxes, quarter));
  return turned;
}

/** Centre and half size of the boxes' ground footprint, for the shadow. */
export function groundFootprint(boxes: readonly Box[]) {
  const left = Math.min(...boxes.map((b) => b[0] - b[3] / 2)), right = Math.max(...boxes.map((b) => b[0] + b[3] / 2));
  const far = Math.min(...boxes.map((b) => b[2] - b[5] / 2)), near = Math.max(...boxes.map((b) => b[2] + b[5] / 2));
  return { x: (left + right) / 2, z: (far + near) / 2, halfW: (right - left) / 2, halfD: (near - far) / 2 };
}
