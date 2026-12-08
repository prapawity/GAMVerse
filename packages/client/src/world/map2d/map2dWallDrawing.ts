import { wallVisualBounds, type WallVisualBounds } from "./map2dWallVisibility";
import { roomWallSolidSegments, wallFinishFor, type RoomLayout, type RoomLayoutWall, type RoomLayoutDoor } from "@gammyverse/shared";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";
import { map2dWallFootprint, map2dDoorFootprint, map2dWallThicknessPx } from "./map2dStaticDetail";
import { mapZoneFloorColor } from "../zoneFloorColor";
import { drawWallFinishFace } from "./map2dWallFinish";
import { drawShipWallFace, shipWallFaceParts } from "./map2dShipWall";
import { NIGHT } from "./map2dPalette";
import { roomWallHasWindow } from "../roomWindows";

export const WALL_CAP_COLOR = "#63bbd0";
const WALL_EDGE_COLOR = "#2a313b";
/** Gather-style wall tops: one dark ship-trim colour across the map, so rooms read by their floors and wall faces. */
export const WALL_TOP_COLOR = NIGHT.wallTop;
const WALL_TOP_HIGHLIGHT_COLOR = "#6fe3ff";
const WALL_SHADOW_COLOR = "rgba(36, 56, 55, 0.16)";
const WALL_SHADOW_OFFSET_PX = 3;
const WALL_EDGE_WIDTH_PX = 1;
const WALL_HEIGHT_PROJECTION_RATIO = 0.62;
// Keep the side face close to the saved wall footprint. Larger lateral
// offsets made vertical walls drift into rooms and visually cover props.
const WALL_SIDE_PROJECTION_RATIO = 0.08;
const WALL_OCCLUDED_OPACITY = 0.2;
const ACTOR_OCCLUSION_WIDTH_M = 0.45;
// Ship sliding doors: steel panels in a lit frame over a pale deck threshold (the old timber doors read as brown blocks).
const DOOR_THRESHOLD_COLOR = "#c3cad2";
const DOOR_FRAME_COLOR = "#6fe3ff";
const DOOR_PANEL_COLOR = "#5b6675";
const DOOR_FRAME_WIDTH_M = 0.12;
const DOOR_THRESHOLD_WIDTH_PX = 2;
type SolidWallSpan = ReturnType<typeof roomWallSolidSegments>[number];

export type Map2dActorPoint = { x: number; z: number; local?: boolean };

