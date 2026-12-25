import type { PlaceDesign } from "../designTypes.js";

export const HALL: PlaceDesign = {
  id: "hall", name: { en: "Town hall", th: "หอประชุม" }, kind: "meeting", colour: "#b8a1d9", minWidth: 13, maxWidth: 22,
  looks: [{ floor: ["planks"], wall: ["stripes", "#a8453c"], outside: ["brick"] }],
  draw(pen) {
    // A stub: the designer of this room fills it.
    pen.put("gv-chair-mesh-teal", 1.2, 3, 1);
    pen.hang("gv-window-wide-white", pen.width / 2);
  },
};
