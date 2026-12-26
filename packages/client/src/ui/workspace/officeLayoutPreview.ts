import { countMeetingRoomSeats, readVillageTeamFloor, teamHouses, villageTeamNumber, type RoomLayout } from "@gammyverse/shared";
import { villagePathPreview } from "../../villagePathPreview";

/** Only existing floor rectangles and authored seat anchors are projected; no scene, assets or invented positions. */
export function officeLayoutPreview(layout: RoomLayout) {
  const houses = teamHouses(layout), seats = countMeetingRoomSeats(layout.zones, layout.props);
  const teams = houses.map((house, index) => ({ id: house.id, number: villageTeamNumber(index + 1), desks: house.desks.length, seats: seats[house.tableId] ?? 0 }));
  const rectangles = (layout.floors ?? []).flatMap(floor => {
    const part = readVillageTeamFloor(floor.id), team = part && teams.find(team => team.id === part.teamId);
    return part && team ? [{ id: floor.id, team: team.number, kind: part.kind, x: floor.x - floor.width / 2, z: floor.z - floor.depth / 2, width: floor.width, depth: floor.depth }] : [];
  });
  const paths = villagePathPreview(layout);
  const square = layout.zones.find(zone => zone.id === "square-1");
  const width = layout.dimensions?.width ?? 1, depth = layout.dimensions?.depth ?? 1;
  return { width, depth, rectangles, paths, square, teams, desks: teams.reduce((sum, team) => sum + team.desks, 0), meetingRooms: teams.filter(team => team.seats > 0).length };
}
