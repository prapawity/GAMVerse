import { ROOM_PROP_CATALOG, type RoomPropDefinition } from "./roomLayout.js";
import type { StarterPlacement } from "./campusFurnishingTemplates.js";

/** Furniture roles a themed studio can restyle; every other placement keeps its default asset. */
export type ThemeSlot = "desk" | "chair" | "bed" | "storage" | "lamp" | "rug" | "plant" | "decor";
export type TeamTheme = { id: string; label: string; wallAssets?: readonly string[] };

/** Asset patterns, tried in order, for each slot a theme can restyle. */
type Pick = RegExp;
type ThemeSource = { theme: TeamTheme; slots: Partial<Record<ThemeSlot, readonly Pick[]>> };

const GEOMETRY_TOLERANCE_M = 0.25;
const SUPPORT_SIZE_TOLERANCE_M = 0.001;
const MAX_HEIGHT_FACTOR = 2;
const MIN_HEIGHT_ALLOWANCE_M = 1.2;
/** Which placement keys of a studio template belong to which restylable slot. */
const SLOT_OF_KEY: Readonly<Record<string, ThemeSlot>> = {
  desk: "desk", chair: "chair", bed: "bed", storage: "storage", lamp: "lamp", rug: "rug", plant: "plant", decor: "decor",
};
/** What kind of catalog item may stand in for each slot, so a bed never becomes a rug and decor still rests on a surface. */
const SLOT_CLASSES: Readonly<Record<ThemeSlot, readonly string[]>> = {
  desk: ["surface"], chair: ["seat"], bed: ["floor", "seat"], storage: ["floor", "shelf"], lamp: ["floor"], rug: ["floor"], plant: ["floor"], decor: ["small"],
};

/**
 * One look per team, cycled when a campus has more than ten teams. Each is a palette over the voxel families; a slot
 * a theme cannot fill at the default's size keeps the default studio furniture.
 */
const SOURCES: readonly ThemeSource[] = [
  { theme: { id: "cozy-home", label: "Cozy Home" }, slots: { desk: [/^vx-desk-.*-cherry$/], chair: [/^vx-chair-compact-fabric-rust$/], bed: [/^vx-bed-single-rust$/], storage: [/^vx-shelving-books-cherry$/], rug: [/^vx-rug-.*-rust$/], plant: [/^vx-potted-.*-terracotta$/], decor: [/^vx-decor-(candles|photo)-rust$/] } },
  { theme: { id: "modern-office", label: "Modern Office" }, slots: { desk: [/^vx-desk-.*-birch$/], chair: [/^vx-chair-compact-fabric-navy$/], storage: [/^vx-shelving-boxes-birch$/], plant: [/^vx-potted-.*-white$/], decor: [/^vx-gadget-.*-white$/] } },
  { theme: { id: "night-owl", label: "Night Owl" }, slots: { desk: [/^vx-desk-.*-walnut$/], chair: [/^vx-chair-compact-fabric-plum$/], bed: [/^vx-bed-single-plum$/], rug: [/^vx-rug-.*-plum$/], plant: [/^vx-potted-.*-black$/], decor: [/^vx-gadget-game-.*$/] } },
  { theme: { id: "forest-cabin", label: "Forest Cabin" }, slots: { bed: [/^vx-bed-single-teal$/], rug: [/^vx-rug-.*-teal$/], plant: [/^vx-potted-(fern|monstera)-terracotta$/], decor: [/^vx-decor-plant-.*$/] } },
  { theme: { id: "arcade", label: "Arcade" }, slots: { chair: [/^vx-chair-compact-fabric-teal$/], storage: [/^vx-shelving-boxes-.*$/], decor: [/^vx-toy-.*$/] } },
  { theme: { id: "harbour", label: "Harbour" }, slots: { storage: [/^vx-shelving-books-oak$/], rug: [/^vx-rug-stripes-navy$/], plant: [/^vx-potted-.*-blue$/] } },
  { theme: { id: "workshop", label: "Workshop" }, slots: { storage: [/^vx-crate-.*$/], rug: [/^vx-rug-diamond-.*$/], decor: [/^vx-gadget-robot-.*$/] } },
  { theme: { id: "cafe", label: "Café" }, slots: { decor: [/^vx-appliance-(kettle|toaster)-.*$/, /^vx-decor-vase-.*$/] } },
  { theme: { id: "meadow", label: "Meadow" }, slots: { bed: [/^vx-bed-single-teal$/], rug: [/^vx-rug-round-.*$/], plant: [/^vx-potted-flower-.*$/] } },
  { theme: { id: "small-town", label: "Small Town" }, slots: { rug: [/^vx-rug-border-.*$/], plant: [/^vx-potted-cactus-.*$/], lamp: [/^vx-lamp-lantern-.*$/] } },
];

