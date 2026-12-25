import type { HouseDesign } from "../designTypes.js";

/** Yellow stripes, honey wood and sunflowers. */
export const SUNFLOWER_HOUSE: HouseDesign = {
  id: "sunflower", name: { en: "Sunflower house", th: "บ้านทานตะวัน" }, colour: "#e0912a",
  look: { floor: ["planks"], wall: ["stripes", "#f0b93c"], outside: ["siding", "#e8b04a"] },
  nook(pen, { index, south }) {
    const desk = `gv-desk-dressed-${(index % 4) + 1}-honey`, chair = "gv-chair-task-teal";
    if (south) { pen.put(chair, 1.5, 1.2, 0); pen.against("south", desk, 1.5, 0.5); return; }
    pen.against("north", desk, 1.5, 0.3); pen.put(chair, 1.5, 1.8, 2); pen.hang("gv-window-wide-white", 1.5);
  },
  corner(pen) {
    const x = pen.width / 2, z = pen.depth / 2 - 0.7;
    pen.rug(["plush", "#c9566b"], x, z, 4, 3.4, { shape: "round" });
    pen.put("gv-table-meeting-round-dressed-honey", x, z);
    pen.put("gv-chair-visitor-teal", x - 1.4, z, 1); pen.put("gv-chair-visitor-teal", x + 1.4, z, 3);
    pen.hang("gv-window-panorama-honey", x);
  },
  front(pen, pathX) { for (let x = 1; x < pen.width; x += 2) if (Math.abs(x - pathX) > 1.7) pen.put("gv-flowers-sunflowers", x, 0.8); },
};
