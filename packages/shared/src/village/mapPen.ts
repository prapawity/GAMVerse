import { artModelDef } from "../artLibrary/index.js";
import { isRoomPropBed, roomPropCollisionFootprint, roomPropDefinition, type RoomLayout, type RoomLayoutDoor, type RoomLayoutFloor, type RoomLayoutProp, type RoomLayoutWall, type RoomLayoutZone } from "../roomLayout.js";
import type { FloorLookId } from "../surfaces/floorLooks.js";
import { ART_VOXELS_PER_M } from "../voxelArt/artGrid.js";
import type { RoomWallFinish } from "../wallFinish.js";
import { settleThings } from "./settleThings.js";

export const QUARTER_TURN_RAD = Math.PI / 2;
/** Quarter turns: 0 faces south (to the viewer), 1 east, 2 north, 3 west. */
export type Turn = 0 | 1 | 2 | 3;
export type Side = "north" | "south" | "east" | "west";
export type Area = { x: number; z: number; width: number; depth: number };
/** A finish with its own colour, or the finish's usual one. */
export type WallLook = readonly [finish: RoomWallFinish, colour?: string];
export type FloorLook = readonly [look: FloorLookId, colour?: string];
export type FloorOptions = Pick<RoomLayoutFloor, "shape" | "rise" | "steps" | "from">;
/** A placed object: where it is, what it covers and the height of its top above its foot. */
export type Placed = { prop: RoomLayoutProp; x: number; z: number; width: number; depth: number; top: number };

const metres = (cubes: number) => cubes / ART_VOXELS_PER_M;
/** Whole centimetres keep saved maps short. */
const cm = (value: number) => Math.round(value * 100) / 100;
const WALL_THICKNESS_M = 0.2, WALL_HEIGHT_M = 2.6;

/** Collects the pieces of a map. Mistakes of a design are gathered in `issues`, which a test expects to stay empty. */
export class MapPen {
  readonly floors: RoomLayoutFloor[] = [];
  readonly walls: RoomLayoutWall[] = [];
  readonly doors: RoomLayoutDoor[] = [];
  readonly zones: RoomLayoutZone[] = [];
  readonly props: RoomLayoutProp[] = [];
  readonly issues: string[] = [];
  /** Things the finished map does without, because the server would refuse them. */
  readonly leftOut: string[] = [];

  floor(id: string, area: Area, [look, color]: FloorLook, options: FloorOptions = {}): void {
    this.floors.push({ id, x: cm(area.x), z: cm(area.z), width: cm(area.width), depth: cm(area.depth), look, ...(color ? { color } : {}), ...options });
  }
  zone(id: string, name: string, kind: RoomLayoutZone["kind"], area: Area, color: string): void {
    this.zones.push({ id, name, kind, x: cm(area.x), z: cm(area.z), width: cm(area.width), depth: cm(area.depth), color });
  }
  /** `south` is the look of the south or east side, `north` that of the other side. */
  wall(id: string, axis: RoomLayoutWall["axis"], x: number, z: number, length: number, [finish, color]: WallLook, [backFinish, backColour]: WallLook, height = WALL_HEIGHT_M): void {
    this.walls.push({ id, axis, x: cm(x), z: cm(z), length: cm(length), thickness: WALL_THICKNESS_M, height, finish, ...(color ? { color } : {}), back: { finish: backFinish, ...(backColour ? { color: backColour } : {}) } });
  }
  door(id: string, wallId: string, offset: number, width: number, kind: "door" | "opening" = "opening"): void {
    this.doors.push({ id, wallId, offset: cm(offset), width, ...(kind === "opening" ? { kind } : { leaves: width > 1.3 ? 2 as const : 1 as const }) });
  }
  /** Puts an object with its centre at x, z, its front (and whoever sits on it) looking toward `turn`. `up` lifts it, for example onto a table. */
  prop(asset: string, x: number, z: number, turn: Turn = 0, up = 0): Placed {
    const def = artModelDef(asset), entry = roomPropDefinition(asset);
    if (!def || !entry) { this.issues.push(`unknown object ${asset}`); return { prop: { id: "", asset, x, z, rotation: 0, collision: false, width: 0, depth: 0 }, x, z, width: 0.5, depth: 0.5, top: 0.5 }; }
    const elevation = up || (def.wall !== undefined ? metres(def.wall) : 0), [nx, ny, nz] = def.size, side = turn % 2 === 1;
    const prop: RoomLayoutProp = { id: `v${this.props.length + 1}`, asset, x: cm(x), z: cm(z), rotation: (entry.interaction === "sit" && !isRoomPropBed(asset) ? (turn + 2) % 4 : turn) * QUARTER_TURN_RAD, collision: entry.collision && !elevation, width: entry.width, depth: entry.depth, ...(elevation ? { elevation: cm(elevation) } : {}) };
    this.props.push(prop);
    return { prop, x, z, width: metres(side ? nz : nx), depth: metres(side ? nx : nz), top: up + metres(def.top ?? ny) };
  }
  /** Size of a model on the ground after turning, in metres. */
  static size(asset: string, turn: Turn = 0): { width: number; depth: number } {
    const [nx, , nz] = artModelDef(asset)?.size ?? [16, 16, 16];
    return turn % 2 === 1 ? { width: metres(nz), depth: metres(nx) } : { width: metres(nx), depth: metres(nz) };
  }
  layout(dimensions: { width: number; depth: number }, ground: FloorLook, spawnPoint: { x: number; z: number }): RoomLayout {
    const [look, color] = ground, { props, leftOut } = settleThings(this.props, { ...dimensions, walls: this.walls, doors: this.doors, zones: this.zones });
    this.leftOut.push(...leftOut);
    return { version: 1, dimensions, ground: { look, ...(color ? { color } : {}) }, floors: this.floors, props, zones: this.zones, walls: this.walls, doors: this.doors, spawnPoint: { x: cm(spawnPoint.x), z: cm(spawnPoint.z) } };
  }
}

/** Ground that nobody can walk through under an object, or null when it does not block. */
export function blockedArea(prop: RoomLayoutProp): Area | null {
  if (!prop.collision || prop.elevation) return null;
  const { width, depth } = roomPropCollisionFootprint(prop);
  return { x: prop.x, z: prop.z, width, depth };
}
