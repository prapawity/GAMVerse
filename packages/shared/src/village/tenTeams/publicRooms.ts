import type { RoomPen } from "../roomPen.js";
import type { Building } from "../sharedBuildings.js";
import { entrance, tableWithSeats } from "../scenes.js";

const COUNTER_X_M = [1.1, 3.1, 5.1] as const;
const COUNTER_FRONT_Z_M = 2.3;
const WEST_TABLE_X_M = 3;
const WEST_TABLE_Z_M = 5.5;
const SOFA_FROM_EAST_M = 3;
const SOFA_Z_M = 1.6;
const COFFEE_TABLE_Z_M = 4.6;
const EAST_TABLE_Z_M = 7;

/** A café with a clear central entrance and room on both sides of every lounge seat, including on sloped public ground. */
function drawClearCafe(room: RoomPen, { doorX }: { doorX: number }) {
  const bases = COUNTER_X_M.map((x) => room.against("north", "gv-kitchen-counter-wide-teal", x));
  room.on(bases[0]!, "gv-coffee-machine-coral");
  room.on(bases[1]!, "gv-food-fruit-bowl");
  room.on(bases[2]!, "gv-drink-water-jug");
  room.put("gv-cafe-pastry-case-teal", COUNTER_X_M[0], COUNTER_FRONT_Z_M);
  room.hang("gv-neon-coffee-orange", room.width / 2);
  tableWithSeats(room, "gv-cafe-table-long-honey", WEST_TABLE_X_M, WEST_TABLE_Z_M, ["gv-cafe-chair-ladder-teal"], [2, 0, 2, 0]);
  const eastX = room.width - SOFA_FROM_EAST_M;
  room.put("gv-sofa-two-mustard", eastX, SOFA_Z_M, 0);
  room.put("gv-coffee-table-round-honey", eastX, COFFEE_TABLE_Z_M);
  tableWithSeats(room, "gv-cafe-table-round-honey", eastX, EAST_TABLE_Z_M, ["gv-cafe-chair-ladder-teal"], [0, 1, 0, 1]);
  entrance(room, doorX, "cup", "teal");
}

/** The existing café and all other village sizes keep their original scenes. */
export function tenTeamPublicBuildings(buildings: Building[]): Building[] {
  return buildings.map((building) => ({
    ...building,
    rooms: building.rooms.map((room) => (room.design.id === "cafe" ? { ...room, design: { ...room.design, draw: drawClearCafe } } : room)),
  }));
}
