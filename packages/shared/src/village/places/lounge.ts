import type { PlaceDesign } from "../designTypes.js";

export const LOUNGE: PlaceDesign = {
  id: "lounge", name: { en: "Lounge", th: "ห้องนั่งเล่น" }, kind: "place", colour: "#90be6d", minWidth: 8, maxWidth: 13,
  looks: [{ floor: ["planks"], wall: ["leaves"], outside: ["siding", "#6fae86"] }],
  draw(pen) {
    // A stub: the designer of this room fills it.
    pen.hang("gv-window-wide-white", pen.width / 2);
  },
};
