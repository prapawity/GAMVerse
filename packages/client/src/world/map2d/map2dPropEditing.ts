import { roomPropDefinition, type RoomLayoutProp } from "@gammyverse/shared";
import type { PlacementFeedback } from "../placementFeedback";
import { MARKER, strokeMarker } from "./map2dMarkers";
import type { ScreenBox } from "../propMarquee";
import { MAP2D_VERTICAL_LIFT_RATIO, onLevelOf, screenToGround, worldToScreen, type Map2dPoint, type Map2dProjection, type ScreenPoint } from "./map2dProjection";

// Props editor in the 2D map: a ghost footprint follows the pointer (red when the spot breaks a placement rule,
// alignment guides to props lined up with it), a click places the armed prop or selects the prop under the pointer.
const GHOST_FILL_OK = "rgba(255, 183, 3, 0.28)";
const GHOST_STROKE_OK = "#fb8500";
const GHOST_FILL_BAD = "rgba(230, 57, 70, 0.3)";
const GHOST_STROKE_BAD = "#e63946";
const GUIDE_COLOR = "#2ec4ff";
const SELECTED_LINE_WIDTH_PX = 3, SELECTED_GAP_PX = 3;

/** Footprint half-extents on the map, with the width/depth swapped for quarter-turn rotations. */
function halfExtents(prop: Pick<RoomLayoutProp, "width" | "depth" | "rotation">): { x: number; z: number } {
  const cos = Math.abs(Math.cos(prop.rotation)), sin = Math.abs(Math.sin(prop.rotation));
  return { x: (cos * prop.width + sin * prop.depth) / 2, z: (sin * prop.width + cos * prop.depth) / 2 };
}

/**
 * The part of the screen that a prop's drawing covers: its footprint, on the ground where it stands, and the height that
 * it rises above it. Clicks inside it pick the prop, and the selection frame and action menu wrap it (Gather-style).
 */
export function propBoxOnScreen(projection: Map2dProjection, prop: Pick<RoomLayoutProp, "asset" | "x" | "z" | "width" | "depth" | "rotation" | "elevation">): ScreenBox {
  const { x, y, w, h } = screenRect(projection, prop, halfExtents(prop));
  return { left: x, top: y - ((prop.elevation ?? 0) + (roomPropDefinition(prop.asset)?.height ?? 0)) * MAP2D_VERTICAL_LIFT_RATIO * projection.pxPerM, right: x + w, bottom: y + h };
}

/** The prop under a point of the screen: the one with the smallest footprint, so a lamp on a desk wins over the desk. */
export function pickMap2dProp(props: readonly RoomLayoutProp[], projection: Map2dProjection, point: ScreenPoint): RoomLayoutProp | null {
  let best: RoomLayoutProp | null = null;
  for (const prop of props) {
    const { left, top, right, bottom } = propBoxOnScreen(projection, prop);
    if (point.x < left || point.x > right || point.y < top || point.y > bottom) continue;
    if (!best || prop.width * prop.depth < best.width * best.depth) best = prop;
  }
  return best;
}

function screenRect(projection: Map2dProjection, center: Map2dPoint, half: { x: number; z: number }) {
  projection = onLevelOf(projection, center);
  const a = worldToScreen(projection, { x: center.x - half.x, z: center.z - half.z });
  const b = worldToScreen(projection, { x: center.x + half.x, z: center.z + half.z });
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
}

export function drawMap2dPlacementGhost(ctx: CanvasRenderingContext2D, projection: Map2dProjection, asset: string, point: Map2dPoint, feedback: PlacementFeedback, rotation = 0): void {
  const definition = roomPropDefinition(asset);
  if (!definition) return;
  const rect = screenRect(projection, point, halfExtents({ ...definition, rotation }));
  ctx.save();
  ctx.fillStyle = feedback.issue ? GHOST_FILL_BAD : GHOST_FILL_OK;
  ctx.strokeStyle = feedback.issue ? GHOST_STROKE_BAD : GHOST_STROKE_OK;
  ctx.lineWidth = 2;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  ctx.strokeStyle = GUIDE_COLOR;
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 1.5;
  for (const guide of feedback.guides) {
    const from = guide.axis === "x" ? { x: guide.at, z: guide.from } : { x: guide.from, z: guide.at };
    const to = guide.axis === "x" ? { x: guide.at, z: guide.to } : { x: guide.to, z: guide.at };
    const a = worldToScreen(projection, from), b = worldToScreen(projection, to);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.restore();
}

/** A whole ready-made set under the pointer (setPreview.ts), one rectangle for each thing. */
export function drawMap2dSetGhost(ctx: CanvasRenderingContext2D, projection: Map2dProjection, plan: { props: readonly RoomLayoutProp[]; refused: string | null }): void {
  ctx.save();
  ctx.fillStyle = plan.refused ? GHOST_FILL_BAD : GHOST_FILL_OK;
  ctx.strokeStyle = plan.refused ? GHOST_STROKE_BAD : GHOST_STROKE_OK;
  ctx.lineWidth = 2;
  for (const prop of plan.props) {
    const rect = screenRect(projection, prop, halfExtents(prop));
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  }
  ctx.restore();
}

/** Outlines the selected props so a 2D selection is visible. */
export function drawMap2dSelectedProps(ctx: CanvasRenderingContext2D, projection: Map2dProjection, props: readonly RoomLayoutProp[], selectedIds: readonly string[]): void {
  if (selectedIds.length === 0) return;
  const chosen = new Set(selectedIds);
  for (const prop of props) {
    if (!chosen.has(prop.id)) continue;
    const { left, top, right, bottom } = propBoxOnScreen(projection, prop);
    ctx.beginPath();
    ctx.rect(Math.round(left) - SELECTED_GAP_PX, Math.round(top) - SELECTED_GAP_PX, Math.round(right - left) + SELECTED_GAP_PX * 2, Math.round(bottom - top) + SELECTED_GAP_PX * 2);
    strokeMarker(ctx, MARKER.frame, SELECTED_LINE_WIDTH_PX);
  }
}

/** A drag that moves a placed prop: which prop, and where its place is on the screen, counted from the pointer. */
export type Map2dPropMove = { id: string; asset: string; offset: ScreenPoint; target: Map2dPoint | null };

/** Starts moving the prop under the pointer, or returns null when the pointer is on empty map. */
export function beginMap2dPropMove(props: readonly RoomLayoutProp[], projection: Map2dProjection, point: ScreenPoint): Map2dPropMove | null {
  const prop = pickMap2dProp(props, projection, point);
  if (!prop) return null;
  const foot = worldToScreen(projection, prop);
  return { id: prop.id, asset: prop.asset, offset: { x: foot.x - point.x, y: foot.y - point.y }, target: null };
}

/** Where the moved prop's centre goes when the pointer is at `point` (the grab point stays under the pointer). */
export function map2dPropMoveTarget({ offset }: Pick<Map2dPropMove, "offset">, projection: Map2dProjection, point: ScreenPoint): Map2dPoint {
  return screenToGround(projection, { x: point.x + offset.x, y: point.y + offset.y });
}
