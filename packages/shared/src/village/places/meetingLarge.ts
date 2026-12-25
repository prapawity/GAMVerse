import type { PlaceDesign } from "../designTypes.js";

export const MEETING_LARGE: PlaceDesign = {
  id: "meeting-large", name: { en: "Large meeting room", th: "ห้องประชุมใหญ่" }, kind: "meeting", colour: "#6f8fd8", minWidth: 8.5, maxWidth: 12,
  looks: [{ floor: ["parquet"], wall: ["wainscot"], outside: ["brick"] }],
  draw(pen) {
    // A stub: the designer of this room fills it.
    pen.put("gv-chair-mesh-teal", 1.2, 3, 1);
    pen.hang("gv-window-wide-white", pen.width / 2);
  },
};
