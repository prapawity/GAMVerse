import type { Rgb } from "../voxelArt/artColour.js";
import { ART_VOXELS_PER_M } from "../voxelArt/artGrid.js";
import { roomWallSolidSegments } from "../roomWallSegments.js";
import type { RoomLayout, RoomLayoutDoor, RoomLayoutWall } from "../roomLayout.js";
import { wallFinishFor, type RoomWallFinish } from "../wallFinish.js";
import { roomWallHasWindow } from "./shipWindows.js";
import { DOOR_FRAMES, WALL_LOOKS, wallColour, WINDOW_UNIT_PX, type DoorStyle } from "./wallLooks.js";

export type WallFace = { finish: RoomWallFinish; colour: Rgb; windows?: boolean };
/** One straight box of wall, centred on (x, z). `front` looks south or east, `back` north or west. */
export type WallPiece = {
  id: string; wallId: string; axis: RoomLayoutWall["axis"]; x: number; z: number; length: number; thickness: number; height: number;
  front: WallFace; back: WallFace; cap: Rgb;
  /** A plain post beside a doorway, all in its cap colour. */
  post?: boolean;
  /** The near wall of a closed room: the 2D map draws it low, so that the room behind it stays visible. */
  lowIn2d?: boolean;
};
/** One leaf of a door. It turns around (hingeX, hingeZ); closed it reaches `width` metres in `direction` along the wall. */
export type DoorLeaf = { id: string; doorId: string; axis: RoomLayoutWall["axis"]; hingeX: number; hingeZ: number; direction: 1 | -1; width: number; height: number; openTurn: number; style: DoorStyle };

const POST_M = 3 / ART_VOXELS_PER_M;
const POST_RISE_M = 2 / ART_VOXELS_PER_M;
const DOOR_HEIGHT_M = 2.1;
const DOOR_CLEARANCE_M = 0.02;
const OPEN_TURN_RAD = (88 * Math.PI) / 180;

const doorStyle = (finish: RoomWallFinish): DoorStyle => (finish === "hull" || finish === "panel" ? "ship" : "wood");
const ownerOf = (layout: Pick<RoomLayout, "zones">, wall: RoomLayoutWall) => layout.zones.find((zone) => wall.id.startsWith(`${zone.id}-wall-`));

function piecesOfWall(layout: RoomLayout, wall: RoomLayoutWall, doors: readonly RoomLayoutDoor[]): WallPiece[] {
  const finish = wallFinishFor(wall, layout.zones), owner = ownerOf(layout, wall), horizontal = wall.axis === "horizontal";
  const front: WallFace = { finish, colour: wallColour(finish, wall.color) };
  const back: WallFace = wall.back ? { finish: wall.back.finish, colour: wallColour(wall.back.finish, wall.back.color) } : front;
  const lowIn2d = Boolean(owner) && horizontal && wall.z > owner!.z;
  const at = (offset: number) => ({ x: wall.x + (horizontal ? offset : 0), z: wall.z + (horizontal ? 0 : offset) });
  const piece = (id: string, start: number, end: number, windows: boolean): WallPiece => ({
    id, wallId: wall.id, axis: wall.axis, ...at((start + end) / 2), length: end - start, thickness: wall.thickness, height: wall.height,
    front: windows ? { ...front, windows } : front, back: windows ? { ...back, windows } : back, cap: WALL_LOOKS[finish].cap, ...(lowIn2d ? { lowIn2d } : {}),
  });
  // On a painted map windows are things that people hang on a wall.
  const glazed = !layout.ground && roomWallHasWindow(wall, owner, layout.zones, doors), unit = WINDOW_UNIT_PX / ART_VOXELS_PER_M;
  const walls = roomWallSolidSegments(wall, doors).flatMap(({ start, end }, i) => {
    const units = glazed && !lowIn2d ? Math.floor((end - start) / unit) : 0;
    if (!units) return [piece(`${wall.id}:${i}`, start, end, false)];
    // Whole windows in the middle, plain wall at both ends.
    const margin = (end - start - units * unit) / 2, plain = margin > 0.01 ? [piece(`${wall.id}:${i}a`, start, start + margin, false), piece(`${wall.id}:${i}b`, end - margin, end, false)] : [];
    return [piece(`${wall.id}:${i}`, start + margin, end - margin, true), ...plain];
  });
  const posts = doors.flatMap((door) => [-1, 1].map((side): WallPiece => ({
    ...piece(`${door.id}:post${side}`, 0, POST_M, false), ...at(door.offset + side * (door.width / 2 - POST_M / 2)),
    thickness: wall.thickness + POST_RISE_M * 2, height: wall.height + POST_RISE_M, cap: DOOR_FRAMES[doorStyle(finish)], post: true,
  })));
  return [...walls, ...posts];
}

const doorsOf = (layout: Pick<RoomLayout, "doors">) => {
  const byWall = new Map<string, RoomLayoutDoor[]>();
  for (const door of layout.doors) { const list = byWall.get(door.wallId); if (list) list.push(door); else byWall.set(door.wallId, [door]); }
  return byWall;
};

/** Every wall of the map as boxes with painted faces, the same for both views. */
export function wallPieces(layout: RoomLayout): WallPiece[] {
  const doors = doorsOf(layout);
  return layout.walls.flatMap((wall) => piecesOfWall(layout, wall, doors.get(wall.id) ?? []));
}

/** Every door leaf of the map. Openings have none. Leaves open into the room that the door belongs to. */
export function doorLeaves(layout: RoomLayout): DoorLeaf[] {
  const walls = new Map(layout.walls.map((wall) => [wall.id, wall]));
  return layout.doors.flatMap((door): DoorLeaf[] => {
    const wall = walls.get(door.wallId);
    if (!wall || door.kind === "opening") return [];
    const horizontal = wall.axis === "horizontal", zone = layout.zones.find((candidate) => door.id.startsWith(`${candidate.id}-entrance-`)) ?? ownerOf(layout, wall);
    const inward = Math.sign(horizontal ? (zone?.z ?? wall.z + 1) - wall.z : (zone?.x ?? wall.x + 1) - wall.x) || 1;
    const sides = door.leaves === 2 ? ([-1, 1] as const) : ([-1] as const), opening = door.width - POST_M * 2, style = doorStyle(wallFinishFor(wall, layout.zones));
    return sides.map((side) => {
      const direction = side < 0 ? 1 : -1, hinge = door.offset + side * (opening / 2);
      return {
        id: `${door.id}:${side}`, doorId: door.id, axis: wall.axis, hingeX: wall.x + (horizontal ? hinge : 0), hingeZ: wall.z + (horizontal ? 0 : hinge), direction,
        width: opening / sides.length - DOOR_CLEARANCE_M, height: Math.min(DOOR_HEIGHT_M, wall.height), openTurn: OPEN_TURN_RAD * (horizontal ? -inward : inward) * direction, style,
      };
    });
  });
}
