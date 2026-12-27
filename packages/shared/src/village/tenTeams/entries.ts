import { campusWorldFromConfig, isPositionWalkable, type Position } from "../../index.js";
import type { RoomLayout } from "../../roomLayout.js";
import { makeWalkGrid, walkGridLineFree, WALK_GRID_MARGIN_M, WALK_GRID_STEP_M } from "../../walkGrid.js";
import { readVillageTeamFloor } from "../teamHouses.js";
import { teamNameFromDeskName } from "../teamNames.js";
import { TEN_TEAM_COUNT } from "./definition.js";

const ENTRY_OUTSIDE_M = 1.3;
const ENTRY_DEPTHS_M = [0.55, 0.65, 0.9, 1.15, 1.4, 1.65, 1.9] as const;
const ENTRY_SIDES_M = [0, -WALK_GRID_STEP_M, WALK_GRID_STEP_M, -2 * WALK_GRID_STEP_M, 2 * WALK_GRID_STEP_M] as const;
type EntryLayout = Pick<RoomLayout, "zones" | "floors" | "props"> & Partial<Pick<RoomLayout, "walls" | "doors" | "dimensions">>;
export type TenTeamVillageEntry = { teamId: string; teamName: string; deskEntry: Position; meetingId: string; meetingEntry?: Position };
const inside = (point: Position, area: Position & { width: number; depth: number }, marginM = 0) =>
  Math.abs(point.x - area.x) <= area.width / 2 + marginM && Math.abs(point.z - area.z) <= area.depth / 2 + marginM;

/** The public doorways are the way in. Nearby furniture is checked with the same collision grid as real route searches. */
export function tenTeamVillageEntries(layout: EntryLayout): TenTeamVillageEntry[] {
  const teams = Array.from({ length: TEN_TEAM_COUNT }, (_, index) => `team-${index + 1}`);
  const floors = (layout.floors ?? []).flatMap((floor) => {
    const part = readVillageTeamFloor(floor.id);
    return part ? [{ floor, ...part }] : [];
  });
  if (!layout.walls || !layout.doors || !teams.every((id) => floors.some((part) => part.paired && part.kind === "office" && part.teamId === id)))
    return [];
  const world = campusWorldFromConfig({ version: 1, layout }),
    grid = makeWalkGrid(world);
  const insideDoor = (id: string, belongs: (point: Position) => boolean): Position | undefined => {
    const door = layout.doors!.find((door) => door.id === id);
    const wall = layout.walls!.find((wall) => wall.id === door?.wallId);
    if (!door || !wall || wall.axis !== "horizontal") return;
    const outside = { x: wall.x + door.offset, z: wall.z + ENTRY_OUTSIDE_M };
    for (const depthM of ENTRY_DEPTHS_M)
      for (const sideM of ENTRY_SIDES_M) {
        if (Math.abs(sideM) > door.width / 2 - world.playerRadius - WALK_GRID_MARGIN_M) continue;
        const point = { x: outside.x + sideM, z: wall.z - depthM };
        if (belongs(point) && isPositionWalkable(point, world) && walkGridLineFree(grid, outside, point)) return point;
      }
  };
  return teams.flatMap((teamId) => {
    const room = layout.zones.find((zone) => zone.id === `${teamId}-table` && zone.kind === "meeting");
    const houseFloors = floors.filter((part) => part.teamId === teamId && part.kind === "office").map((part) => part.floor);
    const deskEntry = insideDoor(
      `${teamId}-door-front`,
      (point) =>
        houseFloors.some((floor) => inside(point, floor)) &&
        !layout.zones.some((zone) => (zone.kind === "meeting" || zone.kind === "private") && inside(point, zone, world.playerRadius)),
    );
    const meetingEntry = room ? insideDoor(`${teamId}-table-door-s`, (point) => inside(point, room)) : undefined;
    const deskNames = layout.zones.filter((zone) => zone.kind === "private" && zone.id.startsWith(`${teamId}-office-`));
    const teamName =
      room?.name ?? deskNames.map((zone) => teamNameFromDeskName(zone.name)).find((name) => name !== null) ?? deskNames[0]?.name ?? teamId;
    return deskEntry ? [{ teamId, teamName, deskEntry, meetingId: `${teamId}-table`, ...(meetingEntry ? { meetingEntry } : {}) }] : [];
  });
}