export const TEAM_THEME_COUNT = SOURCES.length;
export const TEAM_THEMES: readonly TeamTheme[] = SOURCES.map(source => source.theme);

export function teamThemeIndex(teamNumber: number): number {
  return ((Math.max(1, teamNumber) - 1) % TEAM_THEME_COUNT);
}
export function teamThemeFor(teamNumber: number): TeamTheme {
  return TEAM_THEMES[teamThemeIndex(teamNumber)]!;
}

const catalog = ROOM_PROP_CATALOG as readonly RoomPropDefinition[];
const byAsset = new Map(catalog.map(item => [item.asset, item]));
const candidateCache = new Map<string, readonly RoomPropDefinition[]>();

/** Catalog items a theme offers for a slot, in preference order. */
function themeCandidates(themeIndex: number, slot: ThemeSlot): readonly RoomPropDefinition[] {
  const cacheKey = `${themeIndex}:${slot}`;
  const cached = candidateCache.get(cacheKey);
  if (cached) return cached;
  const picks = SOURCES[themeIndex]!.slots[slot] ?? [];
  const found = picks.flatMap((pattern) => catalog.filter((item) => pattern.test(item.asset)));
  candidateCache.set(cacheKey, found);
  return found;
}

function stableIndex(identity: string, size: number): number {
  let hash = 2166136261;
  for (const character of identity) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return (hash >>> 0) % size;
}

/** The themed asset for a slot, or the default when the theme has nothing that fits the slot's footprint and kind. */
export function themedAsset(themeIndex: number, slot: ThemeSlot, defaultAsset: string, identity: string): string {
  const base = byAsset.get(defaultAsset);
  if (!base) return defaultAsset;
  // A desk or shelf that carries monitors, keyboards or decor must offer the same kind of surface at the same size.
  const carries = base.supportsPlacement !== undefined;
  const fits = themeCandidates(themeIndex, slot).filter(item => (!carries || (item.supportsPlacement === base.supportsPlacement
      && Math.abs(item.width - base.width) <= SUPPORT_SIZE_TOLERANCE_M && Math.abs(item.depth - base.depth) <= SUPPORT_SIZE_TOLERANCE_M))
    && SLOT_CLASSES[slot].includes(item.placementClass ?? "")
    && item.width <= base.width + GEOMETRY_TOLERANCE_M && item.depth <= base.depth + GEOMETRY_TOLERANCE_M
    && item.height <= Math.max(base.height * MAX_HEIGHT_FACTOR, MIN_HEIGHT_ALLOWANCE_M));
  return fits.length ? fits[stableIndex(identity, fits.length)]!.asset : defaultAsset;
}

/** Restyles a studio's placements with its team's theme, keeping geometry, rotation and support exactly as authored. */
export function applyTeamTheme(placements: readonly StarterPlacement[], teamNumber: number, roomId: string): StarterPlacement[] {
  const themeIndex = teamThemeIndex(teamNumber);
  return placements.map(placement => {
    const slot = SLOT_OF_KEY[placement.key] ?? SLOT_OF_KEY[placement.key.replace(/^wing-[we]-/, "").replace(/-\d+$/, "")];
    return slot ? { ...placement, asset: themedAsset(themeIndex, slot, placement.asset, `${roomId}:${placement.key}`) } : { ...placement };
  });
}

