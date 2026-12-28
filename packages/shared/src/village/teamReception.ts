import type { RoomPen } from "./roomPen.js";

/** A reception lounge leaves its middle open for the public entrance and corridor. */
export function drawTeamReception(room: RoomPen, village = false): void {
  const sofa = village ? "gv-sofa-loveseat-mustard" : "gv-sofa-two-coral";
  const chair = village ? "gv-armchair-mustard" : "gv-armchair-teal";
  room.put("gv-rug-round-teal", 2.3, 2.5);
  room.put(sofa, 2.3, 0.8);
  room.put(sofa, 2.3, 4.2, 2);
  room.put("gv-coffee-table-birch", 2.3, 2.5);
  room.put(chair, 0.65, 2.5, 1);
  room.put("gv-lamp-floor-cream", 3.8, 0.65);
  room.put("gv-fern-clay", 0.5, 0.5);
  room.put("gv-bookshelf-narrow-1-birch", 9.5, 2.5, 3);
  const counter = room.put("gv-cafe-counter-teal", 8, 0.65);
  room.on(counter, "gv-coffee-machine-cream");
  room.put(chair, 7.7, 3.8, 2);
  room.put("gv-monstera-clay", 9.7, 0.6);
}
