import type { PlaceDesign } from "../designTypes.js";

export const POST: PlaceDesign = {
  id: "post", name: { en: "Post and printing", th: "ไปรษณีย์และพิมพ์งาน" }, kind: "place", colour: "#c98f5a", minWidth: 6, maxWidth: 10,
  looks: [{ floor: ["terrazzo"], wall: ["plaster"], outside: ["siding"] }],
  draw(pen) {
    // A stub: the designer of this room fills it.
    pen.hang("gv-window-wide-white", pen.width / 2);
  },
};
