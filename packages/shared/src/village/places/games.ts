import type { PlaceDesign } from "../designTypes.js";

export const GAMES: PlaceDesign = {
  id: "games", name: { en: "Game room", th: "ห้องเกม" }, kind: "place", colour: "#8a6fc4", minWidth: 9, maxWidth: 14,
  looks: [{ floor: ["carpet", "#5a4a8c"], wall: ["dots", "#7a68b8"], outside: ["siding", "#6a58a8"] }],
  draw(pen) {
    // A stub: the designer of this room fills it.
    pen.hang("gv-window-wide-white", pen.width / 2);
  },
};
