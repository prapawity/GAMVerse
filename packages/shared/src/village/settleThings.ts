import { createPropPlacementIndex, propPlacementIssue } from "../propPlacementRules.js";
import { createRoomPropSupportIndex, roomPropDefinition, type RoomLayout, type RoomLayoutProp } from "../roomLayout.js";

/** The server refuses a thing that hangs over the edge of its table, so designs may be this careless and no more. */
const MAX_NUDGE_M = 0.3, SAME_HEIGHT_M = 0.02, ROUNDING_M = 0.01, REACH_M = 4;
const cm = (value: number) => Math.round(value * 100) / 100;

/** The same rule as for people who furnish an office: small things and everything above the floor stand on a table or shelf. */
function needsSupport({ asset, elevation = 0 }: RoomLayoutProp): boolean {
  const entry = roomPropDefinition(asset);
  return Boolean(entry && !entry.wallMounted && (elevation > 0 || (entry.placementClass === "small" && !entry.allowFloorPlacement)));
}

/** The nearest place where the whole thing stands on `under`, or null when that is far away or it is too large. */
function placeOn(under: RoomLayoutProp, thing: RoomLayoutProp): { x: number; z: number; nudgeM: number } | null {
  const surface = roomPropDefinition(under.asset), entry = roomPropDefinition(thing.asset);
  if (!surface?.supportsPlacement || !entry || Math.abs((under.elevation ?? 0) + surface.height - (thing.elevation ?? 0)) > SAME_HEIGHT_M) return null;
  const cos = Math.cos(under.rotation), sin = Math.sin(under.rotation), dx = thing.x - under.x, dz = thing.z - under.z, along = Math.abs(Math.cos(thing.rotation - under.rotation)), across = Math.abs(Math.sin(thing.rotation - under.rotation));
  const roomX = (under.width - entry.width * along - entry.depth * across) / 2, roomZ = (under.depth - entry.depth * along - entry.width * across) / 2;
  if (Math.min(roomX, roomZ) < 0) return null;
  const inside = (value: number, room: number) => { const most = Math.max(0, room - ROUNDING_M); return Math.max(-most, Math.min(most, value)); };
  const localX = inside(dx * cos + dz * sin, roomX), localZ = inside(-dx * sin + dz * cos, roomZ);
  const x = cm(under.x + localX * cos - localZ * sin), z = cm(under.z + localX * sin + localZ * cos), nudgeM = Math.hypot(x - thing.x, z - thing.z);
  return nudgeM <= MAX_NUDGE_M ? { x, z, nudgeM } : null;
}

/** Trees at the edge of the map keep their whole crown on it. */
function onMap(thing: RoomLayoutProp, map: { width: number; depth: number }): RoomLayoutProp {
  const cos = Math.abs(Math.cos(thing.rotation)), sin = Math.abs(Math.sin(thing.rotation));
  const mostX = (map.width - thing.width * cos - thing.depth * sin) / 2, mostZ = (map.depth - thing.depth * cos - thing.width * sin) / 2;
  if (Math.abs(thing.x) <= mostX && Math.abs(thing.z) <= mostZ) return thing;
  const inside = (value: number, most: number) => (Math.abs(value) <= most ? value : Math.sign(value) * Math.floor(most * 100) / 100);
  return { ...thing, x: inside(thing.x, mostX), z: inside(thing.z, mostZ) };
}

type MapParts = Pick<RoomLayout, "walls" | "doors" | "zones"> & { width: number; depth: number };
/** Small steps away from a wall that a thing touches, nearest first. */
const STEPS_ASIDE_M = [0.05, 0.1, 0.2, MAX_NUDGE_M].flatMap((step) => [[step, 0], [-step, 0], [0, step], [0, -step]] as const);

/**
 * Makes the server accept every thing of a design: what hangs over the edge of its table or of the map or into a wall
 * moves a little, and what still stands in a doorway, in another thing or on nothing is left out. `leftOut` names those,
 * because each is a mistake of the design.
 */
export function settleThings(designed: readonly RoomLayoutProp[], map: MapParts): { props: RoomLayoutProp[]; leftOut: string[] } {
  const onFloor = designed.map((thing) => onMap(thing, map)), layout = { ...map, props: onFloor }, index = createPropPlacementIndex(layout), leftOut: string[] = [];
  const leave = (thing: RoomLayoutProp, why: string): [] => { leftOut.push(`${thing.asset} (${thing.x}, ${thing.z}): ${why}`); return []; };
  const props = onFloor.flatMap((thing) => {
    const issue = propPlacementIssue(thing, layout, index);
    if (!issue) return [thing];
    const aside = issue === "wall" || issue === "outside" ? STEPS_ASIDE_M.map(([dx, dz]) => ({ ...thing, x: cm(thing.x + dx), z: cm(thing.z + dz) })).find((moved) => !propPlacementIssue(moved, layout, index)) : undefined;
    if (aside) return [aside];
    // Of two things in the same place only one has to go.
    index.blockers = index.blockers.filter(({ id }) => id !== thing.id);
    return leave(thing, issue);
  });
  const supports = createRoomPropSupportIndex(props), tops = props.filter(({ asset }) => roomPropDefinition(asset)?.supportsPlacement);
  const stands = (thing: RoomLayoutProp) => { const found = supports.find(thing.asset, thing.x, thing.z, thing.rotation, thing.id); return found !== null && Math.abs(found.elevation - (thing.elevation ?? 0)) <= SAME_HEIGHT_M; };
  const settled = props.flatMap((thing) => {
    if (!needsSupport(thing) || stands(thing)) return [thing];
    const near = tops.filter((top) => top.id !== thing.id && Math.abs(top.x - thing.x) < REACH_M && Math.abs(top.z - thing.z) < REACH_M);
    const [best] = near.flatMap((top) => placeOn(top, thing) ?? []).sort((a, b) => a.nudgeM - b.nudgeM), moved = best && { ...thing, x: best.x, z: best.z };
    return moved && stands(moved) ? [moved] : leave(thing, "no table under it");
  });
  return { props: settled, leftOut };
}
