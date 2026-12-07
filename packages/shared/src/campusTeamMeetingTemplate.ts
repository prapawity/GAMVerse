import type { StarterPlacement } from "./campusFurnishingTemplates.js";
import type { RoomLayoutZone } from "./roomLayout.js";

export const TEAM_MEETING_PROP_BUDGET_COUNT = 160;
/** Narrowest team meeting room that fits both conference islands and both lounges (a 4-column slot of 6 m studios is 32 m). */
export const TEAM_MEETING_MIN_WIDTH_M = 28;
export const TEAM_MEETING_MIN_DEPTH_M = 20;
const HALF_TURN_RAD = Math.PI;
const QUARTER_TURN_RAD = Math.PI / 2;
const CARPET_TILE_SIZE_M = 2;
const TABLE_GROUP_X_M = 6.5;
/** Narrow rooms (6 m studios give 32 m team slots) pull the conference islands towards the entrance aisle. */
const NARROW_TABLE_GROUP_X_M = 4.5;
const TABLE_SEGMENT_Z_M = [-3, 0, 3];
const CHAIR_Z_M = [-4, -2, 0, 2, 4];
const CHAIR_SIDE_X_M = 1.6;
const COMPACT_ROOM_WIDTH_M = 46;
/** Below this width the islands move in and the carpets shrink so the room stays about a third furnished. */
const NARROW_ROOM_WIDTH_M = 40;
const LOUNGE_WALL_INSET_M = 4.5;
const LOUNGE_SOFA_Z_M = 3;
const LOUNGE_SOFA_X_M = 1.6;
const WALL_FURNITURE_INSET_M = 1.2;
const ASSET = {
  carpet: "external-pixel-modern-office-pixel-modern-office-floor-tile-carpet-01352f6c",
  sofa: "external-cozy-home-interiors-cozy-home-interiors-sofa-three-seat-8d2d33f9",
  coffeeTable: "kit:tablecoffee",
  shelf: "external-pixel-modern-office-pixel-modern-office-bookshelf-binders-33ed7a74",
  lamp: "external-pixel-modern-office-pixel-modern-office-floor-lamp-34798ca7",
  coffee: "kit:kitchencoffeemachine",
  water: "external-pixel-modern-office-pixel-modern-office-water-cooler-33f143d4",
} as const;

/** Four rectangular floor finishes define furniture islands, leaving the entrance axis clear. */
function carpetIsland(key: string, xM: number, columns: number, rows: number): StarterPlacement[] {
  return Array.from({ length: columns * rows }, (_, index) => ({
    key: `carpet-${key}-${index}`, asset: ASSET.carpet,
    xM: xM + (index % columns - (columns - 1) / 2) * CARPET_TILE_SIZE_M,
    zM: (Math.floor(index / columns) - (rows - 1) / 2) * CARPET_TILE_SIZE_M,
  }));
}

