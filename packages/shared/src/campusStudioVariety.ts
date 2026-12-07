import { ROOM_PROP_CATALOG, type RoomLayoutZone } from "./roomLayout.js";
import type { StarterPlacement } from "./campusFurnishingTemplates.js";

/**
 * Every private studio of an office is furnished differently (PROJECT_DOCS.md, Desk studios). A studio's ordinal in the
 * office is read as a mixed-radix number over the variety axes below, so no two studios get the same combination while the
 * office has at most STUDIO_VARIANT_COUNT studios. Only pieces a team theme never restyles carry the variety, so a theme
 * (or a theme that falls back to the default furniture) cannot collapse two variants into one.
 */
export const STUDIO_LAYOUT_CHOICES = 3;
export const STUDIO_MIRROR_CHOICES = 2;
/** Small things on the bookcase top: Quarters pieces with drawn art in 2D and 3D. */
export const STUDIO_SHELF_DECOR = ["vx-decor-books-teal", "vx-decor-clock-teal", "vx-decor-photo-teal", "vx-lamp-table-white"] as const;
/** One accent standing against a free stretch of side wall. */
export const STUDIO_FLOOR_ACCENTS = ["vx-lamp-lantern-white", "vx-rack-umbrella-oak", "vx-nightstand-plain-oak", "vx-music-guitar-walnut", "vx-scifi-beacon-cyan"] as const;
/** Two different decor pieces, left and right on the bookcase top: every ordered pair. */
const SHELF_PAIRS: readonly (readonly [string, string])[] = STUDIO_SHELF_DECOR.flatMap((left) => STUDIO_SHELF_DECOR.filter((right) => right !== left).map((right) => [left, right] as const));
/** Which side wall the accent tries first. */
export const STUDIO_ACCENT_SIDES = [-1, 1] as const;
/**
 * The big pieces each studio picks from, so rooms differ at a glance and not only in their small decor. The first entry
 * is the template's own piece. A pick that does not fit its slot (see `swapStudioFurniture`) keeps the template piece.
 */
export const STUDIO_FURNITURE_POOLS = {
  bed: ["vx-bed-single-teal", "vx-bed-single-navy", "vx-bed-single-plum", "vx-bunk-bed-metal-navy", "vx-bed-kids-teal", "vx-bunk-bed-metal-teal"],
  desk: ["vx-desk-computer-oak", "vx-desk-writing-birch", "vx-desk-writing-oak", "vx-desk-computer-walnut", "vx-desk-writing-walnut", "vx-desk-computer-birch"],
  chair: ["vx-chair-compact-fabric-navy", "vx-chair-compact-fabric-plum", "vx-chair-compact-wood-oak", "vx-chair-compact-fabric-teal", "vx-chair-compact-wood-walnut"],
  fridge: ["vx-slim-fridge-white", "vx-fridge-glass-steel", "vx-fridge-tall-steel"],
  storage: ["vx-shelving-books-oak", "vx-shelving-books-birch", "vx-shelving-plants-oak", "vx-shelving-books-walnut"],
} as const;
export type StudioFurnitureSlot = keyof typeof STUDIO_FURNITURE_POOLS;
const FURNITURE_SLOTS = Object.keys(STUDIO_FURNITURE_POOLS) as StudioFurnitureSlot[];
export const STUDIO_VARIANT_COUNT = STUDIO_LAYOUT_CHOICES * STUDIO_MIRROR_CHOICES * SHELF_PAIRS.length * STUDIO_FLOOR_ACCENTS.length * STUDIO_ACCENT_SIDES.length;

export type StudioVariant = { layout: number; mirror: boolean; furniture: Record<StudioFurnitureSlot, string>; shelfDecor: readonly [string, string]; floorAccent: string; accentSide: -1 | 1 };

/** The ordinal-th combination; the lowest axes change first, so neighbouring studios differ in their arrangement. */
export function studioVariant(ordinal: number): StudioVariant {
  let rest = Math.max(0, Math.floor(ordinal)) % STUDIO_VARIANT_COUNT;
  const digit = (radix: number) => { const value = rest % radix; rest = Math.floor(rest / radix); return value; };
  const layout = digit(STUDIO_LAYOUT_CHOICES);
  const mirror = digit(STUDIO_MIRROR_CHOICES) === 1;
  const shelfDecor = SHELF_PAIRS[digit(SHELF_PAIRS.length)]!;
  const floorAccent = STUDIO_FLOOR_ACCENTS[digit(STUDIO_FLOOR_ACCENTS.length)]!;
  const accentSide = STUDIO_ACCENT_SIDES[digit(STUDIO_ACCENT_SIDES.length)]!;
  // Big pieces cycle with the ordinal itself, so even neighbouring studios differ in them; uniqueness comes from the axes above.
  const index = Math.max(0, Math.floor(ordinal));
  const furniture = Object.fromEntries(FURNITURE_SLOTS.map((slot) => [slot, STUDIO_FURNITURE_POOLS[slot][index % STUDIO_FURNITURE_POOLS[slot].length]!])) as Record<StudioFurnitureSlot, string>;
  return { layout, mirror, furniture, shelfDecor, floorAccent, accentSide };
}

