import { teamNameFromDeskName } from "./teamNames.js";
import { artModelDef } from "../artLibrary/index.js";
import type { RoomLayout, RoomLayoutProp, RoomLayoutZone } from "../roomLayout.js";
import type { Area } from "./mapPen.js";

/** The generator names the floors of a house after its team; a house with a step has more than one. */
export const HOUSE_FLOOR = /^(team-\d+)-(floor\d*|offices-floor\d*|table-floor)$/;
export function readVillageTeamFloor(id: string): { teamId: string; kind: "office" | "meeting"; paired: boolean } | null {
  const match = HOUSE_FLOOR.exec(id);
  if (!match) return null;
  return { teamId: match[1]!, kind: match[2] === "table-floor" ? "meeting" : "office", paired: match[2]!.startsWith("offices-") || match[2] === "table-floor" };
}
/** The middle of a desk lies at most this far in front of the seat, and at most this far beside it. */
const DESK_AHEAD_M = 1.6, DESK_ASIDE_M = 0.6;
/** Where somebody looks who sits on a chair with this quarter turn. */
const LOOKS = [{ side: "north", x: 0, z: -1 }, { side: "west", x: -1, z: 0 }, { side: "south", x: 0, z: 1 }, { side: "east", x: 1, z: 0 }] as const;
const quarterOf = (rotation: number) => ((Math.round(rotation / (Math.PI / 2)) % 4) + 4) % 4;

/** One person's place: `number` counts from 1 within the house, `seat` is the middle of the chair and where its sitter looks, `desk` the ground under the desk. Seen on the map, the front edge of a desk is its south edge; a sitter who looks north sits right below it. */
export type HouseDesk = { zoneId: string; number: number; owner: string | null; seat: { x: number; z: number; looks: "north" | "south" | "east" | "west" } | null; desk: Area | null };
/** The house of one team. `area` is a rectangle around all of it, `parts` are its floors, `tableId` the zone of the team's table, which has the name and colour of the team. */
export type TeamHouse = { id: string; name: string; colour: string; area: Area; parts: readonly Area[]; tableId: string; desks: readonly HouseDesk[] };

const inside = ({ x, z, width, depth }: Area, point: { x: number; z: number }) => Math.abs(point.x - x) <= width / 2 && Math.abs(point.z - z) <= depth / 2;
function around(parts: readonly Area[]): Area {
  const west = Math.min(...parts.map(({ x, width }) => x - width / 2)), east = Math.max(...parts.map(({ x, width }) => x + width / 2)), north = Math.min(...parts.map(({ z, depth }) => z - depth / 2)), south = Math.max(...parts.map(({ z, depth }) => z + depth / 2));
  return { x: (west + east) / 2, z: (north + south) / 2, width: east - west, depth: south - north };
}
const standing = (props: readonly RoomLayoutProp[], fits: (def: NonNullable<ReturnType<typeof artModelDef>>) => boolean) => props.filter((prop) => { const def = artModelDef(prop.asset); return def !== undefined && !prop.elevation && fits(def); });

/**
 * The team houses of a generated village, with the name and the ground of the whole house. No zone says this: a zone around a house would be taken
 * for a room by the rules for seats, furniture and roofs. The floors keep their names when a map is saved, edited or moved, so they tell which ground belongs together.
 * Maps from other generators have no such floors and give an empty list.
 */
export function teamHouses({ floors = [], zones, props }: Pick<RoomLayout, "floors" | "zones" | "props">): TeamHouse[] {
  const grounds = new Map<string, Area[]>(), pairedTeams = new Set<string>();
  for (const { id, x, z, width, depth } of floors) { const part = readVillageTeamFloor(id); if (!part) continue; const team = part.teamId; grounds.set(team, [...(grounds.get(team) ?? []), { x, z, width, depth }]); if (part.paired && part.kind === "office") pairedTeams.add(team); }
  if (!grounds.size) return [];
  const seats = standing(props, (def) => def.seat !== undefined), solids = standing(props, (def) => def.seat === undefined).filter(({ collision }) => collision);
  const deskOf = (zone: RoomLayoutZone, number: number): HouseDesk => {
    const seat = seats.find((prop) => inside(zone, prop)), place = { zoneId: zone.id, number, owner: zone.ownerUsername?.trim() || null };
    if (!seat) return { ...place, seat: null, desk: null };
    const { side, x, z } = LOOKS[quarterOf(seat.rotation)]!;
    const ahead = solids.flatMap((prop) => { const dx = prop.x - seat.x, dz = prop.z - seat.z, along = dx * x + dz * z; return along > 0 && along <= DESK_AHEAD_M && Math.abs(dx * z) + Math.abs(dz * x) <= DESK_ASIDE_M ? [{ prop, along }] : []; }).sort((a, b) => a.along - b.along)[0];
    return { ...place, seat: { x: seat.x, z: seat.z, looks: side }, desk: ahead ? groundOf(ahead.prop) : null };
  };
  return [...grounds].flatMap(([id, parts]) => {
    const own = zones.filter((zone) => parts.some((part) => inside(part, zone))), table = own.find(({ kind }) => kind === "meeting");
    if (!table && !pairedTeams.has(id)) return [];
    const desks = own.filter(({ kind }) => kind === "private"), name = table?.name ?? desks.map(zone => teamNameFromDeskName(zone.name)).find(name => name !== null) ?? desks[0]?.name ?? id;
    return [{ id, name, colour: table?.color ?? desks[0]?.color ?? "#8ecae6", area: around(parts), parts, tableId: table?.id ?? `${id}-table`, desks: desks.map((zone, i) => deskOf(zone, i + 1)) }];
  });
}
const groundOf = ({ x, z, width, depth, rotation }: RoomLayoutProp): Area => (quarterOf(rotation) % 2 ? { x, z, width: depth, depth: width } : { x, z, width, depth });