function darkenWallColor(color: string, ratio: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  const value = Number.parseInt(color.slice(1), 16);
  const channel = (shift: number) => Math.round(((value >> shift) & 255) * ratio).toString(16).padStart(2, "0");
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

function adjacentZoneColor(wall: RoomLayoutWall, layout: RoomLayout): string | undefined {
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestColor: string | undefined;
  for (const zone of layout.zones) {
    const horizontal = wall.axis === "horizontal";
    const overlaps = horizontal
      ? Math.abs(zone.x - wall.x) <= zone.width / 2 + wall.length / 2
      : Math.abs(zone.z - wall.z) <= zone.depth / 2 + wall.length / 2;
    if (!overlaps) continue;
    const edgeDistance = horizontal
      ? Math.abs(Math.abs(wall.z - zone.z) - zone.depth / 2)
      : Math.abs(Math.abs(wall.x - zone.x) - zone.width / 2);
    if (edgeDistance < bestDistance) {
      bestDistance = edgeDistance;
      bestColor = mapZoneFloorColor(zone, Boolean(layout.roadways?.length));
    }
  }
  return bestColor;
}

function wallOccludesActor(wall: RoomLayoutWall, actor: Map2dActorPoint): boolean {
  if (wall.axis === "horizontal") {
    const withinLength = Math.abs(actor.x - wall.x) <= wall.length / 2 + ACTOR_OCCLUSION_WIDTH_M;
    const behindWall = actor.z <= wall.z + wall.thickness / 2;
    const withinProjectedHeight = actor.z + ACTOR_OCCLUSION_WIDTH_M >= wall.z - wall.height * WALL_HEIGHT_PROJECTION_RATIO;
    return withinLength && behindWall && withinProjectedHeight;
  }
  const withinLength = Math.abs(actor.z - wall.z) <= wall.length / 2 + ACTOR_OCCLUSION_WIDTH_M;
  const behindWall = actor.x <= wall.x + wall.thickness / 2;
  const withinProjectedHeight = actor.x + ACTOR_OCCLUSION_WIDTH_M >= wall.x - wall.height * WALL_SIDE_PROJECTION_RATIO;
  return withinLength && behindWall && withinProjectedHeight;
}

/** A room's south (front) wall is drawn as a low parapet so the room behind it stays visible, as Gather's open fronts. */
export const FRONT_WALL_HEIGHT_RATIO = 0.35;
function drawWallSpan(ctx: CanvasRenderingContext2D, p: Map2dProjection, wall: RoomLayoutWall, faded = false, windowed = false): void {
  ctx.save();
  if (faded) ctx.globalAlpha = WALL_OCCLUDED_OPACITY;
  const footprint = map2dWallFootprint(wall, p.pxPerM);
  const screen = worldToScreen(p, footprint);
  const widthPx = footprint.width * p.pxPerM;
  const depthPx = footprint.depth * p.pxPerM;
  const leftPx = screen.x - widthPx / 2;
  const topPx = screen.y - depthPx / 2;
  const wallHeightPx = Math.max(0, wall.height * p.pxPerM * WALL_HEIGHT_PROJECTION_RATIO);
  const sideDepthPx = wallHeightPx * WALL_SIDE_PROJECTION_RATIO;
  const wallColor = wall.color ?? WALL_CAP_COLOR;
  if (wallHeightPx > 0.5) {
    ctx.fillStyle = wall.id.includes(":") ? darkenWallColor(wallColor, wall.axis === "horizontal" ? 0.82 : 0.7) : wall.axis === "horizontal" ? NIGHT.wallFace : NIGHT.wallSeam;
    ctx.beginPath();
    if (wall.axis === "horizontal") {
      ctx.moveTo(leftPx, topPx + depthPx);
      ctx.lineTo(leftPx + widthPx, topPx + depthPx);
      ctx.lineTo(leftPx + widthPx, topPx + depthPx - wallHeightPx);
      ctx.lineTo(leftPx, topPx + depthPx - wallHeightPx);
    } else {
      ctx.moveTo(leftPx + widthPx, topPx);
      ctx.lineTo(leftPx + widthPx + sideDepthPx, topPx - wallHeightPx);
      ctx.lineTo(leftPx + widthPx + sideDepthPx, topPx + depthPx - wallHeightPx);
      ctx.lineTo(leftPx + widthPx, topPx + depthPx);
    }
    ctx.closePath();
    ctx.fill();
    // Horizontal walls show their face: a solid ship panel band with seams, trim and (for glazed room walls) a window.
    if (wall.axis === "horizontal" && !wall.id.includes(":")) drawShipWallFace(ctx, leftPx, topPx + depthPx - wallHeightPx, shipWallFaceParts(wallColor, wall.length, wall.height, widthPx, wallHeightPx, windowed));
    else if (wall.finish && wall.axis === "horizontal") drawWallFinishFace(ctx, wall.finish, leftPx, topPx + depthPx - wallHeightPx, widthPx, wallHeightPx, p.pxPerM, WALL_HEIGHT_PROJECTION_RATIO);
  }
  if (p.pxPerM >= WALL_EDGE_WIDTH_PX) {
    const offsetX = wall.axis === "vertical" ? WALL_SHADOW_OFFSET_PX : 0;
    const offsetY = wall.axis === "horizontal" ? WALL_SHADOW_OFFSET_PX : 0;
    ctx.fillStyle = WALL_SHADOW_COLOR;
    ctx.fillRect(leftPx + offsetX, topPx + offsetY, widthPx, depthPx);
  }
  ctx.fillStyle = WALL_TOP_COLOR;
  if (wall.axis === "horizontal") ctx.fillRect(leftPx, topPx - wallHeightPx, widthPx, depthPx);
  else ctx.fillRect(leftPx + sideDepthPx, topPx - wallHeightPx, widthPx, depthPx);
  // A thin guide-light line along the top's front edge, like the 3D wall trim.
  if (wall.axis === "horizontal" && p.pxPerM >= WALL_EDGE_WIDTH_PX * 8) {
    ctx.fillStyle = WALL_TOP_HIGHLIGHT_COLOR;
    ctx.fillRect(leftPx, topPx - wallHeightPx + depthPx - 1, widthPx, 1);
  }
  ctx.strokeStyle = WALL_EDGE_COLOR;
  ctx.lineWidth = WALL_EDGE_WIDTH_PX;
  if (wall.axis === "horizontal") ctx.strokeRect(leftPx, topPx - wallHeightPx, widthPx, depthPx);
  else ctx.strokeRect(leftPx + sideDepthPx, topPx - wallHeightPx, widthPx, depthPx);
  // Divider walls end in a lit post cap, so partitions read as built pieces rather than lines.
  if (wall.axis === "vertical" && !wall.id.includes(":") && p.pxPerM >= 8) {
    const cap = Math.max(3, Math.round(depthPx > widthPx ? widthPx * 1.8 : widthPx * 1.8));
    // Round each cap inward so it never spills past the span's end into a doorway.
    for (const end of [Math.ceil(topPx - wallHeightPx), Math.floor(topPx + depthPx - wallHeightPx - cap)]) {
      ctx.fillStyle = NIGHT.post;
      ctx.fillRect(Math.round(leftPx + sideDepthPx + widthPx / 2 - cap / 2), end, cap, cap);
      ctx.fillStyle = NIGHT.cyan;
      ctx.fillRect(Math.round(leftPx + sideDepthPx + widthPx / 2 - 1), end + 1, 2, 1);
    }
  }
  ctx.restore();
}

function drawDoorThreshold(ctx: CanvasRenderingContext2D, p: Map2dProjection, wall: RoomLayoutWall, door: RoomLayoutDoor): void {
  const thicknessM = map2dWallThicknessPx(wall.thickness, p.pxPerM) / p.pxPerM;
  const footprint = map2dDoorFootprint(wall, door, thicknessM);
  const screen = worldToScreen(p, footprint);
  const widthPx = footprint.width * p.pxPerM;
  const depthPx = footprint.depth * p.pxPerM;
  const horizontal = wall.axis === "horizontal";
  ctx.strokeStyle = DOOR_THRESHOLD_COLOR;
  ctx.lineWidth = DOOR_THRESHOLD_WIDTH_PX;
  ctx.beginPath();
  ctx.moveTo(screen.x - (horizontal ? widthPx / 2 : 0), screen.y - (horizontal ? 0 : depthPx / 2));
  ctx.lineTo(screen.x + (horizontal ? widthPx / 2 : 0), screen.y + (horizontal ? 0 : depthPx / 2));
  ctx.stroke();
}

function drawAnimatedDoorLeaf(ctx: CanvasRenderingContext2D, p: Map2dProjection, wall: RoomLayoutWall,
  hingeX: number, hingeZ: number, leafWidth: number, direction: number, swingSign: number, progress: number, faded: boolean): void {
  if (progress <= 0.001) return;
  const swingRad = swingSign * progress * Math.PI / 2;
  const horizontal = wall.axis === "horizontal";
  const baseDx = horizontal ? direction * leafWidth : 0;
  const baseDz = horizontal ? 0 : direction * leafWidth;
  const dx = baseDx * Math.cos(swingRad) + baseDz * Math.sin(swingRad);
  const dz = -baseDx * Math.sin(swingRad) + baseDz * Math.cos(swingRad);
  const start = worldToScreen(p, { x: hingeX, z: hingeZ });
  const end = worldToScreen(p, { x: hingeX + dx, z: hingeZ + dz });
  const heightPx = Math.min(wall.height, 2.05) * p.pxPerM * WALL_HEIGHT_PROJECTION_RATIO;
  ctx.save();
  if (faded) ctx.globalAlpha = WALL_OCCLUDED_OPACITY;
  ctx.fillStyle = darkenWallColor(wall.color ?? DOOR_PANEL_COLOR, 0.7);
  ctx.beginPath(); ctx.moveTo(start.x, start.y); ctx.lineTo(end.x, end.y);
  ctx.lineTo(end.x + 1.5, end.y - heightPx + 1.5); ctx.lineTo(start.x + 1.5, start.y - heightPx + 1.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = DOOR_PANEL_COLOR;
  ctx.strokeStyle = "#8d633e";
  ctx.lineWidth = WALL_EDGE_WIDTH_PX;
  ctx.beginPath(); ctx.moveTo(start.x, start.y - heightPx); ctx.lineTo(end.x, end.y - heightPx);
  ctx.lineTo(end.x, end.y); ctx.lineTo(start.x, start.y); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawDoorway(ctx: CanvasRenderingContext2D, p: Map2dProjection, wall: RoomLayoutWall,
  door: RoomLayoutDoor, actors: readonly Map2dActorPoint[], openProgress: number): void {
  const faded = actors.some(actor => actor.local && wallOccludesActor(wall, actor));
  const midpointX = wall.x + (wall.axis === "horizontal" ? door.offset : 0);
  const midpointZ = wall.z + (wall.axis === "vertical" ? door.offset : 0);
  const jambHeight = Math.min(wall.height, 2.15);
  const jambLength = Math.min(DOOR_FRAME_WIDTH_M, Math.max(0.08, door.width * 0.16));
  for (const side of [-1, 1]) {
    const jamb: RoomLayoutWall = {
      ...wall,
      id: `${wall.id}:${door.id}:jamb:${side}`,
      x: midpointX + (wall.axis === "horizontal" ? side * (door.width / 2 - jambLength / 2) : 0),
      z: midpointZ + (wall.axis === "vertical" ? side * (door.width / 2 - jambLength / 2) : 0),
      length: jambLength,
      height: jambHeight,
      color: DOOR_FRAME_COLOR,
      finish: undefined,
    };
    drawWallSpan(ctx, p, jamb, faded);
  }
  if (door.kind === "opening") { drawDoorThreshold(ctx, p, wall, door); return; }
  const horizontal = wall.axis === "horizontal";
  const leafCount = door.leaves ?? 1;
  const leafWidth = door.width / leafCount * 0.88;
  const leafThickness = Math.max(0.06, wall.thickness * 0.42);
  for (let index = 0; index < leafCount; index += 1) {
    const side = leafCount === 1 ? -1 : (index === 0 ? -1 : 1);
    const offset = (index - (leafCount - 1) / 2) * door.width / leafCount;
    const hingeX = midpointX + (horizontal ? side * door.width / 2 : 0);
    const hingeZ = midpointZ + (horizontal ? 0 : side * door.width / 2);
    if (openProgress > 0.001) {
      const swingSign = horizontal ? side : -side;
      drawAnimatedDoorLeaf(ctx, p, wall, hingeX, hingeZ, leafWidth, -side, swingSign, openProgress, faded);
    } else {
      const leaf: RoomLayoutWall = {
        ...wall,
        id: `${wall.id}:${door.id}:leaf:${index}`,
        x: midpointX + (horizontal ? offset : 0),
        z: midpointZ + (horizontal ? 0 : offset),
        length: leafWidth,
        thickness: leafThickness,
        height: Math.min(wall.height, 2.05),
        color: DOOR_PANEL_COLOR,
        finish: undefined,
      };
      drawWallSpan(ctx, p, leaf, faded);
    }
  }
  drawDoorThreshold(ctx, p, wall, door);
}

function segmentWall(wall: RoomLayoutWall, segment: SolidWallSpan): RoomLayoutWall {
  const midpointM = (segment.start + segment.end) / 2;
  return { ...wall, length: segment.end - segment.start,
    x: wall.x + (wall.axis === "horizontal" ? midpointM : 0),
    z: wall.z + (wall.axis === "vertical" ? midpointM : 0) };
}

export type Map2dWallDrawItem = { depth: number; visualBounds: WallVisualBounds; /** Ground footprint of a vertical span, for the person-beside-wall rule. */ bounds?: { left: number; right: number; far: number; near: number }; draw(ctx: CanvasRenderingContext2D, p: Map2dProjection, actors?: readonly Map2dActorPoint[], doorProgress?: ReadonlyMap<string, number>): void };
const wallDrawItemsCache = new WeakMap<RoomLayout, readonly Map2dWallDrawItem[]>();

type Map2dWallLayoutIndex = {
  wallsById: ReadonlyMap<string, RoomLayoutWall>;
  doorsByWallId: ReadonlyMap<string, readonly RoomLayoutDoor[]>;
  wallColors: ReadonlyMap<string, string>;
};
const wallLayoutIndexCache = new WeakMap<RoomLayout, Map2dWallLayoutIndex>();

export function map2dWallLayoutIndex(layout: RoomLayout): Map2dWallLayoutIndex {
  const cached = wallLayoutIndexCache.get(layout);
  if (cached) return cached;
  const wallsById = new Map(layout.walls.map(wall => [wall.id, wall]));
  const doorBuckets = new Map<string, RoomLayoutDoor[]>();
  for (const door of layout.doors) {
    const bucket = doorBuckets.get(door.wallId);
    if (bucket) bucket.push(door);
    else doorBuckets.set(door.wallId, [door]);
  }
  const wallColors = new Map(layout.walls.flatMap(wall => {
    const color = wall.color ?? adjacentZoneColor(wall, layout) ?? WALL_CAP_COLOR;
    return [[wall.id, color] as const];
  }));
  const index = { wallsById, doorsByWallId: doorBuckets, wallColors };
  wallLayoutIndexCache.set(layout, index);
  return index;
}

/** One painter item per solid span lets nearer props cover walls and walls hide props behind them. */
export function map2dWallDrawItems(layout: RoomLayout): readonly Map2dWallDrawItem[] {
  const cached = wallDrawItemsCache.get(layout);
  if (cached) return cached;
  const items: Map2dWallDrawItem[] = [];
  const { doorsByWallId, wallColors } = map2dWallLayoutIndex(layout);
  for (const wall of layout.walls) {
    const doors = doorsByWallId.get(wall.id) ?? [];
    const owner = layout.zones.find((zone) => wall.id.startsWith(`${zone.id}-wall-`));
    const front = Boolean(owner) && wall.axis === "horizontal" && wall.z > owner!.z;
    const windowed = !front && roomWallHasWindow(wall, owner, layout.zones, layout.doors);
    for (const segment of roomWallSolidSegments(wall, doors)) {
      const span = segmentWall({ ...wall, height: front ? wall.height * FRONT_WALL_HEIGHT_RATIO : wall.height, color: wallColors.get(wall.id) ?? WALL_CAP_COLOR, finish: wallFinishFor(wall, layout.zones) }, segment);
      // Sort horizontal walls at their near edge, not their centre, so a
      // character or prop just behind the wall cannot paint over its face.
      const depth = span.z + (span.axis === "horizontal" ? span.thickness / 2 : 0);
      const bounds = span.axis === "vertical" ? { left: span.x - span.thickness / 2, right: span.x + span.thickness / 2, far: span.z - span.length / 2, near: span.z + span.length / 2 } : undefined;
      const visualBounds = wallVisualBounds(span.x, span.z, span.axis === "horizontal" ? span.length : span.thickness,
        span.axis === "horizontal" ? span.thickness : span.length, span.height);
      items.push({ depth, visualBounds, ...(bounds ? { bounds } : {}), draw: (ctx, p, actors = []) => drawWallSpan(ctx, p, span, actors.some(actor => actor.local && wallOccludesActor(span, actor)), windowed) });
    }
    for (const door of doors) {
      const thresholdDepth = wall.z + (wall.axis === "vertical" ? door.offset : 0);
      const horizontal = wall.axis === "horizontal";
      const visualBounds = wallVisualBounds(wall.x + (horizontal ? door.offset : 0), wall.z + (horizontal ? 0 : door.offset),
        horizontal ? door.width : wall.thickness, horizontal ? wall.thickness : door.width, wall.height);
      items.push({ depth: thresholdDepth, visualBounds, draw: (ctx, p, actors = [], doorProgress) => drawDoorway(ctx, p, wall, door, actors, doorProgress?.get(door.id) ?? 0) });
    }
  }
  items.sort((a, b) => a.depth - b.depth);
  wallDrawItemsCache.set(layout, items);
  return items;
}

export function drawMap2dWalls(ctx: CanvasRenderingContext2D, p: Map2dProjection, layout: RoomLayout): void {
  ctx.save();
  for (const item of map2dWallDrawItems(layout)) item.draw(ctx, p);
  ctx.restore();
}
