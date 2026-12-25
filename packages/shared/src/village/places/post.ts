import type { PlaceDesign } from "../designTypes.js";
import { RoomPen } from "../roomPen.js";
import { inLine, laden } from "../scenes.js";

/** Machines, wood and mats of one post room. */
type Style = { print: string; machine: string; wood: string; mat: string; chair: string; shelves: readonly string[] };
const PACKING = ["gv-paper-stack", "gv-tape-dispenser-coral", "gv-envelopes", "gv-stamp-pad"];
const STYLES: readonly Style[] = [
  { print: "#b89c74", machine: "coral", wood: "honey", mat: "#b8483f", chair: "teal", shelves: ["gv-mail-shelf-honey", "gv-mail-shelf-honey", "gv-shelf-binders-honey"] },
  { print: "#a3a898", machine: "teal", wood: "walnut", mat: "#2f7f86", chair: "mustard", shelves: ["gv-parcel-locker-teal", "gv-mail-shelf-walnut", "gv-shelf-binders-walnut"] },
];
/** From north to south: the counter for post, the machines, and lost things beside the door. */
const COUNTER_Z = 2.8, MACHINES_Z = 5.75, LOST_Z = 7.8, PACKING_FROM_M = 8.8, ROBOT_FROM_M = 9.6;

export const POST: PlaceDesign = {
  id: "post", name: { en: "Post and printing", th: "ไปรษณีย์และพิมพ์งาน" }, kind: "place", colour: "#c98f5a", minWidth: 6.8, maxWidth: 10.5,
  looks: [
    { floor: ["terrazzo", "#d8c3a2"], wall: ["wainscot", "#3f5a9c"], outside: ["siding", "#d9705c"] },
    { floor: ["terrazzo", "#cfc7b4"], wall: ["wainscot", "#c9803a"], outside: ["siding", "#4f9d92"] },
  ],
  draw(pen, { look, doorX }) {
    const room = look === 1 ? new RoomPen(pen.map, pen.id, pen.area, pen.pick, !pen.mirrored) : pen, { print, machine, wood, mat, chair, shelves } = STYLES[look]!, w = room.width;
    for (const x of [(doorX - 1) / 2, w - (doorX - 1) / 2]) room.rug(["tiles", print], x, MACHINES_Z + 0.05, doorX - 1, 2.2);
    inLine(room, 0, w - 2.45, shelves, "north");
    room.hang("gv-picture-world-map-gold", w - 1.3); room.against("north", "gv-parcel-pile", w - 1.3);
    room.rug(["plush", mat], 1.65, COUNTER_Z + 1.05, 2.9, 1);
    room.put(`gv-desk-reception-${wood}`, 1.6, COUNTER_Z); room.put(`gv-chair-task-${chair}`, 1.6, 1.75);
    const wide = w > PACKING_FROM_M;
    if (wide) { packingTable(room, wood, w - 1.75, 3.3); room.put("gv-archive-boxes-kraft", w - 0.8, 4.7); }
    else laden(room, "east", `gv-shelf-binders-low-${wood}`, 2.9, PACKING.slice(0, 3));
    if (w > ROBOT_FROM_M) room.put(`gv-robot-helper-${machine}`, w - 3.85, 3.6);
    room.put(`gv-mail-cart-${machine}`, wide ? w - 4.35 : doorX + 1.1, 2.1);
    room.put("gv-suggestion-box-teal", 0.5, 4.2);
    inLine(room, 0, doorX - 1, [`gv-copier-${machine}`, "gv-paper-basket-mustard", `gv-printer-supplies-${wood}`], MACHINES_Z);
    inLine(room, doorX + 0.9, w, [`gv-poster-printer-${machine}`, `gv-shredder-${machine}`, "gv-paper-basket-navy"], MACHINES_Z);
    inLine(room, 0, doorX - 1.1, ["gv-lost-and-found", "gv-umbrella-stand-teal", `gv-coat-rack-${wood}`], LOST_Z);
    room.put(`gv-notice-board-${wood}`, w - 1.2, room.depth - 0.35);
  },
  front(pen, pathX) {
    inLine(pen, 0, pathX - 1.2, ["gv-mailbox-coral", "gv-parcel-locker-navy", "gv-bush-flowers-red"], 1.35);
    inLine(pen, pathX + 1.2, pen.width, ["gv-scooter-coral", "gv-bush-flowers-yellow", "gv-bike-rack"], 1.35);
    for (const at of [pathX - 2, pathX + 2]) pen.put("gv-flowers-tulips-red", at, 2.1);
  },
};

/** Here parcels get their paper, tape and stamps. */
function packingTable(room: RoomPen, wood: string, x: number, z: number): void {
  const table = room.put(`gv-table-meeting-6-${wood}`, x, z);
  PACKING.forEach((thing, i) => room.on(table, thing, (i - 1.5) * 0.7, i % 2 ? -0.2 : 0.2));
}
