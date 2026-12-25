import type { PlaceDesign } from "../designTypes.js";

export const TALK_ROOM: PlaceDesign = {
  id: "talk-room", name: { en: "Talk room", th: "ห้องคุย" }, kind: "meeting", colour: "#7fc4a9", minWidth: 5.5, maxWidth: 7.5,
  looks: [{ floor: ["plush", "#4f7f78"], wall: ["dots"], outside: ["siding"] }],
  draw(pen) {
    // A stub: the designer of this room fills it.
    pen.put("gv-chair-mesh-teal", 1.2, 3, 1);
    pen.hang("gv-window-wide-white", pen.width / 2);
  },
};
