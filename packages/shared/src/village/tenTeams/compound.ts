import type { DoorColour } from "../scenes.js";
import type { MapPen } from "../mapPen.js";
import { drawHouse, planHouse, type TeamHouseOrder } from "../houses/drawHouse.js";
import type { FrontDoor } from "../outdoors/wayside.js";
import { laneEdge } from "../sharedBuildings.js";
import type { SeededPick } from "../seededPick.js";
import { teamHouseSize } from "../villageMeasures.js";
import { COMPOUND_PASSAGE_M, TEAM_MEETING_WIDTH_M, TEN_TEAM_VILLAGE_VARIANT, type VillageVariant } from "./definition.js";
import { drawTeamMeeting, teamMeetingDepthM } from "./meetingRoom.js";

export const teamCompoundSize = (people: number) => ({
  width: teamHouseSize(people).width + COMPOUND_PASSAGE_M + TEAM_MEETING_WIDTH_M,
  depth: teamMeetingDepthM(people),
});

/** The office house stays outside, its meeting building beside the avenue. Both front doors reach the public lane. */
export function planTeamCompound(order: TeamHouseOrder, ways: Parameters<typeof planHouse>[1], variant: VillageVariant) {
  const { lot, mirrored } = order,
    houseSize = teamHouseSize(order.people),
    west = lot.area.x - lot.area.width / 2,
    east = lot.area.x + lot.area.width / 2,
    south = lot.area.z + lot.area.depth / 2;
  const houseLot = {
    ...lot,
    area: {
      x: mirrored ? east - houseSize.width / 2 : west + houseSize.width / 2,
      z: south - houseSize.depth / 2,
      width: houseSize.width,
      depth: houseSize.depth,
    },
  };
  const meetingLot = {
    ...lot,
    area: {
      x: mirrored ? west + TEAM_MEETING_WIDTH_M / 2 : east - TEAM_MEETING_WIDTH_M / 2,
      z: lot.area.z,
      width: TEAM_MEETING_WIDTH_M,
      depth: lot.area.depth,
    },
  };
  const floorName = variant === TEN_TEAM_VILLAGE_VARIANT ? "offices-floor" : "desks-floor";
  return { house: planHouse({ ...order, lot: houseLot, tableZone: false, floorName }, ways), meetingLot };
}
const DOOR_COLOURS: readonly DoorColour[] = ["teal", "coral", "navy", "moss", "plum", "walnut"];
export function drawTeamCompound(map: MapPen, pick: SeededPick, compound: ReturnType<typeof planTeamCompound>): FrontDoor[] {
  const { house, meetingLot } = compound,
    before = map.props.length;
  const x = drawHouse(map, pick, house, laneEdge(house.lot.laneZ));
  const own = map.props.slice(before),
    oldTable = own.find((prop) => prop.asset.startsWith("gv-table-meeting-"));
  const wood = /-(oak|honey|walnut|birch|white|dark)$/.exec(oldTable?.asset ?? "")?.[1] ?? "oak";
  const chair = own.find((prop) => prop.asset.startsWith("gv-chair-office-"))?.asset ?? "gv-chair-office-teal";
  const door = DOOR_COLOURS.find((colour) => chair.endsWith(`-${colour}`)) ?? "walnut";
  return [
    { x, laneZ: house.lot.laneZ, lot: house.lot.area, team: true },
    drawTeamMeeting(map, pick, {
      lot: meetingLot,
      people: house.people,
      teamId: house.id,
      name: house.name,
      look: house.house.style,
      furniture: { table: `gv-table-meeting-10-${wood}`, chair, cabinet: `gv-sideboard-${wood}`, clock: `gv-clock-world-${wood}`, door },
    }),
  ];
}
