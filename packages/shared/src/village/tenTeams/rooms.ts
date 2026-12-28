import type { RoomLayout, RoomLayoutFloor, RoomLayoutZone } from "../../roomLayout.js";
import { readVillageTeamFloor } from "../teamHouses.js";
import { TEN_TEAM_COUNT } from "./definition.js";

type Rooms = Pick<RoomLayout, "floors" | "zones">;
const inside = (floor: RoomLayoutFloor, zone: RoomLayoutZone) =>
  Math.abs(zone.x - floor.x) <= floor.width / 2 && Math.abs(zone.z - floor.z) <= floor.depth / 2;

/** A team remains discoverable after an editor removes its meeting zone or renames its desks. */
export function pairedVillageTeamIds(layout: Pick<RoomLayout, "floors">): string[] {
  const offices = new Set<string>();
  for (const floor of layout.floors ?? []) {
    const part = readVillageTeamFloor(floor.id);
    if (part?.paired && part.kind === "office") offices.add(part.teamId);
  }
  return [...offices].sort((a, b) => Number(a.slice(5)) - Number(b.slice(5)));
}

/** Saved ten-team moves have separate transfer history. Only their original floor IDs mark that preset. */
export function isTenTeamVillage(layout: Pick<RoomLayout, "floors">): boolean {
  const offices = new Set<string>();
  for (const floor of layout.floors ?? []) {
    const part = readVillageTeamFloor(floor.id);
    if (part && floor.id.startsWith(`${part.teamId}-offices-floor`)) offices.add(part.teamId);
  }
  for (let i = 1; i <= TEN_TEAM_COUNT; i += 1) if (!offices.has(`team-${i}`)) return false;
  return true;
}

/** Desk and booking IDs survive a move. A desk with a hand-written ID still belongs to its physical house. */
export function tenTeamDeskZones(layout: Rooms, teamId: string): RoomLayoutZone[] {
  const parts =
    layout.floors?.filter((floor) => {
      const part = readVillageTeamFloor(floor.id);
      return part?.paired && part.kind === "office" && part.teamId === teamId;
    }) ?? [];
  return layout.zones.filter((zone) => zone.kind === "private" && parts.some((part) => inside(part, zone)));
}

export function tenTeamMeetingZone(layout: Rooms, teamId: string): RoomLayoutZone | undefined {
  const floor = layout.floors?.find((floor) => {
    const part = readVillageTeamFloor(floor.id);
    return part?.kind === "meeting" && part.teamId === teamId;
  });
  // A carried booking can have the old ID of another team's room.
  return layout.zones.find((zone) => zone.kind === "meeting" && (floor ? inside(floor, zone) : zone.id === `${teamId}-table`));
}
