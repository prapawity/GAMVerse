import { wallPlan } from "../surfaces/wallPlan";
import { artCanvas } from "./artCanvas";
import {
  ART_VOXELS_PER_M, doorPaint, SEE_THROUGH, toneRgb, WALL_LOOKS, WALL_REPEAT_PX, WALL_REACH_M, withShipWindows, rgbHex,
  type DoorLeaf, type RoomLayout, type RoomLayoutWall, type WallFace, type WallPaint, type WallPiece,
} from "@gammyverse/shared";
import { MAP2D_VERTICAL_LIFT_RATIO, onLevelOf, worldToScreen, type Map2dProjection } from "./map2dProjection";
import type { StandingThing } from "./map2dHills";
import { onScreenPixel, smoothsArt } from "./map2dPixels";
import { wallVisualBounds, type WallVisualBounds } from "./map2dWallVisibility";

/** The near wall of a closed room is drawn low, so that one can look into the room from the south. */
const LOW_WALL_RATIO = 0.35;
const OCCLUDED_ALPHA = 0.25;
const GLASS_TINT = [214, 240, 255, 34] as const;
const ACTOR_HALF_WIDTH_M = 0.45;
const LEAF_THICKNESS_M = 3 / ART_VOXELS_PER_M;

export type Map2dActorPoint = { x: number; z: number; local?: boolean };
type Rect = { left: number; top: number; right: number; bottom: number };

const faces = new Map<string, HTMLCanvasElement>();
/** One repeat of a painted wall, `height` pixels tall. Every wall with the same look shares it. */
function paintedFace(key: string, width: number, height: number, paint: () => WallPaint): HTMLCanvasElement {
  const id = `${key}|${width}×${height}`, known = faces.get(id);
  if (known) return known;
  const canvas = artCanvas(), colourAt = paint();
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d")!, image = ctx.createImageData(width, height);
  for (let v = 0; v < height; v += 1) for (let u = 0; u < width; u += 1) {
    const colour = colourAt(u, v, height), at = ((height - 1 - v) * width + u) * 4;
    image.data.set(colour === SEE_THROUGH ? GLASS_TINT : [(colour >> 16) & 255, (colour >> 8) & 255, colour & 255, 255], at);
  }
  ctx.putImageData(image, 0, 0);
  faces.set(id, canvas);
  return canvas;
}
const wallFaceCanvas = (face: WallFace, height: number) => paintedFace(`${face.finish}|${face.colour}|${face.windows ? "windows" : ""}`, WALL_REPEAT_PX, height, () => {
  const paint = WALL_LOOKS[face.finish].paint(face.colour);
  return face.windows ? withShipWindows(paint) : paint;
});

const liftedM = (heightM: number) => heightM * MAP2D_VERTICAL_LIFT_RATIO;
/** How far the south side of a wall reaches up the map. */
export const wallFaceM = (piece: WallPiece) => liftedM(piece.height * (piece.lowIn2d ? LOW_WALL_RATIO : 1));

/** Screen rectangle of a ground area. Edges are rounded, not sizes, so neighbouring pieces meet without a gap. */
function screenRect(p: Map2dProjection, x: number, z: number, width: number, depth: number): Rect {
  const start = worldToScreen(p, { x: x - width / 2, z: z - depth / 2 }), end = worldToScreen(p, { x: x + width / 2, z: z + depth / 2 });
  return { left: onScreenPixel(p, start.x), top: onScreenPixel(p, start.y), right: onScreenPixel(p, end.x), bottom: onScreenPixel(p, end.y) };
}

/** Top edge of a wall: a lit line on its west or far side and a dark one opposite. */
function drawCap(ctx: CanvasRenderingContext2D, p: Map2dProjection, { left, top, right, bottom }: Rect, colour: number, along: WallPiece["axis"]): void {
  const line = Math.max(1, onScreenPixel(p, p.pxPerM / ART_VOXELS_PER_M));
  ctx.fillStyle = rgbHex(colour);
  ctx.fillRect(left, top, right - left, bottom - top);
  const thickness = along === "horizontal" ? bottom - top : right - left;
  if (thickness < line * 3) return;
  ctx.fillStyle = rgbHex(toneRgb(colour, 1.18));
  if (along === "horizontal") ctx.fillRect(left, top, right - left, line); else ctx.fillRect(left, top, line, bottom - top);
  ctx.fillStyle = rgbHex(toneRgb(colour, 0.74));
  if (along === "horizontal") ctx.fillRect(left, bottom - line, right - left, line); else ctx.fillRect(right - line, top, line, bottom - top);
}