/** Creation-only furnishing: two conference islands, paired lounges and a far-wall service wall. */
export function campusTeamMeetingPlacements(zone: RoomLayoutZone, seats = CHAIR_Z_M.length * 4): StarterPlacement[] {
  // One chair per team member, split over two islands with two sides each (at least two chairs a side).
  const chairsPerSide = Math.min(CHAIR_Z_M.length, Math.max(2, Math.ceil(seats / 4)));
  const chairZs = CHAIR_Z_M.slice((CHAIR_Z_M.length - chairsPerSide) >> 1, ((CHAIR_Z_M.length - chairsPerSide) >> 1) + chairsPerSide);
  const doorDirection = zone.id.includes("north") ? 1 : -1;
  const halfWidthM = zone.width / 2;
  const halfDepthM = zone.depth / 2;
  const compact = zone.width < COMPACT_ROOM_WIDTH_M;
  const narrow = zone.width < NARROW_ROOM_WIDTH_M;
  const placements: StarterPlacement[] = [];
  // Mirror the entire plan, including seating orientation, around the entrance side.
  const add = (key: string, asset: string, xM: number, zM: number, rotationRad = 0, supported = false) => {
    placements.push({ key, asset, xM, zM: zM * doorDirection, rotationRad: doorDirection > 0 ? rotationRad : HALF_TURN_RAD - rotationRad, ...(supported ? { supported } : {}) });
  };
  for (const side of [-1, 1]) {
    const tableX = side * (narrow ? NARROW_TABLE_GROUP_X_M : TABLE_GROUP_X_M);
    placements.push(...carpetIsland(`conference-${side}`, tableX, narrow ? 2 : 4, 6));
    for (const [index, tableZ] of TABLE_SEGMENT_Z_M.entries()) add(`conference-${side}-table-${index}`, "table", tableX, tableZ, QUARTER_TURN_RAD);
    for (const seatSide of [-1, 1]) for (const [index, seatZ] of chairZs.entries()) {
      // Seat forward is local -Z, so west-side chairs face east toward their table.
      add(`conference-${side}-chair-${seatSide}-${index}`, "kit:chair", tableX + seatSide * CHAIR_SIDE_X_M, seatZ, seatSide < 0 ? -QUARTER_TURN_RAD : QUARTER_TURN_RAD);
    }
    add(`conference-${side}-laptop`, "kit:laptop", tableX - 0.5, 0, 0, true);
    add(`conference-${side}-coffee`, "kit-food-kit-cup-coffee", tableX + 0.5, 0, 0, true);
    const loungeX = side * (halfWidthM - LOUNGE_WALL_INSET_M);
    placements.push(...carpetIsland(`lounge-${side}`, loungeX, narrow ? 2 : compact ? 3 : 4, narrow ? 3 : 4));
    // Facing sofa banks form a conversation area around shared coffee tables.
    for (const sofaSide of [-1, 1]) for (const [index, offsetX] of [-LOUNGE_SOFA_X_M, LOUNGE_SOFA_X_M].entries()) {
      add(`lounge-${side}-sofa-${sofaSide}-${index}`, ASSET.sofa, loungeX + offsetX, sofaSide * LOUNGE_SOFA_Z_M, sofaSide > 0 ? 0 : HALF_TURN_RAD);
    }
    for (const [index, offsetX] of [-LOUNGE_SOFA_X_M, LOUNGE_SOFA_X_M].entries()) add(`lounge-${side}-table-${index}`, ASSET.coffeeTable, loungeX + offsetX, 0);
    for (const end of [-1, 1]) {
      add(`lounge-${side}-plant-${end}`, "kit:pottedplant", loungeX, end * 4.8);
      add(`lounge-${side}-lamp-${end}`, ASSET.lamp, loungeX + side * 3.3, end * 4.8);
    }
    const serviceZ = -halfDepthM + WALL_FURNITURE_INSET_M;
    // Storage stays grouped behind each lounge, with all fronts facing the room.
    for (const [index, offsetX] of [-2.2, -1, 0.2].entries()) add(`library-${side}-${index}`, ASSET.shelf, loungeX + offsetX, serviceZ, HALF_TURN_RAD);
    add(`library-${side}-plant`, "kit:pottedplant", loungeX + 2, serviceZ);
  }
  add("presentation-screen", "kit:televisionmodern", 0, -halfDepthM + 0.6);
  add("presentation-podium", "office-townhall-podium", 2.5, -halfDepthM + 3);
  // A single refreshment wall flanks the entrance; machines stand beside the counter.
  const refreshmentZ = halfDepthM - WALL_FURNITURE_INSET_M;
  for (const [index, xM] of [-8.5, -7.3, -6.1].entries()) add(`refreshment-counter-${index}`, "kit:kitchencabinet", xM, refreshmentZ);
  add("refreshment-coffee-machine", ASSET.coffee, -10, refreshmentZ);
  add("refreshment-water-cooler", ASSET.water, -11.5, refreshmentZ);
  add("refreshment-fridge", "kit:kitchenfridge", -13, refreshmentZ);
  return placements;
}

/** Depth of the shallow team meeting room the compact campus generates (about 3 m² per seat for fifteen people plus aisles). */
export const SHALLOW_TEAM_MEETING_DEPTH_M = 12;
const SHALLOW_ISLAND_X_M = 7.5;
const SHALLOW_CHAIR_ROW_Z_M = 1.4;
const SHALLOW_CHAIR_SPACING_M = 1.5;
/** Tables sit on their 3 m grid footprint so neighbours never overlap. */
const SHALLOW_TABLE_LENGTH_M = 3;

/**
 * A 12 m-deep meeting room: two conference islands running along the room either side of the entrance aisle, the screen
 * and podium on the far wall, shelves in the far corners and the refreshment counter on the door wall. No lounges.
 */
