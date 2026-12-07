import { wallItem } from "./campusRoomDecor.js";
import { ROOM_PROP_CATALOG, type RoomLayoutZone } from "./roomLayout.js";
import { shipAsset } from "./shipSubstitutes.js";
import type { StarterPlacement } from "./campusFurnishingTemplates.js";
import { applyTeamTheme } from "./campusTeamThemes.js";
import { studioFloorAccent, studioShowcase, studioVariant, swapStudioFurniture } from "./campusStudioVariety.js";

const DESK_ASSET = "external-pixel-modern-office-pixel-modern-office-desk-l-shaped-e63b68bc";
const KEYBOARD_ASSET = "kit:computerkeyboard";
const MONITOR_ASSETS = [
  "computerScreen",
  "external-pixel-modern-office-pixel-modern-office-monitor-arm-54a8d67b",
  "external-cozy-home-interiors-cozy-home-interiors-computer-monitor-3e762133",
] as const;
// A double bed cannot sit beside the entrance aisle of a 6 × 6 m studio, so every studio uses the single bed.
const BED_ASSET = "kit:bedsingle";
const PLANT_ASSETS = ["kit:pottedplant", "kit:plantsmall1", "kit:plantsmall2", "kit:plantsmall3"] as const;
const DECOR_ASSETS = ["kit:books", "kit:radio"] as const;
const FLOOR_LAMP_ASSET = "external-pixel-modern-office-pixel-modern-office-floor-lamp-34798ca7";
const WALL_PICTURE_ASSET = "office-wall-picture";
const RUG_ASSET = "external-pixel-modern-office-pixel-modern-office-floor-tile-carpet-01352f6c";
/** Studios are 6 × 6 m for 1.3–1.5 m people (see PROJECT_DOCS.md, Spaceship theme). */
export const STUDIO_SIZE_M = 6;
const STUDIO_BASE_WIDTH_M = STUDIO_SIZE_M;
const QUARTER_TURN_RAD = Math.PI / 2;
const HALF_TURN_RAD = Math.PI;
// Furniture lives in two side columns (|x| 0.75–2.8 m); the north–south entrance aisle between them stays clear.
const WALL_M = 2.8;
/** Centre of a 1 m unit against a side wall, and of the 1 m unit just inside it. */
const WALL_UNIT_X_M = WALL_M - 0.5;
const INNER_UNIT_X_M = WALL_M - 1.5;
/** Centre of the 2 m L-desk, and of the 1.5 m bed, against a side wall. */
const DESK_X_M = WALL_M - 1;
const BED_X_M = WALL_M - 0.75;
/** North or south row: desk and bed reach the wall, kitchen and storage units sit against it. */
const DESK_Z_M = WALL_M - 1;
const BED_Z_M = -1.3;
const DESKTOP_ROW_OFFSET_M = 0.5;
/** Chair stands just clear of the 2 m desk. */
const DESK_TO_CHAIR_M = 1.25;
const SMALL_UNIT_OFFSET_M = 0.25;
/** Two decor pieces share the 1 m bookcase top, a quarter metre either side of its centre. */
const SHELF_DECOR_OFFSET_M = 0.25;

export const STUDIO_LAYOUT_COUNT = 3;
/** Keys every studio layout provides, whatever its arrangement. */
/**
 * Keys every studio layout provides. A 6 × 6 m studio keeps nine pieces so it reads as a calm cabin: the L-desk already
 * carries its monitor and keyboard (separate ones drew a second monitor through it), and the kitchenette is a fridge and
 * a counter.
 */
export const STUDIO_REQUIRED_KEYS = ["desk", "chair", "bed", "fridge", "counter", "storage", "plant", "rug"] as const;

function identityHash(identity: string): number {
  let hash = 2166136261;
  for (const character of identity) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return hash >>> 0;
}

type Pick3 = { monitor: string; plant: string; decor: string };

/** A workstation against the north (`facing` +1, chair south of it) or south wall (`facing` -1) of a side column. */
function workstation(side: 1 | -1, facing: 1 | -1, assets: Pick3): StarterPlacement[] {
  const deskX = side * DESK_X_M;
  const deskZ = -facing * DESK_Z_M;
  return [
    // The desk front (+z in its model) and the chair both face into the room, towards each other.
    { key: "desk", asset: DESK_ASSET, xM: deskX, zM: deskZ, rotationRad: facing > 0 ? 0 : HALF_TURN_RAD },
    { key: "chair", asset: "kit:chairdesk", xM: deskX, zM: deskZ + facing * DESK_TO_CHAIR_M, rotationRad: facing > 0 ? 0 : HALF_TURN_RAD },
  ];
}