const TEAM_STUDIO = /^team-(\d+)-office-(\d+)$/;
/** Natural order of studio ids: team 2 before team 10, office 2 before office 10. */
function studioOrder(first: RoomLayoutZone, second: RoomLayoutZone): number {
  const a = TEAM_STUDIO.exec(first.id), b = TEAM_STUDIO.exec(second.id);
  if (a && b) return Number(a[1]) - Number(b[1]) || Number(a[2]) - Number(b[2]);
  if (a || b) return a ? -1 : 1;
  return first.id < second.id ? -1 : first.id > second.id ? 1 : 0;
}

/** Each private studio's ordinal in the office, in natural id order. */
export function studioOrdinals(zones: readonly RoomLayoutZone[]): Map<string, number> {
  return new Map(zones.filter((item) => item.kind === "private").sort(studioOrder).map((zone, ordinal) => [zone.id, ordinal]));
}

const CLEARANCE_M = 0.05;
/** A free spot keeps this far from the chair, so the seat stays reachable. */
const CHAIR_APPROACH_M = 1.1;
/** Furniture keeps 0.2 m off the wall, like the template columns (|x| ≤ 2.8 m in a 6 m studio). */
const ACCENT_WALL_INSET_M = 0.2;
const ACCENT_STEP_M = 0.25;

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
function footprint(asset: string, xM: number, zM: number, rotationRad = 0): Rect | null {
  const definition = ROOM_PROP_CATALOG.find((item) => item.asset === asset);
  if (!definition) return null;
  const turned = Math.abs(Math.sin(rotationRad)) > 0.5;
  const halfX = (turned ? definition.depth : definition.width) / 2, halfZ = (turned ? definition.width : definition.depth) / 2;
  return { minX: xM - halfX, maxX: xM + halfX, minZ: zM - halfZ, maxZ: zM + halfZ };
}
const overlaps = (a: Rect, b: Rect) => a.minX < b.maxX + CLEARANCE_M && b.minX < a.maxX + CLEARANCE_M && a.minZ < b.maxZ + CLEARANCE_M && b.minZ < a.maxZ + CLEARANCE_M;

/**
 * The accent against the first free stretch of side wall (`firstSide` wall north to south, then the other), facing the room.
 * Rugs and wall art do not block it; standing furniture and the chair's approach do. Null when no stretch is free.
 */
export function studioFloorAccent(placements: readonly StarterPlacement[], zone: Pick<RoomLayoutZone, "width" | "depth">, asset: string, firstSide: -1 | 1 = -1): StarterPlacement | null {
  const definition = ROOM_PROP_CATALOG.find((item) => item.asset === asset);
  if (!definition) return null;
  const blockers = placements
    .filter((item) => item.collision !== false && item.elevationM === undefined && !item.supported)
    .map((item) => footprint(item.asset, item.xM, item.zM, item.rotationRad))
    .filter((rect): rect is Rect => rect !== null);
  const chair = placements.find((item) => item.key === "chair");
  const halfWidth = zone.width / 2, halfDepth = zone.depth / 2;
  for (const side of [firstSide, -firstSide as -1 | 1]) {
    const rotationRad = -side * Math.PI / 2;
    const xM = side * (halfWidth - ACCENT_WALL_INSET_M - definition.depth / 2);
    const reach = halfDepth - ACCENT_WALL_INSET_M - definition.width / 2;
    for (let zM = -reach; zM <= reach + 1e-9; zM += ACCENT_STEP_M) {
      const rect = footprint(asset, xM, zM, rotationRad)!;
      if (blockers.some((other) => overlaps(rect, other))) continue;
      if (chair && Math.hypot(chair.xM - xM, chair.zM - zM) < CHAIR_APPROACH_M) continue;
      return { key: "accent", asset, xM, zM: Math.round(zM * 100) / 100, rotationRad };
    }
  }
  return null;
}

/** Template pieces stand edge to edge (the desk chair touches its desk), so a swap only refuses a real overlap. */
const touches = (a: Rect, b: Rect) => a.minX < b.maxX - 1e-6 && b.minX < a.maxX - 1e-6 && a.minZ < b.maxZ - 1e-6 && b.minZ < a.maxZ - 1e-6;
const classOf = (asset: string) => ROOM_PROP_CATALOG.find((item) => item.asset === asset)?.placementClass;