function drawPiece(ctx: CanvasRenderingContext2D, p: Map2dProjection, piece: WallPiece, { clearTo, reachesDown }: BesideDoorway): void {
  const horizontal = piece.axis === "horizontal", pixel = p.pxPerM / ART_VOXELS_PER_M;
  const ground = screenRect(p, piece.x, piece.z, horizontal ? piece.length : piece.thickness, horizontal ? piece.thickness : piece.length);
  const lift = onScreenPixel(p, wallFaceM(piece) * p.pxPerM), rows = Math.max(1, Math.round(wallFaceM(piece) * ART_VOXELS_PER_M));
  if (piece.axis === "vertical" && (clearTo !== undefined || reachesDown || piece.post)) {
    const top = clearTo === undefined ? ground.top - lift : Math.max(ground.top - lift, onScreenPixel(p, worldToScreen(p, { x: piece.x, z: clearTo }).y));
    // The posts of a side doorway are seen from above, one at each end of the opening.
    if (piece.post) { drawCap(ctx, p, ground, piece.cap, "horizontal"); return; }
    const bottom = reachesDown ? ground.bottom : ground.bottom - lift;
    if (!reachesDown) { ctx.fillStyle = rgbHex(toneRgb(piece.cap, 0.8)); ctx.fillRect(ground.left, Math.max(top, bottom), ground.right - ground.left, ground.bottom - Math.max(top, bottom)); }
    if (bottom > top) drawCap(ctx, p, { ...ground, top, bottom }, piece.cap, "vertical");
    return;
  }
  // The side that looks south: the whole face of a wall across the screen, only the end of one that runs away from us.
  if (piece.post || !horizontal) {
    ctx.fillStyle = rgbHex(toneRgb(piece.cap, piece.post ? 0.9 : 0.8));
    ctx.fillRect(ground.left, ground.bottom - lift, ground.right - ground.left, lift);
  } else {
    const canvas = wallFaceCanvas(piece.front, rows), skipped = ((piece.patternFrom?.front ?? 0) * ART_VOXELS_PER_M) % WALL_REPEAT_PX, repeats = Math.ceil((skipped + piece.length * ART_VOXELS_PER_M) / WALL_REPEAT_PX);
    const start = worldToScreen(p, { x: piece.x - piece.length / 2 - skipped / ART_VOXELS_PER_M, z: piece.z }).x;
    ctx.imageSmoothingEnabled = smoothsArt(p);
    for (let i = 0; i < repeats; i += 1) {
      const from = Math.max(ground.left, onScreenPixel(p, start + i * WALL_REPEAT_PX * pixel)), to = Math.min(ground.right, onScreenPixel(p, start + (i + 1) * WALL_REPEAT_PX * pixel)), u = i ? 0 : skipped;
      if (to > 0 && from < p.widthPx && to > from) ctx.drawImage(canvas, u, 0, Math.min(WALL_REPEAT_PX - u, (to - from) / pixel), rows, from, ground.bottom - lift, to - from, lift);
    }
  }
  drawCap(ctx, p, { ...ground, top: ground.top - lift, bottom: ground.bottom - lift }, piece.cap, piece.axis);
}

/** Where the free end of a leaf is, relative to its hinge, for a door opened by `progress` (0 closed, 1 open). */
export function doorLeafReach(leaf: DoorLeaf, progress: number): { dx: number; dz: number } {
  const turn = leaf.openTurn * progress, along = leaf.direction * leaf.width;
  return leaf.axis === "horizontal" ? { dx: along * Math.cos(turn), dz: -along * Math.sin(turn) } : { dx: along * Math.sin(turn), dz: along * Math.cos(turn) };
}

