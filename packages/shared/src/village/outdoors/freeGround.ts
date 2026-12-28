import { artModelDef } from "../../artLibrary/index.js";
import { roomPropCollisionFootprint, roomPropDefinition, type RoomLayoutProp } from "../../roomLayout.js";
import { ART_VOXELS_PER_M } from "../../voxelArt/artGrid.js";
import { MapPen, QUARTER_TURN_RAD, type Area, type Placed, type Turn } from "../mapPen.js";

/** Ground is counted in cells of this size; an object may reach this part of a cell into the next one. */
export const CELL_M = 0.25;
const TOUCH_CELLS = 0.02, FAR_AWAY = 1e6;
/** What a piece of ground is used for. taken: something stands there. way: people walk there. seen: nothing tall may hide it. open: stairs, bridges and crossings, which stay clear of everything. */
export const TAKEN = 1, WAY = 2, SEEN = 4, WATER = 8, OPEN = 16;
/** Nothing may stand on such ground. */
const USED = TAKEN | WAY | WATER | OPEN;
/** On the 2D map one looks from the south: a thing hides this much ground north of it for each metre of its height. */
const HIDES_M_PER_M = 0.75;
/** Things up to this height hide nobody. Of a person on a seat this share may be covered; the height is measured on the 2D map. */
const LOW_ENOUGH_M = 1.15, SITTER_M = { width: 0.5, high: 0.9 } as const, MOST_HIDDEN = 0.32;
/** Whatever stands right south of a seat would hide who sits there. */
const SEAT_VIEW_M = { width: 0.75, depth: 1 } as const, MAY_COVER = 0.4;
/** A crown may cover this share of what people need to see. */
const MAY_HIDE = 0.12;

/** The ground that an object covers, or at least the part that nobody can walk through. `crown` is the covered share of its full size. */
function coveredBy(asset: string, turn: Turn, crown: number): { width: number; depth: number } {
  const size = MapPen.size(asset, turn), def = roomPropDefinition(asset);
  if (!def?.collision) return { width: size.width * crown, depth: size.depth * crown };
  const solid = roomPropCollisionFootprint({ asset, width: def.width, depth: def.depth, rotation: turn * QUARTER_TURN_RAD });
  return { width: Math.max(size.width * crown, solid.width), depth: Math.max(size.depth * crown, solid.depth) };
}

const turnOf = ({ rotation }: RoomLayoutProp): Turn => (Math.round(rotation / QUARTER_TURN_RAD) % 4) as Turn;
/** z up to which a thing reaches on the 2D map. */
const topOf = (asset: string, z: number, turn: Turn): number => z - MapPen.size(asset, turn).depth / 2 - (artModelDef(asset)?.size[1] ?? 0) / ART_VOXELS_PER_M * HIDES_M_PER_M;
/** Does a thing hide too much of a person who sits north of it? */
const covers = (top: number, x: number, width: number, z: number, seatX: number, seatZ: number): boolean => seatZ < z && top < seatZ - SITTER_M.high * MOST_HIDDEN && Math.abs(seatX - x) < width / 2 + SITTER_M.width / 2 - SITTER_M.width * MOST_HIDDEN;

export type PutOptions = { /** Share of its size that needs free ground. */ crown?: number; /** Share of the seen ground behind it that it may hide. */ hides?: number; /** Uses that keep it away. */ over?: number };