/** Fridge, sink and stove against a side wall from `startZ` towards `direction`, with the counter beside the stove. */
function kitchen(side: 1 | -1, direction: 1 | -1): StarterPlacement[] {
  const facing = -side * QUARTER_TURN_RAD;
  return [
    { key: "fridge", asset: "kit:kitchenfridge", xM: side * (WALL_M - SMALL_UNIT_OFFSET_M), zM: direction > 0 ? 0.55 : -0.55, rotationRad: facing },
    { key: "counter", asset: "kit:kitchencabinet", xM: side * WALL_UNIT_X_M, zM: direction * 1.6, rotationRad: facing },
  ];
}

/** Washer, storage (carrying decor), plant and lamp in the south half of a side column. */
function utilities(side: 1 | -1, assets: Pick3): StarterPlacement[] {
  return [
    // Against the +z wall, so its open front (+z in the model) turns round to face the room.
    { key: "storage", asset: "kit:bookcaseopenlow", xM: side * WALL_UNIT_X_M, zM: WALL_UNIT_X_M, rotationRad: HALF_TURN_RAD },
    { key: "plant", asset: assets.plant, xM: side * INNER_UNIT_X_M, zM: 1 },
    { key: "lamp", asset: FLOOR_LAMP_ASSET, xM: side * (INNER_UNIT_X_M + SMALL_UNIT_OFFSET_M), zM: WALL_M - SMALL_UNIT_OFFSET_M },
  ];
}

/** Layout A, "work nook": desk in the north-west, bed in the north-east, kitchen south-east. Authored for the west-hand desk. */
function workNook(assets: Pick3): StarterPlacement[] {
  const desk = workstation(-1, 1, assets);
  return [
    ...desk,
    { key: "bed", asset: BED_ASSET, xM: BED_X_M, zM: BED_Z_M },
    ...kitchen(1, 1),
    // The west column's south half keeps washer and storage; the chair ends 0.3 m north of the plant row.
    ...utilities(-1, assets),
  ];
}

/** Layout B, "loft": bed north and desk south share the west column; kitchen north-east, utilities south-east. */
function loft(assets: Pick3): StarterPlacement[] {
  return [
    { key: "bed", asset: BED_ASSET, xM: -BED_X_M, zM: BED_Z_M },
    ...workstation(-1, -1, assets),
    ...kitchen(1, -1),
    ...utilities(1, assets),
  ];
}

/** Layout C, "host": bed north-west with utilities below it; kitchen north-east and the workstation south-east. */
function host(assets: Pick3): StarterPlacement[] {
  return [
    { key: "bed", asset: BED_ASSET, xM: -BED_X_M, zM: BED_Z_M },
    ...utilities(-1, assets),
    ...kitchen(1, -1),
    ...workstation(1, -1, assets),
  ];
}

const LAYOUTS = [workNook, loft, host] as const;

/** Mirrors a west/east layout; quarter-turn facings swap sides while half turns stay put. */
function mirrored(placements: StarterPlacement[]): StarterPlacement[] {
  return placements.map(item => ({ ...item, xM: -item.xM, ...(item.rotationRad === undefined ? {} : { rotationRad: Math.abs(item.rotationRad) === QUARTER_TURN_RAD ? -item.rotationRad : item.rotationRad }) }));
}

/** Bookcases, a cabinet, lamp and plants along each outer wall of a wide studio, leaving a walkway beside the main columns. */
function sideWings(widthM: number): StarterPlacement[] {
  const wallX = widthM / 2 - 0.6;
  const wings: StarterPlacement[] = [];
  for (const [name, side] of [["w", -1], ["e", 1]] as const) {
    const facing = -side * QUARTER_TURN_RAD;
    const key = (item: string) => `wing-${name}-${item}`;
    for (const [index, zM] of [-2.4, -1.4, -0.4].entries()) {
      wings.push({ key: key(`storage-${index + 1}`), asset: "kit:bookcaseopenlow", xM: side * wallX, zM, rotationRad: facing });
      if (index !== 1) wings.push({ key: key(`decor-${index + 1}`), asset: DECOR_ASSETS[index % DECOR_ASSETS.length]!, xM: side * wallX, zM, supported: true });
    }
    wings.push(
      { key: key("plant-1"), asset: PLANT_ASSETS[0], xM: side * wallX, zM: -3.4 },
      { key: key("plant-2"), asset: PLANT_ASSETS[1], xM: side * (wallX - 1.6), zM: -3.4 },
      { key: key("cabinet"), asset: "kit:sidetabledrawers", xM: side * wallX, zM: 1.6, rotationRad: facing },
      { key: key("decor-4"), asset: DECOR_ASSETS[1], xM: side * wallX, zM: 1.6, supported: true },
      { key: key("sidetable"), asset: "kit:lampsquaretable", xM: side * wallX, zM: 3.4 },
      { key: key("plant-3"), asset: PLANT_ASSETS[2], xM: side * (wallX - 1.6), zM: 3.4 },
    );
  }
  return wings;
}