/**
 * Puts each chosen piece in its template slot. The new piece keeps to the same wall corner (its centre moves so its
 * outer edges stay where the template piece's were), and the desk chair follows the desk. A piece of another placement
 * class, or one that would overlap other furniture or leave the room, keeps the template piece.
 */
export function swapStudioFurniture(placements: readonly StarterPlacement[], furniture: Partial<Record<StudioFurnitureSlot, string>>, zone: Pick<RoomLayoutZone, "width" | "depth">): StarterPlacement[] {
  const result = placements.map((item) => ({ ...item }));
  const halfWidth = zone.width / 2 - ACCENT_WALL_INSET_M + CLEARANCE_M, halfDepth = zone.depth / 2 - ACCENT_WALL_INSET_M + CLEARANCE_M;
  for (const slot of FURNITURE_SLOTS) {
    const asset = furniture[slot];
    const index = result.findIndex((item) => item.key === slot);
    const current = result[index];
    if (!asset || !current || asset === current.asset || classOf(asset) !== classOf(current.asset)) continue;
    const before = footprint(current.asset, current.xM, current.zM, current.rotationRad);
    const size = footprint(asset, 0, 0, current.rotationRad);
    if (!before || !size) continue;
    // Keep the edge nearest each wall: a piece in the east half keeps its east edge, and so on.
    const xM = current.xM >= 0 ? before.maxX - size.maxX : before.minX - size.minX;
    const zM = current.zM >= 0 ? before.maxZ - size.maxZ : before.minZ - size.minZ;
    const rect = footprint(asset, xM, zM, current.rotationRad)!;
    if (rect.minX < -halfWidth || rect.maxX > halfWidth || rect.minZ < -halfDepth || rect.maxZ > halfDepth) continue;
    const chairIndex = slot === "desk" ? result.findIndex((item) => item.key === "chair") : -1;
    const moved = { ...current, asset, xM: Math.round(xM * 100) / 100, zM: Math.round(zM * 100) / 100 };
    const movedChair = chairIndex >= 0 ? { ...result[chairIndex]!, zM: Math.round((result[chairIndex]!.zM + moved.zM - current.zM) * 100) / 100 } : null;
    const others = result.filter((item, at) => at !== index && at !== chairIndex && item.collision !== false && item.elevationM === undefined && !item.supported);
    const blocked = [moved, ...(movedChair ? [movedChair] : [])].some((piece) => {
      const own = footprint(piece.asset, piece.xM, piece.zM, piece.rotationRad);
      return !own || others.some((other) => { const rect = footprint(other.asset, other.xM, other.zM, other.rotationRad); return rect !== null && touches(own, rect); });
    });
    if (blocked) continue;
    result[index] = moved;
    if (movedChair) result[chairIndex] = movedChair;
  }
  return result;
}

/**
 * Ship props that rotate through the studios so every one of them gets used (PROJECT_DOCS.md, Ship prop rotation):
 * floor pieces up to 1 × 1 m stand against a free wall as the studio's accent, small tabletop pieces sit on the bookcase.
 * A studio takes the item at (office offset + its ordinal) in each pool, so one office shows a run of different items and
 * other offices, with other offsets, show the rest.
 */
const shipItems = (ROOM_PROP_CATALOG as readonly { asset: string; placementClass?: string; width: number; depth: number }[]).filter((item) => item.asset.startsWith("vx-"));
/** Slim decorative pieces that stand against a wall without crowding the studio. */
const STUDIO_ACCENT_FAMILY = /^vx-(potted|lamp-(floor|lantern)|statue|rack|crate|music-(guitar|amp)|scifi-(crystal|beacon|drone)|floor-lamp|nightstand|filing-cabinet|street-(bin|vending|mailbox)|screen-(arcade|kiosk)|fridge-mini|planter-square|tree-potted)-/;
export const STUDIO_SHOWCASE_FLOOR_POOL: readonly string[] = shipItems.filter((item) => STUDIO_ACCENT_FAMILY.test(item.asset) && item.width <= 1 && item.depth <= 0.75).map((item) => item.asset);
export const STUDIO_SHOWCASE_SHELF_POOL: readonly string[] = shipItems.filter((item) => item.placementClass === "small" && item.width <= 0.5 && item.depth <= 0.5).map((item) => item.asset);
export function studioShowcase(ordinal: number, officeOffset: number): { floor: string; shelf: string } {
  const at = (pool: readonly string[]) => pool[(((Math.floor(officeOffset) + Math.floor(ordinal)) % pool.length) + pool.length) % pool.length]!;
  return { floor: at(STUDIO_SHOWCASE_FLOOR_POOL), shelf: at(STUDIO_SHOWCASE_SHELF_POOL) };
}
/** A stable offset per office, from any identity (generator seed, office id). */
export function showcaseOffset(identity: string | number): number {
  let hash = 2166136261;
  for (const character of String(identity)) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return hash >>> 0;
}