export function campusShallowTeamMeetingPlacements(zone: RoomLayoutZone, seats = CHAIR_Z_M.length * 4): StarterPlacement[] {
  const doorDirection = zone.id.includes("north") ? 1 : -1;
  const halfWidthM = zone.width / 2;
  const halfDepthM = zone.depth / 2;
  const placements: StarterPlacement[] = [];
  const add = (key: string, asset: string, xM: number, zM: number, rotationRad = 0, supported = false) => {
    placements.push({ key, asset, xM, zM: zM * doorDirection, rotationRad: doorDirection > 0 ? rotationRad : HALF_TURN_RAD - rotationRad, ...(supported ? { supported } : {}) });
  };
  const chairsPerSide = Math.min(CHAIR_Z_M.length, Math.max(2, Math.ceil(seats / 4)));
  const tableCount = Math.ceil(chairsPerSide * SHALLOW_CHAIR_SPACING_M / SHALLOW_TABLE_LENGTH_M);
  for (const side of [-1, 1]) {
    const islandX = side * SHALLOW_ISLAND_X_M;
    placements.push(...carpetIsland(`conference-${side}`, islandX, 4, 2));
    for (const [index, offset] of spreadM(tableCount, SHALLOW_TABLE_LENGTH_M).entries()) add(`conference-${side}-table-${index}`, "table", islandX + offset, 0);
    for (const row of [-1, 1]) for (const [index, offset] of spreadM(chairsPerSide, SHALLOW_CHAIR_SPACING_M).entries()) {
      // Seat forward is local -Z: the far row turns round to face the table.
      add(`conference-${side}-chair-${row}-${index}`, "kit:chair", islandX + offset, row * SHALLOW_CHAIR_ROW_Z_M, row < 0 ? HALF_TURN_RAD : 0);
    }
    add(`conference-${side}-laptop`, "kit:laptop", islandX - 0.5, 0, 0, true);
    add(`conference-${side}-coffee`, "kit-food-kit-cup-coffee", islandX + 0.5, 0, 0, true);
    add(`library-${side}`, ASSET.shelf, side * (halfWidthM - 1.5), -halfDepthM + WALL_FURNITURE_INSET_M, HALF_TURN_RAD);
    add(`library-${side}-plant`, "kit:pottedplant", side * (halfWidthM - 3), -halfDepthM + WALL_FURNITURE_INSET_M);
  }
  add("presentation-screen", "kit:televisionmodern", 0, -halfDepthM + 0.6);
  add("presentation-podium", "office-townhall-podium", 2.5, -halfDepthM + 1.8);
  const refreshmentZ = halfDepthM - WALL_FURNITURE_INSET_M;
  for (const [index, xM] of [-8.5, -7.3, -6.1].entries()) add(`refreshment-counter-${index}`, "kit:kitchencabinet", xM, refreshmentZ);
  add("refreshment-coffee-machine", ASSET.coffee, -10, refreshmentZ);
  add("refreshment-water-cooler", ASSET.water, -11.5, refreshmentZ);
  add("refreshment-fridge", "kit:kitchenfridge", -13, refreshmentZ);
  add("lounge-sofa", ASSET.sofa, halfWidthM - 3.5, refreshmentZ, HALF_TURN_RAD);
  // Fill the walls the way a Gather meeting room is: whiteboards and plants along the presentation wall, a lamp and
  // plants by the lounge, and a reading corner at each end when the islands leave room. The entrance aisle stays clear.
  const northZ = -halfDepthM + WALL_FURNITURE_INSET_M;
  for (const side of [-1, 1]) {
    add(`decor-whiteboard-${side}`, "ship-whiteboard", side * 5.5, northZ);
    add(`decor-plant-north-${side}`, "ship-plant-tall", side * 3.6, northZ);
    add(`decor-plant-south-${side}`, "ship-plant-tall", side * 4, refreshmentZ);
    const cornerX = halfWidthM - SHALLOW_CORNER_INSET_M;
    // A low planter row behind each island separates it from the presentation wall.
    for (const step of [-1, 0, 1]) add(`decor-planter-${side}-${step}`, "ship-planter-box", side * SHALLOW_ISLAND_X_M + step * 2.4, -3.4);
    if (cornerX - 0.6 > SHALLOW_ISLAND_X_M + 4.5) {
      placements.push({ key: `decor-corner-${side}-rug`, asset: "ship-rug-round", xM: side * cornerX, zM: 0, collision: false });
      add(`decor-corner-${side}-chair-north`, "ship-lounge-chair", side * cornerX, -1.2, HALF_TURN_RAD);
      add(`decor-corner-${side}-table`, "ship-coffee-table", side * cornerX, 0, QUARTER_TURN_RAD);
      add(`decor-corner-${side}-chair-south`, "ship-lounge-chair", side * cornerX, 1.2);
    }
  }
  add("decor-lounge-lamp", "ship-floor-lamp", halfWidthM - 1.2, refreshmentZ);
  return placements;
}
const SHALLOW_CORNER_INSET_M = 1.4;

function spreadM(count: number, step: number): number[] {
  return Array.from({ length: count }, (_, index) => (index - (count - 1) / 2) * step);
}
