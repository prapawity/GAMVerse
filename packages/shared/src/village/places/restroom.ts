import type { PlaceDesign } from "../designTypes.js";
import { RoomPen } from "../roomPen.js";
import { entrance, inLine, laden, SIGN_END_M, type DoorColour } from "../scenes.js";

/** Tiles, doors, seats and small things of one restroom. */
type Style = { wet: string; deep: string; tiles: string; doors: string; seat: string; soap: string; sign: string; mirror: string; towels: string; pot: string; wood: string; entrance: DoorColour };
const STYLES: readonly Style[] = [
  { wet: "#5fa39a", deep: "#33716b", tiles: "teal", doors: "coral", seat: "white", soap: "coral", sign: "navy", mirror: "honey", towels: "coral", pot: "clay", wood: "honey", entrance: "teal" },
  { wet: "#c98062", deep: "#8f4634", tiles: "coral", doors: "teal", seat: "honey", soap: "teal", sign: "teal", mirror: "white", towels: "teal", pot: "white", wood: "white", entrance: "coral" },
  { wet: "#6f7fc0", deep: "#3a478a", tiles: "navy", doors: "mustard", seat: "teal", soap: "mustard", sign: "plum", mirror: "gold", towels: "mustard", pot: "mustard", wood: "walnut", entrance: "navy" },
];
/** Three cubicles stand in the middle of the room, where they are seen first. Their walls are low, so the toilets stay in view. */
const CUBICLE = { count: 3, pitchM: 1.34, backZ: 3.65, depthM: 2, wallM: 0.125, wallPieceM: 2, toiletZ: 0.64 } as const, FIGURES = ["woman", "wheelchair", "man"] as const;
const CUBICLES_M = CUBICLE.count * CUBICLE.pitchM + 0.08;
const WASH = { count: 3, pitchM: 1.28, firstX: 0.72, depthM: 2.3 } as const, SIGN_M = 2.06, DRYER_FROM_M = 7;

export const RESTROOM: PlaceDesign = {
  id: "restroom", name: { en: "Restroom", th: "ห้องน้ำ" }, kind: "restroom", colour: "#70c1b3", minWidth: 6.5, maxWidth: 8.5,
  looks: [
    { floor: ["tiles", "#9ccabf"], wall: ["tile", "#3b8a80"], outside: ["siding", "#5d9f94"] },
    { floor: ["tiles", "#e3b795"], wall: ["tile", "#c05a44"], outside: ["siding", "#c9745c"] },
    { floor: ["tiles", "#a9b4dd"], wall: ["tile", "#4a589c"], outside: ["siding", "#6371b0"] },
  ],
  draw(pen, { look, doorX }) {
    const room = look === 1 ? new RoomPen(pen.map, pen.id, pen.area, pen.pick, !pen.mirrored) : pen, style = STYLES[look]!, w = room.width;
    washing(room, style);
    cubicles(room, style);
    laden(room, "east", `gv-shelf-cubes-${style.wood}`, 3.2, ["gv-paper-rolls", "gv-rubber-duck-yellow"]);
    room.put(`gv-monstera-${style.pot}`, w - 0.7, 4.9);
    room.put("gv-mop-bucket", w - 0.55, 6.5); room.put("gv-wet-floor-sign", w - 0.65, 7.6); room.put("gv-pedal-bin-pearl", doorX + 1.5, 8.3);
    room.against("west", `gv-bench-cushioned-${style.wood}`, 7.9);
    room.hang(`gv-towel-rail-${style.towels}`, 1.8, "west"); room.hang(`gv-towel-rail-${style.towels}`, 1.6, "east"); room.hang("gv-hanging-fern-cream", 6.2, "east");
    entrance(pen, doorX, "toilet", style.entrance);
  },
  front(pen, pathX) {
    inLine(pen, 0, pathX - 1.1, ["gv-hedge-low-straight-white-flowers", "gv-hedge-low-end-white-flowers"], 0.6);
    inLine(pen, pathX + SIGN_END_M, pen.width, ["gv-bird-bath", "gv-hedge-low-end-white-flowers"], 0.8);
    for (const at of [pathX - 1.95, pathX + 1.95]) pen.put("gv-flowers-lavender", at, 1.95);
  },
};

/** Basins with taps under round mirrors along the north wall, and the big sign with the two figures. */
function washing(room: RoomPen, { wet, soap, sign, mirror, pot }: Style): void {
  const w = room.width, signX = WASH.count * WASH.pitchM + 0.2 + SIGN_M / 2;
  room.rug(["tiles", wet], w / 2, WASH.depthM / 2, w, WASH.depthM);
  for (let i = 0; i < WASH.count; i += 1) { const x = WASH.firstX + i * WASH.pitchM; room.against("north", `gv-wash-basin-${soap}`, x); room.hang(`gv-mirror-round-${mirror}`, x); }
  room.hang(`gv-sign-restroom-${sign}`, signX);
  room.put(`gv-small-lavender-${pot}`, signX - 0.55, 0.35); room.put(`gv-small-fern-${pot}`, signX + 0.5, 0.45);
  if (w > DRYER_FROM_M) room.hang("gv-hand-dryer", (signX + SIGN_M / 2 + w) / 2);
}

/** White toilets behind low swing doors, each with a figure. */
function cubicles(room: RoomPen, { deep, tiles, doors, seat }: Style): void {
  const { backZ, depthM, wallM, wallPieceM, pitchM, count, toiletZ } = CUBICLE, wall = `gv-tiled-wall-low-${tiles}`, middle = backZ + wallM / 2 + depthM / 2 + 0.01;
  room.rug(["tiles", deep], CUBICLES_M / 2, middle, CUBICLES_M, depthM);
  for (let x = wallPieceM / 2 + 0.02; x < CUBICLES_M; x += wallPieceM) room.put(wall, x, backZ);
  for (let i = 0; i < count; i += 1) {
    const x = (i + 0.5) * pitchM + (i ? 0.02 : -0.01);
    room.put(`gv-toilet-${seat}`, x, backZ + toiletZ);
    room.put(`gv-toilet-door-${FIGURES[i % FIGURES.length]!}-${doors}`, x, backZ + depthM + 0.06);
    room.put(wall, (i + 1) * pitchM + 0.02, middle, 1);
  }
}
