import type { HouseDesign, HouseInfo } from "../designTypes.js";
import type { MapPen } from "../mapPen.js";
import { PAVING } from "../outdoors/groundWork.js";
import { RoomPen } from "../roomPen.js";
import type { SeededPick } from "../seededPick.js";
import { between, type VillageLot, type VillageWay } from "../villageMeasures.js";
import { housePlan, OUTER_WALL_M, WAY_HALF_M, type HousePlan, type HouseSideDoor, type Rect } from "./forms.js";
import { drawShell, FRONT_DOOR_M } from "./houseShell.js";

/** People who come in walk through this part of the corner; the rest is the room for meetings around the team's table. */
const DOOR_WAY_M = { deep: 2, small: 1.1 } as const;
/** A second house of a design starts with another portrait. */
const NEXT_PERSON = 2;
/** A side door is made when a way passes at most this far from it. The path reaches a little into the way. */
const WAY_NEAR_M = 4, PATH_INTO_WAY_M = 0.4, PATH_M = 1.7, MAT_M = { off: 0.75, width: 0.8, depth: 1.4 } as const;

/** One house of a village: which design, on which lot, and how it differs from other houses of this design. */
export type TeamHouseOrder = { id: string; name: string; deskWord: string; lot: VillageLot; people: number; design: HouseDesign; /** How many houses of this design stand in the village before it. */ round: number; mirrored: boolean };
type PlannedHouse = TeamHouseOrder & { house: HouseInfo; plan: HousePlan; sideDoor?: HouseSideDoor; path?: VillageWay };

/** Decides floor plan and side door, before the ground is drawn: the path to the side door belongs to the ways of the village. */
export function planHouse(order: TeamHouseOrder, ways: readonly VillageWay[]): PlannedHouse {
  const { design, round, people, lot, mirrored } = order, look = round % design.looks.length, style = design.looks[look]!, plan = housePlan(style.form, people), house = { people, look, style };
  for (const sideDoor of plan.sideDoors) {
    const west = (sideDoor.side === "west") !== mirrored, wall = lot.area.x + (west ? -1 : 1) * (lot.area.width / 2 + OUTER_WALL_M), z = lot.area.z - lot.area.depth / 2 + sideDoor.at;
    for (const { kind, area } of ways) {
      const near = area.x + (west ? 1 : -1) * area.width / 2, gap = west ? wall - near : near - wall;
      if ((kind !== "trail" && kind !== "avenue") || gap < 0 || gap > WAY_NEAR_M || Math.abs(z - area.z) > area.depth / 2 - PATH_M / 2) continue;
      const end = near + (west ? -1 : 1) * PATH_INTO_WAY_M;
      return { ...order, house, plan, sideDoor, path: { kind: "trail", area: between(Math.min(wall, end), Math.max(wall, end), z - PATH_M / 2, z + PATH_M / 2) } };
    }
  }
  return { ...order, house, plan };
}

/** Draws a planned house with its garden and the way to the lane, which ends at `laneEdge`. Gives the x of the front door. */
export function drawHouse(map: MapPen, pick: SeededPick, { id, name, deskWord, lot, people, design, round, mirrored, house, plan, sideDoor }: PlannedHouse, laneEdge: number): number {
  const room = new RoomPen(map, id, lot.area, pick, mirrored), { colour, shell } = house.style, part = (key: string, { x, z, width, depth }: Rect) => room.part(key, x, z, width, depth);
  drawShell(room, plan, shell, sideDoor);
  // A mat on both sides shows from above where the side door is.
  if (sideDoor) for (const out of [-1, 1]) room.rug(["plush", house.style.carpet], (sideDoor.side === "west" ? 0 : room.width) + (sideDoor.side === "west" ? -1 : 1) * out * MAT_M.off, sideDoor.at, MAT_M.width, MAT_M.depth);
  plan.middles.forEach((middle, i) => design.middle(part(`middle-${i + 1}`, middle), middle, house));
  plan.places.forEach((place, index) => {
    const pen = part(`office-${index + 1}`, place);
    pen.zone(`${id}-office-${index + 1}`, `${name} ${deskWord} ${index + 1}`, "private", colour);
    design.place(pen, { ...place, index, person: index + round * NEXT_PERSON }, house);
  });
  const corner = part("corner", plan.corner), depth = corner.depth - DOOR_WAY_M[plan.corner.deep ? "deep" : "small"];
  corner.zone(`${id}-table`, name, "meeting", colour, { x: corner.width / 2, z: depth / 2, width: corner.width, depth });
  design.corner(corner, plan.corner, house);
  // The way to the door runs through the court, when there is one.
  const from = plan.door.z + OUTER_WALL_M, to = laneEdge - room.worldZ(0), mouth = plan.yard?.kind === "court" ? plan.front.z : from;
  if (plan.yard) design.yard(part("yard", plan.yard), plan.yard, house);
  design.front(part("front", plan.front), plan.front, house);
  room.rug(PAVING, plan.door.x, (from + to) / 2, FRONT_DOOR_M, to - from);
  design.entrance(part("entrance", { x: plan.door.x - WAY_HALF_M, z: mouth, width: 2 * WAY_HALF_M, depth: to - mouth }), { doorZ: from - mouth }, house);
  return room.worldX(plan.door.x);
}
