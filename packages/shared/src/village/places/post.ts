import type { PlaceDesign } from "../designTypes.js";
import { RoomPen } from "../roomPen.js";
import { entrance, inLine, SIGN_END_M } from "../scenes.js";

/** Machines, wood and floors of one post room. */
type Style = { print: string; sorting: string; machine: string; belt: string; wood: string; mat: string; chair: string; shelves: readonly string[] };
const STYLES: readonly Style[] = [
  { print: "#b89c74", sorting: "#7a5a3c", machine: "coral", belt: "teal", wood: "honey", mat: "#b8483f", chair: "teal", shelves: ["gv-mail-shelf-honey", "gv-mail-shelf-honey", "gv-shelf-binders-honey"] },
  { print: "#a3a898", sorting: "#4f5f5c", machine: "teal", belt: "coral", wood: "walnut", mat: "#2f7f86", chair: "mustard", shelves: ["gv-parcel-locker-teal", "gv-mail-shelf-walnut", "gv-shelf-binders-walnut"] },
];
/** From north to south: the counter for post, the belt that carries parcels, the machines, and lost things beside the door. */
const COUNTER = { x: 1.6, z: 2.7, endM: 3.05 } as const, BELT = { z: 4.55, lengthM: 3.25, eastM: 0.3 } as const, MACHINES_Z = 6.45, LOST_Z = 8.05;
/** From this width on a robot loads the belt, and a trolley waits behind it. */
const HELPERS_FROM_M = 8;

export const POST: PlaceDesign = {
  id: "post", name: { en: "Post and printing", th: "ไปรษณีย์และพิมพ์งาน" }, kind: "place", colour: "#c98f5a", minWidth: 6.8, maxWidth: 10.5,
  looks: [
    { floor: ["terrazzo", "#d8c3a2"], wall: ["wainscot", "#3a5296"], outside: ["siding", "#d9705c"] },
    { floor: ["terrazzo", "#cfc7b4"], wall: ["wainscot", "#b8692a"], outside: ["siding", "#4f9d92"] },
  ],
  draw(pen, { look, doorX }) {
    const room = look === 1 ? new RoomPen(pen.map, pen.id, pen.area, pen.pick, !pen.mirrored) : pen, style = STYLES[look]!, { print, machine, wood, mat, chair, shelves } = style, w = room.width;
    inLine(room, 0, w - 2.45, shelves, "north");
    room.hang("gv-picture-world-map-gold", w - 1.3); room.against("north", "gv-parcel-pile", w - 1.3);
    room.rug(["plush", mat], COUNTER.x, COUNTER.z + 1.1, 2.9, 1);
    room.put(`gv-desk-reception-${wood}`, COUNTER.x, COUNTER.z); room.put(`gv-chair-office-${chair}`, COUNTER.x, 1.65);
    sorting(room, style);
    for (const x of [(doorX - 1) / 2, w - (doorX - 1) / 2]) room.rug(["tiles", print], x, MACHINES_Z + 0.05, doorX - 1, 1.9);
    inLine(room, 0, doorX - 1, [`gv-copier-${machine}`, "gv-paper-basket-mustard", `gv-printer-supplies-${wood}`], MACHINES_Z);
    inLine(room, doorX + 0.9, w, [`gv-poster-printer-${machine}`, "gv-paper-basket-navy", `gv-shredder-${machine}`], MACHINES_Z);
    inLine(room, 0, doorX - 1.1, ["gv-lost-and-found", "gv-umbrella-stand-teal", `gv-coat-rack-${wood}`], LOST_Z);
    inLine(room, doorX + 1.1, w, ["gv-sorting-bins", "gv-suggestion-box-teal"], LOST_Z + 0.35);
    entrance(pen, doorX, "letter", look === 0 ? "coral" : "teal");
  },
  front(pen, pathX) {
    inLine(pen, 0, pathX - 1.2, ["gv-mailbox-coral", "gv-parcel-locker-navy", "gv-bush-flowers-red"], 1.35);
    inLine(pen, pathX + SIGN_END_M, pen.width, ["gv-scooter-coral", "gv-bush-flowers-yellow"], 1.35);
    pen.put("gv-flowers-tulips-red", pathX - 2, 2.1); pen.put("gv-flowers-tulips-red", pathX + 1.95, 2.05);
  },
};

/** The middle of the room: parcels ride over a belt, a robot puts them on, and packed ones wait at the end. */
function sorting(room: RoomPen, { sorting: floor, belt, machine, wood }: Style): void {
  const w = room.width, x = w - BELT.eastM - BELT.lengthM / 2, from = w > HELPERS_FROM_M ? COUNTER.endM + 0.25 : x - BELT.lengthM / 2 - 0.15;
  room.rug(["tiles", floor], (from + w) / 2, BELT.z, w - from, 2);
  room.put(`gv-parcel-belt-${belt}`, x, BELT.z);
  if (w > HELPERS_FROM_M) { room.put(`gv-robot-helper-${machine}`, x - BELT.lengthM / 2 - 0.65, BELT.z + 0.1); room.put(`gv-mail-cart-${machine}`, w - 3.35, 2); }
  room.put(`gv-archive-boxes-${wood === "honey" ? "kraft" : "teal"}`, 0.85, 4.75); room.put("gv-tape-dispenser-coral", 2.1, 4.7);
}
