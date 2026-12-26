import {
  countMeetingRoomSeats,
  isTerrainTooDetailed,
  isVillageShelfId,
  MAP_LIMITS,
  moveOfficeToVillage,
  readRoomLayout,
  spawnProblem,
  teamHouses,
  villageObjectPriority,
  type RoomLayout,
  type RoomLayoutProp,
  type VillageLanguage,
  type VillageAction,
  type VillagePreview,
  type VillageStatus,
} from "@gammyverse/shared";
import { VillageProblem, type VillageDestination, type VillageSnapshot } from "../village/types.js";
import { carryRoomObjects } from "./placement.js";

type Plan = VillageDestination & { action: VillageAction; placed: number };

export function villageStatus(source: VillageSnapshot): VillageStatus {
  const state = source.state === "original" && teamHouses(source.layout).length ? "native" : source.state;
  return { state, versions: source.versions, shelfCount: source.shelf.length };
}

/** The original record stays untouched in the archive. A malformed or ambiguous object gets a distinct shelf entry
 * instead of borrowing its namesake's asset or silently disappearing during normalization. */
function previousItems(source: VillageSnapshot) {
  if (!Array.isArray(source.rawProps)) throw new VillageProblem("invalid", "The original furniture could not be read.");
  const known = new Map(source.layout.props.map((item) => [item.id, item]));
  const reserved = new Set<string>(),
    duplicates = new Set<string>();
  for (const raw of source.rawProps) {
    if (!isVillageShelfId(raw?.id)) continue;
    if (reserved.has(raw.id)) duplicates.add(raw.id);
    reserved.add(raw.id);
  }
  let nextId = 0;
  const available: RoomLayoutProp[] = [],
    held: RoomLayoutProp[] = [];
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

function buildVillage(source: VillageSnapshot, language: VillageLanguage): Plan {
  let moved;
  try {
    moved = moveOfficeToVillage(source.layout, {
      people: source.versions.people,
      language,
      bookedRoomIds: new Set(source.bookedRoomIds),
    });
  } catch (error) {
    if (error instanceof RangeError) throw new VillageProblem("limit", "This village would exceed the map limits.");
    throw error;
  }
  if (moved.issues.length) throw new VillageProblem("invalid", "The generated village is not usable.");
  const layout = moved.layout;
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
    action: "move",
    shelf: [...result.shelf, ...held],
    placed: available.length - result.shelf.length,
    rawConfig: { version: 1, layout: result.layout },
    rawProps: result.layout.props,
  };
}

function savedMap(source: VillageSnapshot): Plan {
  const archived = source.opposite;
  if (!archived || archived.kind !== (source.state === "village" ? "original" : "village")) {
    throw new VillageProblem("stale", "The saved map is not available.");
  }
  const { rawConfig, rawProps, layout, shelf } = archived;
  return { action: source.state === "village" ? "restore" : "return", layout, rawConfig, rawProps, shelf, placed: 0 };
}

/** Preview and commit always use the same planner, including the active desk claims instead of stale owners in a backup. */
export function planOfficeSwitch(source: VillageSnapshot, language: VillageLanguage): Plan {
  const { state } = villageStatus(source);
  if (state === "native") throw new VillageProblem("native", "This office already uses a village.");
  const plan = state === "original" ? buildVillage(source, language) : savedMap(source);
  const owners = new Map(
    source.layout.zones.filter((room) => room.kind === "private" && room.ownerUsername).map((room) => [room.id, room.ownerUsername!]),
  );
  const zones = plan.layout.zones.map((zone) => {
    if (zone.kind !== "private") return zone;
    const { ownerUsername: _oldOwner, ...desk } = zone,
      ownerUsername = owners.get(zone.id);
    owners.delete(zone.id);
    return ownerUsername ? { ...desk, ownerUsername } : desk;
  });
  if (owners.size) throw new VillageProblem("desks", "An occupied desk has no matching room in the other office.");
  const meetings = new Set(zones.filter((room) => room.kind === "meeting").map((room) => room.id));
  if (source.bookedRoomIds.some((id) => !meetings.has(id)))
    throw new VillageProblem("bookings", "A booked meeting room cannot be carried over.");
  // Match the booking service. Zero authored seats means the room has no configured limit.
  if (source.bookedCount) {
    const capacity = countMeetingRoomSeats(zones, plan.layout.props);
    if (source.bookedRoomIds.some((id) => capacity[id]! > 0 && capacity[id]! < source.requiredSeats[id]!)) {
      throw new VillageProblem("bookings", "A booked meeting would no longer fit its room.");
    }
  }
  return { ...plan, layout: { ...plan.layout, zones } };
}

export function previewOfficeSwitch(source: VillageSnapshot, language: VillageLanguage): VillagePreview {
  const { action, placed, layout, shelf } = planOfficeSwitch(source, language);
  const desks = layout.zones.filter((zone) => zone.kind === "private");
  return {
    action,
    language,
    versions: source.versions,
    layout,
    placed,
    shelfCount: shelf.length,
    desks: desks.length,
    ownedDesks: desks.filter((desk) => desk.ownerUsername).length,
    bookings: source.bookedCount,
  };
}
