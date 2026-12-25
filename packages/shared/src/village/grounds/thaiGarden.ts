import type { FloorLook } from "../mapPen.js";
import type { GroundsDesign } from "../designTypes.js";
import { Land, ring } from "./land.js";

const TILE: FloorLook = ["paving", "#b9673f"], STONE: FloorLook = ["slabs", "#e3d3b4"], WAY_M = 2.2;

/** A pavilion over a lotus pond, frangipani trees, music and a spirit house. */
export const THAI_GARDEN: GroundsDesign = {
  id: "thai", name: { en: "Thai garden", th: "สวนไทย" }, minWidth: 16, minDepth: 11, kind: "place", colour: "#d98a1f",
  draw(pen) {
    const land = new Land(pen), { width, depth } = pen, salaX = width * 0.32, salaZ = depth * 0.4, pondW = width * 0.56, pondD = depth * 0.68, wayX = width * 0.68;
    land.path(TILE, wayX, WAY_M, 0.6, depth - 0.45); pen.rug(TILE, (salaX - 1.3 + wayX) / 2, depth - 1.3, wayX - salaX + 1.3, 1.7); land.round(TILE, wayX, depth * 0.5, 4.6);
    // The pavilion stands on a deck in the pond, with a walk of boards to the shore.
    land.round(["water", "#2f8f9f"], salaX, depth * 0.45, pondW, pondD);
    pen.rug(["deck"], salaX, depth * 0.68, 1.7, depth * 0.38);
    land.hill(["deck"], salaX, salaZ, 5.4, 4.4, 0.25);
    pen.put("gv-sala-orange", salaX, salaZ - 0.4);
    ring(9, salaX, depth * 0.45, pondW * 0.4, pondD * 0.39, (px, pz, i) => { if (Math.abs(px - salaX) > 1.5) pen.put(["gv-lotus-pink", "gv-lily-pads", "gv-lotus-white", "gv-lotus-violet"][i % 4]!, px, pz); }, 0, 0.5);
    for (const dx of [-1, 1]) { pen.put("gv-lotus-jar-brown", salaX + dx * 2.25, salaZ + 1.05); pen.put("gv-krathong-pink", salaX + dx * pondW * 0.36, depth * 0.36); pen.put("gv-stone-lantern", salaX + dx * 1.6, depth - 2.3); }
    pen.put("gv-duck-white", salaX - 1.6, depth * 0.68, 3);
    // Trees behind the water.
    pen.put("gv-tree-banana", 1.3, 2.4); pen.put("gv-tree-frangipani-white", wayX - 2.5, 1.7);
    // The spirit house on its own white court.
    const courtX = Math.min(width - 2.3, wayX + 4.2);
    pen.rug(TILE, (wayX + courtX) / 2, 3.4, courtX - wayX, 1.5); land.hill(STONE, courtX, 2.7, 4.4, 3.8, 0.2); pen.put("gv-spirit-house-gold", courtX, 2.2);
    for (const dx of [-1.2, 1.2]) { pen.put("gv-flowers-marigolds-orange", courtX + dx, 3.5); pen.put("gv-lotus-jar-green", courtX + dx * 1.15, 2.2); }
    // Music under the frangipani.
    const musicX = (wayX + 1.6 + width) / 2, musicZ = depth * 0.76;
    land.hill(["deck", "#8f5230"], musicX, musicZ, width - wayX - 1.6, depth * 0.4, 0.15);
    pen.put("gv-mat-thai-reed-plum", musicX, musicZ + 0.4); pen.put("gv-ranat-walnut", musicX - 0.5, musicZ - 0.8); pen.put("gv-long-drum-coral", musicX + 1.2, musicZ - 0.7);
    pen.put("gv-floor-cushion-mustard", musicX - 0.8, musicZ + 0.7, 2); pen.put("gv-floor-cushion-rose", musicX + 0.7, musicZ + 0.7, 2);
    pen.put("gv-tree-frangipani-pink", 1.4, depth - 2.5);
    for (const z of [depth * 0.31, depth * 0.72]) { land.offer("gv-lotus-jar-blue", wayX - 1.7, z); pen.put("gv-path-lantern-mustard", wayX + 1.4, z); }
    // A seat with a view of the pavilion, marigolds behind it.
    pen.put("gv-bench-park-honey", wayX + 1.75, depth * 0.5, 3); const bedX = (wayX + 2.6 + width) / 2;
    land.round(["soil"], bedX, depth * 0.46, width - wayX - 3.2, 2.2); for (const dx of [-0.85, 0.85]) land.offer("gv-flowers-marigolds-yellow", bedX + dx, depth * 0.46 - 0.45); land.offer("gv-flowers-marigolds-orange", bedX, depth * 0.46 + 0.5);
    land.offer("gv-sky-lanterns", 3.1, depth - 0.8); land.offer("gv-lotus-jar-green", 1.1, depth - 0.8);
    land.wild(["gv-flowers-marigolds-orange", "gv-flowers-daisies-white", "gv-flowers-marigolds-yellow"], Math.round(width * depth / 18));
  },
};
