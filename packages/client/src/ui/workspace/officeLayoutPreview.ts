import { activityKind, countMeetingRoomSeats, readVillageTeamFloor, teamHouses, villageTeamNumber, type RoomLayout } from "@gammyverse/shared";
import { villagePathPreview } from "../../villagePathPreview";
import { tenTeamPlaces } from "../../tenTeamLabels";

/** Only existing floor rectangles and authored seat anchors are projected; no scene, assets or invented positions. */
export function officeLayoutPreview(layout: RoomLayout) {
  const houses = teamHouses(layout), seats = countMeetingRoomSeats(layout.zones, layout.props);
  const numbers = new Map(tenTeamPlaces(layout).map(place => [place.teamId, place.number]));
  if (numbers.size) houses.sort((a, b) => numbers.get(a.id)! - numbers.get(b.id)!);
  const teams = houses.map((house, index) => ({ id: house.id, number: villageTeamNumber(numbers.get(house.id) ?? index + 1), desks: house.desks.length, seats: seats[house.tableId] ?? 0 }));
  const rectangles = (layout.floors ?? []).flatMap(floor => {
    const part = readVillageTeamFloor(floor.id), team = part && teams.find(team => team.id === part.teamId);
    return part && team ? [{ id: floor.id, team: team.number, kind: part.kind, x: floor.x - floor.width / 2, z: floor.z - floor.depth / 2, width: floor.width, depth: floor.depth }] : [];
  });
  const paths = villagePathPreview(layout);
  const sports = layout.props.filter(prop => activityKind(prop.asset)).map(prop => ({
    id: prop.id, x: prop.x - prop.width / 2, z: prop.z - prop.depth / 2,
    width: prop.width, depth: prop.depth, rotationDeg: -prop.rotation * 180 / Math.PI,
  }));
  const square = layout.zones.find(zone => zone.id === "square-1" || zone.id === "village-square");
  const width = layout.dimensions?.width ?? 1, depth = layout.dimensions?.depth ?? 1;
  return { width, depth, rectangles, sports, paths, square, teams, desks: teams.reduce((sum, team) => sum + team.desks, 0), meetingRooms: teams.filter(team => team.seats > 0).length };
}