/** A door leaf is a painted board: its picture is slanted along the leaf, with the top edge drawn over it. */
function drawLeaf(ctx: CanvasRenderingContext2D, p: Map2dProjection, leaf: DoorLeaf, progress: number): void {
  const { dx, dz } = doorLeafReach(leaf, progress), hinge = worldToScreen(p, { x: leaf.hingeX, z: leaf.hingeZ }), end = worldToScreen(p, { x: leaf.hingeX + dx, z: leaf.hingeZ + dz });
  // A closed leaf across a side doorway is seen from above, like the wall beside it. It rises as it opens into the room.
  const raised = leaf.axis === "vertical" ? Math.min(1, Math.abs(dx) / leaf.width) : 1, lift = liftedM(leaf.height) * raised * p.pxPerM, columns = Math.max(1, Math.round(leaf.width * ART_VOXELS_PER_M)), rows = Math.max(1, Math.round(liftedM(leaf.height) * ART_VOXELS_PER_M));
  const board = paintedFace(`door|${leaf.style}`, columns, rows, () => doorPaint(leaf.style, columns)), thickness = Math.max(2, LEAF_THICKNESS_M * p.pxPerM);
  const edge = leaf.style === "wood" ? 0x8a5528 : 0x3d465c;
  ctx.save();
  ctx.fillStyle = rgbHex(edge);
  ctx.fillRect(onScreenPixel(p, end.x - thickness / 2), onScreenPixel(p, end.y - lift), onScreenPixel(p, thickness), onScreenPixel(p, lift));
  if (Math.abs(end.x - hinge.x) > 1) {
    ctx.save();
    ctx.transform((end.x - hinge.x) / columns, (end.y - hinge.y) / columns, 0, lift / rows, hinge.x, hinge.y - lift);
    ctx.imageSmoothingEnabled = smoothsArt(p);
    ctx.drawImage(board, 0, 0);
    ctx.restore();
  }
  ctx.strokeStyle = rgbHex(edge);
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.moveTo(hinge.x, hinge.y - lift);
  ctx.lineTo(end.x, end.y - lift);
  ctx.stroke();
  ctx.restore();
}

/** True when the wall would hide someone standing behind it. */
function hides(piece: WallPiece, actor: Map2dActorPoint): boolean {
  if (piece.axis === "vertical") return false;
  const near = piece.z + piece.thickness / 2;
  return Math.abs(actor.x - piece.x) <= piece.length / 2 + ACTOR_HALF_WIDTH_M && actor.z <= near && actor.z >= near - wallFaceM(piece) - piece.thickness;
}
/** A wall, and what hangs on it, is drawn faintly while it hides the own person. */
export const wallAlpha = (piece: WallPiece, actors: readonly Map2dActorPoint[]) => (actors.some((actor) => actor.local && hides(piece, actor)) ? OCCLUDED_ALPHA : 1);

type Footprint = { left: number; right: number; far: number; near: number };
export type DoorProgress = ReadonlyMap<string, number>;
export type Map2dWallDrawItem = {
  /** Where it stands among people and things. A door leaf moves as it opens. */
  depth(doorProgress?: DoorProgress): number;
  visualBounds: WallVisualBounds;
  /** The ground it stands on, for the hills that hide it. */
  stands: StandingThing;
  /** Ground of a wall that runs away from us, for the rule about people standing beside deep things. */
  bounds?: Footprint;
  /** The door that a leaf belongs to. */
  doorId?: string;
  /** Whether a wall is drawn faintly because it hides the own person. */
  fades?(actors: readonly Map2dActorPoint[]): boolean;
  draw(ctx: CanvasRenderingContext2D, p: Map2dProjection, actors?: readonly Map2dActorPoint[], doorProgress?: DoorProgress): void;
};

/**
 * An opening in a wall that runs away from us. Such a wall shows only its top edge, which lies further up the map than
 * its foot. Drawn like that the gap would be seen that far north of the way through, so beside a doorway the wall comes
 * down to the ground: it ends where the opening begins and goes on where it ends.
 */
