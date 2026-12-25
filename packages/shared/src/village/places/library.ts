import type { PlaceDesign } from "../designTypes.js";

export const LIBRARY: PlaceDesign = {
  id: "library", name: { en: "Library", th: "ห้องสมุด" }, kind: "place", colour: "#a9744f", minWidth: 7, maxWidth: 12,
  looks: [{ floor: ["herringbone"], wall: ["wood"], outside: ["brick"] }],
  draw(pen) {
    // A stub: the designer of this room fills it.
    pen.hang("gv-window-wide-white", pen.width / 2);
  },
};
