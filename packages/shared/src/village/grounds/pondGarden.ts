import type { GroundsDesign } from "../designTypes.js";

export const POND_GARDEN: GroundsDesign = {
  id: "pond", name: { en: "Pond", th: "สระน้ำ" }, minWidth: 8, minDepth: 8,
  draw(pen) { pen.rug(["water"], pen.width / 2, pen.depth / 2, pen.width * 0.6, pen.depth * 0.55, { shape: "round" }); },
};
