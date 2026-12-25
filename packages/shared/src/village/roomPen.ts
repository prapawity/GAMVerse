import { MapPen, type Area, type FloorLook, type FloorOptions, type Placed, type Side, type Turn, type WallLook } from "./mapPen.js";
import type { RoomLayoutZoneKind } from "../roomLayout.js";
import type { SeededPick } from "./seededPick.js";

/** Half of a wall, which belongs to the room on its side. */
const WALL_HALF_M = 0.1;
/** Room between a piece of furniture and the wall behind it, so that skirting boards stay visible. */
const WALL_GAP_M = 0.04;
/** A picture stands this far from the middle of its wall. */
const HANGING_M = 0.14;
export type RoomDoor = { side: Side; at: number; width?: number; kind?: "door" | "opening" };
export type RoomLook = { floor: FloorLook; wall: WallLook; outside: WallLook; doors: readonly RoomDoor[]; walls?: Partial<Record<Side, WallLook | null>>; height?: number;
  /** The look of the east wall's other side, when another room lies there. */
  eastOutside?: WallLook };

/**
 * Draws one room or garden. Its own metres start in the north-west corner inside the walls:
 * x grows to the east, z to the south, towards the viewer.
 */
export class RoomPen {
  readonly width: number;
  readonly depth: number;
  private rugs = 0;
  /** `mirrored` draws everything the other way round from west to east, so that one design gives two rooms. */
  constructor(readonly map: MapPen, readonly id: string, readonly area: Area, readonly pick: SeededPick, readonly mirrored = false) {
    this.width = area.width; this.depth = area.depth;
  }
  worldX(x: number): number { return this.area.x + (x - this.width / 2) * (this.mirrored ? -1 : 1); }
  worldZ(z: number): number { return this.area.z - this.depth / 2 + z; }

  /** Floor and four walls. A wall of `null` stays away, for a room that is open to one side. */
  build(look: RoomLook): void {
    const swap = (side: Side): Side => !this.mirrored ? side : side === "west" ? "east" : side === "east" ? "west" : side, { walls = {} } = look;
    this.shell({ ...look, walls: this.mirrored ? { ...walls, west: walls.east, east: walls.west } : walls, doors: look.doors.map((door) => ({ ...door, side: swap(door.side), at: this.mirrored && (door.side === "north" || door.side === "south") ? this.width - door.at : door.at })) });
  }
  private shell({ floor, wall, outside, doors, walls = {}, height, eastOutside }: RoomLook): void {
    const { area, map, id } = this, w = this.width + 2 * WALL_HALF_M, d = this.depth + 2 * WALL_HALF_M;
    map.floor(`${id}-floor`, { ...area, width: w, depth: d }, floor);
    const edge = { north: area.z - d / 2, south: area.z + d / 2, west: area.x - w / 2, east: area.x + w / 2 };
    for (const side of ["north", "west", "east", "south"] as const) {
      const look = walls[side] === undefined ? wall : walls[side], flat = side === "north" || side === "south", inner = side === "north" || side === "west";
      if (!look) continue;
      const wallId = `${id}-wall-${side[0]}`;
      map.wall(wallId, flat ? "horizontal" : "vertical", flat ? area.x : edge[side], flat ? edge[side] : area.z, flat ? w : d, inner ? look : side === "east" ? eastOutside ?? outside : outside, inner ? outside : look, height);
      doors.filter((door) => door.side === side).forEach((door, i) => map.door(`${id}-door-${side[0]}${i || ""}`, wallId, door.at - (flat ? this.width : this.depth) / 2, door.width ?? 1.6, door.kind));
    }
  }
  /** An object with its centre at x, z. */
  put(asset: string, x: number, z: number, turn: Turn = 0): Placed { return this.map.prop(asset, this.worldX(x), this.worldZ(z), this.turned(turn)); }
  private turned(turn: Turn): Turn { return this.mirrored && turn % 2 === 1 ? (turn === 1 ? 3 : 1) : turn; }
  /** An object with its back against a wall; `at` is its middle along that wall. */
  against(side: Side, asset: string, at: number, gap = 0): Placed {
    const turn: Turn = side === "north" ? 0 : side === "west" ? 1 : side === "south" ? 2 : 3, size = MapPen.size(asset, turn), off = WALL_GAP_M + gap;
    if (side === "north") return this.put(asset, at, size.depth / 2 + off, turn);
    if (side === "south") return this.put(asset, at, this.depth - size.depth / 2 - off, turn);
    return this.put(asset, side === "west" ? size.width / 2 + off : this.width - size.width / 2 - off, at, turn);
  }
  /** Something that hangs on a wall. In 2D one sees only what hangs on the north wall. */
  hang(asset: string, at: number, side: Side = "north"): Placed {
    const turn: Turn = side === "north" ? 0 : side === "west" ? 1 : side === "south" ? 2 : 3, off = HANGING_M - WALL_HALF_M;
    return side === "north" || side === "south" ? this.put(asset, at, side === "north" ? off : this.depth - off, turn) : this.put(asset, side === "west" ? off : this.width - off, at, turn);
  }
  /** A small thing on top of another object, off its middle by dx, dz. */
  on(base: Placed, asset: string, dx = 0, dz = 0, turn: Turn = 0): Placed { return this.map.prop(asset, base.x + (this.mirrored ? -dx : dx), base.z + dz, this.turned(turn), base.top); }
  /** A soft floor on the floor: a rug, a dance floor, a flower bed. */
  rug(look: FloorLook, x: number, z: number, width: number, depth: number, options: FloorOptions = {}): void {
    this.rugs += 1;
    this.map.floor(`${this.id}-rug${this.rugs}`, { x: this.worldX(x), z: this.worldZ(z), width, depth }, look, options);
  }
  /** Chairs in a row along x, all turned the same way. Returns them in order. */
  row(assets: readonly string[], x: number, z: number, stepX: number, turn: Turn, count = assets.length): Placed[] {
    return Array.from({ length: count }, (_, i) => this.put(assets[i % assets.length]!, x + i * stepX, z, turn));
  }
  /** Part of this room with its own corner and size, to use the same design in several places. */
  part(id: string, x: number, z: number, width: number, depth: number): RoomPen {
    return new RoomPen(this.map, `${this.id}-${id}`, { x: this.worldX(x + width / 2), z: this.worldZ(z + depth / 2), width, depth }, this.pick, this.mirrored);
  }
  zone(id: string, name: string, kind: RoomLayoutZoneKind, color: string, area: { x: number; z: number; width: number; depth: number } = { x: this.width / 2, z: this.depth / 2, width: this.width, depth: this.depth }): void {
    this.map.zone(id, name, kind, { x: this.worldX(area.x), z: this.worldZ(area.z), width: area.width, depth: area.depth }, color);
  }
}
