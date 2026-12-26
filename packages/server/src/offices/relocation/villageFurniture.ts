import {
  isTerrainTooDetailed,
  isVillageShelfId,
  MAP_LIMITS,
  readRoomLayout,
  spawnProblem,
  villageObjectPriority,
  type RoomLayout,
  type RoomLayoutProp,
} from "@gammyverse/shared";
import { VillageProblem, type VillageSnapshot } from "../village/types.js";
import { carryRoomObjects } from "./placement.js";

/** The original record stays untouched in the archive. A malformed or ambiguous object gets a distinct shelf entry
 * instead of borrowing its namesake's asset or silently disappearing during normalization. */
function previousItems(source: VillageSnapshot) {
  if (!Array.isArray(source.rawProps)) throw new VillageProblem("invalid", "The original furniture could not be read.");
  const known = new Map(source.layout.props.map((item) => [item.id, item]));
  const reserved = new Set(source.shelf.map((item) => item.id)),
    duplicates = new Set<string>();
  for (const raw of source.rawProps) {
    if (!isVillageShelfId(raw?.id)) continue;
    if (reserved.has(raw.id)) duplicates.add(raw.id);
    reserved.add(raw.id);
  }
  let nextId = 0;
  const available: RoomLayoutProp[] = [],
    held: RoomLayoutProp[] = [...source.shelf];
  for (const raw of source.rawProps) {
    const record = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : { legacyRecord: raw };
    let id = record.id;
    if (!isVillageShelfId(id) || duplicates.has(id)) {
      do {
        id = `legacy-${++nextId}`;
      } while (reserved.has(id));
      reserved.add(id);
    } else {
      const item = known.get(id);
      if (item) {
        available.push({ ...record, ...item });
        continue;
      }
    }
    held.push({
      x: 0,
      z: 0,
      rotation: 0,
      collision: false,
      width: 0,
      depth: 0,
      ...record,
      id,
      asset: typeof record.asset === "string" ? record.asset : "",
    });
  }
  return { available, held };
}

/** Generated furniture may have the same short ID as a legacy item. Only the generated copy gets a new ID. */
function reserveIds(layout: RoomLayout, items: readonly RoomLayoutProp[]) {
  const used = new Set([...items, ...layout.props].map((item) => item.id)),
    taken = new Set(items.map((item) => item.id));
  let nextId = 0;
  const props = layout.props.map((prop) => {
    if (!taken.has(prop.id)) return prop;
    let id: string;
    do {
      id = `village-${++nextId}`;
    } while (used.has(id));
    used.add(id);
    return { ...prop, id };
  });
  return { ...layout, props };
}

/** Use the same storage checks, collision rules and shelf for either generated layout. */
export function furnishVillage(source: VillageSnapshot, layout: RoomLayout) {
  for (const field of Object.keys(MAP_LIMITS) as (keyof typeof MAP_LIMITS)[]) {
    if ((layout[field]?.length ?? 0) > MAP_LIMITS[field]) throw new VillageProblem("limit", "The village would exceed the map limits.");
  }
  if (isTerrainTooDetailed(layout)) throw new VillageProblem("limit", "The village terrain exceeds the map limits.");
  const parsed = readRoomLayout({ version: 1, layout });
  if (
    !parsed.dimensions ||
    !parsed.spawnPoint ||
    parsed.props.length !== layout.props.length ||
    parsed.zones.length !== layout.zones.length ||
    parsed.walls.length !== layout.walls.length ||
    parsed.doors.length !== layout.doors.length ||
    parsed.floors?.length !== layout.floors?.length
  ) {
    throw new VillageProblem("invalid", "This village could not be saved without losing part of the map.");
  }
  const { available, held } = previousItems(source);
  available.sort((a, b) => villageObjectPriority(a) - villageObjectPriority(b));
  const result = carryRoomObjects(source.layout, reserveIds(parsed, [...available, ...held]), available);
  if (spawnProblem(result.layout)) throw new VillageProblem("invalid", "The village entrance is not clear.");
  return {
    ...result,
    shelf: [...result.shelf, ...held],
    placed: available.length - result.shelf.length,
    rawConfig: { version: 1, layout: result.layout },
    rawProps: result.layout.props,
  };
}