/**
 * Fixed 6 × 6 m studio in one of three layouts, optionally mirrored. The choice is stable per room id, and the
 * central north/south entrance aisle stays empty in every layout.
 */
export function campusPrivateRoomPlacements(zone: RoomLayoutZone, ordinal?: number, officeOffset?: number): readonly StarterPlacement[] {
  const variant = (key: string) => identityHash(`${zone.id}:${key}`);
  // With its ordinal among same-looking studios the studio gets a combination no other one has (campusStudioVariety.ts).
  const chosen = ordinal === undefined ? null : studioVariant(ordinal);
  // With an office offset the accent and one shelf piece come from the ship prop rotation instead.
  const showcase = ordinal === undefined || officeOffset === undefined ? null : studioShowcase(ordinal, officeOffset);
  const assets: Pick3 = {
    monitor: MONITOR_ASSETS[variant("computer") % MONITOR_ASSETS.length]!,
    plant: PLANT_ASSETS[variant("plant") % PLANT_ASSETS.length]!,
    decor: DECOR_ASSETS[variant("decor") % DECOR_ASSETS.length]!,
  };
  // A rug in the middle of the entrance aisle ties the room together, as in Gather's rooms; it is walkable.
  const layoutIndex = chosen ? chosen.layout : variant("layout") % STUDIO_LAYOUT_COUNT;
  const placements = [...LAYOUTS[layoutIndex]!(assets), { key: "rug", asset: RUG_ASSET, xM: 0, zM: 0, collision: false }];
  const mirroredLayout = (chosen ? chosen.mirror : variant("mirror") % 2 === 1) ? mirrored(placements) : placements;
  // A framed picture above the bed and one above the desk, on the side walls (Gather rooms always have wall art).
  // Pictures hang over the template slot, so a smaller piece pushed into the corner does not drag one into the corner.
  const at = (key: string) => mirroredLayout.find((item) => item.key === key)!;
  const sideWall = (xM: number): "west" | "east" => (xM < 0 ? "west" : "east");
  const arranged = [
    ...mirroredLayout,
    wallItem("art-bed", WALL_PICTURE_ASSET, zone, sideWall(at("bed").xM), at("bed").zM),
    wallItem("art-desk", WALL_PICTURE_ASSET, zone, sideWall(at("desk").xM), at("desk").zM),
  ];
  // Each team restyles its studios from its own theme first; slots the theme cannot fill keep the default furniture.
  const team = /^team-(\d+)-office-/.exec(zone.id);
  const teamThemed = team ? applyTeamTheme(arranged, Number(team[1]), zone.id) : arranged;
  // A slot the theme left alone gets the studio's own bed, desk, chair, fridge or bookcase (campusStudioVariety.ts).
  const own = chosen ? Object.fromEntries(Object.entries(chosen.furniture).filter(([slot]) =>
    teamThemed.find((item) => item.key === slot)?.asset === arranged.find((item) => item.key === slot)?.asset)) : {};
  const themed = chosen ? swapStudioFurniture(teamThemed, own, { width: STUDIO_BASE_WIDTH_M, depth: zone.depth }) : teamThemed;
  if (chosen) {
    // Variety pieces come after the theme so it cannot restyle them: decor on the bookcase and one wall accent.
    const storage = themed.find((item) => item.key === "storage")!;
    // A theme may swap the bookcase for a chest or crate; decor only goes on a piece with a top to stand on.
    const top = ROOM_PROP_CATALOG.find((item) => item.asset === shipAsset(storage.asset));
    // A 1 m top holds two pieces side by side; a narrow bookcase holds one, centred.
    if (top?.supportsPlacement && top.width >= 2 * SHELF_DECOR_OFFSET_M * 2)
      themed.push(
        { key: "shelf-decor", asset: chosen.shelfDecor[0], xM: storage.xM - SHELF_DECOR_OFFSET_M, zM: storage.zM, supported: true },
        { key: "shelf-decor-2", asset: showcase?.shelf ?? chosen.shelfDecor[1], xM: storage.xM + SHELF_DECOR_OFFSET_M, zM: storage.zM, supported: true },
      );
    else if (top?.supportsPlacement) themed.push({ key: "shelf-decor", asset: chosen.shelfDecor[0], xM: storage.xM, zM: storage.zM, supported: true });
    const accent = studioFloorAccent(themed, { width: STUDIO_BASE_WIDTH_M, depth: zone.depth }, showcase?.floor ?? chosen.floorAccent, chosen.accentSide)
      ?? (showcase ? studioFloorAccent(themed, { width: STUDIO_BASE_WIDTH_M, depth: zone.depth }, chosen.floorAccent, chosen.accentSide) : null);
    if (accent) themed.push(accent);
  }
  // A wider studio keeps the 6 m layout around its central entrance aisle and furnishes a side wing beyond each column.
  return zone.width > STUDIO_BASE_WIDTH_M ? [...themed, ...sideWings(zone.width)] : themed;
}
