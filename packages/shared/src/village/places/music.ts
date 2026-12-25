import type { PlaceDesign } from "../designTypes.js";

export const MUSIC: PlaceDesign = {
  id: "music", name: { en: "Music and gym", th: "ห้องดนตรีและฟิตเนส" }, kind: "place", colour: "#c4574a", minWidth: 8, maxWidth: 12,
  looks: [{ floor: ["concrete"], wall: ["brick"], outside: ["brick"] }],
  draw(pen) {
    // A stub: the designer of this room fills it.
    pen.hang("gv-window-wide-white", pen.width / 2);
  },
};
