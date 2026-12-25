import type { PlaceDesign } from "../designTypes.js";

export const SMALL_MEETING: PlaceDesign = {
  id: "meeting-small", name: { en: "Meeting room", th: "ห้องประชุม" }, kind: "meeting", colour: "#8fb7ff", minWidth: 6, maxWidth: 8,
  looks: [{ floor: ["carpet"], wall: ["wainscot", "#4f86b8"], outside: ["siding", "#5b93c4"] }, { floor: ["planks"], wall: ["plaster", "#e0b04a"], outside: ["siding"] }],
  draw(pen) {
    const x = pen.width / 2, z = pen.depth / 2 - 0.4;
    pen.put("gv-table-meeting-6-dressed-oak", x, z);
    for (const dx of [-0.9, 0, 0.9]) { pen.put("gv-chair-mesh-teal", x + dx, z - 1.2, 0); pen.put("gv-chair-mesh-teal", x + dx, z + 1.2, 2); }
    pen.hang("gv-board-white-silver", x);
  },
};
