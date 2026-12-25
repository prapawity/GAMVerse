import type { GroundsDesign } from "../designTypes.js";
import { Land, ring } from "./land.js";

const STAGE_RISE_M = 0.5, ROW_RISE_M = 0.28, CURTAIN_M = 4;
/** The rows are at most this much wider than the ground is deep, so that all of them look at the stage. */
const BOWL_SHARE = 1.46, SIDE_FROM_M = 3.4;
const RIM: readonly [look: "slabs", colour: string] = ["slabs", "#b98f66"], TIER: readonly [look: "slabs", colour: string] = ["slabs", "#cda97c"];
const BENCH_COLOURS = ["coral", "teal", "navy"] as const, CUSHIONS = ["coral", "mustard", "teal", "plum", "rose"] as const;

/** A stage with a night sky and rows of benches that rise around it. */
export const OPEN_STAGE: GroundsDesign = {
  id: "stage", name: { en: "Open-air stage", th: "เวทีกลางแจ้ง" }, minWidth: 16, minDepth: 12, kind: "place", colour: "#8a3f8f",
  draw(pen) {
    const land = new Land(pen), { width, depth } = pen, x = width / 2, bowlW = Math.min(width - 0.6, depth * BOWL_SHARE), bowlD = depth - 1.4, z = depth / 2 + 0.1, stageW = Math.min(9.4, width * 0.46);
    const cutZ = 1.6 + depth * 0.21;
    pen.rug(["paving", "#d8c08e"], x, depth - 1.4, 2.4, 2.8);
    land.hill(RIM, x, z, bowlW, bowlD, 2 * ROW_RISE_M); land.hill(TIER, x, z - 0.3, bowlW - 3.8, bowlD - 3, ROW_RISE_M); land.hill(["paving", "#d8c08e"], x, z - 0.6, bowlW - 7.4, bowlD - 6, 0);
    land.hill(["grass"], x, cutZ / 2, width, cutZ, 0, "square"); pen.rug(["paving", "#d8c08e"], x, cutZ - 1, width, 1.7); pen.rug(["paving", "#d8c08e"], x, cutZ / 2, stageW + 5, cutZ);
    land.steps("north", x, z + bowlD / 2 - 0.4, 2.4, 1.6, 2 * ROW_RISE_M);
    land.round(["paving", "#d8c08e"], x, 3.4, bowlW - 6, 5);
    // The stage.
    land.hill(["deck", "#8f5230"], x, 3.4, stageW * 0.7, 3.4, STAGE_RISE_M); land.hill(["deck", "#8f5230"], x, 2, stageW, 3, STAGE_RISE_M, "square");
    land.steps("east", x - stageW / 2 - 0.5, 2.4, 1, 1.4, STAGE_RISE_M); land.steps("west", x + stageW / 2 + 0.5, 2.4, 1, 1.4, STAGE_RISE_M);
    const curtains = Math.floor(stageW / CURTAIN_M);
    for (let i = 0; i < curtains; i += 1) pen.put("gv-stage-curtain-open-red", x + (i - (curtains - 1) / 2) * CURTAIN_M, 0.9);
    pen.put("gv-microphone-stand", x, 4.2); pen.put("gv-drum-kit-coral", x, 2.3); pen.put("gv-piano-upright-walnut", x - stageW / 2 + 1.3, 2.1); pen.put("gv-stage-keyboard-teal", x + stageW / 2 - 1.3, 2.3); pen.put("gv-guitar-electric-mustard", x + 1.7, 3.6); pen.put("gv-guitar-amp-teal", x - 1.8, 3.6);
    for (const side of [-1, 1]) { pen.put("gv-speaker-tower-plum", x + side * (stageW / 2 + 0.6), 4); pen.put("gv-bunting-poles-mixed", x + side * (stageW / 2 + 2.9), 2.2); }
    // Cushions in front, then benches on the two rows.
    ring(bowlW > 20 ? 8 : 6, x, z - 0.8, (bowlW - 7.4) / 2 - 0.9, (bowlD - 6) / 2 - 0.7, (px, pz, i) => land.offer(`gv-floor-cushion-${CUSHIONS[i % CUSHIONS.length]!}`, px, pz, 2), 0.05, 0.4);
    ring(bowlW > 20 ? 9 : 7, x, z - 0.3, bowlW / 2 - 2.6, bowlD / 2 - 2.2, (px, pz, i, turn) => { if (Math.abs(px - x) > 1.9) pen.put(`gv-picnic-bench-${["white", "honey"][i % 2]!}`, px, pz, turn); }, 0.03, 0.44);
    ring(bowlW > 20 ? 11 : 9, x, z, bowlW / 2 - 0.95, bowlD / 2 - 0.8, (px, pz, i, turn) => { if (Math.abs(px - x) > 2) land.offer(`gv-bench-park-${BENCH_COLOURS[i % BENCH_COLOURS.length]!}`, px, pz, turn); }, 0.02, 0.46);
    pen.put("gv-ticket-booth-coral", 1.2, depth - 1.3); pen.put("gv-cafe-popcorn-cart-tomato", width - 1.1, depth - 1.2);
    // Beside the rows, on wide ground: something to eat and drink in the break.
    if (x - bowlW / 2 > SIDE_FROM_M) {
      const west = (x - bowlW / 2) / 2 + 0.1, east = width - west;
      land.round(["paving", "#d8c08e"], west, depth * 0.56, 4.6, 6); land.round(["paving", "#d8c08e"], east, depth * 0.56, 4.6, 6);
      pen.put("gv-juice-stand-mustard", west - 0.4, depth * 0.44); pen.put("gv-cart-street-food-coral", east + 0.4, depth * 0.44); pen.put("gv-parasol-table-plum", west - 0.3, depth * 0.64); pen.put("gv-parasol-table-mustard", east + 0.3, depth * 0.64);
      pen.put("gv-bush-hydrangea-violet", west + 1.4, depth - 0.8); pen.put("gv-bush-hydrangea-pink", east - 1.4, depth - 0.8);
    }
    pen.put("gv-tree-round-deep", 1.3, 2.4); pen.put("gv-tree-maple-red", width - 1.5, 2.4);
    land.wild(["gv-flowers-tulips-red", "gv-flowers-daisies-white", "gv-flowers-lavender"], 10);
  },
};
