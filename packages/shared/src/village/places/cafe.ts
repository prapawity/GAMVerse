import type { PlaceDesign } from "../designTypes.js";

export const CAFE: PlaceDesign = {
  id: "cafe", name: { en: "Café", th: "คาเฟ่" }, kind: "place", colour: "#d98a4e", minWidth: 11, maxWidth: 20,
  looks: [{ floor: ["checker"], wall: ["wood"], outside: ["wood"] }],
  draw(pen) {
    // A stub: the designer of this room fills it.
    pen.hang("gv-window-wide-white", pen.width / 2);
  },
};
