import { MAX_FLOOR_RISE_M } from "../../surfaces/readSurfaces.js";
import { MapPen, type FloorLook, type Side, type Turn } from "../mapPen.js";
import type { RoomPen } from "../roomPen.js";

/** Rows of flowers in a bed stand this far apart, plants of a row this far. */
const BED_ROW_M = 0.62, BED_PLANT_M = 1.5;
/** Soil that stays free around the flowers of a bed. */
const BED_RIM_M = 0.35;
/** How far stairs reach into a hill. */
const STAIR_IN_M = 0.2;
/** Wild plants keep this far from things and paths, and look this often for a place. */
const WILD_GAP_M = 0.12, WILD_TRIES = 60;
/** Length of a piece of fence, and how far an open gate stands inside of the fence line. */
const FENCE_M = 2, GATE_BACK_M = 0.65;
const GREEN: ReadonlySet<string> = new Set(["grass", "flowers"]);
const FULL_TURN = Math.PI * 2;
/** Floors with these names are the ground of the whole village: terraces, ways, stairs. */
const VILLAGE_GROUND = "ground-";
/** A way beyond the edge of a garden belongs to it up to this distance; paths reach a little under it, so that no grass shows between. */
const WAY_NEAR_M = 1.7, WAY_OVERLAP_M = 0.12;
/** Stairs beside a garden are looked for this far away. */
const STAIRS_NEAR_M = 4;

/** Shapes the open ground of one garden: hills, steps, round patches and flower beds. Heights count from the ground the garden lies on. */
export class Land {
  /** Height of the terrace below this garden. */
  private readonly level: number;
  private readonly firstProp: number;
  constructor(readonly pen: RoomPen) {
    this.firstProp = pen.map.props.length;
    const { x, z, width, depth } = pen.area;
    this.level = pen.map.floors.reduce((level, floor) => floor.rise !== undefined && !floor.steps && Math.abs(floor.x - x) <= (floor.width - width) / 2 && Math.abs(floor.z - z) <= (floor.depth - depth) / 2 ? floor.rise : level, 0);
  }
  private rise(height: number): number { return Math.min(MAX_FLOOR_RISE_M, this.level + height); }
  /** Maps end at a greatest height, so a hill on the highest terrace is lower: the height that is left of the wanted one. */
  most(height: number): number { return Math.min(height, MAX_FLOOR_RISE_M - this.level); }

  /** Where the next way of the village begins beyond the north or south edge, as a z of this garden; null where there is none. A street has pieces with uneven edges: over the given width the farthest edge counts. */
  wayBeyond(side: "north" | "south", x: number, width = 0): number | null {
    const { pen } = this, px = pen.worldX(x), edge = pen.worldZ(side === "north" ? 0 : pen.depth), sign = side === "north" ? 1 : -1;
    const ends = pen.map.floors.filter((floor) => floor.id.startsWith(VILLAGE_GROUND) && floor.rise === undefined && floor.shape !== "round" && !GREEN.has(floor.look) && floor.look !== "water" && Math.abs(floor.x - px) <= (floor.width + width) / 2).map((floor) => floor.z + (sign * floor.depth) / 2);
    const near = ends.filter((end) => Math.abs(end - edge) <= WAY_NEAR_M).sort((a, b) => sign * (a - b))[0];
    return near === undefined ? null : near - pen.worldZ(0);
  }
  /** A path from the way in the north to the way in the south. Where no way lies it ends at `from` or `to`, where the garden has a place to arrive. */
  path(look: FloorLook, x: number, width: number, from: number, to: number): void {
    const north = this.wayBeyond("north", x, width), south = this.wayBeyond("south", x, width), start = north === null ? from : north - WAY_OVERLAP_M, end = south === null ? to : south + WAY_OVERLAP_M;
    this.pen.rug(look, x, (start + end) / 2, width, end - start);
  }
  /** Middles of the stairs that lead down along the south edge, as x of this garden; those a little beside it count too. */
  stairsBelow(): number[] {
    const { pen } = this, south = pen.worldZ(pen.depth), half = pen.width / 2;
    return pen.map.floors.filter((floor) => floor.id.startsWith(VILLAGE_GROUND) && floor.steps && Math.abs(floor.z - floor.depth / 2 - south) < WAY_NEAR_M && Math.abs(floor.x - pen.area.x) < half + STAIRS_NEAR_M).map((floor) => half + (floor.x - pen.area.x) * (pen.mirrored ? -1 : 1));
  }

