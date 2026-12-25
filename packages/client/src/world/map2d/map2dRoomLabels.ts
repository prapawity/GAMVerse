import { WALL_REACH_M, wallPieces, type RoomLayout, type RoomLayoutZone, type WallPiece } from "@gammyverse/shared";
import { onLevelOf, worldToScreen, type Map2dProjection } from "./map2dProjection";
import { wallAlpha, wallFaceM, type Map2dActorPoint } from "./map2dWallDrawing";
import type { StandingThing } from "./map2dHills";
import { PAPER_FONT } from "./map2dPaper";
import type { NameRect } from "../people/nameLayout";
import { abbreviateRoomName } from "../roomLabel";
import { ROOM_SIGN } from "../roomSign";

const HORIZONTAL_PADDING_PX = 10, SIGN_HEIGHT_PX = 28, FRAME_PX = 2, GAP_PX = 4;
/** Room signs of older maps appear only from this scale on, so that their overview stays clean. */
export const ROOM_LABEL_MIN_SCALE_PX_PER_M = 38;
/** A wall belongs to the far side of a room when it is at most this far from the room's edge. */
const WALL_AT_EDGE_M = 0.6;
/** Pictures and shelves on the wall are behind the sign, people in front of the wall are not. */
const ON_WALL_M = 0.25;
/** Where there is no wall the sign stands on the ground. It is shown while it is no higher than this. */
const STANDING_SIGN_M = 0.8;

export type Map2dRoomSign = NameRect & { text: string; depth: number; stands: StandingThing; wall?: WallPiece };

const farWallsByLayout = new WeakMap<RoomLayout, ReadonlyMap<string, readonly WallPiece[]>>();
/** The pieces of wall, without the doorways, along the far side of every room. */
function farWallsOf(layout: RoomLayout): ReadonlyMap<string, readonly WallPiece[]> {
  let walls = farWallsByLayout.get(layout);
  if (!walls) {
    const pieces = wallPieces(layout).filter((piece) => piece.axis === "horizontal" && !piece.post);
    farWallsByLayout.set(layout, (walls = new Map(layout.zones.map((zone) => [zone.id, pieces.filter((piece) =>
      Math.abs(piece.z - (zone.z - zone.depth / 2)) <= WALL_AT_EDGE_M && Math.abs(piece.x - zone.x) < (piece.length + zone.width) / 2)]))));
  }
  return walls;
}

/** The middle of the sign: as near to the middle of the room as the wall beside its doors allows, else over a door. */
function placeOnWall(zone: RoomLayoutZone, walls: readonly WallPiece[], widthM: number): { wall: WallPiece; x: number } | undefined {
  const places = walls.flatMap((wall) => {
    const from = Math.max(wall.x - wall.length / 2, zone.x - zone.width / 2) + widthM / 2, to = Math.min(wall.x + wall.length / 2, zone.x + zone.width / 2) - widthM / 2;
    return from <= to ? [{ wall, x: Math.max(from, Math.min(to, zone.x)) }] : [];
  }).sort((a, b) => Math.abs(a.x - zone.x) - Math.abs(b.x - zone.x));
  return places[0] ?? (walls[0] && { wall: walls[0], x: zone.x });
}

/** Where the signs of the rooms are on the screen: on the far wall, under its upper edge, as long as they fit there. */
export function placeMap2dRoomSigns(ctx: CanvasRenderingContext2D, p: Map2dProjection, layout: RoomLayout | null): Map2dRoomSign[] {
  if (!layout || (!layout.ground && p.pxPerM < ROOM_LABEL_MIN_SCALE_PX_PER_M)) return [];
  const farWalls = farWallsOf(layout);
  ctx.save();
  ctx.font = PAPER_FONT;
  const signs = layout.zones.flatMap((zone): Map2dRoomSign[] => {
    // A private desk shows whose it is.
    const text = (zone.kind === "private" && zone.ownerUsername?.trim()) || (layout.ground ? zone.name.trim() : abbreviateRoomName(zone.name));
    const widthPx = Math.round(ctx.measureText(text).width) + HORIZONTAL_PADDING_PX * 2, widthM = widthPx / p.pxPerM;
    if (!text || (layout.ground && widthM > zone.width)) return [];
    const { wall, x } = placeOnWall(zone, farWalls.get(zone.id)!, widthM) ?? { wall: undefined, x: zone.x };
    const z = wall ? wall.z + wall.thickness / 2 : zone.z - zone.depth / 2, foot = worldToScreen(wall ? onLevelOf(p, wall, WALL_REACH_M) : onLevelOf(p, zone), { x, z });
    if (wall ? SIGN_HEIGHT_PX + GAP_PX * 2 > wallFaceM(wall) * p.pxPerM : SIGN_HEIGHT_PX > STANDING_SIGN_M * p.pxPerM) return [];
    const leftPx = Math.round(foot.x - widthPx / 2), topPx = Math.round(wall ? foot.y - wallFaceM(wall) * p.pxPerM + GAP_PX : foot.y - SIGN_HEIGHT_PX);
    if (leftPx > p.widthPx || leftPx + widthPx < 0 || topPx > p.heightPx || topPx + SIGN_HEIGHT_PX < 0) return [];
    return [{ text, leftPx, topPx, widthPx, heightPx: SIGN_HEIGHT_PX, depth: z + (wall ? ON_WALL_M : 0), wall,
      stands: { x, z, halfWidthM: widthM / 2, halfDepthM: 0, ...(wall ? { levelReachM: WALL_REACH_M } : {}) } }];
  });
  ctx.restore();
  return signs;
}

export function drawMap2dRoomSign(ctx: CanvasRenderingContext2D, { text, leftPx, topPx, widthPx, heightPx, wall }: Map2dRoomSign, actors: readonly Map2dActorPoint[]): void {
  ctx.save();
  if (wall) ctx.globalAlpha = wallAlpha(wall, actors);
  ctx.fillStyle = ROOM_SIGN.frame;
  ctx.fillRect(leftPx, topPx, widthPx, heightPx);
  ctx.fillStyle = ROOM_SIGN.board;
  ctx.fillRect(leftPx + FRAME_PX, topPx + FRAME_PX, widthPx - FRAME_PX * 2, heightPx - FRAME_PX * 2);
  ctx.font = PAPER_FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = ROOM_SIGN.words;
  ctx.fillText(text, leftPx + widthPx / 2, topPx + heightPx / 2 + 1);
  ctx.restore();
}