/** Knows which ground of the map is still free, so that plants and street furniture never stand in the way. */
export class FreeGround {
  private readonly columns: number;
  private readonly rows: number;
  private readonly cells: Uint8Array;
  constructor(readonly map: MapPen, readonly width: number, readonly depth: number, private readonly catalogBounds = false) {
    this.columns = Math.ceil(width / CELL_M); this.rows = Math.ceil(depth / CELL_M); this.cells = new Uint8Array(this.columns * this.rows);
  }
  private span({ x, z, width, depth }: Area): [west: number, east: number, north: number, south: number] {
    const column = (value: number) => Math.max(0, Math.min(this.columns, value)), row = (value: number) => Math.max(0, Math.min(this.rows, value));
    return [column(Math.floor((x - width / 2 + this.width / 2) / CELL_M + TOUCH_CELLS)), column(Math.ceil((x + width / 2 + this.width / 2) / CELL_M - TOUCH_CELLS)), row(Math.floor((z - depth / 2 + this.depth / 2) / CELL_M + TOUCH_CELLS)), row(Math.ceil((z + depth / 2 + this.depth / 2) / CELL_M - TOUCH_CELLS))];
  }
  mark(area: Area, use: number): void {
    const [west, east, north, south] = this.span(area);
    for (let row = north; row < south; row += 1) for (let column = west; column < east; column += 1) this.cells[row * this.columns + column]! |= use;
  }
  /** Marks an object that somebody else placed. */
  markProp(prop: RoomLayoutProp): void {
    const def = artModelDef(prop.asset);
    if (!def || prop.elevation || def.wall !== undefined) return;
    this.mark({ x: prop.x, z: prop.z, ...coveredBy(prop.asset, turnOf(prop), 1) }, TAKEN);
  }
  /** Part of the area that is used in one of these ways. */
  share(area: Area, uses: number): number {
    const [west, east, north, south] = this.span(area);
    let used = 0;
    for (let row = north; row < south; row += 1) for (let column = west; column < east; column += 1) if (this.cells[row * this.columns + column]! & uses) used += 1;
    return used / Math.max(1, (south - north) * (east - west));
  }
  isFree(area: Area, uses = USED): boolean {
    return area.x - area.width / 2 >= -this.width / 2 && area.x + area.width / 2 <= this.width / 2 && area.z - area.depth / 2 >= -this.depth / 2 && area.z + area.depth / 2 <= this.depth / 2 && this.share(area, uses) === 0;
  }
  private readonly seats: RoomLayoutProp[] = [];
  private readonly tall: RoomLayoutProp[] = [];
  private looked = 0;
  /** Would this thing stand before somebody who sits north of it, or is it a seat behind something tall? */
  private hidesSeat(asset: string, x: number, z: number, turn: Turn): boolean {
    const { props } = this.map, def = artModelDef(asset), { width } = MapPen.size(asset, turn);
    if (props.length < this.looked) { this.looked = 0; this.seats.length = 0; this.tall.length = 0; }
    for (; this.looked < props.length; this.looked += 1) {
      const prop = props[this.looked]!, other = artModelDef(prop.asset);
      if (prop.elevation || !other || other.wall !== undefined) continue;
      if (other.seat) this.seats.push(prop); else if (other.size[1] / ART_VOXELS_PER_M > LOW_ENOUGH_M) this.tall.push(prop);
    }
    if (def?.seat) return this.tall.some((prop) => covers(topOf(prop.asset, prop.z, turnOf(prop)), prop.x, MapPen.size(prop.asset, turnOf(prop)).width, prop.z, x, z));
    if ((def?.size[1] ?? 0) / ART_VOXELS_PER_M <= LOW_ENOUGH_M) return false;
    const top = topOf(asset, z, turn);
    return this.seats.some((seat) => covers(top, x, width, z, seat.x, seat.z));
  }
  /** Ground is free for an object and it hides nothing that people need to see. `crown` lets the crowns of trees touch. */
  fits(asset: string, x: number, z: number, turn: Turn = 0, { crown = 1, hides = MAY_HIDE, over = USED }: PutOptions = {}): boolean {
    const { width } = MapPen.size(asset, turn), ground = { x, z, ...coveredBy(asset, turn, crown) }, high = (artModelDef(asset)?.size[1] ?? 0) / ART_VOXELS_PER_M * HIDES_M_PER_M;
    if (artModelDef(asset)?.seat && this.share({ x, z: z + ground.depth / 2 + SEAT_VIEW_M.depth / 2, ...SEAT_VIEW_M }, TAKEN) > MAY_COVER) return false;
    return this.isFree(ground, over) && !this.hidesSeat(asset, x, z, turn) && (hides >= 1 || high <= 0.6 || this.share({ x, z: z - ground.depth / 2 - high / 2 + 0.2, width: width * 0.8, depth: high }, SEEN) <= hides);
  }
  /** The whole thing lies on the map: at its edge a crown moves inward. */
  private onMap(asset: string, x: number, z: number, turn: Turn): [x: number, z: number] {
    const size = MapPen.size(asset, turn), entry = this.catalogBounds ? roomPropDefinition(asset) : undefined;
    // Settlement keeps the complete catalog bounds on the map. Use them before checking occupied ground.
    const width = Math.max(size.width, entry ? turn % 2 ? entry.depth : entry.width : 0);
    const depth = Math.max(size.depth, entry ? turn % 2 ? entry.width : entry.depth : 0);
    const mostX = Math.floor((this.width - width) * 50) / 100, mostZ = Math.floor((this.depth - depth) * 50) / 100;
    return [Math.max(-mostX, Math.min(mostX, x)), Math.max(-mostZ, Math.min(mostZ, z))];
  }
  /** Puts an object down where it fits. */
  put(asset: string, wishX: number, wishZ: number, turn: Turn = 0, options: PutOptions = {}): Placed | null {
    const [x, z] = this.onMap(asset, wishX, wishZ, turn);
    if (!this.fits(asset, x, z, turn, options)) return null;
    this.mark({ x, z, ...coveredBy(asset, turn, options.crown ?? 1) }, TAKEN);
    return this.map.prop(asset, x, z, turn);
  }
  /** Marks everything that was drawn since the map had `from` objects. */
  markPropsFrom(from: number): void { for (const prop of this.map.props.slice(from)) this.markProp(prop); }
  /** Tries places one after the other and takes the first free one. */
  putNear(asset: string, places: readonly (readonly [x: number, z: number])[], turn: Turn = 0, options: PutOptions = {}): Placed | null {
    for (const [x, z] of places) { const placed = this.put(asset, x, z, turn, options); if (placed) return placed; }
    return null;
  }
  /** How far it is from any place to the nearest used ground, in metres. Counted in blocks of 2 x 2 cells, once from the north-west and once from the south-east. */
  distances(): (x: number, z: number) => number {
    const across = Math.ceil(this.columns / 2), down = Math.ceil(this.rows / 2), wide = across + 2, block = 2 * CELL_M, far = new Float32Array(wide * (down + 2)).fill(FAR_AWAY);
    for (let row = 0; row < this.rows; row += 1) for (let column = 0; column < this.columns; column += 1) if (this.cells[row * this.columns + column]) far[((row >> 1) + 1) * wide + (column >> 1) + 1] = 0;
    for (const step of [1, -1]) {
      const first = step > 0 ? wide + 1 : wide * (down + 1) - 2;
      for (let row = 0; row < down; row += 1) for (let column = 0, at = first + step * row * wide; column < across; column += 1, at += step) {
        const back = at - step * wide;
        far[at] = Math.min(far[at]!, far[at - step]! + 1, far[back]! + 1, far[back - 1]! + Math.SQRT2, far[back + 1]! + Math.SQRT2);
      }
    }
    return (x, z) => far[(Math.floor((z + this.depth / 2) / block) + 1) * wide + Math.floor((x + this.width / 2) / block) + 1]! * block;
  }
}
