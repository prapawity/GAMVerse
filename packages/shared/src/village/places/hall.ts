import type { PlaceDesign } from "../designTypes.js";
import type { RoomPen } from "../roomPen.js";
import { alongFront, laden } from "../scenes.js";

/** The stage starts a little south of the wall, which would otherwise stand on it. */
const STAGE = { northZ: 0.15, frontZ: 3.2, stepM: 0.4, tileM: 2, maxTiles: 7, besideM: 0.5 } as const;
const SCREEN_M = 2.9, CURTAIN_M = 4;
/** Rows stand far enough apart to walk between them. */
const ROW = { firstZ: 4.55, stepM: 1.35, count: 3, chairM: 0.8, maxChairs: 8 } as const;
const CARPET_M = 1.5, AISLE_M = 1.9, SIDE_AISLE_M = 1.5;
/** With this much space beside the chairs there is a corner for drinks on one side and one for music and photos on the other. */
const CORNER_M = 2.7;

/** Curtains, screen, lectern and two chairs for a talk. Returns the width of the stage. */
function stage(pen: RoomPen): number {
  const x = pen.width / 2, tiles = Math.min(STAGE.maxTiles, Math.floor((pen.width - 2 * STAGE.besideM - 2 * STAGE.stepM) / STAGE.tileM)), inner = tiles * STAGE.tileM, width = inner + 2 * STAGE.stepM;
  // Two decks on each other: a step in front and the stage itself, so that people can walk up from every side.
  const deck = (deckWidth: number, frontZ: number, colour: string) => pen.rug(["deck", colour], x, (STAGE.northZ + frontZ) / 2, deckWidth, frontZ - STAGE.northZ);
  deck(width, STAGE.frontZ, "#7d4527"); deck(inner, STAGE.frontZ - STAGE.stepM, "#a9683a");
  for (let i = 0; i < tiles; i += 1) pen.put("gv-stage-front-walnut", x - inner / 2 + STAGE.tileM * (i + 0.5), STAGE.frontZ - STAGE.stepM - STAGE.tileM / 2);
  pen.hang("gv-projector-screen-white", x);
  for (const side of [-1, 1]) {
    let at = SCREEN_M / 2;
    for (; at + CURTAIN_M <= width / 2 + 0.3; at += CURTAIN_M) pen.against("north", "gv-stage-curtain-red", x + side * (at + CURTAIN_M / 2));
    pen.put("gv-speaker-tower-black", x + side * (inner / 2 - 0.5), 1.1);
  }
  pen.put("gv-lectern-walnut", x + 2.3, 1.8); pen.put("gv-microphone-stand", x, 2.1); pen.put("gv-peace-lily-navy", x + 3.5, 1.3);
  for (const at of [-3.45, -1.6]) pen.put("gv-armchair-mustard", x + at, 1.5); pen.on(pen.put("gv-side-table-walnut", x - 2.52, 1.5), "gv-vase-tulips-red");
  return width;
}

/** Rows of chairs on both sides of a red carpet. Returns how much space stays free beside them. */
function audience(pen: RoomPen): number {
  const x = pen.width / 2, chairs = Math.min(ROW.maxChairs, Math.floor((x - AISLE_M / 2 - SIDE_AISLE_M) / ROW.chairM));
  pen.rug(["plush", "#a8322f"], x, (STAGE.frontZ + pen.depth) / 2, CARPET_M, pen.depth - STAGE.frontZ);
  for (let row = 0; row < ROW.count; row += 1) for (const side of [-1, 1]) for (let i = 0; i < chairs; i += 1) pen.put("gv-chair-cantilever-ocean", x + side * (AISLE_M / 2 + ROW.chairM * (i + 0.5)), ROW.firstZ + row * ROW.stepM, 2);
  return x - AISLE_M / 2 - ROW.chairM * chairs;
}

/** The town hall: a raised stage with curtain, screen and lectern in front of rows of chairs. */
export const HALL: PlaceDesign = {
  id: "hall", name: { en: "Town hall", th: "หอประชุม" }, kind: "meeting", colour: "#b8a1d9", minWidth: 13, maxWidth: 22,
  looks: [{ floor: ["planks", "#c08a56"], wall: ["wainscot", "#2c5570"], outside: ["brick"] }],
  draw(pen) {
    const w = pen.width, besideStage = (w - stage(pen)) / 2, free = audience(pen);
    if (free > CORNER_M) {
      // Drinks before the talk in the west, music and a photo to remember in the east.
      laden(pen, "west", "gv-cafe-counter-coral", 5, ["gv-coffee-machine-teal", "gv-drink-water-jug"]); laden(pen, "west", "gv-cafe-counter-coral", 7, ["gv-food-cupcakes", "gv-food-cookies"]);
      pen.put("gv-table-stand-up-honey", 2.1, 4.9); pen.put("gv-table-stand-up-honey", 2.1, 6.9);
      pen.put("gv-piano-upright-walnut", w - 1.2, 5); pen.put("gv-piano-bench-walnut", w - 1.2, 5.95, 2); pen.put("gv-photo-booth-frame-teal", w - 1.35, 7.9);
    } else for (const side of ["west", "east"] as const) for (const z of [4.6, 6.8]) pen.against(side, "gv-planter-long-mixed-walnut", z);
    if (besideStage > 2) { pen.put("gv-balloon-bunch-gold", 0.9, 1); pen.put("gv-weeping-fig-white", w - 0.9, 0.9); pen.put("gv-peace-lily-navy", 0.6, 2.6); pen.put("gv-peace-lily-navy", w - 0.6, 2.6); }
    for (const side of [-1, 1]) { pen.put("gv-planter-square-topiary-white", w / 2 + side * 1.7, 8.5); pen.put("gv-bench-cushioned-walnut", w / 2 + side * 3.4, 8.5, 2); }
    for (const z of [4, 6, 8]) { pen.hang("gv-window-arched-white", z, "west"); pen.hang("gv-window-arched-white", z, "east"); }
  },
  front(pen, pathX) {
    // Low things at the wall, tall ones toward the lane, where they hide nothing of the room.
    alongFront(pen, pathX, 0.6, ["gv-flowers-roses-red", "gv-flowers-roses-white", "gv-bush-flowers-yellow"], 0.1);
    alongFront(pen, pathX, 1.85, ["gv-topiary-spiral-green", "gv-notice-board-walnut", "gv-flowers-tulips-red", "gv-bench-park-walnut", "gv-flowers-tulips-yellow"]);
  },
};