  /** A round piece of floor on the ground. */
  round(look: FloorLook, x: number, z: number, width: number, depth = width): void { this.pen.rug(look, x, z, width, depth, { shape: "round" }); }
  /** Raised ground, `height` above the ground of the garden. Up to 0.3 m people step up everywhere, higher hills need steps. */
  hill(look: FloorLook, x: number, z: number, width: number, depth: number, height: number, shape: "round" | "square" = "round"): void {
    this.pen.rug(look, x, z, width, depth, { ...(shape === "round" ? { shape } : {}), rise: this.rise(height) });
  }
  /** Steps that climb toward one side, from one height to another. */
  steps(toward: Side, x: number, z: number, width: number, depth: number, height: number, from = 0, look: FloorLook = ["slabs"]): void {
    if (this.rise(height) <= this.rise(from)) return;
    const side = !this.pen.mirrored ? toward : toward === "west" ? "east" : toward === "east" ? "west" : toward;
    this.pen.rug(look, x, z, width, depth, { rise: this.rise(height), from: this.rise(from), steps: side });
  }
  /** Stairs up to a hill across its north or south edge, `edge` is where that edge lies. */
  stairs(side: "north" | "south", x: number, edge: number, width: number, depth: number, outside: number, inside: number): void {
    this.steps(side === "south" ? "north" : "south", x, edge - (side === "south" ? STAIR_IN_M : -STAIR_IN_M), width, depth, inside, outside);
  }
  /** Rows of flowers that fill an ellipse; the kinds take turns. `free` says where a plant may stand. */
  plants(flowers: readonly string[], x: number, z: number, width: number, depth: number, free: (x: number, z: number) => boolean = () => true): void {
    const rows = Math.max(1, Math.floor((depth - 2 * BED_RIM_M) / BED_ROW_M));
    for (let row = 0; row < rows; row += 1) {
      const dz = (row - (rows - 1) / 2) * BED_ROW_M, length = width * Math.sqrt(Math.max(0, 1 - (2 * dz / depth) ** 2)) - BED_RIM_M, count = Math.floor(length / BED_PLANT_M + 0.2);
      for (let i = 0; i < count; i += 1) { const px = x + (i - (count - 1) / 2) * BED_PLANT_M; if (free(px, z + dz)) this.pen.put(flowers[(row + i) % flowers.length]!, px, z + dz); }
    }
  }
  /** A fence around a yard: its north-west post stands at `west`, `north`, each side has pieces of 2 m, and `gate` is the piece of the south side that stands open. */
  fence(kind: string, west: number, north: number, columns: number, rows: number, gate = -1, finish = ""): void {
    const { pen } = this, look = finish && `-${finish}`, east = west + columns * FENCE_M + 1, south = north + rows * FENCE_M + 1;
    ([[west, north, 0], [west, south, 1], [east, south, 2], [east, north, 3]] as const).forEach(([x, z, turn]) => pen.put(`gv-fence-${kind}-corner${look}`, x, z, pen.mirrored ? ((turn + 1) % 4) as Turn : turn));
    for (let i = 0; i < columns; i += 1) { const x = west + (i + 0.75) * FENCE_M; pen.put(`gv-fence-${kind}-straight${look}`, x, north); pen.put(`gv-fence-${kind}-${i === gate ? "gate" : "straight"}${look}`, x, south - (i === gate ? GATE_BACK_M : 0)); }
    for (let i = 0; i < rows; i += 1) { const z = north + (i + 0.75) * FENCE_M; pen.put(`gv-fence-${kind}-straight${look}`, west, z, 1); pen.put(`gv-fence-${kind}-straight${look}`, east, z, 1); }
  }
  /** Puts a thing down only where it has room among what this garden drew before: for things that small ground can do without. */
  offer(asset: string, x: number, z: number, turn: Turn = 0): void { const size = MapPen.size(asset, turn); if (this.isFree(x, z, size.width / 2, size.depth / 2)) this.pen.put(asset, x, z, turn); }
  /** Small plants here and there in the grass, away from paths and from everything drawn before. */
  wild(plants: readonly string[], count: number): void {
    const { pen } = this, { pick } = pen;
    for (let placed = 0, tries = 0; placed < count && tries < count * WILD_TRIES; tries += 1) {
      const asset = plants[placed % plants.length]!, { width, depth } = MapPen.size(asset), halfX = width / 2 + WILD_GAP_M, halfZ = depth / 2 + WILD_GAP_M, x = pick.between(halfX, pen.width - halfX), z = pick.between(halfZ, pen.depth - halfZ);
      if (![[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].every(([dx, dz]) => this.isGreen(x + dx! * halfX, z + dz! * halfZ)) || !this.isFree(x, z, halfX, halfZ)) continue;
      pen.put(asset, x, z); placed += 1;
    }
  }
  private isGreen(x: number, z: number): boolean {
    const px = this.pen.worldX(x), pz = this.pen.worldZ(z);
    const top = this.pen.map.floors.filter((floor) => { const dx = (px - floor.x) / (floor.width / 2), dz = (pz - floor.z) / (floor.depth / 2); return floor.shape === "round" ? Math.hypot(dx, dz) <= 1 : Math.abs(dx) <= 1 && Math.abs(dz) <= 1; }).at(-1);
    return !top || GREEN.has(top.look);
  }
  private isFree(x: number, z: number, halfX: number, halfZ: number): boolean {
    const px = this.pen.worldX(x), pz = this.pen.worldZ(z);
    return this.pen.map.props.slice(this.firstProp).every((prop) => { const size = MapPen.size(prop.asset, Math.round(prop.rotation / (Math.PI / 2)) as Turn); return Math.abs(prop.x - px) >= halfX + size.width / 2 || Math.abs(prop.z - pz) >= halfZ + size.depth / 2; });
  }
}

/** Evenly spaced points on an ellipse, the first one in the east, then on through the south. `share` is the part of the ellipse to use, from `start`. */
export function ring(count: number, x: number, z: number, radiusX: number, radiusZ: number, place: (x: number, z: number, i: number, turn: Turn) => void, start = 0, share = 1): void {
  for (let i = 0; i < count; i += 1) {
    const angle = (start + (share * i) / (share < 1 ? Math.max(1, count - 1) : count)) * FULL_TURN, dx = Math.cos(angle), dz = Math.sin(angle);
    place(x + dx * radiusX, z + dz * radiusZ, i, turnTo(-dx, -dz));
  }
}
/** How far one point is from another. */
export const apart = (x: number, z: number, otherX: number, otherZ: number) => Math.hypot(x - otherX, z - otherZ);
/** The quarter turn that looks in a direction. */
const turnTo = (dx: number, dz: number): Turn => (Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 0 : 2);
