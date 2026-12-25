import { roomPropDefinition, WALL_REACH_M, wallPieces, type RoomLayout, type RoomLayoutZone, type WallPiece } from "@gammyverse/shared";
import { MAP2D_VERTICAL_LIFT_RATIO, onLevelOf, worldToScreen, type Map2dProjection } from "./map2dProjection";
import { wallThings } from "./map2dWallThings";
import { wallAlpha, wallFaceM, type Map2dActorPoint } from "./map2dWallDrawing";
import type { StandingThing } from "./map2dHills";
import { PAPER_FONT } from "./map2dPaper";
import type { NameRect } from "../people/nameLayout";
import { abbreviateRoomName } from "../roomLabel";
import { ROOM_SIGN } from "../roomSign";
import { namedInVillage } from "./map2dVillageSigns";

const HORIZONTAL_PADDING_PX = 10, SIGN_HEIGHT_PX = 28, FRAME_PX = 2, GAP_PX = 4;
/** Room signs of older maps appear only from this scale on, so that their overview stays clean. */
export const ROOM_LABEL_MIN_SCALE_PX_PER_M = 38;
/** A wall, and what hangs on it, belongs to the far side of a room when it is at most this far from the room's edge. */
const WALL_AT_EDGE_M = 0.6;
/** The sign hangs just in front of the wall and of everything else on it. */
const IN_FRONT_M = 0.001;
/** Where there is no wall the sign stands on the ground. It is shown while it is no higher than this. */
const STANDING_SIGN_M = 0.8;

export type Map2dRoomSign = NameRect & { text: string; depth: number; stands: StandingThing; wall?: WallPiece };

type Stretch = { from: number; to: number };
/** The far side of a room: its pieces of wall without the doorways, and what hangs there. `topM`: how far up the map it reaches from the foot of the wall. */
type FarSide = { walls: readonly WallPiece[]; things: readonly (Stretch & { z: number; topM: number })[] };

const farSidesByLayout = new WeakMap<RoomLayout, ReadonlyMap<string, FarSide>>();
function farSidesOf(layout: RoomLayout): ReadonlyMap<string, FarSide> {
  let sides = farSidesByLayout.get(layout);
  if (!sides) {
    const pieces = wallPieces(layout).filter((piece) => piece.axis === "horizontal" && !piece.post), hung = [...wallThings(layout).values()].filter(({ inSight }) => inSight).map(({ shown }) => shown);
    const along = <T extends { x: number; z: number }>(zone: RoomLayoutZone, things: readonly T[], lengthOf: (thing: T) => number) => things.filter((thing) =>
      Math.abs(thing.z - (zone.z - zone.depth / 2)) <= WALL_AT_EDGE_M && Math.abs(thing.x - zone.x) < (lengthOf(thing) + zone.width) / 2);
    farSidesByLayout.set(layout, (sides = new Map(layout.zones.map((zone) => [zone.id, {
      walls: along(zone, pieces, (piece) => piece.length),
      things: along(zone, hung, (prop) => prop.width).map((prop) => ({ from: prop.x - prop.width / 2, to: prop.x + prop.width / 2, z: prop.z, topM: ((prop.elevation ?? 0) + roomPropDefinition(prop.asset)!.height) * MAP2D_VERTICAL_LIFT_RATIO })),
    }]))));
  }
  return sides;
}

/** The middle of the sign: as near to the middle of the room as doors, windows and pictures allow, else over a window, else over a door. */
function placeOnWall(zone: RoomLayoutZone, { walls, things }: FarSide, widthM: number, heightM: number): { wall: WallPiece; x: number } | undefined {
  const stretches = walls.map((wall) => ({ wall, from: Math.max(wall.x - wall.length / 2, zone.x - zone.width / 2), to: Math.min(wall.x + wall.length / 2, zone.x + zone.width / 2) }));
  const free = stretches.flatMap((stretch) => things.filter((thing) => thing.topM > wallFaceM(stretch.wall) - heightM).reduce<typeof stretches>((rest, thing) =>
    rest.flatMap((part) => (thing.to <= part.from || thing.from >= part.to ? [part] : [{ ...part, to: thing.from }, { ...part, from: thing.to }])), [stretch]));
  const nearest = (parts: typeof stretches) => parts.filter(({ from, to }) => to - from >= widthM)
    .map(({ wall, from, to }) => ({ wall, x: Math.max(from + widthM / 2, Math.min(to - widthM / 2, zone.x)) })).sort((a, b) => Math.abs(a.x - zone.x) - Math.abs(b.x - zone.x))[0];
  return nearest(free) ?? nearest(stretches) ?? (walls[0] && { wall: walls[0], x: zone.x });
}

/** Where the signs of the rooms are on the screen: on the far wall, under its upper edge, as long as they fit there. */
export function placeMap2dRoomSigns(ctx: CanvasRenderingContext2D, p: Map2dProjection, layout: RoomLayout | null): Map2dRoomSign[] {
  if (!layout || (!layout.ground && p.pxPerM < ROOM_LABEL_MIN_SCALE_PX_PER_M)) return [];
  const farSides = farSidesOf(layout), heightM = (SIGN_HEIGHT_PX + GAP_PX * 2) / p.pxPerM;
  ctx.save();
  ctx.font = PAPER_FONT;
  const signs = layout.zones.flatMap((zone): Map2dRoomSign[] => {
    if (namedInVillage(layout, zone.id)) return [];
    // A private desk shows whose it is.
    const text = (zone.kind === "private" && zone.ownerUsername?.trim()) || (layout.ground ? zone.name.trim() : abbreviateRoomName(zone.name));
    const widthPx = Math.round(ctx.measureText(text).width) + HORIZONTAL_PADDING_PX * 2, widthM = widthPx / p.pxPerM;
    if (!text || (layout.ground && widthM > zone.width)) return [];
    const side = farSides.get(zone.id)!, { wall, x } = placeOnWall(zone, side, widthM, heightM) ?? { wall: undefined, x: zone.x };
    const z = wall ? wall.z + wall.thickness / 2 : zone.z - zone.depth / 2, foot = worldToScreen(wall ? onLevelOf(p, wall, WALL_REACH_M) : onLevelOf(p, zone), { x, z });
    if (wall ? heightM > wallFaceM(wall) : SIGN_HEIGHT_PX > STANDING_SIGN_M * p.pxPerM) return [];
    const leftPx = Math.round(foot.x - widthPx / 2), topPx = Math.round(wall ? foot.y - wallFaceM(wall) * p.pxPerM + GAP_PX : foot.y - SIGN_HEIGHT_PX);
    if (leftPx > p.widthPx || leftPx + widthPx < 0 || topPx > p.heightPx || topPx + SIGN_HEIGHT_PX < 0) return [];
    return [{ text, leftPx, topPx, widthPx, heightPx: SIGN_HEIGHT_PX, depth: wall ? Math.max(z, ...side.things.map((thing) => thing.z)) + IN_FRONT_M : z, wall,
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
