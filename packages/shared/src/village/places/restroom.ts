import type { PlaceDesign } from "../designTypes.js";
import { RoomPen } from "../roomPen.js";
import { inLine, laden } from "../scenes.js";

/** Curtains, living walls behind them, basins, mirrors and pots of one restroom. */
type Style = { wet: string; curtain: string; back: string; wood: string; mirror: string; pot: string; sign: string; mat: string; towels: string; bench: string };
const STYLES: readonly Style[] = [
  { wet: "#6fa79d", curtain: "coral", back: "gv-green-wall-screen-honey", wood: "honey", mirror: "gv-mirror-bulbs-cream", pot: "clay", sign: "coral", mat: "gv-doormat-paws-coral", towels: "honey", bench: "honey" },
  { wet: "#c98f72", curtain: "navy", back: "gv-planter-divider-white", wood: "white", mirror: "gv-mirror-bulbs-rose", pot: "navy", sign: "navy", mat: "gv-doormat-paws-navy", towels: "white", bench: "white" },
  { wet: "#8490c0", curtain: "mustard", back: "gv-green-wall-screen-walnut", wood: "walnut", mirror: "gv-mirror-bulbs-honey", pot: "mustard", sign: "mustard", mat: "gv-doormat-paws-mustard", towels: "walnut", bench: "walnut" },
];
/** Two cubicles stand in the middle of the room; one walks past them to the basins. */
const CUBICLES = 2, CUBICLE = { widthM: 2.56, front: 6.05, seat: 5.3, back: 4.05 } as const, TOWELS_FROM_M = 7.4, WET_M = 2.3;

export const RESTROOM: PlaceDesign = {
  id: "restroom", name: { en: "Restroom", th: "ห้องน้ำ" }, kind: "restroom", colour: "#70c1b3", minWidth: 6.5, maxWidth: 8.5,
  looks: [
    { floor: ["tiles", "#a5cfc6"], wall: ["tile", "#4f9d92"], outside: ["siding", "#7fb8ac"] },
    { floor: ["tiles", "#e6c5a6"], wall: ["tile", "#d9705c"], outside: ["siding", "#d98872"] },
    { floor: ["tiles", "#bcc4df"], wall: ["tile", "#5a68a8"], outside: ["siding", "#7a86bd"] },
  ],
  draw(pen, { look, doorX }) {
    const room = look === 1 ? new RoomPen(pen.map, pen.id, pen.area, pen.pick, !pen.mirrored) : pen, style = STYLES[look]!, w = room.width, way = CUBICLES * CUBICLE.widthM + 0.1;
    room.rug(["tiles", style.wet], w / 2, WET_M / 2, w, WET_M);
    room.rug(["tiles", style.wet], way / 2, (CUBICLE.back + CUBICLE.front) / 2, way, CUBICLE.front - CUBICLE.back);
    basins(room, style);
    for (let i = 0; i < CUBICLES; i += 1) cubicle(room, style, i);
    room.put("gv-wet-floor-sign", way + 0.65, 3.6);
    if (w > TOWELS_FROM_M) { laden(room, "east", `gv-shelf-cubes-${style.towels}`, 4.9, ["gv-small-lavender-white", "gv-rubber-duck-yellow"]); room.put(`gv-monstera-${style.pot}`, w - 0.7, 2.9); }
    room.put(`gv-bench-cushioned-${style.bench}`, doorX - 2.15, 8.05);
    room.put(style.mat, doorX, 8.05);
    room.put(`gv-fiddle-leaf-fig-${style.pot}`, w - 0.55, 8.1);
    room.put("gv-pedal-bin-pearl", doorX + 1.45, 8.45);
  },
  front(pen, pathX) {
    inLine(pen, 0, pathX - 1.1, ["gv-hedge-low-straight-white-flowers", "gv-planter-square-topiary-clay", "gv-hedge-low-end-white-flowers"], 1.1);
    inLine(pen, pathX + 1.1, pen.width, ["gv-topiary-bunny-spring", "gv-bird-bath", "gv-hedge-low-end-white-flowers"], 1.1);
    for (const at of [pathX - 1.95, pathX + 1.95]) pen.put("gv-flowers-lavender", at, 1.95);
  },
};

/** Two stone basins with running water, and a dressing table with a bright mirror between them. */
function basins(room: RoomPen, { wood, mirror, pot, sign }: Style): void {
  const w = room.width, shift = Math.min(0.5, (w - 6.3) / 2);
  for (const x of [shift + 0.8, shift + 4.5]) { room.against("north", "gv-fountain-wall", x); room.put("gv-rug-sheepskin-cream", x, 1.75); }
  laden(room, "north", `gv-kitchen-counter-wide-${wood}`, shift + 2.65, ["gv-scent-diffuser-cream", "gv-orchid-white"]);
  room.hang(mirror, shift + 2.65);
  room.hang(`gv-sign-toilet-${sign}`, shift + 5.75); room.put(`gv-snake-plant-${pot}`, shift + 5.75, 0.4);
  if (w > TOWELS_FROM_M) room.hang("gv-hanging-fern-cream", w - 0.75);
}
function cubicle(room: RoomPen, { curtain, back }: Style, index: number): void {
  const x = (index + 0.5) * CUBICLE.widthM;
  room.put(back, x, CUBICLE.back);
  // This curtain hangs, so people can walk through it to the seat; the one on a rail would shut them out. Turned to the north it throws no sunlight as a window does.
  room.put(`gv-curtain-closed-${curtain}`, x, CUBICLE.front, 2);
  room.put("gv-pouf-knitted-cream", x, CUBICLE.seat);
  room.put("gv-glass-screen-white", x + CUBICLE.widthM / 2, (CUBICLE.back + CUBICLE.front) / 2, 1);
  room.put(`gv-sign-number-${index + 1}-walnut`, x - 0.15, CUBICLE.front + 0.27);
}