type SideDoorway = { wallId: string; from: number; to: number };
const sideDoorways = (layout: RoomLayout): SideDoorway[] => layout.doors.flatMap((door) => {
  const wall = map2dWallsById(layout).get(door.wallId), middle = wall && wall.z + door.offset;
  return middle !== undefined && wall?.axis === "vertical" ? [{ wallId: wall.id, from: middle - door.width / 2, to: middle + door.width / 2 }] : [];
});
const TOUCHES_M = 0.01;
/** What a side doorway changes for a piece of its wall. `clearTo`: nothing is drawn north of this line. `reachesDown`: its top edge goes on to its foot. */
type BesideDoorway = { clearTo?: number; reachesDown?: boolean };
function besideDoorway(piece: WallPiece, doorways: readonly SideDoorway[]): BesideDoorway {
  if (piece.axis === "horizontal") return {};
  const far = piece.z - piece.length / 2, near = piece.z + piece.length / 2, own = doorways.filter(({ wallId }) => wallId === piece.wallId);
  const clearTo = Math.max(...own.filter(({ to }) => to <= far + TOUCHES_M).map(({ to }) => to));
  return { ...(Number.isFinite(clearTo) ? { clearTo } : {}), ...(own.some(({ from }) => Math.abs(from - near) < TOUCHES_M) ? { reachesDown: true } : {}) };
}

function pieceItem(piece: WallPiece, doorways: readonly SideDoorway[]): Map2dWallDrawItem {
  const horizontal = piece.axis === "horizontal", width = horizontal ? piece.length : piece.thickness, depth = horizontal ? piece.thickness : piece.length, near = piece.z + depth / 2;
  const seeThrough = !horizontal || piece.post || WALL_LOOKS[piece.front.finish].glass, beside = besideDoorway(piece, doorways);
  return {
    // A wall lies in front of everything north of its near edge.
    depth: () => near, stands: { x: piece.x, z: piece.z, halfWidthM: width / 2, halfDepthM: depth / 2, levelReachM: WALL_REACH_M }, visualBounds: wallVisualBounds(piece.x, piece.z, width, depth, piece.height),
    ...(horizontal ? {} : { bounds: { left: piece.x - width / 2, right: piece.x + width / 2, far: piece.z - depth / 2, near } }),
    ...(seeThrough ? {} : { fades: (actors: readonly Map2dActorPoint[]) => wallAlpha(piece, actors) < 1 }),
    draw(ctx, p, actors = []) {
      ctx.save();
      if (!seeThrough) ctx.globalAlpha = wallAlpha(piece, actors);
      drawPiece(ctx, { ...p, heightAt: () => piece.groundM }, piece, beside);
      ctx.restore();
    },
  };
}
function leafItem(leaf: DoorLeaf): Map2dWallDrawItem {
  const progressOf = (doorProgress?: DoorProgress) => doorProgress?.get(leaf.doorId) ?? 0;
  return {
    doorId: leaf.doorId,
    stands: { x: leaf.hingeX, z: leaf.hingeZ, halfWidthM: leaf.width, halfDepthM: 0, levelReachM: WALL_REACH_M },
    depth: (doorProgress) => leaf.hingeZ + Math.max(0, doorLeafReach(leaf, progressOf(doorProgress)).dz), visualBounds: wallVisualBounds(leaf.hingeX, leaf.hingeZ, leaf.width * 2, leaf.width * 2, leaf.height),
    draw: (ctx, p, _actors, doorProgress) => drawLeaf(ctx, onLevelOf(p, { x: leaf.hingeX, z: leaf.hingeZ }, WALL_REACH_M), leaf, progressOf(doorProgress)),
  };
}

const itemsByLayout = new WeakMap<RoomLayout, readonly Map2dWallDrawItem[]>();
/** Every wall, post and door leaf of the map as one thing to draw. */
export function map2dWallDrawItems(layout: RoomLayout, heightAt?: Map2dProjection["heightAt"]): readonly Map2dWallDrawItem[] {
  let items = itemsByLayout.get(layout);
  if (!items) {
    const doorways = sideDoorways(layout), { pieces, leaves } = wallPlan(layout, heightAt);
    itemsByLayout.set(layout, (items = [...pieces.map((piece) => pieceItem(piece, doorways)), ...leaves.map(leafItem)]));
  }
  return items;
}

const wallsByLayout = new WeakMap<RoomLayout, ReadonlyMap<string, RoomLayoutWall>>();
export function map2dWallsById(layout: RoomLayout): ReadonlyMap<string, RoomLayoutWall> {
  let walls = wallsByLayout.get(layout);
  if (!walls) wallsByLayout.set(layout, (walls = new Map(layout.walls.map((wall) => [wall.id, wall]))));
  return walls;
}
