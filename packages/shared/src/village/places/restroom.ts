import type { PlaceDesign } from "../designTypes.js";

export const RESTROOM: PlaceDesign = {
  id: "restroom", name: { en: "Restroom", th: "ห้องน้ำ" }, kind: "restroom", colour: "#70c1b3", minWidth: 5.5, maxWidth: 8,
  looks: [{ floor: ["tiles"], wall: ["tile"], outside: ["siding"] }],
  draw(pen) {
    // A stub: the designer of this room fills it.
    pen.hang("gv-window-wide-white", pen.width / 2);
  },
};
