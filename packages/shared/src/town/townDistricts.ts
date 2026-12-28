import { MapPen } from "../village/mapPen.js";
import { RoomPen } from "../village/roomPen.js";
import type { SeededPick } from "../village/seededPick.js";
import type { VillageLanguage } from "../village/roomNames.js";
import { court } from "../village/grounds/ballCourt.js";
import { Land } from "../village/grounds/land.js";

const SEAT_PITCH_M = 1.15, HALL_COLUMNS = 20, HALL_MARGIN_M = 4;
/** Public recreation and a civic hall occupy their own strip between the team districts. */
export function drawTownDistricts(map: MapPen, pick: SeededPick, people: number, language: VillageLanguage): number {
  const hallDepth = Math.ceil(people / HALL_COLUMNS) * SEAT_PITCH_M + HALL_MARGIN_M * 2;
  const hall = new RoomPen(map, "town-hall", { x: -40, z: 0, width: 30, depth: hallDepth }, pick);
  hall.build({ floor: ["terrazzo", "#ddd4c7"], wall: ["plaster", "#ebe8df"], outside: ["concrete", "#8aa6af"], doors: [{ side: "east", at: hallDepth / 2, width: 3.2 }, { side: "west", at: hallDepth / 2, width: 3.2 }] });
  hall.zone("town-hall", language === "th" ? "ศาลากลาง" : "Town Hall", "meeting", "#7ca6b8");
  for (let seat = 0; seat < people; seat += 1) {
    const column = seat % HALL_COLUMNS, row = Math.floor(seat / HALL_COLUMNS);
    hall.put("gv-chair-office-cream", 2.5 + column * SEAT_PITCH_M + (column >= HALL_COLUMNS / 2 ? 2 : 0), HALL_MARGIN_M + row * SEAT_PITCH_M, 2);
  }
  const park = new RoomPen(map, "town-park", { x: 40, z: -18, width: 24, depth: 28 }, pick);
  park.rug(["grass", "#7da077"], 12, 14, 24, 28);
  park.zone("town-park", language === "th" ? "สวนสาธารณะ" : "City park", "place", "#7da077");
  park.rug(["slabs", "#d8d5cc"], 12, 14, 3, 28);
  for (const x of [3, 21]) for (const z of [4, 24]) park.put("gv-tree-maple-red", x, z);
  for (const z of [8, 20]) park.put("gv-bench-park-honey", 8, z);
  const sports = new RoomPen(map, "town-sports", { x: 40, z: 15, width: 24, depth: 28 }, pick);
  sports.rug(["concrete", "#436e83"], 12, 14, 24, 28);
  sports.zone("town-sports", language === "th" ? "สนามกีฬา" : "Sports court", "place", "#436e83");
  court(new Land(sports), 12, 3, 25);
  for (const x of [3, 21]) sports.put("gv-bench-park-honey", x, 14, x < 12 ? 1 : 3);
  return Math.max(32, hallDepth + 8);
}
