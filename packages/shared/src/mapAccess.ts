import { CAMPUS_WORLD, campusWorldFromConfig, isPositionWalkable, type Position, type WorldConfig } from "./index.js";
import type { RoomLayout, RoomLayoutDoor } from "./roomLayout.js";

export type EntranceIssue = { zoneId: string; doorId: string };
const worldOf = (layout: RoomLayout) => campusWorldFromConfig({ version: 1, layout });
const unfurnished = (layout: RoomLayout): RoomLayout => ({ ...layout, props: [] });

/** The doors of each room: their ids are `<room>-entrance-<number>`. */
function entrancesByZone(doors: readonly RoomLayoutDoor[]): Map<string, RoomLayoutDoor[]> {
  const MARK = "-entrance-", found = new Map<string, RoomLayoutDoor[]>();
  for (const door of doors) for (let at = door.id.indexOf(MARK); at >= 0; at = door.id.indexOf(MARK, at + 1)) {
    const zoneId = door.id.slice(0, at), others = found.get(zoneId);
    if (others) others.push(door); else found.set(zoneId, [door]);
  }
  return found;
}

/** Entrances without a walkable approach on the outside of their room. */
export function roomZoneEntranceIssues(layout: RoomLayout, zoneIds?: ReadonlySet<string>, world = worldOf(layout)): EntranceIssue[] {
  const entrances = entrancesByZone(layout.doors), walls = new Map(layout.walls.map((wall) => [wall.id, wall]));
  const issues: EntranceIssue[] = [];
  for (const zone of layout.zones) {
    if (zoneIds && !zoneIds.has(zone.id)) continue;
    for (const door of entrances.get(zone.id) ?? []) {
      const wall = walls.get(door.wallId);
      if (!wall) { issues.push({ zoneId: zone.id, doorId: door.id }); continue; }
      const horizontal = wall.axis === "horizontal";
      const outwardSign = Math.sign(horizontal ? wall.z - zone.z : wall.x - zone.x);
      if (!outwardSign) { issues.push({ zoneId: zone.id, doorId: door.id }); continue; }
      const center = horizontal
        ? { x: wall.x + door.offset, z: wall.z }
        : { x: wall.x, z: wall.z + door.offset };
      const lateralRoom = Math.max(0, door.width / 2 - world.playerRadius - 0.03);
      const lateralOffsets = lateralRoom < 0.08 ? [0] : [0, -Math.min(0.16, lateralRoom), Math.min(0.16, lateralRoom)];
      const approachDistances = [wall.thickness / 2 + world.playerRadius + 0.12, wall.thickness / 2 + world.playerRadius + 0.85, wall.thickness / 2 + world.playerRadius + 1.6];
      const accessible = approachDistances.every((distance) => lateralOffsets.every((offset) => isPositionWalkable({
        x: center.x + (horizontal ? offset : outwardSign * distance),
        z: center.z + (horizontal ? outwardSign * distance : offset),
      }, world)));
      if (!accessible) issues.push({ zoneId: zone.id, doorId: door.id });
    }
  }
  return issues;
}

/**
 * Entrances that this change blocks, whatever it changed: a wall, a pond or a hill. What was blocked before stops no other edit.
 * Furniture counts on neither side: it is saved by itself, and a plant before a door must not hide the pond that comes after it.
 * `world` is that of the layout without furniture, for a caller that has made it already.
 */
export function newlyBlockedEntrances(layout: RoomLayout, previous: RoomLayout | null, world = worldOf(unfurnished(layout))): EntranceIssue[] {
  const issues = roomZoneEntranceIssues(layout, undefined, world);
  if (!issues.length || !previous) return issues;
  const before = new Set(roomZoneEntranceIssues(unfurnished(previous)).map(({ doorId }) => doorId));
  return issues.filter(({ doorId }) => !before.has(doorId));
}

/** People who arrive must be able to walk over at least this much ground. */
const ARRIVAL_AREA_M2 = 100;
const ARRIVAL_STEP_M = 0.25;
/** `closed` collects the ground that people cannot leave, so that several places on it cost no more than one. */
export function canWalkAway({ x, z }: Position, world: WorldConfig, closed = new Set<string>()): boolean {
  const i0 = Math.round(x / ARRIVAL_STEP_M), j0 = Math.round(z / ARRIVAL_STEP_M), places: [number, number][] = [[i0, j0]];
  if (closed.has(`${i0},${j0}`)) return false;
  closed.add(`${i0},${j0}`);
  // The list grows while it is read.
  for (const [i, j] of places) for (const [column, row] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as const) {
    const key = `${column},${row}`;
    if (closed.has(key) || !isPositionWalkable({ x: x + (column - i0) * ARRIVAL_STEP_M, z: z + (row - j0) * ARRIVAL_STEP_M }, world)) continue;
    closed.add(key);
    if (places.push([column, row]) * ARRIVAL_STEP_M ** 2 >= ARRIVAL_AREA_M2) return true;
  }
  return false;
}

/** Why people cannot arrive on this map, in words for whoever saves it; null when they can. */
export function spawnProblem(layout: RoomLayout, world = worldOf(layout)): string | null {
  const { spawnPoint } = layout;
  const arrival = (spawnPoint ? [spawnPoint] : CAMPUS_WORLD.spawnPoints).find((place) => isPositionWalkable(place, world));
  if (!arrival) return spawnPoint ? "The place where people come in is blocked. Choose a free spot for it." : "Nobody can stand in the middle of the map, where people arrive. Set a spawn point on walkable ground.";
  return canWalkAway(arrival, world) ? null : "People cannot walk away from where they arrive. Set the spawn point on open ground, or add steps, a bridge or a door.";
}
