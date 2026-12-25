import type { Rgb } from "../voxelArt/artColour.js";
import { ART_VOXELS_PER_M } from "../voxelArt/artGrid.js";
import { roomWallSolidSegments } from "../roomWallSegments.js";
import type { RoomLayout, RoomLayoutDoor, RoomLayoutWall } from "../roomLayout.js";
import { wallFinishFor, type RoomWallFinish } from "../wallFinish.js";
import { roomWallHasWindow } from "./shipWindows.js";
import { FLOOR_LOOKS } from "./floorLooks.js";
import { groundHeight, standingLevel, WALL_REACH_M, type GroundHeight } from "./groundPlan.js";
import { wallRuns } from "./wallGround.js";
import { DOOR_FRAMES, WALL_LOOKS, wallColour, WINDOW_UNIT_PX, type DoorStyle } from "./wallLooks.js";

export type WallFace = { finish: RoomWallFinish; colour: Rgb; windows?: boolean };
/** One straight box of wall on level ground, centred on (x, z). `front` looks south or east, `back` north or west. */
export type WallPiece = {
  id: string; wallId: string; axis: RoomLayoutWall["axis"]; x: number; z: number; length: number; thickness: number; height: number;
  front: WallFace; back: WallFace; cap: Rgb;
  /** Height of the ground it stands on, in metres. */
  groundM: number;
  /** Where the pattern of a wall that is cut into pieces goes on, in metres from its left end as one looks at that side. */
  patternFrom?: { front: number; back: number };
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
/** How far beside the middle of a wall the floor of its two sides is looked up. */
const BESIDE_WALL_M = 0.35;
type InsideOf = (wall: RoomLayoutWall) => -1 | 0 | 1;

/** Which side of a wall is indoors, by the floors of a painted map: 1 south or east, -1 north or west, 0 when both sides are alike. */
function insideByFloors(layout: Pick<RoomLayout, "floors">): InsideOf {
  const floors = [...(layout.floors ?? [])].reverse(), indoors = (x: number, z: number) => {
    const floor = floors.find((item) => { const dx = Math.abs(x - item.x) / (item.width / 2), dz = Math.abs(z - item.z) / (item.depth / 2); return item.shape === "round" ? Math.hypot(dx, dz) <= 1 : dx <= 1 && dz <= 1; });
    return floor !== undefined && FLOOR_LOOKS[floor.look].place === "indoor";
  };
  return (wall) => {
    const flat = wall.axis === "horizontal", after = indoors(wall.x + (flat ? 0 : BESIDE_WALL_M), wall.z + (flat ? BESIDE_WALL_M : 0)), before = indoors(wall.x - (flat ? 0 : BESIDE_WALL_M), wall.z - (flat ? BESIDE_WALL_M : 0));
    return after === before ? 0 : after ? 1 : -1;
  };
}
const ownerOf = (layout: Pick<RoomLayout, "zones">, wall: RoomLayoutWall) => layout.zones.find((zone) => wall.id.startsWith(`${zone.id}-wall-`));

function piecesOfWall(layout: RoomLayout, wall: RoomLayoutWall, doors: readonly RoomLayoutDoor[], insideOf: InsideOf | null, heightAt: GroundHeight): WallPiece[] {
  const finish = wallFinishFor(wall, layout.zones), owner = ownerOf(layout, wall), horizontal = wall.axis === "horizontal";
  const front: WallFace = { finish, colour: wallColour(finish, wall.color) };
  const back: WallFace = wall.back ? { finish: wall.back.finish, colour: wallColour(wall.back.finish, wall.back.color) } : front;
  const lowIn2d = horizontal && (insideOf ? insideOf(wall) === -1 : owner !== undefined && wall.z > owner.z);
  const at = (offset: number) => ({ x: wall.x + (horizontal ? offset : 0), z: wall.z + (horizontal ? 0 : offset) });
  const piece = (id: string, start: number, end: number, windows: boolean): WallPiece => ({
    id, wallId: wall.id, axis: wall.axis, ...at((start + end) / 2), length: end - start, thickness: wall.thickness, height: wall.height,
    front: windows ? { ...front, windows } : front, back: windows ? { ...back, windows } : back, cap: WALL_LOOKS[finish].cap, groundM: 0, ...(lowIn2d ? { lowIn2d } : {}),
  });
  // On a painted map windows are things that people hang on a wall.
  const glazed = !layout.ground && roomWallHasWindow(wall, owner, layout.zones, doors), unit = WINDOW_UNIT_PX / ART_VOXELS_PER_M, runs = wallRuns(layout, wall);
  const walls = roomWallSolidSegments(wall, doors).flatMap(({ start, end }, i) => {
    const units = glazed && !lowIn2d ? Math.floor((end - start) / unit) : 0;
    if (!units) return runs(start, end).map((run, part): WallPiece => {
      const before = run.start - start, after = end - run.end, patternFrom = horizontal ? { front: before, back: after } : { front: after, back: before };
      return { ...piece(`${wall.id}:${i}${part ? `:${part}` : ""}`, run.start, run.end, false), groundM: run.groundM, ...(before || after ? { patternFrom } : {}) };
    });
    // Whole windows in the middle, plain wall at both ends.
    const margin = (end - start - units * unit) / 2, plain = margin > 0.01 ? [piece(`${wall.id}:${i}a`, start, start + margin, false), piece(`${wall.id}:${i}b`, end - margin, end, false)] : [];
    return [piece(`${wall.id}:${i}`, start + margin, end - margin, true), ...plain];
  });
  const posts = doors.flatMap((door) => [-1, 1].map((side): WallPiece => {
    const place = at(door.offset + side * (door.width / 2 - POST_M / 2));
    return {
      ...piece(`${door.id}:post${side}`, 0, POST_M, false), ...place, groundM: standingLevel(heightAt, place, WALL_REACH_M),
      thickness: wall.thickness + POST_RISE_M * 2, height: wall.height + POST_RISE_M, cap: DOOR_FRAMES[doorStyle(finish)], post: true,
    };
  }));
  return [...walls, ...posts];
}

const doorsOf = (layout: Pick<RoomLayout, "doors">) => {
  const byWall = new Map<string, RoomLayoutDoor[]>();
  for (const door of layout.doors) { const list = byWall.get(door.wallId); if (list) list.push(door); else byWall.set(door.wallId, [door]); }
  return byWall;
};

/** Every wall of the map as boxes with painted faces, the same for both views. */
export function wallPieces(layout: RoomLayout): WallPiece[] {
  const doors = doorsOf(layout), insideOf = layout.ground ? insideByFloors(layout) : null, heightAt = groundHeight(layout);
  return layout.walls.flatMap((wall) => piecesOfWall(layout, wall, doors.get(wall.id) ?? [], insideOf, heightAt));
}

/** Every door leaf of the map. Openings have none. Leaves open into the room that the door belongs to. */
export function doorLeaves(layout: RoomLayout): DoorLeaf[] {
  const walls = new Map(layout.walls.map((wall) => [wall.id, wall])), insideOf = layout.ground ? insideByFloors(layout) : null;
  return layout.doors.flatMap((door): DoorLeaf[] => {
    const wall = walls.get(door.wallId);
    if (!wall || door.kind === "opening") return [];
    const horizontal = wall.axis === "horizontal", zone = layout.zones.find((candidate) => door.id.startsWith(`${candidate.id}-entrance-`)) ?? ownerOf(layout, wall);
    const inward = insideOf?.(wall) || Math.sign(horizontal ? (zone?.z ?? wall.z + 1) - wall.z : (zone?.x ?? wall.x + 1) - wall.x) || 1;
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
